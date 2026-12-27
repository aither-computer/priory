import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases, pipeline, posterior, replay, revision, training } from './contracts.mjs';
import { grade } from './grade.mjs';
import { publicInput } from './public.mjs';

const original = publicInput(revision);
const insufficient = 'insufficient evidence';
const mismatch = 'behavior mismatch';
function result(input, name) {
  return grade(input).results.find(r => r.name === name);
}
function cli(args) {
  const invocation = spawnSync(process.execPath, [fileURLToPath(new URL('replay.mjs', import.meta.url)), ...args],
    { timeout: 5000, maxBuffer: 256 * 1024, encoding: 'utf8' });
  assert.ifError(invocation.error);
  assert.equal(invocation.stderr, '');
  return invocation;
}

test('the locked verdicts reconcile by identity; replay success is not candidate success', () => {
  const { status, stdout } = cli([]);
  const report = JSON.parse(stdout);
  assert.equal(status, 0);
  assert.deepEqual(report.disagreements, []);
  assert.deepEqual(report.counts, { pass: 20, [mismatch]: 33, [insufficient]: 10 });
  assert.equal(report.verdict, insufficient);
  assert.equal(report.provenance.revision, revision);
  for (const key of ['evaluator', 'sources', 'input', 'reviews']) assert.match(report.provenance[key], /^[a-f0-9]{64}$/);
});

test('preserve the smallest distinguishing observations, not just the final score', () => {
  const { results } = grade(JSON.parse(original));
  for (const [name, field, index, actual] of [
    ['CL-PIPELINE-001@1/A', 'fit1', 0, 'caebd'], ['CL-PIPELINE-001@1/P', 'events', 2, 'transform:b:4/s'],
    ['CL-PIPELINE-001@1/R', 'publication', 0, 'emptyVector'], ['CL-PIPELINE-001@2/A', 'mse', 0, '136'],
    ['CL-PIPELINE-001@2/B', 'batch1', 1, '13'], ['CL-PIPELINE-001@2/E', 'public', 4, '-3'],
    ['BY-POSTERIOR-001@1/A', 'predictive', 2, '0'], ['BY-POSTERIOR-001@1/I', 'pair1', 1, 'c1r2'],
    ['BY-POSTERIOR-001@1/K', 'events', 0, 'consumeFirstPair'], ['VI-REPLAY-001@1/A', 'first-1', 4, '32'],
    ['VI-REPLAY-001@1/C', 'full-1', 2, 'resample:-1'], ['VI-REPLAY-001@1/G', 'full-1', 7, '14'],
    ['TR-RESUME-001@1/A', 'restore', 2, '0'], ['TR-RESUME-001@1/K', 'save', 2, '0'],
    ['TR-RESUME-001@2/C', 'suffix', [2, 0], 'U'],
  ]) {
    const r = results.find(item => item.name === name);
    assert.deepEqual([r.verdict, r.field, r.index, r.actual], [mismatch, field, index, actual], name);
  }
});

test('closed manifest: any missing or substituted record fails, all cyclic orders agree', () => {
  const input = JSON.parse(original);
  const rows = input[2];
  const expected = grade(input);
  for (let i = 0; i < rows.length; i++) {
    rows.push(rows.shift());
    assert.deepEqual(grade(input), expected);
    const removed = rows.pop();
    assert.equal(grade(input).reason, 'missing report');
    rows.push(rows[0]);
    assert.equal(grade(input).reason, 'duplicate report');
    rows[rows.length - 1] = removed;
  }
  rows.push(['UNKNOWN', '1', 'A', '1', []]);
  assert.equal(grade(input).reason, 'unexpected report');
  for (const bad of [[], {}, null, [input[0], revision, []], ['old', revision, rows], [input[0], 'old', rows]]) {
    assert.equal(grade(bad).verdict, insufficient);
  }
});

test('invalid or absent numeric evidence takes precedence over earlier discrepancies', () => {
  const input = JSON.parse(original);
  for (const value of [null, 'NaN', '-Infinity', '1/0', '2/000', '', '1e500', '1'.repeat(49), {}, [], 0, Infinity]) {
    input[2][0][4].at(-1)[1] = value;
    assert.equal(result(input, 'CL-PIPELINE-001@1/A').verdict, insufficient);
  }
  const row = input[2].find(([p, , id]) => p === 'BY-POSTERIOR-001' && id === 'B');
  for (const fraction of ['2/6', '2/06', '02/0006']) {
    row[4][2][3] = fraction;
    assert.equal(result(input, 'BY-POSTERIOR-001@1/B').verdict, 'pass');
  }
  row[4][2][3] = '0.3333333333333333333333333';
  assert.equal(result(input, 'BY-POSTERIOR-001@1/B').verdict, mismatch);
  row[3] = '0';
  assert.equal(result(input, 'BY-POSTERIOR-001@1/B').verdict, insufficient);
});

test('a complete corrected bundle passes; a one-cell change is not masked by case ID', () => {
  // Simulate a conforming emitter for a transport property only. The independent
  // checks on the math and on the paper reports are separate tests.
  const rows = cases.map(c => [c.packet, c.rev, c.id, c.rev, c.expected]);
  const input = JSON.parse(JSON.stringify(['priory.fac05.input/1', revision, rows],
    (_, value) => typeof value === 'number' ? String(value) : value));
  assert.equal(grade(input).verdict, 'pass');
  input[2][0][4].at(-1)[1] = '1';
  assert.deepEqual(grade(input).counts, { pass: 62, [mismatch]: 1, [insufficient]: 0 });
});

test('Q1: enumerate holdout, order and rejection axes; scores depend on identity', () => {
  for (const order of ['bd', 'db']) {
    const ordinary = pipeline(8, order);
    const changed = pipeline(800, order);
    assert.deepEqual(changed[0], ordinary[0]);
    assert.notDeepEqual(changed[1], ordinary[1]);
    assert.equal(changed[2][2 + order.indexOf('b')], ordinary[2][2 + order.indexOf('b')]);
    assert.deepEqual(changed.at(-1), ['mse', 1584 ** 2 / 2]);
    for (const d of [8, 800]) {
      for (const scenario of ['repeat', 'overlap', 'width']) {
        const events = pipeline(d, order, scenario);
        assert.equal(events.at(-2).at(-1), scenario === 'width' ? 'shapeError' : 'splitError');
        assert.deepEqual(events.at(-1), ['publication', 'none']);
      }
    }
  }
  assert.deepEqual(pipeline(-2, 'db').at(-1), ['mse', 200]);
});

test('Q2: vary each second residual and preserve both source IDs and the first value', () => {
  for (let pair = 0; pair < 4; pair++) {
    for (const first of [-1, 1]) {
      const tape = Array.from({ length: 4 }, () => [first, -1]);
      const expected = posterior('ordinary', tape);
      tape[pair][1] = 1;
      expected[6 + pair][4] += 6;
      assert.deepEqual(posterior('ordinary', tape), expected);
    }
  }
});

test('Q3: compare both signs and scales with unrolled singleton coefficients', () => {
  for (const k of [0, 1]) {
    const observations = replay(k);
    for (const e of [-1, 1]) {
      const z = e * 2 ** k;
      const [full, a, b] = observations.slice(e < 0 ? 1 : 5, e < 0 ? 4 : 8).map(row => row.slice(-4));
      for (const [term, y] of [[a, 1], [b, 3]]) {
        const dm = 6 * z - 4 * y;
        assert.deepEqual(term, [3 * z ** 2 - 4 * y * z + 2 * y ** 2 - 1, -2 * k, dm, z * dm - 2]);
      }
      assert.deepEqual(full, a.map((v, i) => (v + b[i]) / 2));
    }
    assert.deepEqual(observations.at(-1), ['mean', -4, 3 * 4 ** k - 1]);
  }
});

test('Q4: one restart preserves the logical suffix; a second applied update never passes', () => {
  assert.deepEqual(training('resume').slice(-2), training('continue').slice(-2));
  const input = JSON.parse(original);
  const events = input[2].at(-3)[4].at(-2);
  for (let copies = 1; copies <= 5; copies++) {
    events.splice(2, 0, events[2]);
    const r = result(input, 'TR-RESUME-001@2/A');
    assert.deepEqual([r.verdict, r.index], [mismatch, [2, 0]]);
  }
});

test('CLI separates supplied evidence from calibration and fails closed on bad files', t => {
  const dir = mkdtempSync(join(tmpdir(), 'fac05-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'input.json');
  const evaluate = data => {
    writeFileSync(path, data);
    const { status, stdout } = cli(['--grade', path]);
    const report = JSON.parse(stdout);
    assert.notEqual(status, 0);
    assert.equal(report.verdict, insufficient);
    assert(!('reviews' in report.provenance));
    return report;
  };
  assert.equal(evaluate(cli(['--emit']).stdout).counts.pass, 20);
  for (const data of ['{', Buffer.of(255), '[]', Buffer.alloc(256 * 1024 + 1)]) {
    assert.ok(evaluate(data).reason);
  }
  writeFileSync(path, original);
  const link = join(dir, 'link');
  symlinkSync(path, link);
  for (const [file, reason] of [[join(dir, 'missing'), 'ENOENT'], [join(path, 'child'), 'ENOTDIR'], [link, 'ELOOP']]) {
    const { status, stdout } = cli(['--grade', file]);
    const report = JSON.parse(stdout);
    assert.deepEqual([status, report.verdict, report.reason], [2, insufficient, reason]);
  }
});
