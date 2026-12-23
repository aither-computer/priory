// Operator-side preflight. No wheel installer, imports or reference driver.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { constants, createReadStream, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const pins = {
  'artifacts.tsv': 'a346aceeb6105a953244aaa1890f13b4650eacf3e1a61748b4cdc56f71aa152d',
  'native.tsv': '1cb81bb52c27585ff09395d894e2b4761719a1bfb7abe55494cd2ecf6bb618f2',
  'bundled.tsv': '5f141d4af72cb994c5e96d966588b8a7f703891f2d450e294c3a55f6ae7e1c1d',
};

function table(name) {
  const bytes = readFileSync(join(here, name));
  if (createHash('sha256').update(bytes).digest('hex') !== pins[name]) throw Error(`changed lock: ${name}`);
  const [header, ...rows] = bytes.toString('utf8').trimEnd().split('\n');
  const keys = header.split('\t');
  return rows.map(line => Object.fromEntries(line.split('\t').map((s, i) => [keys[i], s])));
}

function run(command, args, input) {
  return execFileSync(command, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'], maxBuffer: 1 << 20 });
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
  return { python: `${python}/bin/python3`, uv: `${uv}/bin/uv`, paths: Object.keys(paths) };
}

function sandbox(network, paths, mounts, command, input) {
  return run('systemd-run', ['--user', '--quiet', '--pipe', '--wait', '--collect',
    '-p', 'CPUQuota=100%', '-p', 'MemoryMax=4G', '-p', 'MemorySwapMax=0',
    '-p', `RuntimeMaxSec=${network ? 900 : 120}s`, '-p', 'NoNewPrivileges=yes', '-p', 'KillMode=control-group',
    '--', '/usr/sbin/bwrap', '--unshare-all', '--unshare-user', '--disable-userns',
    ...(network ? ['--share-net', '--ro-bind', realpathSync('/etc/resolv.conf'), '/etc/resolv.conf'] : ['--unshare-net']),
    '--new-session', '--die-with-parent', '--cap-drop', 'ALL', '--clearenv', '--proc', '/proc', '--dev', '/dev',
    '--size', '1073741824', '--tmpfs', '/tmp', '--chdir', '/tmp', '--setenv', 'HOME', '/tmp',
    ...paths.flatMap(path => ['--ro-bind', path, path]), ...mounts, '--', ...command], input);
}

function acquire(directory, files) {
  const node = realpathSync(process.execPath);
  const paths = run('nix-store', ['-qR', node]).trim().split('\n');
  const ca = realpathSync(process.env.SSL_CERT_FILE);
  if (!/^\/nix\/store\/[a-z0-9]{32}-nss-cacert-[\d.]+\/etc\/ssl\/certs\/ca-bundle\.crt$/.test(ca)) {
    throw Error('expected the site profile’s Nix CA bundle');
  }
  mkdirSync(directory, { mode: 0o700 });
  sandbox(true, paths, ['--ro-bind', ca, '/ca.pem',
    '--ro-bind', join(here, 'download.mjs'), '/download.mjs', '--bind', directory, '/out'],
    [node, '/download.mjs'], JSON.stringify(files));
}

async function verify(directory, files, runtime) {
  const dir = lstatSync(directory);
  if (!dir.isDirectory() || dir.uid !== process.getuid() || (dir.mode & 0o077)) throw Error('need a private staging directory');
  if (readdirSync(directory).length !== files.length) throw Error('missing or extra artifact');
  const mounts = [];
  const expected = [];
  for (const file of files) {
    const path = join(directory, file.filename);
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size !== Number(file.bytes)) throw Error(`wrong file type or size: ${file.filename}`);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path, { flags: constants.O_RDONLY | constants.O_NOFOLLOW, end: stat.size })) {
      hash.update(chunk);
    }
    if (hash.digest('hex') !== file.sha256) throw Error(`digest mismatch: ${file.filename}`);
    if (file.kind === 'wheel') {
      mounts.push('--ro-bind', path, `/wheels/${file.filename}`);
      expected.push(`${file.name}==${file.version}`);
    }
  }
  const wheels = files.filter(file => file.kind === 'wheel');
  const libraries = table('bundled.tsv').filter(row => wheels.some(w => w.name === row.package))
    .map(row => [row.package, row.member, Number(row.bytes), row.sha256]);
  const inventory = sandbox(false, runtime.paths, [...mounts, '--ro-bind', join(here, 'inventory.py'), '/inventory.py'],
    [runtime.python, '-I', '-S', '-B', '/inventory.py'], JSON.stringify(wheels));
  if (JSON.stringify(JSON.parse(inventory)) !== JSON.stringify(libraries)) throw Error('bundled library drift');
  // Resolve from only the root. Listing every package as a root would hide
  // superfluous dependencies. No source archive is visible to the resolver.
  const root = files.find(file => file.kind === 'source');
  const result = sandbox(false, runtime.paths, mounts, [runtime.uv, '--offline', '--no-config', '--no-cache',
    '--no-python-downloads', 'pip', 'compile', '--no-index', '--find-links', '/wheels', '--only-binary', ':all:',
    '--python', runtime.python, '--python-platform', 'x86_64-manylinux_2_28', '--no-annotate', '--no-header', '-'],
    `${root.name}==${root.version}\n`);
  if (result.trim().split('\n').sort().join('\n') !== expected.sort().join('\n')) throw Error('wheel closure differs from lock');
}

const [mode, packet, destination, ...rest] = process.argv.slice(2);
if (!['fetch', 'verify'].includes(mode) || !/^Q[1-4]$/.test(packet) || !destination || rest.length) {
  throw Error('usage: node prepare.mjs fetch|verify Q1|Q2|Q3|Q4 PRIVATE_DIRECTORY');
}
const files = table('artifacts.tsv').filter(row => row.packets.includes(packet[1]));
for (const file of files) file.filename = decodeURIComponent(basename(new URL(file.url).pathname));
const bytes = files.reduce((sum, f) => sum + Number(f.bytes), 0);
if (bytes > 4 * 1024 ** 3) throw Error('transfer limit');
const directory = resolve(destination);
const runtime = verifyRuntime();
if (mode === 'fetch') acquire(directory, files);
await verify(directory, files, runtime);
console.log(JSON.stringify({ packet, bytes, archives: files.length, narPaths: runtime.paths.length, pins }));
