"""Compare bounded Q1-tree-v1 captures without importing or running the guest."""

import json
import re
from typing import NamedTuple


# Observer policy, never taken from the first report or the guest module.
PINS = {
    'artifacts': 'a346aceeb6105a953244aaa1890f13b4650eacf3e1a61748b4cdc56f71aa152d',
    'bundled': '5f141d4af72cb994c5e96d966588b8a7f703891f2d450e294c3a55f6ae7e1c1d',
    'native': '88740f4da23f200b630c542804e6a073a0ef41818eca0dcec9c5d16e21562c45',
}
SUMMARY = ('files', 'directories', 'bytes', 'treeSha256')
FIELDS = {'kind', 'phase', 'pins', *SUMMARY}


class Binding(NamedTuple):
    revision: str
    run: str
    snapshots: str


class Capture(NamedTuple):
    binding: Binding
    phase: str
    complete: bool
    exit_code: int
    stdout: bytes
    stderr: bytes


def _hex(value):
    return type(value) is str and re.fullmatch('[0-9a-f]{64}', value) is not None


def _read(expected, phase, capture):
    def require(ok, reason):
        if not ok:
            raise ValueError(f'{phase}: {reason}')

    require(type(capture) is Capture and type(capture.binding) is Binding
            and capture.binding == expected and capture.phase == phase, 'binding')
    out, err = capture.stdout, capture.stderr
    require(capture.complete is True and type(out) is bytes and type(err) is bytes, 'capture')
    require(len(out) + len(err) <= 1024**2, 'output overflow')
    require(type(capture.exit_code) is int and capture.exit_code == 0, 'exit')
    require(not err, 'stderr')
    # A valid frame fits even at the largest counts. Bound parsing separately
    # from capture; the canonical round trip also detects duplicate keys.
    require(len(out) <= 512 and out.isascii(), 'frame')
    try:
        data = json.loads(out.decode('ascii'))
    except json.JSONDecodeError as error:
        raise ValueError(f'{phase}: JSON') from error
    require(type(data) is dict and data.keys() == FIELDS, 'fields')
    require(out == (json.dumps(data, sort_keys=True) + '\n').encode('ascii'), 'encoding')
    require(data['kind'] == 'Q1-tree-v1' and data['phase'] == phase, 'identity')
    require(data['pins'] == PINS, 'pins')
    files, dirs, size = data['files'], data['directories'], data['bytes']
    require(type(files) is int and type(dirs) is int and type(size) is int, 'counts')
    # Minimum contribution from the pinned bundled libraries alone.
    require(files >= 7 and dirs >= 3 and files + dirs <= 50_000, 'paths')
    require(57_166_479 <= size <= 512 * 1024**2
            and size - 57_166_479 <= (files - 7) * 64 * 1024**2, 'bytes')
    require(_hex(data['treeSha256']), 'digest')
    return data


def compare(expected: Binding, build: Capture, audit: Capture) -> str:
    """Return the shared digest, not a verdict on the underlying tree."""
    if type(expected) is not Binding or not all(map(_hex, expected)):
        raise ValueError('expected binding')
    first = _read(expected, 'build', build)
    second = _read(expected, 'audit', audit)
    for key in SUMMARY:
        if first[key] != second[key]:
            raise ValueError(f'mismatch: {key}')
    return first['treeSha256']
