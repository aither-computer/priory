"""FAC-06 B1 guest: one pinned Q1 wheel overlay, never a resolver or loader."""

import csv
import hashlib
import io
import json
import os
import re
import stat
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile


PINS = {
    'artifacts': 'a346aceeb6105a953244aaa1890f13b4650eacf3e1a61748b4cdc56f71aa152d',
    'bundled': '5f141d4af72cb994c5e96d966588b8a7f703891f2d450e294c3a55f6ae7e1c1d',
    'native': '88740f4da23f200b630c542804e6a073a0ef41818eca0dcec9c5d16e21562c45',
}
MAX_FILES = 50_000
MAX_BYTES = 512 * 1024**2
MAX_MEMBER = 64 * 1024**2


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def plan(locks):
    tables = {}
    for name, pin in PINS.items():
        with (locks / f'{name}.tsv').open('rb') as stream:
            data = stream.read(1024**2 + 1)
        require(digest(data) == pin, f'lock: {name}')
        tables[name] = list(csv.DictReader(io.StringIO(data.decode()), delimiter='\t'))
    wheels = {row['url'].rsplit('/', 1)[1]: (int(row['bytes']), row['sha256'])
              for row in tables['artifacts'] if '1' in row['packets'] and row['kind'] == 'wheel'}
    names = {row['name'] for row in tables['artifacts']
             if '1' in row['packets'] and row['kind'] == 'wheel'}
    native = {row['member']: (int(row['bytes']), row['sha256'])
              for row in tables['bundled'] if row['package'] in names}
    require(len(wheels) == len(names) == len(native) == 7
            and sum(size for size, _ in wheels.values()) == 61_505_621, 'Q1 inventory')
    return wheels, native


def regular(path, size):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, f'not a single file: {path.name}')
    require(info.st_size == size, f'size: {path.name}')
    return info


def snapshots(source, wheels):
    require(stat.S_ISDIR(source.lstat().st_mode), 'snapshot directory')
    require({p.name for p in source.iterdir()} == wheels.keys(), 'wheel membership')
    verified = []
    for name, (size, expected) in sorted(wheels.items()):
        path = source / name
        regular(path, size)
        with path.open('rb') as stream:
            data = stream.read(size + 1)
        require(len(data) == size and digest(data) == expected, f'wheel digest: {name}')
        verified.append(data)
    return verified


def member(entry):
    name = entry.filename
    require(name == entry.orig_filename and name.isascii() and name.isprintable()
            and '\\' not in name and ':' not in name and len(name) <= 512, 'unsafe name')
    parts = name.removesuffix('/').split('/')
    require(len(parts) <= 32 and all(p not in ('', '.', '..') and len(p) <= 255 for p in parts),
            'unsafe component')
    require(not parts[0].endswith(('.data', '.pth', '.egg-link'))
            and not name.endswith(('.pyc', '.pyo')), 'unsupported layout')
    kind = stat.S_IFMT(entry.external_attr >> 16)
    require(kind in (0, stat.S_IFDIR if entry.is_dir() else stat.S_IFREG), 'special member')
    require(entry.compress_type in (ZIP_STORED, ZIP_DEFLATED) and not entry.flag_bits & 1,
            'unsupported encoding')
    require(entry.file_size <= MAX_MEMBER and (not entry.is_dir() or entry.file_size == 0),
            'member size')
    return Path(*parts)


def overlay(archives, native, destination=None):
    # destination=None re-derives the manifest without writing any output.
    files, directories, declared = {}, set(), set()
    total = 0
    for data in archives:
        with ZipFile(io.BytesIO(data)) as archive:
            for entry in archive.infolist():
                path = member(entry)
                require(path not in declared, f'duplicate: {path}')
                declared.add(path)
                # Stricter than preflight: only a Q1 extension suffix on the
                # basename can exempt a member from the lib*.so census.
                if (not entry.is_dir() and re.fullmatch(r'lib[^/]+\.so(?:\.\d+)*', path.name)
                        and not path.name.endswith('.cpython-312-x86_64-linux-gnu.so')):
                    require(entry.filename in native, f'unlisted bundled library: {path}')
                parents = set(path.parents) - {Path('.')}
                require(files.keys().isdisjoint(parents) and (entry.is_dir() or path not in directories),
                        f'path collision: {path}')
                new_dirs = parents - directories
                if entry.is_dir() and path not in directories:
                    new_dirs.add(path)
                directories.update(new_dirs)
                total += entry.file_size
                require(total <= MAX_BYTES and len(directories) + len(files) + (not entry.is_dir())
                        <= MAX_FILES, 'overlay limit')
                if destination is not None:
                    for directory in sorted(new_dirs):
                        (destination / directory).mkdir(mode=0o700)
                content = archive.read(entry)
                require(len(content) == entry.file_size, 'short member')
                if entry.is_dir():
                    continue
                files[path] = (len(content), digest(content))
                if destination is not None:
                    with (destination / path).open('xb') as output:
                        os.fchmod(output.fileno(), 0o400)
                        output.write(content)
    for name, expected in native.items():
        require(files.get(Path(name)) == expected, f'bundled: {name}')
    if destination is not None:
        for directory in directories:
            (destination / directory).chmod(0o500)
        destination.chmod(0o500)
    return files, directories


def audit(root, files, directories):
    pending = [Path('.')]
    found = set()
    seen = set()
    while pending:
        directory = pending.pop()
        folder = root / directory
        info = folder.lstat()
        require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) == 0o500, f'directory: {directory}')
        for child in folder.iterdir():
            path = directory / child.name
            if path in directories:
                seen.add(path)
                pending.append(path)
                continue
            require(path in files, f'extra: {path}')
            size, expected = files[path]
            info = regular(child, size)
            require(info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == 0o400,
                    f'mode or owner: {path}')
            with child.open('rb') as stream:
                require(hashlib.file_digest(stream, 'sha256').hexdigest() == expected,
                        f'installed digest: {path}')
            found.add(path)
    require(found == files.keys() and seen == directories, 'incomplete tree')
    records = [(str(path), *files[path]) for path in sorted(files)]
    manifest = json.dumps([sorted(map(str, directories)), records], ensure_ascii=True,
                          separators=(',', ':')).encode('ascii')
    return {'files': len(files), 'directories': len(directories),
            'bytes': sum(size for size, _ in files.values()), 'treeSha256': digest(manifest)}


def run(mode, source, root, wheels, native):
    require(mode in ('build', 'audit'), 'mode')
    if mode == 'build':
        info = root.lstat()
        require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and stat.S_IMODE(info.st_mode) == 0o700 and not any(root.iterdir()), 'fresh destination')
    archives = snapshots(source, wheels)
    files, directories = overlay(archives, native, root if mode == 'build' else None)
    return audit(root, files, directories)


def main():
    require(sys.platform == 'linux' and os.uname().machine == 'x86_64'
            and sys.version_info[:3] == (3, 12, 16) and sys.flags.isolated
            and sys.flags.no_site and sys.flags.dont_write_bytecode, 'guest interpreter')
    require(len(sys.argv) == 2 and sys.argv[1] in ('build', 'audit'), 'mode')
    mode = sys.argv[1]
    for path in ('/locks', '/wheels', '/tree'):
        readonly = bool(os.statvfs(path).f_flag & os.ST_RDONLY)
        require(readonly == (path != '/tree' or mode == 'audit'), f'mount: {path}')
    result = run(mode, Path('/wheels'), Path('/tree'), *plan(Path('/locks')))
    print(json.dumps({'kind': 'Q1-tree-v1', 'phase': mode, 'pins': PINS, **result}, sort_keys=True))


if __name__ == '__main__':
    main()
