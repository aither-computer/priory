"""Native file vetoes on an otherwise clean synthetic B4 stream."""

import hashlib
import os
import sys
import tempfile
import unittest
from pathlib import Path

from test_receipts import AUDIT, BINDING, BUILD, DIGEST, receipts


@unittest.skipUnless(sys.platform in ('darwin', 'linux'), 'requires kqueue or inotify')
class VnodeTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory(dir=os.environ['TMPDIR'])))
        self.src = root / 'input'
        self.dst = root / 'output'
        self.src.write_bytes(b'input')
        self.dst.write_bytes(b'tree')
        self.inputs = self.enterContext(self.src.open('rb'))
        self.tree = self.enterContext(self.dst.open('rb'))
        self.group = 'a' * 64
        run = os.urandom(32)

        def identity(path):
            info = path.stat()
            key = f'{info.st_dev}:{info.st_ino}'.encode('ascii')
            return hashlib.sha256(b'Q1-vnode-v1\x00' + run + key).hexdigest()

        inputs, tree = identity(self.src), identity(self.dst)
        self.binding = BINDING._replace(run=run.hex(), snapshots=receipts.snapshot_id(inputs, tree))
        stages = ('build-start', 'build-exit', 'retired', 'sealed', 'audit-start',
                  'audit-exit', 'closed')
        captures = {1: BUILD._replace(binding=self.binding), 5: AUDIT._replace(binding=self.binding)}
        self.events = tuple(receipts.HandoffPoint(
            i, stage, self.binding, inputs, tree, self.group, int(i == 0), i >= 2,
            0, int(i < 3), True, i >= 3, captures.get(i)) for i, stage in enumerate(stages))

    def monitor(self, events):
        return receipts.monitor_vnodes(self.binding, self.group, events,
                                       inputs_fd=self.inputs.fileno(), tree_fd=self.tree.fileno())

    def test_legitimate_build_and_read_only_audit(self):
        def produce():
            yield self.events[0]
            self.dst.write_bytes(b'new tree')
            yield from self.events[1:5]
            self.assertEqual(self.src.read_bytes(), b'input')
            self.assertEqual(self.dst.read_bytes(), b'new tree')
            yield from self.events[5:]

        self.assertEqual(self.monitor(produce()), DIGEST)
        self.assertEqual(self.tree.read(), b'new tree')
        self.assertEqual(self.inputs.read(), b'input')

    def test_write_then_restore_between_clean_observations(self):
        def produce(path, index):
            yield from self.events[:index]
            original = path.read_bytes()
            with path.open('r+b', buffering=0) as other:
                other.write(b'X')
                other.seek(0)
                other.write(original[:1])
            self.assertEqual(path.read_bytes(), original)
            if index < len(self.events):
                yield self.events[index]
                self.fail('pulled past a pending vnode notification')

        # Before the first barrier, during build, at retirement, during audit,
        # and while producing EOF after the final closed record.
        for role, path, index in [('inputs', self.src, 0), ('inputs', self.src, 1),
                                  ('tree', self.dst, 2), ('tree', self.dst, 5),
                                  ('tree', self.dst, 7)]:
            with self.subTest(role=role, index=index):
                with self.assertRaisesRegex(ValueError, f'^{role}: vnode invalidated'):
                    self.monitor(produce(path, index))

    def test_output_write_via_descriptor_retained_across_build_exit(self):
        def produce():
            with self.dst.open('r+b', buffering=0) as held:
                yield from self.events[:2]
                os.pwrite(held.fileno(), b'X', 0)
                os.pwrite(held.fileno(), b't', 0)
                self.assertEqual(self.dst.read_bytes(), b'tree')
                yield from self.events[2:]

        with self.assertRaisesRegex(ValueError, '^tree: vnode invalidated'):
            self.monitor(produce())

    def test_rename_and_restore_during_writable_build(self):
        def produce():
            yield self.events[0]
            moved = self.dst.rename(self.dst.with_name('moved'))
            moved.rename(self.dst)
            yield from self.events[1:]

        with self.assertRaisesRegex(ValueError, '^tree: vnode invalidated'):
            self.monitor(produce())

    if sys.platform == 'linux':
        def test_writable_close_without_writing_after_build_exit(self):
            def produce():
                with self.dst.open('r+b'):
                    yield from self.events[:2]
                self.assertEqual(self.dst.read_bytes(), b'tree')
                yield from self.events[2:]

            with self.assertRaisesRegex(ValueError, '^tree: vnode invalidated'):
                self.monitor(produce())

    def test_transient_hard_link_during_writable_build(self):
        def produce():
            yield self.events[0]
            alias = self.dst.with_name('alias')
            os.link(self.dst, alias)
            alias.unlink()
            self.assertEqual(self.dst.stat().st_nlink, 1)
            yield from self.events[1:]

        with self.assertRaisesRegex(ValueError, '^tree: vnode invalidated'):
            self.monitor(produce())

    def test_unlinked_input_still_readable_through_pinned_handle(self):
        def produce():
            yield from self.events[:5]
            self.src.unlink()
            self.assertEqual(self.inputs.read(), b'input')
            yield from self.events[5:]

        with self.assertRaisesRegex(ValueError, '^inputs: vnode invalidated'):
            self.monitor(produce())

    def test_preserve_identity_watch_after_build_exit(self):
        def produce():
            yield from self.events[:2]
            self.dst.rename(self.dst.with_name('moved')).rename(self.dst)
            yield from self.events[2:]

        with self.assertRaisesRegex(ValueError, '^tree: vnode invalidated'):
            self.monitor(produce())

    def test_wrong_object_is_rejected_before_observation(self):
        def unexpected():
            self.fail('advanced before validating the reserved handles')
            yield from self.events

        decoy = self.src.with_name('decoy')
        decoy.write_bytes(self.src.read_bytes())
        with decoy.open('rb') as other:
            with self.assertRaisesRegex(ValueError, '^vnode reservation$'):
                receipts.monitor_vnodes(self.binding, self.group, unexpected(),
                                        inputs_fd=other.fileno(), tree_fd=self.tree.fileno())
        with self.assertRaisesRegex(ValueError, '^snapshot identities$'):
            receipts.monitor_vnodes(self.binding, self.group, unexpected(),
                                    inputs_fd=self.inputs.fileno(), tree_fd=self.inputs.fileno())

    def test_quiet_files_cannot_excuse_loss_or_observer_failure(self):
        with self.assertRaisesRegex(ValueError, '^event sequence$'):
            self.monitor(self.events[:1] + self.events[2:])

        def interrupted():
            yield from self.events
            raise RuntimeError('disconnected')

        with self.assertRaisesRegex(RuntimeError, '^disconnected$'):
            self.monitor(interrupted())
