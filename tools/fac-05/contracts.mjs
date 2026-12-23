// Public inputs, never candidate-selected scenarios or expected verdicts.
export const revision = 'd10ab17e06cb7f40df6f5db4d3d5e38af509ac63bbfb79d9851a208983f22450';
export const packets = ['CL-PIPELINE-001', 'BY-POSTERIOR-001', 'VI-REPLAY-001', 'TR-RESUME-001'];

// For these five rows both training means and all centered sums are integers.
// Carry rationals as numerator/denominator; signed square encodes the exact
// standardized slope without comparing approximations to irrational roots.
export function pipeline(d, request, scenario = 'ok') {
  const x = { c: 0, a: 2, e: 4, b: 6, d };
  const y = { c: 1, a: 5, e: 9, b: 13, d: 17 };
  if (scenario === 'repeat' || scenario === 'overlap') {
    return [['events', 'splitError'], ['publication', 'none']];
  }
  function fit(ids) {
    const sum = f => [...ids].reduce((s, i) => s + f(i), 0);
    const n = ids.length;
    const mean = sum(i => x[i]) / n;
    const intercept = sum(i => y[i]) / n;
    const xx = sum(i => (x[i] - mean) ** 2);
    const xy = sum(i => (x[i] - mean) * (y[i] - intercept));
    const numerator = i => intercept * xx + (x[i] - mean) * xy;
    return {
      state: [ids, ids, mean, `${xx}/${n}`, intercept, `${xy * Math.abs(xy)}/${xx * n}`],
      predict: i => `${numerator(i)}/${xx}`,
      error: i => (numerator(i) - y[i] * xx) / xx,
    };
  }
  const one = fit('cae');
  const two = fit('bd');
  const batch2 = ['eca', ...[...'eca'].map(two.predict)];
  if (scenario === 'width') {
    // An empty otherFold is a permitted interleaving, not an inferred batch.
    return [['otherFold', ...two.state, ...batch2], ['fit1', ...one.state],
      ['events', 'splitAccepted', 'fit1', 'widthRejected', 'shapeError'], ['publication', 'none']];
  }
  const ids = Object.keys(x);
  const fold = i => request.includes(i) ? 1 : 2;
  return [
    ['fit1', ...one.state], ['fit2', ...two.state],
    ['batch1', request, ...[...request].map(one.predict)], ['batch2', ...batch2],
    ['public', ids.join(''), ...ids.map(i => (fold(i) === 1 ? one : two).predict(i))],
    ['folds', ...ids.map(fold)], ['mse', [...request].reduce((s, i) => s + one.error(i) ** 2, 0) / request.length],
  ];
}

export function posterior(mode, tape = [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
  if (mode === 'analytic') {
    const data = [1, 3];
    const precision = 1 + data.length;
    const total = data.reduce((a, b) => a + b);
    const mean = `${total}/${precision}`;
    const variance = `1/${precision}`;
    return [['gradients', total, total - 2 * precision], ['posterior', mean, variance],
      ['predictive', mean, `${precision + 1}/${precision}`, variance]];
  }
  const chains = [[1, 1, 5], [1, 5, 1]];
  const trace = [['warmup', 0, 0]];
  const pairs = [];
  for (const [chain, raw] of chains.entries()) {
    for (let i = 1; i < raw.length; i++) {
      const j = pairs.length;
      trace.push([`draw${trace.length}`, chain, i - 1, i, raw[i]]);
      if (mode === 'ordinary') {
        const source = `c${chain}r${i}`;
        pairs.push([`pair${j + 1}`, source, source, ...tape[j].map(e => raw[i] + 3 * e)]);
      }
    }
  }
  return mode === 'conflict'
    ? [...trace, ['events', 'rejectConflict'], ['publication', 'none']]
    : [...trace, ['events', 'accept', 'consumeTapeOnce'], ...pairs];
}

export function replay(k) {
  const rows = [];
  let dm = 0, ds = 0;
  for (const e of [-1, 1]) {
    const z = 2 ** k * e;
    rows.push([`guide${e}`, 'mu', 'scalar', z]);
    for (const [name, data] of [['full', [1, 3]], ['first', [1]], ['second', [3]]]) {
      const weight = 2 / data.length;
      let p = z * z - e * e, gradient = 2 * z;
      for (const y of data) {
        p += weight * (z - y) ** 2;
        gradient += 2 * weight * (z - y);
      }
      const scale = z * gradient - 2;
      rows.push([`${name}${e}`, 'mu', 'scalar', 'replay', name, p, -2 * k, gradient, scale]);
      if (name === 'full') { dm += gradient; ds += scale; }
    }
  }
  return [...rows, ['mean', dm / 4, ds / 4]];
}

export function training(mode) {
  // Weights and momentum in hundredths; losses in ten-thousandths.
  let w = 0, v = 0;
  const history = [];
  const loss = () => `${(2 * w - 100) ** 2 / 2}/10000`;
  const state = step => [step, `${w}/100`, `${v}/100`, ...history];
  function epoch(step) {
    const gradient = 2 * (2 * w - 100);
    const batch = ['B', step, loss(), `${gradient}/100`];
    v = v / 2 + gradient;
    w -= v / 10;
    history.push(loss());
    return [batch, ['U', step, `${v}/100`, `${w}/100`], ['V', step, loss()]];
  }
  const rows = [['prefix', ...epoch(1)]];
  if (mode === 'weights') {
    return [...rows, ['weights', 1, `${w}/100`], ['clear', 0, 0, 0],
      ['events', 'IncompleteCheckpoint'], ['rejectionState', 0, 0, 0], ['publication', 'none']];
  }
  if (mode === 'resume') rows.push(['save', ...state(1)], ['clear', 0, 0, 0], ['restore', ...state(1)]);
  return [...rows, ['suffix', ...epoch(2)], ['final', ...state(2)]];
}

// Letter order is part of the public case inventory, not a grading rule.
const [q1, q2, q3, q4] = packets;
const deck = (packet, rev, inputs) => inputs.map((expected, i) => ({
  packet, rev, id: String.fromCharCode(65 + i), expected,
}));
const base = pipeline(8, 'bd'), reversed = pipeline(8, 'db');
const changed = pipeline(800, 'bd'), both = pipeline(800, 'db');
const analytic = posterior('analytic'), ordinary = posterior('ordinary'), conflict = posterior('conflict');
const u = replay(0), v = replay(1);
const rejection = (when, error) => [['events', when, error, 'noScores']];
const shape = rejection('validate', 'EventMismatch');
const resume = training('resume'), weights = training('weights'), uninterrupted = training('continue');
export const cases = [
  ...deck(q1, '1', [base, both, reversed, base, changed, reversed, both, base, changed, base, base, base,
    pipeline(8, 'bd', 'repeat'), pipeline(800, 'db', 'overlap'), pipeline(8, 'bd', 'width'),
    pipeline(8, 'bd', 'width'), pipeline(8, 'bd', 'repeat'), pipeline(800, 'db', 'width')]),
  ...deck(q1, '2', Array(5).fill(pipeline(-2, 'db'))),
  ...deck(q2, '1', [analytic, analytic, analytic, analytic, analytic, ordinary, ordinary, ordinary, ordinary,
    conflict, conflict, ordinary]),
  ...deck(q3, '1', [u, v, u, u, v, u, u, rejection('secondGuide', 'DuplicateGuide'),
    rejection('secondModel', 'DuplicateModel'), shape, shape, u, v]),
  ...deck(q4, '1', [resume, weights, resume, uninterrupted, resume, weights, resume, uninterrupted,
    resume, weights, resume, resume]),
  ...deck(q4, '2', Array(3).fill(resume)),
];
