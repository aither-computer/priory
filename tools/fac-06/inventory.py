"""Read-only guest. Only the standard library and digest-checked wheel ZIPs are visible."""

import hashlib
import json
import re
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


if __name__ == '__main__':
    print(json.dumps(sorted(lib for wheel in json.load(sys.stdin) for lib in inspect(wheel))))
