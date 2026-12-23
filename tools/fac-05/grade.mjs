import { cases, revision } from './contracts.mjs';

const missing = 'insufficient evidence';
const mismatch = 'behavior mismatch';
const key = (packet, rev, id) => `${packet}@${rev}/${id}`;
const manifest = new Map(cases.map(c => [key(c.packet, c.rev, c.id), c]));
const failure = (reason, detail = {}) => ({ verdict: missing, reason, ...detail });

// Avoid binary rounding, including for a tiny discrepancy at a large magnitude.
function fraction(text) {
  if (typeof text !== 'string' || text.length > 48) return;
  if (/^-?\d+\/0*[1-9]\d*$/.test(text)) return text.split('/').map(BigInt);
  if (!/^-?(?:\d+|\d*\.\d+)$/.test(text)) return;
  const [whole, decimals = ''] = text.split('.');
  return [BigInt(whole + decimals), 10n ** BigInt(decimals.length)];
}

const stateFields = new Set(['save', 'restore', 'final', 'clear', 'rejectionState']);
const token = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9:/.-]{0,47}$/.test(value)
  && !/^(nan|inf|infinity)$/i.test(value);

function checkField(expected, actual) {
  const [field, ...values] = expected;
  const invalid = (reason, index) => failure(reason, { field, index });
  if (!Array.isArray(actual) || actual[0] !== field) return invalid('missing or unexpected field');
  const observed = actual.slice(1);
  if (observed.length > 16) return invalid('field limit');
  if (field === 'otherFold' && !observed.length) return;
  const trace = field === 'prefix' || field === 'suffix';
  const tokens = field === 'events' || field === 'publication';
  const state = stateFields.has(field);
  if (state ? observed.length < 3 : tokens ? !observed.length : !trace && observed.length !== values.length) {
    return invalid('incomplete or unexpected values');
  }

  // Finish checking completeness even after the first behavioral difference.
  let first;
  function compare(want, got, index, numeric) {
    const left = numeric ? fraction(got) : undefined;
    if (numeric ? !left : !token(got)) return invalid(got === null ? 'unobserved' : 'malformed value', index);
    if (first) return;
    const right = numeric && want !== undefined ? fraction(String(want)) : undefined;
    if (right ? left[0] * right[1] !== right[0] * left[1] : want !== got) {
      first = { verdict: mismatch, field, index, expected: want ?? null, actual: got };
    }
  }
  for (const [i, got] of observed.entries()) {
    const want = values[i];
    if (trace) {
      if (!Array.isArray(got) || !['B', 'U', 'V'].includes(got[0]) || got.length !== (got[0] === 'V' ? 3 : 4)) {
        return invalid('missing or malformed event', i);
      }
      for (let j = 0; j < got.length; j++) {
        const error = compare(want?.[j], got[j], [i, j], j !== 0);
        if (error) return error;
      }
    } else {
      const numeric = state || (!tokens && (typeof want === 'number' || fraction(want) !== undefined));
      const error = compare(want, got, i, numeric);
      if (error) return error;
    }
  }
  if (!first && observed.length < values.length) {
    return { verdict: mismatch, field, index: observed.length, expected: values[observed.length], actual: null };
  }
  return first;
}

function checkCase({ rev, expected }, [, , , reported, fields]) {
  if (reported !== rev) return failure('wrong report revision', { expected: rev, actual: reported });
  if (!Array.isArray(fields) || fields.length !== expected.length) return failure('invalid observation count');
  let first;
  for (const [i, field] of expected.entries()) {
    const finding = checkField(field, fields[i]);
    if (finding?.verdict === missing) return finding;
    first ??= finding;
  }
  return first ?? { verdict: 'pass' };
}

// Arrays keep duplicate identities visible. Only the manifest supplies the
// inputs, expected report set and comparison order. Never merge attempts.
export function grade(input) {
  if (!Array.isArray(input) || input.length !== 3 || input[0] !== 'priory.fac05.input/1') return failure('invalid envelope');
  if (input[1] !== revision) return failure('wrong input revision');
  const records = input[2];
  if (!Array.isArray(records) || records.length > manifest.size + 1) return failure('invalid record count');
  const received = new Map();
  for (const [position, row] of records.entries()) {
    if (!Array.isArray(row) || row.length !== 5 || !row.slice(0, 4).every(v => typeof v === 'string' && v.length <= 32)) {
      return failure('malformed report identity', { position });
    }
    const [packet, rev, id] = row;
    const name = key(packet, rev, id);
    if (!manifest.has(name)) return failure('unexpected report', { position });
    if (received.has(name)) return failure('duplicate report', { position, name });
    received.set(name, row);
  }
  const results = [];
  const counts = { pass: 0, [mismatch]: 0, [missing]: 0 };
  for (const [name, c] of manifest) {
    if (!received.has(name)) return failure('missing report', { name });
    const result = checkCase(c, received.get(name));
    counts[result.verdict]++;
    results.push({ name, ...result });
  }
  return { verdict: counts[missing] ? missing : counts[mismatch] ? mismatch : 'pass', counts, results };
}
