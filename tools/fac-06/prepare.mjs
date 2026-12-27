// Operator-side preflight. No wheel installer, imports or reference driver.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  closeSync, constants, createReadStream, fstatSync, lstatSync, mkdirSync, mkdtempSync,
  openSync, opendirSync, readdirSync, readFileSync, realpathSync, rmSync, statfsSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const pins = {
  'artifacts.tsv': 'a346aceeb6105a953244aaa1890f13b4650eacf3e1a61748b4cdc56f71aa152d',
  'native.tsv': '88740f4da23f200b630c542804e6a073a0ef41818eca0dcec9c5d16e21562c45',
  'bundled.tsv': '5f141d4af72cb994c5e96d966588b8a7f703891f2d450e294c3a55f6ae7e1c1d',
};

function table(name) {
  const bytes = readFileSync(join(here, name));
  if (createHash('sha256').update(bytes).digest('hex') !== pins[name]) throw Error(`changed lock: ${name}`);
  const [header, ...rows] = bytes.toString('utf8').trimEnd().split('\n');
  const keys = header.split('\t');
  return rows.map(line => Object.fromEntries(line.split('\t').map((s, i) => [keys[i], s])));
}

const GiB = 1024 ** 3;
const caDigest = '81ffe9877138a9e9bee56e067479a5abd59c65cdbb310d830b13108e1afe4e33';
const elapsed = start => Math.round(performance.now() - start);

// Bypass the service supervisor's buffers: a group kill cannot run its
// failure handler. systemd-run --pipe connects fd 2 to the outer bounded
// capture. The last pipe is private bubblewrap status, never a diagnostic.
export function guestStdio(fds) {
  return ['pipe', 'pipe', 2, ...fds, 'pipe'];
}

function run(command, args, input, { fds = [], timeout = 120000, phase } = {}) {
  const stdio = phase ? guestStdio(fds) : ['pipe', 'pipe', 'pipe'];
  if (phase) args.unshift('--json-status-fd', String(stdio.length - 1));
  const child = spawnSync(command, args, {
    encoding: 'utf8', input, stdio, maxBuffer: 1 << 20, timeout, killSignal: 'SIGKILL',
  });
  if (child.error || child.status !== 0) {
    const exit = phase && child.output?.at(-1)?.match(/"exit-code"\s*:\s*(\d+)/)?.[1];
    const detail = phase ? ` (${phase}, guest exit ${exit ?? 'unreported'})` : '';
    const failure = child.error ?? Error(`${basename(command)} exited ${child.signal ?? child.status}`);
    failure.message += detail;
    if (child.stderr?.trim()) failure.message += `: ${child.stderr.trim()}`;
    throw failure;
  }
  return child.stdout;
}

function verifyRuntime() {
  const native = table('native.tsv');
  const python = native.find(row => row.path.endsWith('-python3-3.12.16')).path;
  const uv = native.find(row => row.path.endsWith('-uv-0.13.13')).path;
  const paths = JSON.parse(run('nix', ['--offline', 'path-info', '-r', '--json', '--json-format', '1', python, uv]));
  if (Object.keys(paths).length !== native.length) throw Error('unexpected Nix closure');
  for (const { path, narHash, narBytes } of native) {
    if (paths[path]?.narHash !== narHash || paths[path].narSize !== Number(narBytes)) throw Error(`NAR drift: ${path}`);
  }
  // path-info alone checks the store database, not the bytes on disk.
  run('nix', ['--offline', 'store', 'verify', '-r', python, uv]);
  return {
    python: `${python}/bin/python3`, uv: `${uv}/bin/uv`, paths: Object.keys(paths),
    pythonPaths: native.filter(row => row.scope === 'runtime').map(row => row.path),
  };
}

// Direct children stay in the setup cgroup. A nested systemd-run would
// instead create siblings with independent memory and time allowances.
function sandbox(network, paths, mounts, command, input, fds = []) {
  const ca = realpathSync(process.env.SSL_CERT_FILE);
  if (!/^\/nix\/store\/[a-z0-9]{32}-nss-cacert-[\d.]+\/etc\/ssl\/certs\/ca-bundle\.crt$/.test(ca)
      || createHash('sha256').update(readFileSync(ca)).digest('hex') !== caDigest) {
    throw Error('unexpected site profile CA bundle');
  }
  return JSON.parse(run('/usr/sbin/bwrap', [
    '--unshare-all', '--unshare-user', '--disable-userns',
    ...(network ? ['--share-net', '--ro-bind', realpathSync('/etc/resolv.conf'), '/etc/resolv.conf'] : ['--unshare-net']),
    '--new-session', '--die-with-parent', '--cap-drop', 'ALL', '--clearenv', '--proc', '/proc', '--dev', '/dev',
    '--size', String(GiB), '--tmpfs', '/tmp', '--chdir', '/tmp', '--setenv', 'HOME', '/tmp',
    '--ro-bind', ca, '/ca.pem', ...paths.flatMap(path => ['--ro-bind', path, path]),
    ...mounts, '--remount-ro', '/', '--', ...command,
  ], JSON.stringify(input), {
    fds, timeout: network ? 900000 : 120000,
    phase: network ? `acquire ${input.packet}` : `verify ${input.root}`,
  }));
}

function acquire(runtime, packet, directory, files, remaining) {
  mkdirSync(directory, { mode: 0o700 });
  return sandbox(true, runtime.pythonPaths, [
    '--ro-bind', join(here, 'download.py'), '/download.py', '--bind', directory, '/out',
  ], [runtime.python, '-I', '-S', '-B', '/download.py'], { packet, files, remaining });
}

async function verify(directory, files, runtime) {
  const dir = openSync(directory, constants.O_DIRECTORY | constants.O_NOFOLLOW);
  const fds = [];
  try {
    const stage = `/proc/self/fd/${dir}`;
    const stat = fstatSync(dir);
    if (stat.uid !== process.getuid() || (stat.mode & 0o077)) throw Error('need a private staging directory');
    if (readdirSync(stage).length !== files.length) throw Error('missing or extra artifact');
    const mounts = ['--ro-bind', join(here, 'inventory.py'), '/inventory.py'];
    let stagedDiskBytes = 0;
    for (const file of files) {
      const fd = openSync(join(stage, file.filename), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const info = fstatSync(fd);
      if (!info.isFile() || info.size !== Number(file.bytes) || info.nlink !== 1
          || info.uid !== process.getuid() || (info.mode & 0o077)) {
        closeSync(fd);
        throw Error(`expected private single-link file of locked size: ${file.filename}`);
      }
      stagedDiskBytes += info.blocks * 512;
      if (file.kind === 'wheel') {
        // Copy from the checked descriptor, not a reopened path. The guest
        // hashes these private read-only snapshots before parsing any ZIP.
        fds.push(fd);
        mounts.push('--ro-bind-data', String(fds.length + 2), `/wheels/${file.filename}`);
      } else {
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(null, { fd, end: info.size })) hash.update(chunk);
        if (hash.digest('hex') !== file.sha256) throw Error(`digest mismatch: ${file.filename}`);
      }
    }
    const wheels = files.filter(file => file.kind === 'wheel');
    const libraries = table('bundled.tsv').filter(row => wheels.some(w => w.name === row.package))
      .map(row => [row.package, row.member, Number(row.bytes), row.sha256]);
    const root = files.find(file => file.kind === 'source');
    const receipt = sandbox(false, runtime.paths, mounts,
      [runtime.python, '-I', '-S', '-B', '/inventory.py', runtime.uv],
      { wheels, libraries, root: `${root.name}==${root.version}` }, fds);
    return { stagedDiskBytes, ...receipt };
  } finally {
    for (const fd of fds) closeSync(fd);
    closeSync(dir);
  }
}

function privateTmpfs(path) {
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077)
      || realpathSync(path) !== path || statfsSync(path).type !== 0x01021994) {
    throw Error('use a private directory on tmpfs with no symlink components');
  }
}

// Validate the aggregate before runtime inspection or the first guest. A
// bounded scan rejects even an arbitrarily large directory at its fifth entry.
export function packetPlan(mode, packet, directory) {
  if (packet !== 'all') return [packet];
  const ids = ['Q1', 'Q2', 'Q3', 'Q4'];
  if (mode === 'fetch') {
    mkdirSync(directory, { mode: 0o700 });
    return ids;
  }
  const missing = new Set(ids);
  const root = opendirSync(directory, { bufferSize: 1 });
  try {
    for (let entry; (entry = root.readSync()) !== null;) {
      if (!entry.isDirectory() || !missing.delete(entry.name)) throw Error('unexpected aggregate entry');
    }
    if (missing.size) throw Error('missing packet directory');
  } finally {
    root.closeSync();
  }
  return ids;
}

// A user manager can accept CPUQuota without a delegated CPU controller.
// cpu.max is quota and period in microseconds, not a CPU affinity mask.
export function setupControls(directory) {
  const read = name => readFileSync(join(directory, name), 'utf8').trim();
  const cpu = /^([1-9][0-9]*)[ \t]+([1-9][0-9]*)$/.exec(read('cpu.max'));
  if (!cpu || cpu[1] !== cpu[2]) throw Error('need a one-CPU setup quota');
  const control = name => Number(read(name));
  if (control('memory.max') !== 4 * GiB || control('memory.swap.max') !== 0
      || control('pids.max') !== 128) throw Error('setup cgroup limits missing');
  return control;
}

async function setup(mode, packet, directory) {
  const [, group] = readFileSync('/proc/self/cgroup', 'utf8').match(/^0::(\/.*)$/m);
  const control = setupControls(join('/sys/fs/cgroup', group));
  privateTmpfs(process.env.HOME);
  privateTmpfs(mode === 'fetch' ? dirname(directory) : directory);
  const packets = packetPlan(mode, packet, directory);
  const runtime = verifyRuntime();
  let transferBytes = 0;
  const receipts = [];
  for (const id of packets) {
    const start = performance.now();
    const dest = packet === 'all' ? join(directory, id) : directory;
    const files = table('artifacts.tsv').filter(row => row.packets.includes(id[1]));
    for (const file of files) file.filename = decodeURIComponent(basename(new URL(file.url).pathname));
    const bytes = files.reduce((sum, f) => sum + Number(f.bytes), 0);
    const remaining = 4 * GiB - transferBytes;
    if (bytes > remaining) throw Error('transfer limit');
    const download = mode === 'fetch' ? acquire(runtime, id, dest, files, remaining) : null;
    if (download) {
      if (!Number.isSafeInteger(download.tcpBytes) || download.tcpBytes < bytes || download.tcpBytes > remaining) {
        throw Error('invalid acquisition accounting');
      }
      transferBytes += download.tcpBytes;
    }
    const acquisitionMs = elapsed(start);
    privateTmpfs(dest);
    const offline = await verify(dest, files, runtime);
    receipts.push({ packet: id, bytes, archives: files.length, acquisitionMs, download, offline, wallMs: elapsed(start) });
  }
  return {
    mode, receipts, narPaths: runtime.paths.length, pins, caDigest, transferBytes,
    supervisorMaxRSSKiB: process.resourceUsage().maxRSS, servicePeakBytes: control('memory.peak'),
    serviceMs: Math.round(performance.now()),
  };
}

if (typeof import.meta.main !== 'boolean') throw Error('need the pinned Node runtime');
if (import.meta.main) {
  const [mode, packet, destination, ...rest] = process.argv.slice(2);
  if (!['fetch', 'verify'].includes(mode) || !/^(Q[1-4]|all)$/.test(packet) || !destination || rest.length) {
    throw Error('usage: node prepare.mjs fetch|verify Q1|Q2|Q3|Q4|all PRIVATE_DIRECTORY');
  }
  const directory = resolve(destination);
  if (process.env.FAC06_SERVICE === '1') {
    console.log(JSON.stringify(await setup(mode, packet, directory)));
  } else {
    const start = performance.now();
    const home = mkdtempSync('/tmp/fac06-home-');
    try {
      const result = run('/usr/sbin/systemd-run', [
        '--user', '--quiet', '--pipe', '--wait', '--collect', '--service-type=exec', '--expand-environment=no',
        '-p', 'WorkingDirectory=/', '-p', 'CPUQuota=100%', '-p', 'TasksMax=128', '-p', 'MemoryMax=4G',
        '-p', 'MemorySwapMax=0', '-p', 'OOMPolicy=kill', '-p', 'NoNewPrivileges=yes', '-p', 'LimitCORE=0',
        '-p', 'RuntimeMaxSec=1200s', '-p', 'KillMode=control-group', '-p', 'KillSignal=SIGKILL',
        '/usr/bin/env', '-i', `HOME=${home}`, `TMPDIR=${home}`, 'FAC06_SERVICE=1',
        'PATH=/nix/var/nix/profiles/default/bin:/usr/bin', 'NIX_CONFIG=experimental-features = nix-command',
        `SSL_CERT_FILE=${realpathSync(process.env.SSL_CERT_FILE)}`,
        realpathSync(process.execPath), import.meta.filename, mode, packet, directory,
      ], '', { timeout: 1210000 });
      console.log(JSON.stringify({ ...JSON.parse(result), wallMs: elapsed(start), receiptBytes: Buffer.byteLength(result) }));
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
}
