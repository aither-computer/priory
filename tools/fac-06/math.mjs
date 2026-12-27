// FAC-06: host-side analytic targets only. No release imports or paper verdicts.
const eps = Number.EPSILON;
// [absolute, relative], inherited by array elements. All other fields are exact.
const bounds = {
  variance: [0, 8 * eps], stdDev: [0, 16 * eps],
  trainZ: [8 * eps, 32 * eps], testZ: [8 * eps, 32 * eps],
  intercept: [0, 64 * eps], slope: [0, 128 * eps],
  batch: [4096 * eps, 192 * eps], scatter: [4096 * eps, 192 * eps],
  mse: [4e-24, 1024 * eps],
  dlogp: [8 * eps, 4 * eps], posteriorMoments: [16 * eps, 16 * eps],
  predictiveMeans: [16 * eps, 16 * eps], covariance: [16 * eps, 16 * eps],
  warmup: [0, 2 * eps], retained: [0, 2 * eps], y: [4 * eps, 4 * eps],
  doubledLoss: [256 * eps, 32 * eps], dm: [64 * eps, 16 * eps],
  ds: [64 * eps, 16 * eps], meanGrad: [64 * eps, 16 * eps],
  weight: [8 * eps, 8 * eps], velocity: [16 * eps, 8 * eps],
  gradient: [16 * eps, 8 * eps], loss: [8 * eps, 16 * eps], history: [8 * eps, 16 * eps],
};

function cases(packet, revision, letters) {
  return Array.from(letters, id => [packet, revision, id]);
}

const cl = 'CL-PIPELINE-001';
const ids = 'caebd';
const targets = [1, 5, 9, 13, 17];
const sum = values => values.reduce((a, b) => a + b, 0);
const byId = (values, order) => Array.from(order, id => values[ids.indexOf(id)]);

function pipeline(d, order, mode, letters) {
  const features = [0, 2, 4, 6, d];
  const train = [mode === 'overlap' ? 'caeb' : 'cae', 'bd'];
  const test = [order, 'eca'];
  const row = {
    scenario: `Q1/${d}/${order}/${mode}`, cases: cases(cl, d === -2 ? 2 : 1, letters),
    input: { ids, features, targets, train, test, width: mode === 'width' ? 2 : 1 },
    exact: [], expected: { folds: [], error: null, scatter: null, score: null },
  };
  const out = row.expected;
  if (mode === 'repeat') {
    out.error = 'ValueError';
    return row;
  }
  for (const [i, training] of train.entries()) {
    const x = byId(features, training);
    const lineTargets = byId(targets, training);
    const n = x.length;
    const mean = sum(x) / n;
    const intercept = sum(lineTargets) / n;
    const xx = sum(x.map(v => (v - mean) ** 2));
    const xy = sum(x.map((v, j) => (v - mean) * (lineTargets[j] - intercept)));
    const variance = xx / n;
    const stdDev = Math.sqrt(variance);
    const z = v => (v - mean) / stdDev;
    const fold = {
      scalerIds: training, mean, variance, stdDev,
      lineIds: training, lineTargets, trainZ: x.map(z), intercept, slope: xy / Math.sqrt(n * xx),
      testIds: test[i], width: row.input.width,
    };
    out.folds.push(fold);
    // Centered integer moments also encode the exact standardized slope.
    const facts = { n, mean, xx, xy, intercept };
    row.exact.push(facts);
    if (mode === 'width') {
      fold.transformedPoints = 0;
      fold.linePredictCalls = 0;
      out.error = 'ValueError';
      return row;
    }
    const requested = byId(features, test[i]);
    fold.testZ = requested.map(z);
    facts.numerators = requested.map(v => intercept * xx + xy * (v - mean));
    fold.batch = facts.numerators.map(num => num / xx);
  }
  const joined = test.join('');
  const predictions = out.folds.flatMap(f => f.batch);
  out.scatter = Array.from(ids, id => predictions[joined.indexOf(id)]);
  out.sourceFolds = Array.from(ids, id => test[0].includes(id) ? 1 : 2);
  if (mode === 'ok') {
    const truth = byId(targets, order);
    const mse = sum(out.folds[0].batch.map((value, i) => (value - truth[i]) ** 2)) / truth.length;
    out.score = { ids: order, truth, mse };
  }
  return row;
}

function* pipelines() {
  // bb erases the pre-override order. Empty case lists are contract-only cells.
  for (const d of [8, 800]) {
    for (const order of ['bd', 'db']) {
      const first = d === 8 && order === 'bd';
      const last = d === 800 && order === 'db';
      yield pipeline(d, order, 'ok', first ? 'ADHJKL' : last ? 'BG' : d === 8 ? 'CF' : 'EI');
      yield pipeline(d, order, 'overlap', last ? 'N' : '');
      yield pipeline(d, order, 'width', first ? 'OP' : last ? 'R' : '');
    }
    yield pipeline(d, 'bb', 'repeat', d === 8 ? 'MQ' : '');
  }
  yield pipeline(-2, 'db', 'ok', 'ABCDE');
}

const observations = [1, 3];
const by = 'BY-POSTERIOR-001';
function gaussian() {
  const points = [0, 2];
  const precision = 1 + observations.length;
  const total = sum(observations);
  const mean = total / precision;
  const variance = 1 / precision;
  return {
    scenario: 'Q2/analytic', cases: cases(by, 1, 'ABCDE'), input: { observations, points },
    exact: { denominator: precision, posterior: [total, 1], predictive: [total, 1 + precision, 1] },
    expected: {
      dlogp: points.map(mu => total - precision * mu),
      derived: {
        posteriorMoments: [mean, variance], predictiveMeans: [mean, mean],
        covariance: [[variance + 1, variance], [variance, variance + 1]],
      },
    },
  };
}

export function trace(conflict, tape = [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
  const mu3 = [[1, 1, 5], [1, 5, 1]];
  const callbacks = [];
  const draws = [];
  const pairs = [];
  const y3 = [];
  for (const [chain, values] of mu3.entries()) {
    for (const raw of values.keys()) {
      callbacks.push([chain, raw, raw === 0]);
      if (raw === 0) continue;
      draws.push([chain, raw - 1, raw]);
    }
  }
  const events = ['publish', 'request'];
  if (conflict) {
    events.push('reject');
  } else {
    for (const [chain, , raw] of draws) {
      const residuals = tape[pairs.length];
      const triple = residuals.map(e => mu3[chain][raw] + 3 * e);
      events.push('predict');
      y3.push(triple);
      pairs.push(triple.map((v, j) => ({ source: [chain, raw], residual: residuals[j], y: v / 3 })));
    }
  }
  return {
    scenario: conflict ? 'Q2/conflict' : 'Q2/ordinary', cases: cases(by, 1, conflict ? 'JK' : 'FGHIL'),
    input: { observations, mu3, tape, freeze: ['mu'], sample: conflict ? ['mu'] : [] },
    exact: { y3 }, expected: {
      callbacks, warmup: mu3.map(([v]) => [v / 3]), retained: mu3.map(values => values.slice(1).map(v => v / 3)),
      draws, events, error: conflict ? 'ValueError' : null, consumed: pairs.length, pairs,
    },
  };
}

const vi = 'VI-REPLAY-001';
function replay(k, letters) {
  const signs = [-1, 1];
  const guides = [];
  const exact = [];
  for (const e of signs) {
    const z = 2 ** k * e;
    const models = [];
    const particles = [];
    for (const rows of [[0, 1], [0], [1]]) {
      const observed = rows.map(i => observations[i]);
      const weight = observations.length / rows.length;
      const residuals = observed.map(v => z - v);
      const p = z * z + weight * sum(residuals.map(r => r * r)) - e * e;
      const l = -2 * k;
      const dm = 2 * (z + weight * sum(residuals));
      const ds = z * dm - 2;
      particles.push({ p, l, dm, ds });
      models.push({
        latent: 'mu', eventRank: 0, sameObject: true, resamples: 0, rows, observed,
        priorScale: 1, likelihoodScale: weight, validated: true,
        doubledLoss: p + l * Math.LN2 + 2 * Math.log(2 * Math.PI), dm, ds,
      });
    }
    guides.push({ e, latent: 'mu', eventRank: 0, registrations: 1, guideScale: 1, z, models });
    exact.push(particles);
  }
  // VI-REPLAY-001: average full-data particles and undo the doubled loss.
  const meanGrad = ['dm', 'ds'].map(key => {
    const ordinary = exact.map(([full]) => full[key] / 2);
    return sum(ordinary) / ordinary.length;
  });
  return {
    scenario: `Q3/k${k}`, cases: cases(vi, 1, letters), input: { observations, k, signs },
    exact, expected: { guides, meanGrad },
  };
}

function invalidReplay(fault, letters) {
  const events = ['guide:mu'];
  if (fault !== 'DuplicateGuide') events.push('model:mu');
  events.push({ DuplicateGuide: 'guide:mu', DuplicateModel: 'model:mu', EventMismatch: 'validate' }[fault]);
  return {
    scenario: `Q3/${fault}`, cases: cases(vi, 1, letters), input: { observations, k: 0, e: -1, fault },
    expected: { guideEventRank: fault === 'EventMismatch' ? 1 : 0, events,
      error: fault === 'EventMismatch' ? 'ValueError' : 'RuntimeError', scores: [] },
  };
}

const tr = 'TR-RESUME-001';
function training(path, letters) {
  // Integer hundredths for parameters/gradients; ten-thousandths for losses.
  let w = 0;
  let v = 0;
  const history = [];
  const exact = [];
  function epoch(step) {
    const r = 2 * w - 100;
    const g = 2 * r;
    v = v / 2 + g;
    w -= v / 10;
    const validation = (2 * w - 100) ** 2 / 2;
    history.push(validation);
    exact.push({ step, loss: r * r / 2, g, v, w, validation });
    return [
      { event: 'B', epoch: step, loss: r * r / 20000, gradient: g / 100 },
      { event: 'U', step, velocity: v / 100, weight: w / 100 },
      { event: 'V', step, loss: validation / 10000 },
    ];
  }
  const state = () => ({ step: history.length, weight: w / 100, velocity: v / 100, history: history.map(x => x / 10000) });
  const expected = { prefix: epoch(1) };
  const tuples = cases(tr, 1, letters);
  if (path !== 'continuous') {
    const full = path === 'full';
    expected.image = { loops: true, optimizer: full, schedulers: full, callbacks: full,
      data: full ? state() : { step: 1, weight: w / 100 } };
    expected.fresh = { step: 0, weight: 0, velocity: null, history: [] };
    if (full) {
      tuples.push(...cases(tr, 2, 'ABC'));
      expected.restored = state();
    } else {
      expected.error = 'KeyError';
      expected.atRejection = { step: 1, weight: w / 100, velocity: null, history: [] };
    }
  }
  expected.suffix = path === 'weights' ? [] : epoch(2);
  expected.final = path === 'weights' ? null : state();
  return { scenario: `Q4/${path}`, cases: tuples, input: { x: 2, target: 1, path }, exact, expected };
}

const scenarios = [
  ...pipelines(), gaussian(), trace(false), trace(true),
  replay(0, 'ACDFGL'), replay(1, 'BEM'), invalidReplay('DuplicateGuide', 'H'),
  invalidReplay('DuplicateModel', 'I'), invalidReplay('EventMismatch', 'JK'),
  training('continuous', 'DH'), training('full', 'ACEGIKL'), training('weights', 'BFJ'),
];

export function matrix() {
  // Do not expose the comparator's targets or policy to mutation by a caller.
  return structuredClone({ bounds, scenarios });
}

// Compare decoded, bounded observations, not the plan or the paper reports.
function difference(expected, actual, path, field) {
  const fail = reason => ({ path, reason, expected, actual });
  if (typeof expected === 'number') {
    if (!Number.isFinite(actual)) return fail('not a finite number');
    const [atol, rtol] = bounds[field] ?? [0, 0];
    const allowed = atol + rtol * Math.max(Math.abs(actual), Math.abs(expected));
    const error = Math.abs(actual - expected);
    if (!Number.isFinite(allowed) || error > allowed) return { ...fail('numeric difference'), allowed, error };
  } else if (expected === null || typeof expected !== 'object') {
    if (actual !== expected) return fail('exact difference');
  } else if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return fail('expected array');
    for (let i = 0; i < expected.length && i < actual.length; i++) {
      const diff = difference(expected[i], actual[i], `${path}[${i}]`, field);
      if (diff) return diff;
    }
    if (actual.length !== expected.length) return { path: `${path}.length`, reason: 'count', expected: expected.length, actual: actual.length };
  } else {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return fail('expected record');
    for (const key of Object.keys(expected)) {
      const child = `${path}.${key}`;
      if (!Object.hasOwn(actual, key)) return { path: child, reason: 'missing', expected: expected[key] };
      const diff = difference(expected[key], actual[key], child, key);
      if (diff) return diff;
    }
    for (const key of Object.keys(actual)) {
      if (!Object.hasOwn(expected, key)) return { path: `${path}.${key}`, reason: 'unexpected', actual: actual[key] };
    }
  }
  return null;
}

export function compare(scenario, actual) {
  const row = scenarios.find(item => item.scenario === scenario);
  if (!row) throw new RangeError(`Unknown scenario: ${scenario}`);
  const diff = difference(row.expected, actual, scenario);
  if (diff && Object.hasOwn(diff, 'expected') && typeof diff.expected === 'object') {
    diff.expected = structuredClone(diff.expected);
  }
  return diff;
}

// Agreement with a target is not transitive under a finite tolerance.
export function compareReplays(scenario, first, second) {
  return compare(scenario, first) ?? compare(scenario, second)
    ?? difference(first, second, `${scenario}.replay`);
}

export function compareRestore(continuous, full) {
  const invalid = compare('Q4/continuous', continuous) ?? compare('Q4/full', full);
  if (invalid) return invalid;
  for (const field of ['prefix', 'suffix', 'final']) {
    const diff = difference(continuous[field], full[field], `Q4/restore.${field}`, field);
    if (diff) return diff;
  }
  return null;
}

if (import.meta.filename === process.argv[1]) console.log(JSON.stringify({ bounds, scenarios }, null, 2));
