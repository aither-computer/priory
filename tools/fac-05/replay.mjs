import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { packets, revision } from './contracts.mjs';
import { grade } from './grade.mjs';
import { publicInput } from './public.mjs';

const start = performance.now();
const maxBytes = 256 * 1024;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const decode = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const addenda = [packets[0], packets[3]];
const inputs = ['Charter.md', 'QualificationReferences.md', `${packets[0]}/reference.md`,
  ...['Pipeline', 'Posterior', 'Effects', 'Training'].flatMap(m => [`${m}.tla`, `${m}.cfg`]),
  ...packets.flatMap(p => [`${p}/README.md`, `${p}/reports.md`]),
  ...addenda.map(p => `${p}/revision-2.md`)];
const reviews = [...packets.map(p => `${p}/review.md`), ...addenda.map(p => `${p}/revision-2-review.md`)];
const references = new URL('../../specs/', import.meta.url);
const inputDigest = '05024a4fc9f578ea3fcb28de1e3a3e3b4b731f1c09f92315375dd98575893c34';
const reviewDigest = '3c16d559a3d0b5a5a104c0d4020e935f745003e8c4b32b4c11afb6da6eba37fd';

class Refusal extends Error {
  constructor(verdict, reason) { super(reason); this.verdict = verdict; }
}

function read(path, verdict) {
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  } catch (error) {
    // No admissible submission. Do not reclassify a missing protected input
    // or an operational failure (permissions, I/O, descriptor exhaustion).
    if (verdict === 'insufficient evidence' && ['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)) {
      throw new Refusal(verdict, error.code);
    }
    throw error;
  }
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > maxBytes) throw new Refusal(verdict, 'expected bounded regular file');
    const bytes = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < bytes.length) {
      const n = readSync(fd, bytes, offset, bytes.length - offset);
      if (!n) throw new Refusal(verdict, 'truncated input');
      offset += n;
    }
    if (readSync(fd, Buffer.alloc(1))) throw new Refusal(verdict, 'unexpected trailing bytes');
    return bytes;
  } finally { closeSync(fd); }
}

// Hash a sorted sha256sum manifest. Parse the exact bytes already hashed.
function digest(root, paths, files) {
  const hash = createHash('sha256');
  for (const path of paths.toSorted()) {
    const bytes = read(new URL(path, root), 'invalid reference');
    hash.update(`${sha(bytes)}  ${path}\n`);
    files?.set(path, bytes);
  }
  return hash.digest('hex');
}

function reconcile(results) {
  const locked = new Map();
  if (digest(references, reviews, locked) !== reviewDigest) throw new Refusal('invalid reference', 'changed grading record');
  const answers = new Map();
  for (const [path, bytes] of locked) {
    const [packet, file] = path.split('/');
    const rev = file === 'review.md' ? '1' : '2';
    for (const [, id, verdict] of decode(bytes).matchAll(/^\| ([A-Z]) \| ([^|]+) \|/gm)) {
      const name = `${packet}@${rev}/${id}`;
      if (answers.has(name)) throw new Refusal('invalid reference', 'duplicate locked verdict');
      answers.set(name, verdict.toLowerCase());
    }
  }
  if (!results || results.length !== answers.size) throw new Refusal('invalid reference', 'incomplete reconciliation');
  return results.filter(r => answers.get(r.name) !== r.verdict).map(r => r.name);
}

function run(args, provenance) {
  const emit = args.length === 1 && args[0] === '--emit';
  const supplied = args.length === 2 && args[0] === '--grade';
  if (args.length && !emit && !supplied) throw new Refusal('unsupported', 'usage: replay.mjs [--emit | --grade FILE]');
  provenance.evaluator = digest(import.meta.url, ['contracts.mjs', 'grade.mjs', 'public.mjs', 'replay.mjs']);
  provenance.sources = digest(references, inputs);
  if (provenance.sources !== inputDigest) throw new Refusal('invalid reference', 'changed packet or model inputs');
  const bytes = supplied ? read(args[1], 'insufficient evidence') : Buffer.from(publicInput(revision));
  if (emit) { process.stdout.write(bytes); return; }
  provenance.input = sha(bytes);
  let input;
  try { input = JSON.parse(decode(bytes)); }
  catch (error) {
    if (error instanceof SyntaxError || error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA') {
      throw new Refusal('insufficient evidence', 'invalid UTF-8 JSON');
    }
    throw error;
  }
  const report = grade(input);
  if (supplied) {
    process.exitCode = report.verdict === 'pass' ? 0 : 1;
  } else {
    // Only the public calibration command may read keys, after all grades exist.
    report.disagreements = reconcile(report.results);
    provenance.reviews = reviewDigest;
    process.exitCode = report.disagreements.length ? 1 : 0;
  }
  return report;
}

const provenance = { revision, node: process.version, platform: process.platform, arch: process.arch };
let report;
try { report = run(process.argv.slice(2), provenance); }
catch (error) {
  if (error instanceof Refusal) report = { verdict: error.verdict, reason: error.message };
  else if (error.syscall) report = { verdict: 'infrastructure failure', reason: error.code };
  else throw error;
  process.exitCode = 2;
}
if (report) {
  const cost = { elapsedMs: performance.now() - start, peakRssKiB: process.resourceUsage().maxRSS };
  console.log(JSON.stringify({ schema: 'priory.fac05.result/1', provenance, ...report, cost }));
}
