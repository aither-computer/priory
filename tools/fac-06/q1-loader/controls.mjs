// FAC-06 A: a closed, synthetic rehearsal. No executable inputs or installation path.
import { createHash } from 'node:crypto';
import fs, {
  constants, fstatSync, lstatSync, mkdtempSync, openSync, readFileSync, readdirSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const sha = data => createHash('sha256').update(data).digest('hex');
const pins = {
  artifacts: 'a346aceeb6105a953244aaa1890f13b4650eacf3e1a61748b4cdc56f71aa152d',
  native: '88740f4da23f200b630c542804e6a073a0ef41818eca0dcec9c5d16e21562c45',
  bundled: '5f141d4af72cb994c5e96d966588b8a7f703891f2d450e294c3a55f6ae7e1c1d',
};

function requireFact(condition, reason) {
  if (!condition) throw new Error(reason);
}

function lock(name) {
  const data = readFileSync(new URL(`../${name}.tsv`, import.meta.url));
  requireFact(sha(data) === pins[name], `lock drift: ${name}`);
  const [header, ...lines] = data.toString('utf8').trimEnd().split('\n');
  const fields = header.split('\t');
  return lines.map(line => Object.fromEntries(line.split('\t').map((v, i) => [fields[i], v])));
}

// Only metadata is read. The source identifies the release, never a loadable input.
const artifacts = lock('artifacts').filter(row => row.packets.includes('1'));
const wheels = artifacts.filter(row => row.kind === 'wheel');
const runtime = lock('native').filter(row => row.scope === 'runtime');
const libraries = lock('bundled').filter(row => wheels.some(w => w.name === row.package));
const python = runtime.find(row => row.path.endsWith('-python3-3.12.16'));
const bytes = rows => rows.reduce((n, row) => n + Number(row.bytes), 0);
requireFact(wheels.length === 7 && bytes(wheels) === 61_505_621 && artifacts.length === 8
  && bytes(artifacts) === 69_439_560 && runtime.length === 23 && python && libraries.length === 7,
  'Q1 inventory');

// A marker describes a wheel identity; it is neither that wheel nor executable code.
const markers = wheels.map(w => ({
  file: `${w.name}.marker`,
  content: Buffer.from(`synthetic/Q1 ${w.name} ${w.version} ${w.sha256}\n`),
}));
const root = '/synthetic/Q1';
const origins = wheels.map(w => [w.name, w.version, `${root}/${w.name}.marker`]);
const native = libraries.map(row => [`${root}/${row.member}`, row.sha256]);
const subject = sha(JSON.stringify({ pins, packet: 'Q1', kind: 'synthetic-v1' }));

const expected = {
  subject, interpreter: `${python.path}/bin/python3`, abi: 'cp312-x86_64-linux',
  runtime: runtime.map(r => r.path), origins, native,
  networkAttempts: 0, cacheReads: 0, writers: 0, readOnly: true, threads: 1, cpuOnly: true,
};

// Synchronous only. Always try each cleanup, even if an earlier one failed.
// A failed close is never retried. Preserve the first diagnostic across nested scopes.
function withCleanup(work, ...cleanups) {
  const errors = [];
  let result;
  try { result = work(); } catch (error) { errors.push(error); }
  for (const cleanup of cleanups) {
    try { cleanup(); } catch (error) { errors.push(error); }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) {
    throw new AggregateError(errors, errors[0]?.message ?? 'rehearsal failed', { cause: errors[0] });
  }
  return result;
}

// Caller supplies a private, quiescent test directory. Never reopen its paths for use.
function snapshot(dir, sealed = false) {
  const rootStat = lstatSync(dir);
  requireFact(rootStat.isDirectory() && rootStat.uid === process.getuid() && !(rootStat.mode & 0o077),
    'private directory');
  if (sealed) requireFact(!(rootStat.mode & 0o222), 'writable tree');
  const names = new Set(readdirSync(dir));
  for (const { file } of markers) requireFact(names.delete(file), `missing: ${file}`);
  requireFact(names.size === 0, 'extra file');
  return markers.map(({ file, content }) => {
    const path = join(dir, file);
    const before = lstatSync(path);
    requireFact(before.isFile() && before.nlink === 1, `linked or nonregular: ${file}`);
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    return withCleanup(() => {
      const stat = fstatSync(fd);
      requireFact(stat.dev === before.dev && stat.ino === before.ino && stat.isFile()
        && stat.nlink === 1 && stat.uid === process.getuid() && !(stat.mode & 0o077), `file identity: ${file}`);
      if (sealed) requireFact(!(stat.mode & 0o222), `writable marker: ${file}`);
      requireFact(stat.size === content.length, `size: ${file}`);
      const copy = readFileSync(fd);
      requireFact(copy.equals(content), `content: ${file}`);
      return copy;
    }, () => fs.closeSync(fd));
  });
}

// A separate observer would have to enforce and supply these values in B. The
// combined stream limit includes stderr and is checked before decoding stdout.
function observe({ elapsedMs, peakBytes, exit, stdout, stderr }) {
  requireFact(Number.isSafeInteger(elapsedMs) && elapsedMs >= 0 && elapsedMs < 120_000, 'deadline');
  requireFact(Number.isSafeInteger(peakBytes) && peakBytes > 0 && peakBytes <= 4 * 2 ** 30, 'memory');
  requireFact(Buffer.isBuffer(stdout) && Buffer.isBuffer(stderr), 'capture missing');
  requireFact(stdout.length + stderr.length <= 2 ** 20, 'output overflow');
  requireFact(exit === 0, 'unsuccessful exit');
  requireFact(stderr.length === 0, 'unexpected stderr');
  let data;
  try { data = JSON.parse(stdout.toString('utf8')); } catch { throw new Error('malformed report'); }
  // Reject duplicate JSON keys, invalid UTF-8, trailing frames and noncanonical encodings.
  requireFact(stdout.equals(Buffer.from(JSON.stringify(data))), 'noncanonical report');
  requireFact(data !== null && typeof data === 'object'
    && isDeepStrictEqual(Object.keys(data).sort(), Object.keys(expected).sort()), 'report fields');
  for (const [key, value] of Object.entries(expected)) {
    requireFact(isDeepStrictEqual(data[key], value), `observation: ${key}`);
  }
}

// Charge both phases against one budget. These are simulated incremental costs,
// not two separate allowances. Overlapping scratch counts in the combined peak.
function setupCosts({ fetchMs, stageMs, transferBytes, peakScratch, peakMemory }) {
  const GiB = 2 ** 30;
  const fields = [fetchMs, stageMs, transferBytes, peakScratch, peakMemory];
  requireFact(fields.every(n => Number.isSafeInteger(n) && n >= 0), 'invalid accounting');
  requireFact(fetchMs + stageMs < 1_200_000, 'setup deadline');
  requireFact(transferBytes <= 4 * GiB, 'transfer');
  requireFact(peakScratch > 0 && peakScratch <= 12 * GiB, 'scratch');
  requireFact(peakMemory > 0 && peakMemory <= 4 * GiB, 'setup memory');
}

export function rehearse(dir, costs, monitor) {
  setupCosts(costs);
  const inputs = snapshot(dir);
  const stage = mkdtempSync(join(tmpdir(), 'q1-markers-'));
  return withCleanup(() => {
    // Only the seven exact text markers can reach this temporary tree.
    inputs.forEach((copy, i) => writeFileSync(join(stage, markers[i].file), copy,
      { mode: 0o400, flag: 'wx' }));
    fs.chmodSync(stage, 0o500);
    const sealed = snapshot(stage, true);
    observe(monitor);
    return { kind: 'synthetic-only', subject, markers: sealed.length };
  }, () => fs.chmodSync(stage, 0o700), () => fs.rmSync(stage, { recursive: true }));
}
