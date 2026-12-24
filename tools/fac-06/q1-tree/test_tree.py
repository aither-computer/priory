"""Self-authored inert fixtures only. Never pass a downloaded wheel to these tests."""

import hashlib
import importlib.util
import json
import os
import stat
import tempfile
import unittest
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('q1tree', HERE / 'tree.py')
tree = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tree)


def identity(data):
    return len(data), hashlib.sha256(data).hexdigest()


class TreeTests(unittest.TestCase):
    def setUp(self):
        private = tempfile.TemporaryDirectory()
        self.addCleanup(private.cleanup)
        parent = Path(private.name)
        self.out = parent / 'out'
        self.src = parent / 'src'
        self.out.mkdir(0o700)
        self.src.mkdir(0o700)
        self.wheels = {}
        self.native = {'a/payload.txt': identity(b'plain')}
        self.archive('a.zip', [('a/', b''), ('a/payload.txt', b'plain')])
        self.archive('z.zip', [('a/license.txt', b'notice'), ('empty/', b'')])

    def archive(self, name, entries):
        path = self.src / name
        with ZipFile(path, 'w', compression=ZIP_DEFLATED) as archive:
            for key, value in entries:
                archive.writestr(key, value)
        self.wheels[name] = identity(path.read_bytes())

    def phase(self, mode='build'):
        return tree.run(mode, self.src, self.out, self.wheels, self.native)

    def test_real_metadata_only(self):
        wheels, native = tree.plan(HERE.parent)
        self.assertEqual({name.split('-')[0] for name in wheels},
                         {'scikit_learn', 'numpy', 'scipy', 'narwhals', 'threadpoolctl', 'cloudpickle', 'joblib'})
        self.assertTrue(all(n.endswith('.whl') for n in wheels))
        self.assertEqual(len(native), 7)

    def test_lock_drift(self):
        (self.src / 'artifacts.tsv').write_bytes(b'wrong')
        with self.assertRaisesRegex(ValueError, '^lock: artifacts$'):
            tree.plan(self.src)

    def test_round_trip_and_independent_manifest(self):
        files = [['a/license.txt', *identity(b'notice')], ['a/payload.txt', *identity(b'plain')]]
        expected = json.dumps([['a', 'empty'], files], separators=(',', ':')).encode()
        result = {'files': 2, 'directories': 2, 'bytes': 11, 'treeSha256': identity(expected)[1]}
        self.assertEqual(self.phase(), result)
        self.assertEqual(self.phase('audit'), result)
        self.assertEqual((self.out / 'a/license.txt').read_bytes(), b'notice')
        self.assertEqual(stat.S_IMODE((self.out / 'a').stat().st_mode), 0o500)
        self.assertEqual(stat.S_IMODE((self.out / 'a/payload.txt').stat().st_mode), 0o400)

    def test_exact_manifest_bytes(self):
        # Whole strings sort 'a-' before 'a/b', but components put 'a' before 'a-'.
        self.archive('a.zip', [('a-/note.txt', b''), ('a/b/"note.txt', b'')])
        self.archive('z.zip', [])
        self.native = {}
        empty = b'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
        # Exactly one backslash byte (0x5c) precedes the quote inside the name.
        manifest = (b'[["a","a-","a/b"],[["a/b/\x5c"note.txt",0,"' + empty
                    + b'"],["a-/note.txt",0,"' + empty + b'"]]]')
        self.assertEqual(len(manifest), 193)
        self.assertEqual(manifest.count(b'\x5c'), 1)
        for mode in ('build', 'audit'):
            self.assertEqual(self.phase(mode)['treeSha256'], identity(manifest)[1])

    def test_verify_last_digest_before_parsing_first_zip(self):
        first = self.src / 'a.zip'
        first.write_bytes(b'not a ZIP')
        self.wheels['a.zip'] = identity(first.read_bytes())
        last = self.src / 'z.zip'
        last.write_bytes(b'X' * last.stat().st_size)
        with self.assertRaisesRegex(ValueError, '^wheel digest: z.zip$'):
            self.phase()
        self.assertEqual(list(self.out.iterdir()), [])

    def test_no_destination_reuse(self):
        (self.out / 'old').touch()
        with self.assertRaisesRegex(ValueError, '^fresh destination$'):
            self.phase()

    def test_source_link(self):
        os.link(self.src / 'a.zip', self.src.parent / 'alias')
        with self.assertRaisesRegex(ValueError, '^not a single file: a.zip$'):
            self.phase()

    def test_extra_archive(self):
        (self.src / 'source.tar').touch()
        with self.assertRaisesRegex(ValueError, '^wheel membership$'):
            self.phase()

    def test_missing_archive(self):
        (self.src / 'z.zip').unlink()
        with self.assertRaisesRegex(ValueError, '^wheel membership$'):
            self.phase()

    def test_malformed_paths(self):
        for name in ['../escape', '/absolute', 'a/./b', 'a//b', 'a/../b']:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, '^unsafe component$'):
                self.archive('a.zip', [(name, b'')])
                self.phase()
        self.assertFalse((self.src.parent / 'escape').exists())

    def test_unsupported_installation(self):
        for name in ['x.data/scripts/a', 'site.pth', 'a.pyc', 'x.egg-link']:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, '^unsupported layout$'):
                self.archive('a.zip', [(name, b'')])
                self.phase()

    def test_special_zip_member(self):
        entry = ZipInfo('special')
        entry.external_attr = (stat.S_IFLNK | 0o777) << 16
        self.archive('a.zip', [(entry, b'elsewhere')])
        with self.assertRaisesRegex(ValueError, '^special member$'):
            self.phase()

    def test_different_archive_same_member(self):
        self.archive('z.zip', [('a/payload.txt', b'changed')])
        with self.assertRaisesRegex(ValueError, '^duplicate: a/payload.txt$'):
            self.phase()
        self.assertEqual((self.out / 'a/payload.txt').read_bytes(), b'plain')

    def test_implicit_directory_cannot_become_file(self):
        self.archive('a.zip', [('x/y', b''), ('x', b'')])
        with self.assertRaisesRegex(ValueError, '^path collision: x$'):
            self.phase()

    def test_file_cannot_become_directory(self):
        self.archive('a.zip', [('x', b''), ('x/y', b'')])
        with self.assertRaisesRegex(ValueError, '^path collision: x/y$'):
            self.phase()

    def test_entry_limit_includes_implicit_directories(self):
        self.addCleanup(setattr, tree, 'MAX_FILES', tree.MAX_FILES)
        self.archive('a.zip', [('a/payload.txt', b'plain')])
        self.archive('z.zip', [])
        tree.MAX_FILES = 1
        with self.assertRaisesRegex(ValueError, '^overlay limit$'):
            self.phase()
        self.assertEqual(list(self.out.iterdir()), [])
        tree.MAX_FILES = 2
        result = self.phase()
        self.assertEqual((result['files'], result['directories']), (1, 1))

    def test_combined_size_limit(self):
        self.addCleanup(setattr, tree, 'MAX_BYTES', tree.MAX_BYTES)
        tree.MAX_BYTES = 10
        with self.assertRaisesRegex(ValueError, '^overlay limit$'):
            self.phase()

    def test_unlisted_versioned_library(self):
        self.archive('z.zip', [('extra/libunexpected.so.1.0', b'plain')])
        with self.assertRaisesRegex(ValueError, r'^unlisted bundled library: extra/libunexpected\.so\.1\.0$'):
            self.phase()
        self.assertFalse((self.out / 'extra').exists())

    def test_unlisted_library_during_audit(self):
        self.archive('z.zip', [('extra/liblisted.so', b'plain')])
        self.native['extra/liblisted.so'] = identity(b'plain')
        self.phase()
        del self.native['extra/liblisted.so']
        with self.assertRaisesRegex(ValueError, r'^unlisted bundled library: extra/liblisted\.so$'):
            self.phase('audit')

    def test_cpython_extension_is_bound_by_wheel_not_library_inventory(self):
        self.archive('z.zip', [('libexample.cpython-312-x86_64-linux-gnu.so', b'inert')])
        result = self.phase()
        self.assertEqual(result['files'], 2)
        self.assertEqual(result, self.phase('audit'))

    def test_cpython_marker_in_parent_does_not_exempt_library(self):
        self.archive('z.zip', [('pkg.cpython-312/libexample.so', b'inert')])
        with self.assertRaisesRegex(ValueError, r'^unlisted bundled library: pkg\.cpython-312/libexample\.so$'):
            self.phase()

    def test_only_exact_target_suffix_exempts_library(self):
        for name in ['liba.cpython-decoy.so', 'liba.cpython-311-x86_64-linux-gnu.so',
                     'liba.cpython-312-x86_64-linux-gnu.so.1']:
            with self.subTest(name=name):
                self.archive('z.zip', [(name, b'inert')])
                with self.assertRaises(ValueError) as failure:
                    self.phase('audit')
                self.assertEqual(str(failure.exception), f'unlisted bundled library: {name}')

    def test_wrong_bundled_digest(self):
        self.native['a/payload.txt'] = identity(b'other')
        with self.assertRaisesRegex(ValueError, '^bundled: a/payload.txt$'):
            self.phase()

    def test_detect_same_size_mutation(self):
        self.phase()
        target = self.out / 'a/payload.txt'
        target.chmod(0o600)
        target.write_bytes(b'other')
        target.chmod(0o400)
        with self.assertRaisesRegex(ValueError, '^installed digest: a/payload.txt$'):
            self.phase('audit')

    def test_detect_missing_empty_directory(self):
        self.phase()
        self.out.chmod(0o700)
        (self.out / 'empty').rmdir()
        self.out.chmod(0o500)
        with self.assertRaisesRegex(ValueError, '^incomplete tree$'):
            self.phase('audit')

    def test_detect_writable_tree(self):
        self.phase()
        (self.out / 'a').chmod(0o700)
        with self.assertRaisesRegex(ValueError, '^directory: a$'):
            self.phase('audit')

    def test_detect_output_hardlink(self):
        self.phase()
        os.link(self.out / 'a/license.txt', self.out.parent / 'alias')
        with self.assertRaisesRegex(ValueError, '^not a single file: license.txt$'):
            self.phase('audit')

    def test_detect_output_symlink(self):
        self.phase()
        self.out.chmod(0o700)
        (self.out / 'empty').rmdir()
        (self.out / 'empty').symlink_to(self.src)
        self.out.chmod(0o500)
        with self.assertRaisesRegex(ValueError, '^directory: empty$'):
            self.phase('audit')

    def test_detect_unexpected_file(self):
        self.phase()
        self.out.chmod(0o700)
        (self.out / 'surprise').touch()
        self.out.chmod(0o500)
        with self.assertRaisesRegex(ValueError, '^extra: surprise$'):
            self.phase('audit')


if __name__ == '__main__':
    unittest.main()
