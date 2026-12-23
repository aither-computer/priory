"""Read-only guest. Only the standard library and digest-checked wheel ZIPs are visible."""

import hashlib
import json
import os
import re
import resource
import subprocess
import sys
from email.parser import BytesHeaderParser
from pathlib import Path
from zipfile import ZipFile


def inspect(wheel):
    libraries = []
    with ZipFile(Path('/wheels') / wheel['filename']) as archive:
        entries = archive.namelist()
        metadata, = [n for n in entries if n.count('/') == 1 and n.endswith('.dist-info/METADATA')]
        if archive.getinfo(metadata).file_size > 4 * 1024**2:
            raise ValueError(f'oversized metadata: {metadata}')
        headers = BytesHeaderParser().parsebytes(archive.read(metadata))
        name = re.sub(r'[-_.]+', '-', headers['Name'].lower())
        if name != wheel['name'] or headers['Version'] != wheel['version']:
            raise ValueError(f'unexpected identity: {metadata}')
        for entry in archive.infolist():
            if not re.fullmatch(r'lib[^/]+\.so(?:\.\d+)*', Path(entry.filename).name):
                continue
            if '.cpython-' in entry.filename:
                continue  # Python extension modules are bound by the enclosing wheel.
            with archive.open(entry) as library:
                digest = hashlib.file_digest(library, 'sha256').hexdigest()
            libraries.append([name, entry.filename, entry.file_size, digest])
    return libraries


def verify(plan):
    wheels = plan['wheels']
    for wheel in wheels:
        path = Path('/wheels') / wheel['filename']
        with path.open('rb') as stream:
            if hashlib.file_digest(stream, 'sha256').hexdigest() != wheel['sha256']:
                raise ValueError(f'digest mismatch: {path.name}')
    libraries = sorted(lib for wheel in wheels for lib in inspect(wheel))
    if libraries != plan['libraries']:
        raise ValueError('bundled library drift')

    # Only the root is a requirement. Extra wheels must not support their own
    # inclusion. Both consumers see the same immutable, verified snapshots.
    result = Path('/tmp/requirements.txt')
    subprocess.run([
        sys.argv[1], '--offline', '--no-config', '--no-cache', '--no-python-downloads',
        'pip', 'compile', '--cert', '/ca.pem', '--no-index', '--find-links', '/wheels',
        '--only-binary', ':all:', '--python', sys.executable, '--python-platform', 'x86_64-manylinux_2_28',
        '--no-annotate', '--no-header', '--output-file', str(result), '--quiet', '-',
    ], input=(plan['root'] + '\n').encode(), check=True)
    if result.stat().st_size > 1 << 20:
        raise ValueError('oversized resolver output')
    expected = sorted(f"{w['name']}=={w['version']}" for w in wheels)
    if sorted(result.read_text().splitlines()) != expected:
        raise ValueError('wheel closure differs from lock')
    scratch = os.statvfs('/tmp')
    return {
        'wheels': len(wheels), 'libraries': len(libraries),
        'inventoryMaxRSSKiB': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        'resolverMaxRSSKiB': resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,
        'scratchAtExitBytes': (scratch.f_blocks - scratch.f_bfree) * scratch.f_frsize,
        'resolverOutputBytes': result.stat().st_size,
    }


if __name__ == '__main__':
    print(json.dumps(verify(json.load(sys.stdin))))
