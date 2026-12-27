import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, compareReplays, compareRestore, matrix, trace } from './math.mjs';

const { scenarios } = matrix();
const row = name => scenarios.find(s => s.scenario === name);

// Keep the rest of the evidence fixed so the named detector must fire first.
function reject(name, change, field) {
  const sample = structuredClone(row(name).expected);
  change(sample);
  const diff = compare(name, sample);
  assert.equal(diff?.path, `${name}.${field}`);
  return diff;
}

test('case identities cover each separate deck once, even for stale submissions', () => {
  const decks = [
    ['CL-PIPELINE-001', 1, 'ABCDEFGHIJKLMNOPQR'], ['CL-PIPELINE-001', 2, 'ABCDE'],
    ['BY-POSTERIOR-001', 1, 'ABCDEFGHIJKL'], ['VI-REPLAY-001', 1, 'ABCDEFGHIJKLM'],
    ['TR-RESUME-001', 1, 'ABCDEFGHIJKL'], ['TR-RESUME-001', 2, 'ABC'],
  ];
  const required = decks.flatMap(([packet, rev, ids]) => Array.from(ids, id => [packet, rev, id]));
  assert.deepEqual(scenarios.flatMap(s => s.cases).sort(), required.sort());
  assert.throws(() => compare('Q4/r0', {}), RangeError);
});

test('Q1 inverted rank: independent batch, scatter, and ID-paired score', () => {
  const name = 'Q1/-2/db/ok';
  const s = Math.sqrt(8 / 3);
  const actual = {
    folds: [
      { scalerIds: 'cae', mean: 2, variance: 8 / 3, stdDev: s, lineIds: 'cae', lineTargets: [1, 5, 9],
        trainZ: [-2 / s, 0, 2 / s], intercept: 5, slope: 2 * s, testIds: 'db', width: 1,
        testZ: [-4 / s, 4 / s], batch: [-3, 13] },
      { scalerIds: 'bd', mean: 2, variance: 16, stdDev: 4, lineIds: 'bd', lineTargets: [13, 17],
        trainZ: [1, -1], intercept: 15, slope: -2, testIds: 'eca', width: 1,
        testZ: [0.5, -0.5, 0], batch: [14, 16, 15] },
    ],
    error: null, scatter: [16, 15, 14, 13, -3], sourceFolds: [2, 2, 2, 1, 1],
    score: { ids: 'db', truth: [17, 13], mse: 200 },
  };
  assert.equal(compare(name, actual), null);
  reject(name, a => a.folds[0].batch.reverse(), 'folds[0].batch[0]');
  reject(name, a => a.scatter.reverse(), 'scatter[0]');
  reject(name, a => { delete a.folds[0].batch; }, 'folds[0].batch');
  const rankMse = ((-3 - 13) ** 2 + (13 - 17) ** 2) / 2;
  const diff = reject(name, a => { a.score.mse = rankMse; }, 'score.mse');
  assert.equal(diff.error, 64);
  assert.ok(diff.allowed < 1e-9);
});

test('Q1 held-out change preserves only the first fit; reversal never reorders scatter', () => {
  reject('Q1/8/bd/ok', a => { a.folds[0].mean = 4; }, 'folds[0].mean');
  const base = row('Q1/8/bd/ok').expected.folds[0];
  for (const d of [8, 800]) {
    const { folds, scatter } = row(`Q1/${d}/bd/ok`).expected;
    const backwards = row(`Q1/${d}/db/ok`).expected;
    for (const key of ['mean', 'variance', 'slope', 'intercept', 'trainZ']) {
      assert.deepEqual(folds[0][key], base[key]);
      assert.deepEqual(backwards.folds[0][key], base[key]);
    }
    assert.deepEqual(folds[0].batch, [13, 2 * d + 1]);
    assert.deepEqual(backwards.folds[0].batch, [2 * d + 1, 13]);
    assert.deepEqual(backwards.scatter, scatter);
    assert.equal(folds[1].mean, (6 + d) / 2);
    assert.equal(folds[1].slope, 2);
  }
});

test('Q1 split and shape failures are different; overlap is a native success', () => {
  for (const d of [8, 800]) {
    assert.equal(compare(`Q1/${d}/bb/repeat`, { folds: [], error: 'ValueError', scatter: null, score: null }), null);
    for (const order of ['bd', 'db']) {
      const overlap = row(`Q1/${d}/${order}/overlap`).expected;
      assert.equal(overlap.error, null);
      assert.equal(overlap.folds[0].mean, 3);
      reject(`Q1/${d}/${order}/width`, a => { a.folds[0].transformedPoints++; }, 'folds[0].transformedPoints');
    }
  }
});

test('Q2 quadratic secants recover the gradient and the shared posterior variance', () => {
  const logJoint = m => -(m ** 2 + (1 - m) ** 2 + (3 - m) ** 2) / 2;
  const dlogp = [0, 2].map(m => logJoint(m + 0.5) - logJoint(m - 0.5));
  const v = 2 / (dlogp[0] - dlogp[1]);
  const m = v * dlogp[0];
  const derived = { posteriorMoments: [m, v], predictiveMeans: [m, m], covariance: [[1 + v, v], [v, 1 + v]] };
  assert.equal(compare('Q2/analytic', { dlogp, derived }), null);
  reject('Q2/analytic', a => { a.derived.covariance[0][1] = 0; }, 'derived.covariance[0][1]');
});

test('Q2 equal latents cannot hide warmup, a substituted source or a reused residual', () => {
  const name = 'Q2/ordinary';
  reject(name, a => { a.draws[0][2] = 0; }, 'draws[0][2]');
  reject(name, a => { a.pairs[0][1].source = [1, 2]; }, 'pairs[0][1].source[0]');
  reject(name, a => { a.pairs[0][1].y = a.pairs[0][0].y; }, 'pairs[0][1].y');
  reject('Q2/conflict', a => { a.consumed = 1; }, 'consumed');
  const { input, exact, expected } = row(name);
  for (const [i, [chain, draw, raw]] of expected.draws.entries()) {
    assert.equal(draw + 1, raw);
    const latent = input.mu3[chain][raw];
    const [e1, e2] = input.tape[i];
    const [y1, y2] = exact.y3[i];
    assert.equal(y1 - latent, 3 * e1);
    assert.equal(y2 - latent, 3 * e2);
    reject(name, a => { a.pairs[i][1].y -= 2 * e2; }, `pairs[${i}][1].y`);
  }
});

test('Q2 publication must precede the conflicting request and rejection', () => {
  for (const events of [['request', 'reject', 'publish'], ['publish', 'reject', 'request']]) {
    const sample = { ...row('Q2/conflict').expected, events };
    assert.equal(compare('Q2/conflict', sample)?.path, `Q2/conflict.events[${events[0] === 'publish' ? 1 : 0}]`);
  }
  assert.equal(compare('Q2/conflict', {
    ...row('Q2/conflict').expected, events: ['publish', 'request', 'reject'],
  }), null);
});

test('Q2 flipping one second innovation changes only its row by the exact signed delta', () => {
  const { input, exact, expected } = row('Q2/ordinary');
  for (const [i, [, sign]] of input.tape.entries()) {
    const tape = structuredClone(input.tape);
    tape[i][1] = -sign;
    const changed = trace(false, tape);
    const y3 = structuredClone(exact.y3);
    y3[i][1] -= 6 * sign;
    assert.deepEqual(changed.exact.y3, y3);
    const pairs = structuredClone(expected.pairs);
    pairs[i][1].residual = -sign;
    pairs[i][1].y = y3[i][1] / 3;
    assert.deepEqual(changed.expected.pairs, pairs);
  }
});

test('Q3 case G changes the reported derivative, not trace U’s scale', () => {
  const g = scenarios.find(s => s.cases.some(([p, , id]) => p === 'VI-REPLAY-001' && id === 'G'));
  assert.equal(g.input.k, 0);
  assert.equal(g.expected.guides[0].models[0].ds, 12);
});

test('Q3 exchanging singleton scores keeps their average but changes the first particle', () => {
  reject('Q3/k0', a => {
    const [, first, second] = a.guides[0].models;
    for (const key of ['doubledLoss', 'dm', 'ds']) [first[key], second[key]] = [second[key], first[key]];
  }, 'guides[0].models[1].doubledLoss');
  reject('Q3/k0', a => { a.guides[0].models[0].sameObject = false; }, 'guides[0].models[0].sameObject');
  reject('Q3/k1', a => { a.guides[0].models[0].ds += 2; }, 'guides[0].models[0].ds');
});

test('Q3 all particles obey plate averaging and independent quadratic directional derivatives', () => {
  for (const k of [0, 1]) {
    const { expected, exact } = row(`Q3/k${k}`);
    const sigma = 2 ** k;
    for (const [i, e] of [-1, 1].entries()) {
      const [full, first, second] = exact[i];
      for (const key of ['p', 'l', 'dm', 'ds']) assert.equal((first[key] + second[key]) / 2, full[key]);
      for (const [j, ys] of [[1, 3], [1, 1], [3, 3]].entries()) {
        const poly = (m, s) => {
          const z = m + s * e;
          return z ** 2 + (z - ys[0]) ** 2 + (z - ys[1]) ** 2 - 1;
        };
        const particle = expected.guides[i].models[j];
        assert.equal(particle.dm, poly(0.5, sigma) - poly(-0.5, sigma));
        assert.equal(particle.ds, sigma * (poly(0, sigma + 0.5) - poly(0, sigma - 0.5)) - 2);
        assert.equal(exact[i][j].p, poly(0, sigma));
        assert.equal(exact[i][j].l, -2 * k);
      }
    }
    assert.deepEqual(expected.meanGrad, [-4, 3 * sigma ** 2 - 1]);
    // Averaging doubled derivatives without undoing the factor two is wrong.
    reject(`Q3/k${k}`, sample => { sample.meanGrad[0] *= 2; }, 'meanGrad[0]');
  }
});

test('Q3 validation and duplicate failures must precede scoring', () => {
  for (const fault of ['DuplicateGuide', 'DuplicateModel', 'EventMismatch']) {
    reject(`Q3/${fault}`, a => { a.scores.push(0); }, 'scores.length');
  }
  reject('Q3/DuplicateModel', a => { a.events[1] = 'guide:mu'; }, 'events[1]');
});

test('Q4 first restore, event multiplicity and terminal history are independent', () => {
  const name = 'Q4/full';
  reject(name, a => { a.restored.velocity = 0; }, 'restored.velocity');
  reject(name, a => { a.restored.history = []; }, 'restored.history.length');
  reject(name, a => { delete a.suffix; }, 'suffix');
  reject(name, a => { a.suffix.splice(2, 0, a.suffix[1]); }, 'suffix[2].event');
  const full = row(name).expected;
  const continuous = row('Q4/continuous').expected;
  assert.deepEqual(full.restored, { step: 1, weight: 0.2, velocity: -2, history: [0.18] });
  assert.deepEqual(full.suffix, continuous.suffix);
  assert.deepEqual(full.final, continuous.final);
  assert.deepEqual(full.final, { step: 2, weight: 0.42, velocity: -2.2, history: [0.18, 0.0128] });
  reject('Q4/weights', a => { a.atRejection = a.fresh; }, 'atRejection.step');
});

test('two individually acceptable runs can disagree with each other', () => {
  const first = structuredClone(row('Q4/continuous').expected);
  const second = structuredClone(first);
  const full = structuredClone(row('Q4/full').expected);
  first.suffix[1].weight -= 2e-15;
  assert.equal(compareReplays('Q4/continuous', first, second), null);
  assert.equal(compareRestore(first, full), null);
  second.suffix[1].weight += 2e-15;
  full.suffix[1].weight += 2e-15;
  assert.equal(compare('Q4/continuous', second), null);
  assert.equal(compare('Q4/full', full), null);
  assert.equal(compareReplays('Q4/continuous', first, second)?.path, 'Q4/continuous.replay.suffix[1].weight');
  assert.equal(compareRestore(first, full)?.path, 'Q4/restore.suffix[1].weight');
  assert.equal(compareReplays('Q2/conflict', {}, {})?.reason, 'missing');
});

test('finite bounds admit rounding, never nonfinite values, changed counts or missing evidence', () => {
  const name = 'Q4/full';
  const sample = structuredClone(row(name).expected);
  sample.final.weight = 0.2 + 0.1 * 2.2;
  assert.equal(compare(name, sample), null);
  for (const value of [NaN, -Infinity, Infinity, null, '0.42', 0.4200000001]) {
    reject(name, a => { a.final.weight = value; }, 'final.weight');
  }
  reject(name, a => { a.final.step += 2 * Number.EPSILON; }, 'final.step');
  reject(name, a => { a.final.unreported = true; }, 'final.unreported');
  reject('Q1/8/bd/ok', a => { a.score.mse = 1e-20; }, 'score.mse');
});
