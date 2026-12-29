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


class HandoffTests(unittest.TestCase):
    def setUp(self):
        # Compute the expected binding without using the observer's encoder.
        inputs, tree = b'i' * 32, b't' * 32
        pair = hashlib.sha256(b'Q1-handoff-v1' + bytes(1) + inputs + tree).hexdigest()
        self.expected = BINDING._replace(snapshots=pair)
        self.group = 'a' * 64
        build = BUILD._replace(binding=self.expected)
        audit = AUDIT._replace(binding=self.expected)

        def point(i, name, tasks, handles, fenced, readonly, report=None):
            return receipts.HandoffPoint(i, name, self.expected, inputs.hex(), tree.hex(),
                                         self.group, tasks, fenced, handles, 0 if readonly else 1,
                                         True, readonly, report)

        self.trace = (
            point(0, 'build-start', 1, 0, False, False),
            point(1, 'build-exit', 2, 1, False, False, build),
            point(2, 'retired', 0, 0, True, False),
            point(3, 'sealed', 0, 0, True, True),
            point(4, 'audit-start', 0, 0, True, True),
            point(5, 'audit-exit', 0, 0, True, True, audit),
        )

    def reject(self, trace, reason):
        with self.assertRaises(ValueError) as error:
            receipts.verify_handoff(self.expected, self.group, trace)
        self.assertEqual(str(error.exception), reason)

    def change(self, i, reason, **fields):
        with self.subTest(stage=self.trace[i].stage, fields=fields):
            point = self.trace[i]._replace(**fields)
            self.reject(self.trace[:i] + (point,) + self.trace[i+1:], reason)

    def test_descendants_gone_before_seal(self):
        self.assertEqual(receipts.verify_handoff(self.expected, self.group, self.trace), DIGEST)

    def test_no_skipped_reordered_or_extra_barriers(self):
        t = self.trace
        self.reject(t[:2] + t[3:], 'incomplete handoff')
        self.reject(t + (t[-1],), 'incomplete handoff')
        self.reject(t[:2] + (t[3], t[2]) + t[4:], 'retired: order')
        self.change(3, 'sealed: order', stage='audit-start')
        self.change(4, 'audit-start: order', sequence=5)
        self.change(0, 'build-start: order', sequence=False)

    def test_matching_receipts_cannot_hide_snapshot_substitution(self):
        for i, point in enumerate(self.trace):
            self.change(i, point.stage + ': snapshot', inputs='b' * 64)
            self.change(i, point.stage + ': snapshot', tree='c' * 64)
            self.change(i, point.stage + ': writable inputs', inputs_readonly=False)
            self.change(i, point.stage + ': binding', binding=BINDING)
            self.change(i, point.stage + ': binding', writer_group='d' * 64)
        self.change(3, 'snapshot identities', tree=self.trace[3].inputs)
        self.change(4, 'snapshot identities', inputs='')
        self.change(5, 'audit-exit: snapshot', inputs=self.trace[5].tree, tree=self.trace[5].inputs)

    def test_empty_group_alone_is_not_retirement(self):
        self.change(0, 'build-start: missing writer', writer_tasks=0)
        for i in range(2, 6):
            stage = self.trace[i].stage
            self.change(i, stage + ': writer group', writer_fenced=False)
            self.change(i, stage + ': writer group', writer_tasks=1)
            self.change(i, stage + ': retained writer', writable_handles=1)
        self.change(2, 'retired: counters', writer_tasks=False)
        self.change(2, 'retired: counters', writable_handles=-1)
        self.change(3, 'sealed: counters', writable_views=0.0)

    def test_readonly_mount_does_not_exclude_writable_aliases(self):
        self.change(1, 'build-exit: tree mounts', writable_views=2)
        self.change(2, 'retired: tree mounts', tree_readonly=True, writable_views=0)
        for i in range(3, 6):
            stage = self.trace[i].stage
            self.change(i, stage + ': tree mounts', tree_readonly=False)
            self.change(i, stage + ': tree mounts', writable_views=1)

    def test_exit_reports_still_must_agree(self):
        self.change(1, 'build-exit: missing capture', capture=None)
        self.change(3, 'sealed: unexpected capture', capture=BUILD)
        self.change(5, 'audit: binding', capture=AUDIT)
        self.change(1, 'build: exit', capture=self.trace[1].capture._replace(exit_code=1))
        different = capture('audit', treeSha256='e' * 64)._replace(binding=self.expected)
        self.change(5, 'mismatch: treeSha256', capture=different)


    def stream(self, changes=()):
        events = []
        for point in self.trace:
            if point.stage == 'build-exit':
                point = point._replace(writer_tasks=0, writable_handles=0)
            events.append(point)
            for stage, fields in changes:
                if stage == point.stage:
                    events.append(point._replace(stage='change', capture=None, **fields))
        events.append(self.trace[-1]._replace(stage='closed', capture=None))
        return tuple(p._replace(sequence=i) for i, p in enumerate(events))

    def monitor(self, events):
        return receipts.monitor_handoff(self.expected, self.group, events)

    def stop_at(self, prefix, reason):
        def guarded():
            yield from prefix
            self.fail('observer advanced after the first fault')
        with self.assertRaises(ValueError) as error:
            self.monitor(guarded())
        self.assertEqual(str(error.exception), reason)

    def test_stream_accepts_changes_and_waits_for_close(self):
        events = self.stream([('build-start', dict(writer_tasks=3, writable_handles=2)),
                              ('build-exit', {}), ('retired', {}), ('sealed', {}),
                              ('audit-start', {}), ('audit-exit', {})])
        self.assertEqual(self.monitor(iter(events)), DIGEST)
        for n in range(len(events)):
            with self.assertRaisesRegex(ValueError, '^incomplete stream$'):
                self.monitor(events[:n])
        self.stop_at(events + (events[-1],), 'event after close')

    def test_transient_violations_before_restoration(self):
        for phase, fields, reason in [
                ('build-start', dict(writable_views=2), 'tree mounts'),
                ('build-exit', dict(writer_tasks=1), 'surviving writer'),
                ('retired', dict(writable_handles=1), 'retained writer'),
                ('sealed', dict(tree='f' * 64), 'snapshot'),
                ('audit-start', dict(inputs_readonly=False), 'writable inputs'),
                ('audit-exit', dict(writable_views=1), 'tree mounts')]:
            with self.subTest(phase=phase):
                events = self.stream([(phase, fields)])
                index = next(i for i, p in enumerate(events) if p.stage == 'change')
                self.stop_at(events[:index+1], 'change: ' + reason)
                # The same six barriers alone cannot distinguish this stream.
                barriers = [p for p in events if p.stage not in ('change', 'closed')]
                clean = tuple(p._replace(sequence=i) for i, p in enumerate(barriers))
                self.assertEqual(receipts.verify_handoff(self.expected, self.group, clean), DIGEST)

    def test_survivor_at_exit_is_not_repaired_by_later_cleanup(self):
        clean = self.stream()
        for tasks, handles in [(1, 0), (0, 1)]:
            with self.subTest(tasks=tasks, handles=handles):
                exit_point = clean[1]._replace(writer_tasks=tasks, writable_handles=handles)
                prefix = (clean[0], exit_point)
                self.stop_at(prefix, 'build-exit: surviving writer')
                # Include retirement, successful audit and a sealed close.
                with self.assertRaisesRegex(ValueError, '^build-exit: surviving writer$'):
                    self.monitor(prefix + clean[2:])

    def test_observer_failure_before_eof(self):
        def interrupted(prefix):
            yield from prefix
            raise RuntimeError('observer disconnected')

        events = self.stream()
        for prefix in (events[:3], events):
            with self.assertRaisesRegex(RuntimeError, '^observer disconnected$'):
                self.monitor(interrupted(prefix))

    def test_dropped_or_replayed_events_and_barriers(self):
        s = self.stream()
        self.stop_at(s[:2] + (s[3],), 'event sequence')
        self.stop_at(s[:2] + (s[1],), 'event sequence')
        self.stop_at(s[:2] + (s[2]._replace(stage='lost'),), 'observer loss')
        self.stop_at(s[:2] + (s[2]._replace(stage='sealed'),), 'expected retired')
        self.stop_at((s[0]._replace(stage='change'),), 'expected build-start')
        self.stop_at(s[:-1] + (s[-1]._replace(tree_readonly=False),), 'closed: tree mounts')

    def test_stream_checks_each_report_before_advancing(self):
        s = self.stream()
        self.stop_at(s[:1] + (s[1]._replace(capture=s[1].capture._replace(exit_code=1)),),
                     'build: exit')
        bad = capture('audit', bytes=100_000_001)._replace(binding=self.expected)
        self.stop_at(s[:5] + (s[5]._replace(capture=bad),), 'mismatch: bytes')

    def test_stream_inclusive_event_limit(self):
        s = self.stream([('sealed', {})] * (4096 - 7))
        self.assertEqual(self.monitor(iter(s)), DIGEST)
        self.stop_at(self.stream([('sealed', {})] * (4097 - 7)), 'event limit')


if __name__ == '__main__':
    unittest.main()
