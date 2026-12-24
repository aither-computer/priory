import assert from 'node:assert/strict';
import fs, { chmodSync, linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
  ['unexpected stderr', ({ report, capture }) => {
    capture.stderr = Buffer.alloc(2 ** 20 - Buffer.byteLength(JSON.stringify(report)));
  }, 'exact 1 MiB combined capture reaches stderr check'],
  ['output overflow', ({ report, capture }) => {
    capture.stderr = Buffer.alloc(2 ** 20 - Buffer.byteLength(JSON.stringify(report)) + 1);
  }, 'one byte above combined capture limit'],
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

// Perform the real cleanup before simulating its error so fault tests leave no debris.
function failAfter(t, name, when = () => true) {
  const original = fs[name];
  t.mock.method(fs, name, (...args) => {
    const result = original(...args);
    if (when(...args)) throw new Error(`injected ${name}`);
    return result;
  });
}

function ordered(...messages) {
  return error => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.message, messages[0]);
    assert.equal(error.cause, error.errors[0]);
    assert.deepEqual(error.errors.map(e => e.message), messages);
    return true;
  };
}

test('marker failure stays first when descriptor close fails', t => {
  const { dir, run } = witness(t);
  writeFileSync(join(dir, 'cloudpickle.marker'), 'short');
  failAfter(t, 'closeSync');
  assert.throws(run, ordered('size: cloudpickle.marker', 'injected closeSync'));
});

test('stale subject survives both cleanup errors and removal is still attempted', t => {
  const { report, run } = witness(t);
  report.subject = 'stale';
  failAfter(t, 'chmodSync', (_, mode) => mode === 0o700);
  failAfter(t, 'rmSync');
  assert.throws(run, ordered('observation: subject', 'injected chmodSync', 'injected rmSync'));
});

for (const name of ['closeSync', 'rmSync']) {
  test(`${name} failure alone prevents success`, t => {
    const { run } = witness(t);
    failAfter(t, name);
    assert.throws(run, { message: `injected ${name}` });
  });
}
