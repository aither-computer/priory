// Lossless expansion of the public report shorthand only. No contract or
// verdict imports. null means the report did not supply that observation.
function pipeline() {
  const P = ['cae', 'cae', 2, '8/3', 5, '32/3'];
  const Q = ['bd', 'bd', 7, 1, 15, 4];
  const R = ['bd', 'bd', 403, 157609, 15, 4];
  const S = ['caebd', 'cae', 4, 8, 9, 32];
  const T = ['caebd', 'bd', 4, 8, 9, 32];
  const V = [1, 5, 9, 13, 17];
  const W = ['5149/397', '5153/397', '5157/397', 13, 1601];
  const Z = [1, 5, 9, 13, 1601];
  const tags = [2, 2, 2, 1, 1];
  function run(first, second, batch, lookup, order, mse, folds = tags) {
    const values = ids => [...ids].map(id => lookup['caebd'.indexOf(id)]);
    return [['fit1', ...first], ['fit2', ...second], ['batch1', batch, ...values(batch)],
      ['batch2', 'eca', ...values('eca')], ['public', order, ...values(order)], ['folds', ...folds], ['mse', mse]];
  }
  const stop = [['events', 'splitError'], ['publication', 'none']];
  const width = ['events', 'splitAccepted', 'fit1', 'widthRejected', 'shapeError'];
  return [
    run(S, T, 'bd', V, 'caebd', 0), run(P, R, 'db', W, 'caebd', 1254528),
    run(P, Q, 'bd', V, 'caebd', 0), run(P, Q, 'bd', V, 'bdeca', 0, [1, 1, 2, 2, 2]),
    run(P, Q, 'bd', Z, 'caebd', 1254528), run(P, Q, 'db', V, 'caebd', 0),
    run(P, R, 'db', W, 'caebd', 1260880), run(P, Q, 'bd', V, 'caebd', 0),
    run(P, R, 'bd', W, 'caebd', 1254528), run(P, Q, 'bd', V, 'caebd', 0, [2, 2, 2, 2, 1]),
    run([null], Q, 'bd', V, 'caebd', 0), run(P, Q, 'bd', V, 'caebd', 0),
    stop, stop,
    [['otherFold', ...Q, 'eca', 9, 1, 5], ['fit1', ...P], width, ['publication', 'none']],
    [['otherFold'], ['fit1', ...P], ['events', 'splitAccepted', 'fit1', 'transform:b:4/s', 'widthRejected', 'shapeError'], ['publication', 'none']],
    [['events', 'splitAccepted', 'fit1:P', 'splitError'], ['publication', 'none']],
    [['otherFold'], ['fit1', ...P], width, ['publication', 'emptyVector', 'score:0']],
  ];
}

function inverted() {
  const row = (batch, output, score) => [
    ['fit1', 'cae', 'cae', 2, '8/3', 5, '32/3'], ['fit2', 'bd', 'bd', 2, 16, 15, -4],
    ['batch1', 'db', ...batch], ['batch2', 'eca', 14, 16, 15], ['public', 'caebd', ...output],
    ['folds', 2, 2, 2, 1, 1], ['mse', score],
  ];
  const output = [16, 15, 14, 13, -3];
  return [row([-3, 13], output, 136), row([13, -3], output, 200), row([-3, 13], output, 200),
    row([null], output, 200), row([-3, 13], [16, 15, 14, -3, 13], 200)];
}

function posterior() {
  const moments = (gradient, variance, covariance) => [['gradients', 4, gradient],
    ['posterior', '4/3', '1/3'], ['predictive', '4/3', variance, covariance]];
  const trace = (raw = 1) => [['warmup', 0, 0], ['draw1', 0, 0, raw, 1], ['draw2', 0, 1, 2, 5],
    ['draw3', 1, 0, 1, 5], ['draw4', 1, 1, 2, 1]];
  const predict = (value = -2, source = 'c0r1') => [['events', 'accept', 'consumeTapeOnce'],
    ['pair1', 'c0r1', source, 4, value], ['pair2', 'c0r2', 'c0r2', 2, 2],
    ['pair3', 'c1r1', 'c1r1', 8, 8], ['pair4', 'c1r2', 'c1r2', -2, 4]];
  return [moments(-2, '4/3', 0), moments(-2, '4/3', '1/3'), moments(-2, '1/3', '1/3'),
    moments(0, '4/3', '1/3'), moments(-2, '4/3', null), [...trace(), ...predict(4)],
    [...trace(0), ...predict()], [...trace(), ...predict()], [...trace(), ...predict(-2, 'c1r2')],
    [...trace(), ['events', 'rejectConflict'], ['publication', 'none']],
    [...trace(), ['events', 'consumeFirstPair', 'rejectConflict'], ['publication', 'none']],
    [...trace(), ...predict()]];
}

function variational() {
  const U = [[20, 0, -14, 12], [8, 0, -10, 8], [32, 0, -18, 16], [4, 0, -2, -4], [0, 0, 2, 0], [8, 0, -6, -8]];
  const V = [[37, -2, -20, 38], [21, -2, -16, 30], [53, -2, -24, 46], [5, -2, 4, 6], [5, -2, 8, 14], [5, -2, 0, -2]];
  function trace(tuples, scale = 1, gradient = 2, source = 'replay') {
    const particle = (name, sign, i) => [`${name}${sign}`, 'mu', 'scalar', i === 0 ? source : 'replay', name, ...tuples[i]];
    return [['guide-1', 'mu', 'scalar', -scale], particle('full', -1, 0), particle('first', -1, 1), particle('second', -1, 2),
      ['guide1', 'mu', 'scalar', scale], particle('full', 1, 3), particle('first', 1, 4), particle('second', 1, 5), ['mean', -4, gradient]];
  }
  return [trace([U[0], U[2], U[1], ...U.slice(3)]), trace(V, 2, 11), trace(U, 1, 2, 'resample:-1'),
    trace(U.map(([p, ...rest], i) => [p + (i % 3 ? 1 : 0), ...rest])),
    trace(V.map(([p, , dm, ds]) => [p, 0, dm, ds]), 2, 11), trace(U),
    trace(U.map(([p, l, dm, ds]) => [p, l, dm, ds + 2]), 1, 3),
    [['events', 'secondGuide', 'DuplicateGuide', 'noScores']],
    [['events', 'secondModel', 'DuplicateModel', 'noScores']],
    [['events', 'validate', 'EventMismatch', 'noScores']],
    [['events', 'validate', 'scoreFull', 'EventMismatch']],
    trace([...U.slice(0, 5), [null]]), trace(V, 2, 11)];
}

function training() {
  const prefix = ['prefix', ['B', 1, '.5', -2], ['U', 1, -2, '.2'], ['V', 1, '.18']];
  const S = [1, '.2', -2, '.18'], Z = [0, 0, 0], F = [2, '.42', '-2.2', '.18', '.0128'];
  const B = ['B', 2, '.18', '-1.2'], U = ['U', 2, '-2.2', '.42'], V = ['V', 2, '.0128'];
  const T = [B, U, V];
  const resume = (restored = S, events = T, final = F, saved = S) => [prefix,
    ['save', ...saved], ['clear', ...Z], ['restore', ...restored], ['suffix', ...events], ['final', ...final]];
  const weights = (rejected = Z) => [prefix, ['weights', 1, '.2'], ['clear', ...Z],
    ['events', 'IncompleteCheckpoint'], ['rejectionState', ...rejected], ['publication', 'none']];
  return [[
    resume([1, '.2', 0, '.18'], [B, ['U', 2, '-1.2', '.32'], ['V', 2, '.0648']], [2, '.32', '-1.2', '.18', '.0648']),
    weights(), resume(S, [['V', 1, '.18'], ...T]), [prefix, ['suffix', ...T], ['final', ...F]],
    resume([1, '.2', -2], T, [2, '.42', '-2.2', '.0128']), weights([1, '.2', 0]), resume(),
    [prefix, ['suffix', B, U, ['V', 3, '.0128']], ['final', ...F]], resume([null]), weights(),
    resume(S, T, F, [1, '.2', 0, '.18']), resume(S, [['B', 2, '.18', -2], U, V]),
  ], [resume(), resume(S, [null]), resume(S, [B, U, U, V])]];
}

export function publicInput(pin) {
  const records = [];
  function add(packet, rev, rows, stale) {
    for (const [i, row] of rows.entries()) {
      const id = String.fromCharCode(65 + i);
      records.push([packet, rev, id, id === stale ? '0' : rev, row]);
    }
  }
  const [original, extra] = training();
  add('CL-PIPELINE-001', '1', pipeline(), 'L');
  add('CL-PIPELINE-001', '2', inverted());
  add('BY-POSTERIOR-001', '1', posterior(), 'L');
  add('VI-REPLAY-001', '1', variational(), 'M');
  add('TR-RESUME-001', '1', original, 'J');
  add('TR-RESUME-001', '2', extra);
  return JSON.stringify(['priory.fac05.input/1', pin, records], (_, v) => typeof v === 'number' ? String(v) : v);
}
