import assert from 'node:assert/strict';
import { chmodSync, linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { rehearse } from './controls.mjs';

const subject = '2b020267958434faddab8ddb93e5af3f47f6dc53880836ef64e309f0abb4626f';
const GiB = 2 ** 30;
const rows = name => readFileSync(new URL(`../${name}.tsv`, import.meta.url), 'utf8')
  .trimEnd().split('\n').slice(1).map(line => line.split('\t'));

// Build the witness separately from the checker, starting with explicit membership.
const packages = ['cloudpickle', 'joblib', 'narwhals', 'numpy', 'scikit-learn', 'scipy', 'threadpoolctl'];
function witness(t) {
  const dir = mkdtempSync(join(tmpdir(), 'input-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const origins = packages.map(name => {
    const matches = rows('artifacts').filter(([, kind, pkg]) => kind === 'wheel' && pkg === name);
    assert.equal(matches.length, 1);
    const [, , , version, , digest] = matches[0];
    writeFileSync(join(dir, `${name}.marker`), `synthetic/Q1 ${name} ${version} ${digest}\n`, { mode: 0o600 });
    return [name, version, `/synthetic/Q1/${name}.marker`];
  });
  const report = {
    subject, abi: 'cp312-x86_64-linux',
    interpreter: '/nix/store/p1wbfmn34mww6vad5wghzjbay5msflv1-python3-3.12.16/bin/python3',
    origins, runtime: rows('native').filter(([scope]) => scope !== 'resolver').map(([, path]) => path),
    native: rows('bundled').filter(([pkg]) => ['numpy', 'scipy', 'scikit-learn'].includes(pkg))
      .map(([, member, , digest]) => [`/synthetic/Q1/${member}`, digest]),
    cpuOnly: true, threads: 1, writers: 0, readOnly: true, networkAttempts: 0, cacheReads: 0,
  };
  const costs = { fetchMs: 800_000, stageMs: 399_999, peakScratch: 12 * GiB,
    peakMemory: 4 * GiB, transferBytes: 4 * GiB };
  const capture = { exit: 0, elapsedMs: 119_999, peakBytes: 4 * GiB, stderr: Buffer.alloc(0) };
  const run = () => rehearse(dir, costs, { stdout: Buffer.from(JSON.stringify(report)), ...capture });
  return { dir, marker: join(dir, 'numpy.marker'), report, costs, capture, run };
}

test('complete synthetic witness at inclusive byte limits and just below deadlines', t => {
  const { run } = witness(t);
  assert.deepEqual(run(), { kind: 'synthetic-only', subject, markers: 7 });
});

const faults = [
  ['missing: numpy.marker', ({ marker }) => rmSync(marker)],
  ['extra file', ({ dir }) => writeFileSync(join(dir, 'source.archive'), '')],
  ['content: numpy.marker', ({ marker }) => {
    const data = readFileSync(marker);
    data[0] ^= 1;
    writeFileSync(marker, data);
  }],
  ['size: numpy.marker', ({ marker }) => writeFileSync(marker, 'short')],
  ['linked or nonregular: numpy.marker', ({ marker }) => {
    rmSync(marker);
    symlinkSync('scipy.marker', marker);
  }, 'symlink'],
  ['linked or nonregular: numpy.marker', ({ marker }, t) => {
    const other = mkdtempSync(join(tmpdir(), 'other-'));
    t.after(() => rmSync(other, { recursive: true }));
    linkSync(marker, join(other, 'alias'));
  }, 'hard link'],
  ['file identity: numpy.marker', ({ marker }) => chmodSync(marker, 0o644)],
  ['observation: subject', ({ report }) => { report.subject = 'stale'; }],
  ['observation: abi', ({ report }) => { report.abi = 'cp312-aarch64-linux'; }],
  ['observation: interpreter', ({ report }) => { report.interpreter = '/usr/bin/python3'; }],
  ['observation: origins', ({ report }) => { report.origins[0][2] = '/host/foreign'; }],
  ['observation: runtime', ({ report }) => { report.runtime.push(rows('native').find(r => r[0] === 'resolver')[1]); }],
  ['observation: native', ({ report }) => { report.native[0][0] = '/host/blas.so'; }, 'host library'],
  ['observation: native', ({ report }) => { report.native[0][1] = '0'.repeat(64); }, 'library digest'],
  ['observation: networkAttempts', ({ report }) => { report.networkAttempts++; }],
  ['observation: cacheReads', ({ report }) => { report.cacheReads++; }],
  ['observation: writers', ({ report }) => { report.writers++; }],
  ['observation: readOnly', ({ report }) => { report.readOnly = false; }],
  ['observation: cpuOnly', ({ report }) => { report.cpuOnly = false; }],
  ['observation: threads', ({ report }) => { report.threads++; }],
  ['report fields', ({ report }) => { delete report.native; }, 'missing observation'],
  ['report fields', ({ report }) => { report.pass = true; }, 'extra verdict'],
  ['noncanonical report', ({ report, capture }) => {
    capture.stdout = Buffer.from('{"threads":9,' + JSON.stringify(report).slice(1));
  }, 'duplicate key'],
  ['malformed report', ({ capture }) => { capture.stdout = Buffer.from('{'); }],
  ['capture missing', ({ capture }) => { delete capture.stderr; }],
  ['output overflow', ({ capture }) => { capture.stderr = Buffer.alloc(2 ** 20 - 1); }, 'combined streams'],
  ['unexpected stderr', ({ capture }) => { capture.stderr = Buffer.from('warning'); }],
  ['unsuccessful exit', ({ capture }) => { capture.exit = 1; }],
  ['deadline', ({ capture }) => { capture.elapsedMs++; }],
  ['memory', ({ capture }) => { capture.peakBytes++; }],
  ['setup deadline', ({ costs }) => { costs.stageMs++; }, 'combined setup time'],
  ['transfer', ({ costs }) => { costs.transferBytes++; }],
  ['scratch', ({ costs }) => { costs.peakScratch++; }],
  ['setup memory', ({ costs }) => { costs.peakMemory++; }],
  ['invalid accounting', ({ costs }) => { costs.fetchMs = -1; }],
];
for (const [message, change, label] of faults) {
  test(`reject ${label ?? message}`, t => {
    const fixture = witness(t);
    change(fixture, t);
    assert.throws(fixture.run, { message });
  });
}
