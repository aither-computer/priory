"""Compare bounded Q1-tree-v1 captures without importing or running the guest."""

import hashlib
import json
import os
import re
import select
import stat
import sys
from collections.abc import Iterable
from contextlib import ExitStack, closing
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
    return _agree(_read(expected, 'build', build), _read(expected, 'audit', audit))


def _agree(first, second):
    for key in SUMMARY:
        if first[key] != second[key]:
            raise ValueError(f'mismatch: {key}')
    return first['treeSha256']


class HandoffPoint(NamedTuple):
    sequence: int
    stage: str
    binding: Binding
    inputs: str
    tree: str
    writer_group: str
    writer_tasks: int
    writer_fenced: bool
    writable_handles: int
    writable_views: int
    inputs_readonly: bool
    tree_readonly: bool
    capture: Capture | None = None


def snapshot_id(inputs: str, tree: str) -> str:
    """Bind two independently measured, fixed-width object identities in role order."""
    if not _hex(inputs) or not _hex(tree) or inputs == tree:
        raise ValueError('snapshot identities')
    return hashlib.sha256(b'Q1-handoff-v1\x00' + bytes.fromhex(inputs + tree)).hexdigest()


# The writer may still have descendants after its main process exits. Require
# a separate retirement barrier before changing the mount or starting audit.
_STAGES = ('build-start', 'build-exit', 'retired', 'sealed', 'audit-start', 'audit-exit')


def _reservation(expected, writer_group):
    if type(expected) is not Binding or not all(map(_hex, expected)):
        raise ValueError('expected binding')
    if not _hex(writer_group):
        raise ValueError('expected writer group')


def _observation(expected, writer_group, point, phase):
    stage = point.stage
    if (type(point.binding) is not Binding or point.binding != expected
            or point.writer_group != writer_group):
        raise ValueError(f'{stage}: binding')
    if snapshot_id(point.inputs, point.tree) != expected.snapshots:
        raise ValueError(f'{stage}: snapshot')
    if point.inputs_readonly is not True:
        raise ValueError(f'{stage}: writable inputs')
    counts = point.writer_tasks, point.writable_handles, point.writable_views
    if not all(type(n) is int and n >= 0 for n in counts):
        raise ValueError(f'{stage}: counters')
    if stage == 'build-start' and not point.writer_tasks:
        raise ValueError('build-start: missing writer')
    retired = phase not in ('build-start', 'build-exit')
    if point.writer_fenced is not retired or (retired and point.writer_tasks):
        raise ValueError(f'{stage}: writer group')
    if retired and point.writable_handles:
        raise ValueError(f'{stage}: retained writer')
    sealed = phase in ('sealed', 'audit-start', 'audit-exit')
    if point.tree_readonly is not sealed or point.writable_views != (0 if sealed else 1):
        raise ValueError(f'{stage}: tree mounts')
    if stage in ('build-exit', 'audit-exit'):
        if type(point.capture) is not Capture:
            raise ValueError(f'{stage}: missing capture')
    elif point.capture is not None:
        raise ValueError(f'{stage}: unexpected capture')


def verify_handoff(expected: Binding, writer_group: str,
                   points: tuple[HandoffPoint, ...]) -> str:
    """Validate a closed observer trace, then compare its two guest receipts."""
    _reservation(expected, writer_group)
    if type(points) is not tuple or len(points) != len(_STAGES):
        raise ValueError('incomplete handoff')
    for index, (stage, point) in enumerate(zip(_STAGES, points)):
        if (type(point) is not HandoffPoint or type(point.sequence) is not int
                or point.sequence != index or point.stage != stage):
            raise ValueError(f'{stage}: order')
        _observation(expected, writer_group, point, stage)
    return compare(expected, points[1].capture, points[-1].capture)


def monitor_handoff(expected: Binding, writer_group: str,
                    events: Iterable[HandoffPoint]) -> str:
    """Consume a loss-reporting observer stream. Never read past a failed event."""
    _reservation(expected, writer_group)
    boundary = 0
    phase = None
    closed = False
    for index, point in enumerate(events):
        if closed:
            raise ValueError('event after close')
        if index >= 4096:
            raise ValueError('event limit')
        if (type(point) is not HandoffPoint or type(point.sequence) is not int
                or point.sequence != index):
            raise ValueError('event sequence')
        stage = point.stage
        if stage == 'lost':
            raise ValueError('observer loss')
        if stage != 'change':
            required = _STAGES[boundary] if boundary < len(_STAGES) else 'closed'
            if stage != required:
                raise ValueError(f'expected {required}')
            if stage == 'closed':
                closed = True
            else:
                phase = stage
                boundary += 1
        elif phase is None:
            raise ValueError('expected build-start')

        _observation(expected, writer_group, point, phase)
        # B3 can describe cleanup after a descendant outlives the builder.
        # The online policy stops instead of advancing such a build to audit.
        if phase == 'build-exit' and (point.writer_tasks or point.writable_handles):
            raise ValueError(f'{stage}: surviving writer')
        if stage == 'build-exit':
            build = _read(expected, 'build', point.capture)
        elif stage == 'audit-exit':
            digest = _agree(build, _read(expected, 'audit', point.capture))
    if not closed:
        raise ValueError('incomplete stream')
    return digest


def vnode_id(run: str, fd: int) -> str:
    """Run-local identity, valid only while the reserved file stays pinned."""
    if not _hex(run):
        raise ValueError('expected run')
    info = os.fstat(fd)
    if not stat.S_ISREG(info.st_mode):
        raise ValueError('expected regular file')
    key = f'{info.st_dev}:{info.st_ino}'.encode('ascii')
    return hashlib.sha256(b'Q1-vnode-v1\x00' + bytes.fromhex(run) + key).hexdigest()


def _watch_kqueue(stack, inputs, tree):
    queue = stack.enter_context(closing(select.kqueue()))
    identity = (select.KQ_NOTE_DELETE | select.KQ_NOTE_RENAME |
                select.KQ_NOTE_LINK | select.KQ_NOTE_REVOKE)
    frozen = identity | select.KQ_NOTE_WRITE | select.KQ_NOTE_EXTEND | select.KQ_NOTE_ATTRIB

    def watch(fd, notes):
        return select.kevent(fd, filter=select.KQ_FILTER_VNODE,
                             flags=select.KQ_EV_ADD, fflags=notes)

    def poll(changes=None):
        pending = queue.control(changes, 1, 0)
        if pending:
            event = pending[0]
            if event.flags & select.KQ_EV_ERROR:
                raise OSError(event.data, 'vnode registration')
            role = 'inputs' if event.ident == inputs else 'tree'
            raise ValueError(f'{role}: vnode invalidated (flags={event.fflags:#x})')

    poll([watch(inputs, frozen), watch(tree, identity)])
    return poll, lambda: poll([watch(tree, frozen)])


def _watch_inotify(stack, inputs, tree):
    import ctypes
    import struct

    # linux/inotify.h. Link-count changes on a pinned inode arrive as
    # IN_ATTRIB; IN_DELETE_SELF alone can wait for the last close.
    identity = 0x0004 | 0x0400 | 0x0800  # IN_ATTRIB | IN_DELETE_SELF | IN_MOVE_SELF
    writes = 0x0002 | 0x0008  # IN_MODIFY | IN_CLOSE_WRITE
    mask_add = 0x20000000  # IN_MASK_ADD
    header = struct.Struct('=iIII')
    libc = ctypes.CDLL(None, use_errno=True)
    init = libc.inotify_init1
    init.argtypes = [ctypes.c_int]
    add = libc.inotify_add_watch
    add.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_uint32]

    def checked(result):
        if result < 0:
            code = ctypes.get_errno()
            raise OSError(code, os.strerror(code))
        return result

    queue = checked(init(os.O_NONBLOCK | os.O_CLOEXEC))
    stack.callback(os.close, queue)

    def watch(fd, mask):
        # Follow the procfs link to the pinned file, never reopen a supplied path.
        return checked(add(queue, f'/proc/self/fd/{fd}'.encode('ascii'), mask))

    source = watch(inputs, identity | writes)
    output = watch(tree, identity)

    def poll():
        # Only file watches: no variable-length child name. Even an overflow
        # (wd = -1), unmount or lost watch invalidates the entire handoff.
        try:
            data = os.read(queue, header.size)
        except BlockingIOError:
            return
        wd, mask, _, _ = header.unpack(data)
        if wd not in (source, output):
            raise ValueError(f'inotify: observer loss (mask={mask:#x})')
        role = 'inputs' if wd == source else 'tree'
        raise ValueError(f'{role}: vnode invalidated (mask={mask:#x})')

    def freeze():
        if watch(tree, mask_add | writes) != output:
            raise ValueError('inotify: output watch changed')
        poll()

    return poll, freeze


def monitor_vnodes(expected: Binding, writer_group: str, events: Iterable[HandoffPoint],
                   *, inputs_fd: int, tree_fd: int) -> str:
    """Veto a B4 handoff on native notifications for two synthetic files."""
    if sys.platform == 'darwin':
        observe = _watch_kqueue
    elif sys.platform == 'linux':
        observe = _watch_inotify
    else:
        raise NotImplementedError('macOS or Linux file observer required')
    _reservation(expected, writer_group)
    with ExitStack() as stack:
        # Pin both files independently of the caller through the final poll.
        # ExitStack tears down the observer first, including on failure.
        inputs = os.dup(inputs_fd)
        stack.callback(os.close, inputs)
        tree = os.dup(tree_fd)
        stack.callback(os.close, tree)
        if snapshot_id(vnode_id(expected.run, inputs),
                       vnode_id(expected.run, tree)) != expected.snapshots:
            raise ValueError('vnode reservation')

        check, freeze = observe(stack, inputs, tree)

        def observed():
            for point in events:
                # Drain identity changes before modifying the registration.
                # Cover B4's receipt validation itself, not just later events.
                check()
                if type(point) is HandoffPoint and point.stage == 'build-exit':
                    freeze()
                yield point
                check()
            check()  # The source can change a file while reporting EOF.

        return monitor_handoff(expected, writer_group, observed())
