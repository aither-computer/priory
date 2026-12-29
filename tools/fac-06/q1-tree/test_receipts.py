"""Offline monitor fixtures; no guest, wheels or subject process."""

import hashlib
import importlib.util
import json
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('receipts', HERE / 'receipts.py')
receipts = importlib.util.module_from_spec(spec)
spec.loader.exec_module(receipts)

BINDING = receipts.Binding('1' * 64, '2' * 64, '3' * 64)
PINS = {name: hashlib.sha256((HERE.parent / f'{name}.tsv').read_bytes()).hexdigest()
        for name in ('artifacts', 'bundled', 'native')}
DIGEST = hashlib.sha256(b'inert manifest').hexdigest()


def capture(phase, **changes):
    report = dict(kind='Q1-tree-v1', phase=phase, pins=PINS, files=1000,
                  directories=50, bytes=100_000_000, treeSha256=DIGEST)
    report.update(changes)
    out = (json.dumps(report, sort_keys=True) + '\n').encode('ascii')
    return receipts.Capture(BINDING, phase, True, 0, out, b'')


BUILD = capture('build')
AUDIT = capture('audit')


class ReceiptTests(unittest.TestCase):
    def reject(self, reason, build=BUILD, audit=AUDIT, expected=BINDING):
        with self.assertRaises(ValueError) as error:
            receipts.compare(expected, build, audit)
        self.assertEqual(str(error.exception), reason)

    def test_inclusive_limits(self):
        for values in [dict(files=7, directories=3, bytes=57_166_479),
                       dict(files=49_997, directories=3, bytes=512 * 1024**2)]:
            self.assertEqual(receipts.compare(BINDING, capture('build', **values),
                                              capture('audit', **values)), DIGEST)

    def test_matching_but_stale_captures(self):
        for key in ('revision', 'run', 'snapshots'):
            stale = BINDING._replace(**{key: '4' * 64})
            self.reject('build: binding', BUILD._replace(binding=stale), AUDIT._replace(binding=stale))
            self.reject('audit: binding', audit=AUDIT._replace(binding=stale))
            self.reject('expected binding', expected=BINDING._replace(**{key: ''}))

    def test_phase_is_bound_twice(self):
        self.reject('build: binding', AUDIT, BUILD)
        self.reject('audit: binding', audit=BUILD)
        self.reject('audit: identity', audit=AUDIT._replace(stdout=BUILD.stdout))
        self.reject('build: identity', capture('build', kind='Q1-tree-v2'))

    def test_capture_precedes_decoding(self):
        self.reject('build: capture', BUILD._replace(complete=False), AUDIT._replace(exit_code=1))
        self.reject('audit: capture', audit=AUDIT._replace(stderr=None))
        for code in (False, -9, 1):
            self.reject('audit: exit', audit=AUDIT._replace(exit_code=code, stdout=b'', stderr=b'error'))
        room = 1024**2 - len(BUILD.stdout)
        self.reject('build: stderr', BUILD._replace(stderr=b'x' * room))
        self.reject('build: output overflow', BUILD._replace(stderr=b'x' * (room + 1), exit_code=1))

    def test_one_exact_frame(self):
        out = BUILD.stdout
        for reason, data in [('JSON', b''), ('JSON', out[:-2]), ('JSON', out + b'{}'),
                             ('frame', b'\xff'), ('frame', b'[' * 513), ('fields', b'[]'),
                             ('encoding', out[:-1]), ('encoding', out + b'\n'),
                             ('encoding', b'{"files": 1, ' + out[1:]),
                             ('encoding', out.replace(b'"pins"', b'"p\\u0069ns"')),
                             ('fields', out.replace(b'"files"', b'"file"'))]:
            with self.subTest(reason=reason, prefix=data[:16]):
                self.reject('build: ' + reason, BUILD._replace(stdout=data))
        self.reject('audit: fields', audit=capture('audit', extra=0))

    def test_matching_wrong_locks(self):
        for key in PINS:
            pins = {**PINS, key: '0' * 64}
            self.reject('build: pins', capture('build', pins=pins), capture('audit', pins=pins))
        self.reject('audit: pins', audit=capture('audit', pins={**PINS, 'other': DIGEST}))

    def test_impossible_summaries_even_when_both_agree(self):
        for reason, change in [('counts', dict(files=True)), ('counts', dict(bytes=1e8)),
                               ('counts', dict(directories='50')), ('paths', dict(files=6)),
                               ('paths', dict(directories=2)), ('paths', dict(files=49_951)),
                               ('bytes', dict(bytes=57_166_478)), ('bytes', dict(bytes=536_870_913)),
                               ('bytes', dict(files=7, bytes=57_166_480)),
                               ('bytes', dict(files=8, bytes=57_166_480 + 64 * 1024**2)),
                               ('digest', dict(treeSha256=DIGEST.upper())),
                               ('digest', dict(treeSha256=DIGEST[:-1]))]:
            with self.subTest(change=change):
                self.reject('build: ' + reason, capture('build', **change), capture('audit', **change))

    def test_every_summary_field_must_match(self):
        for key, value in dict(files=999, directories=51, bytes=100_000_001, treeSha256='f' * 64).items():
            self.reject('mismatch: ' + key, audit=capture('audit', **{key: value}))


if __name__ == '__main__':
    unittest.main()
