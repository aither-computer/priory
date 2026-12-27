// FAC-06 preparation only. No caller-selected payload, inputs, mounts or limits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';

// Runs inside bwrap. Use only built-ins and synthetic data, even for the denials.
function probe(runtime) {
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const os = require('node:os');
  const net = require('node:net');

  assert.equal(os.hostname(), 'fac06');
  assert.equal(os.availableParallelism(), 1);
  assert.notEqual(process.getuid(), 0);
  assert.equal(process.cwd(), '/work');
  const stdin = fs.fstatSync(0);
  assert.ok(stdin.isCharacterDevice());
  assert.equal(stdin.rdev, 0x103); // Linux /dev/null, major 1 minor 3.
  const stdinBytes = fs.readSync(0, Buffer.alloc(1));
  assert.equal(stdinBytes, 0);
  assert.deepEqual({ ...process.env }, {
    PWD: '/work', TMPDIR: '/work', OMP_NUM_THREADS: '1', UV_THREADPOOL_SIZE: '1',
  });
  for (const path of ['/home', '/root', '/run', '/proc', '/sys', '/etc', '/tmp', '/dev/null']) {
    assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' });
  }
  fs.accessSync(runtime, fs.constants.R_OK | fs.constants.X_OK);
  assert.throws(() => fs.accessSync(runtime, fs.constants.W_OK), /EACCES|EROFS/);
  assert.throws(() => fs.mkdirSync('/outside'), { code: 'EROFS' });
  assert.deepEqual(fs.readdirSync('.'), []);
  fs.writeFileSync('sample', 'synthetic', { flag: 'wx' });
  assert.equal(fs.readFileSync('sample', 'utf8'), 'synthetic');
  assert.throws(() => fs.writeFileSync('excess', Buffer.alloc(128 * 1024)), { code: 'ENOSPC' });
  const { bsize, blocks, bfree } = fs.statfsSync('.');

  // No DNS or external target. Even a loopback listener must fail at socket().
  const server = net.createServer();
  server.once('listening', () => assert.fail('socket permitted'));
  server.once('error', ({ code }) => {
    assert.equal(code, 'EPERM');
    fs.writeSync(1, JSON.stringify({
      stdinBytes, socket: code, scratchLimit: bsize * blocks, scratchUsed: bsize * (blocks - bfree),
      guestMaxRSSKiB: process.resourceUsage().maxRSS,
    }));
  });
  server.listen(0, '127.0.0.1');
}

// Classic seccomp BPF, Linux x86-64 only. Load after bwrap has made the namespaces.
// Deny socket creation (including vsock), affinity changes and io_uring's alternate
// submission path. The only inherited channels are stdio to the trusted monitor.
export function filter() {
  const instructions = [];
  function emit(op, yes, no, value) {
    const ins = Buffer.alloc(8);
    ins.writeUInt16LE(op);
    ins[2] = yes;
    ins[3] = no;
    ins.writeUInt32LE(value, 4);
    instructions.push(ins);
  }
  emit(0x20, 0, 0, 4); // seccomp_data.arch
  emit(0x15, 1, 0, 0xc000003e); // AUDIT_ARCH_X86_64
  emit(0x06, 0, 0, 0x80000000); // KILL_PROCESS
  emit(0x20, 0, 0, 0); // seccomp_data.nr
  emit(0x35, 0, 1, 0x40000000); // exclude x32 syscall numbers
  emit(0x06, 0, 0, 0x80000000);
  for (const nr of [41, 53, 203, 425, 426, 427]) {
    emit(0x15, 0, 1, nr);
    emit(0x06, 0, 0, 0x50001); // ERRNO | EPERM
  }
  emit(0x06, 0, 0, 0x7fff0000); // ALLOW
  return Buffer.concat(instructions);
}

// Trusted service-side monitor, outside the guest. Check the actual cgroup files:
// a user manager may accept properties even without delegated controllers.
function monitor(closure, probe, filter) {
  const assert = require('node:assert/strict');
  const { spawnSync } = require('node:child_process');
  const { readFileSync } = require('node:fs');
  const read = path => readFileSync(path, 'utf8').trim();
  const [, group] = read('/proc/self/cgroup').match(/^0::(\/.*)$/m);
  const control = name => Number(read(`/sys/fs/cgroup${group}/${name}`));
  assert.equal(control('memory.max'), 256 * 1024 * 1024);
  assert.equal(control('memory.swap.max'), 0);
  assert.equal(control('pids.max'), 32);
  assert.equal(require('node:os').availableParallelism(), 1);

  const options = [
    '--unshare-user', '--disable-userns', '--unshare-pid', '--unshare-ipc',
    '--unshare-net', '--unshare-uts', '--unshare-cgroup', '--hostname', 'fac06',
    '--die-with-parent', '--new-session', '--cap-drop', 'ALL', '--clearenv',
    ...closure.flatMap(path => ['--ro-bind', path, path]),
    '--size', '65536', '--tmpfs', '/work',
    '--remount-ro', '/', '--chdir', '/work', '--setenv', 'PWD', '/work',
    '--setenv', 'TMPDIR', '/work', '--setenv', 'OMP_NUM_THREADS', '1',
    '--setenv', 'UV_THREADPOOL_SIZE', '1', '--seccomp', '3', '--',
    process.execPath, '--v8-pool-size=1', '--input-type=commonjs', '--eval',
  ];
  // spawnSync supplies bytes on fd 0. Move that pipe to fd 3 before
  // bubblewrap consumes it; Node must inherit a valid, inert fd 0.
  const maxBuffer = 4096;
  function guest(script) {
    return spawnSync('/bin/sh', [
      '-c', 'exec /usr/sbin/bwrap "$@" 3<&0 </dev/null', 'fac06', ...options, script,
    ], { cwd: '/', env: {}, input: filter(), maxBuffer, killSignal: 'SIGKILL' });
  }
  const result = guest(`(${probe})(${JSON.stringify(process.execPath)})`);
  if (result.error) throw result.error;
  assert.equal(result.stderr.length, 0, result.stderr.toString());
  assert.equal(result.status, 0, `guest failed: ${result.signal ?? result.status}`);
  const observation = JSON.parse(result.stdout);

  // A separate, finite overflow witness, not a retry. No other failure qualifies.
  const excess = guest("require('node:fs').writeSync(1, Buffer.alloc(8192, 65))");
  assert.equal(excess.error?.code, 'ENOBUFS');
  assert.equal(excess.stderr.length, 0);
  assert.ok(excess.stdout.length > maxBuffer && excess.stdout.every(byte => byte === 65));
  process.stdout.write(JSON.stringify({
    ...observation, overflow: excess.error.code, outputBytes: result.stdout.length,
    servicePeakBytes: control('memory.peak'),
  }));
}

export function isolationProbe() {
  assert.equal(process.platform, 'linux');
  assert.equal(process.arch, 'x64');
  assert.notEqual(process.getuid(), 0);
  assert.match(process.version, /^v22\./);
  const runtime = realpathSync(process.execPath);
  // The site profile's nodejs output links to nodejs-slim. Bind the
  // actual executable's closure, not npm and the rest of the wrapper.
  assert.match(runtime, /^\/nix\/store\/[a-z0-9]{32}-nodejs(?:-slim)?-22\.\d+\.\d+\/bin\/node$/);
  const root = runtime.slice(0, -'/bin/node'.length);
  const closure = execFileSync('/nix/var/nix/profiles/default/bin/nix-store', ['-qR', root], {
    cwd: '/', env: { HOME: '/nonexistent' }, timeout: 5000, encoding: 'utf8',
  }).trim().split('\n');
  assert.ok(closure.includes(root));
  for (const path of closure) assert.match(path, /^\/nix\/store\/[a-z0-9]{32}-[\w.+?=-]+$/);

  const [, cpu] = readFileSync('/proc/self/status', 'utf8').match(/^Cpus_allowed_list:\s*(\d+)/m);
  const start = performance.now();
  const output = execFileSync('/usr/sbin/systemd-run', [
    '--user', '--quiet', '--pipe', '--wait', '--collect', '--service-type=exec',
    '-p', 'WorkingDirectory=/', '-p', 'NoNewPrivileges=yes', '-p', 'LimitCORE=0',
    '-p', `CPUAffinity=${cpu}`, '-p', 'TasksMax=32', '-p', 'MemoryMax=256M',
    '-p', 'MemorySwapMax=0', '-p', 'OOMPolicy=kill', '-p', 'RuntimeMaxSec=8s',
    '-p', 'TimeoutStartSec=5s', '-p', 'KillMode=control-group', '-p', 'KillSignal=SIGKILL',
    '/usr/bin/env', '-i', runtime, '--v8-pool-size=1', '--input-type=commonjs', '-',
  ], {
    cwd: '/', env: { XDG_RUNTIME_DIR: `/run/user/${process.getuid()}` },
    input: `(${monitor})(${JSON.stringify(closure)}, ${probe}, ${filter});`,
    timeout: 15000, maxBuffer: 64 * 1024, killSignal: 'SIGKILL',
  });
  return { ...JSON.parse(output), wallMs: performance.now() - start };
}
