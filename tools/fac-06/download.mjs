// Network namespace helper for prepare.mjs. The only writable host mount
// is a newly created private directory. Nothing downloaded runs here.
import { get } from 'node:https';
import { connect } from 'node:net';
import { connect as secure } from 'node:tls';
import { readFileSync, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';

// The cleared namespace has no default OpenSSL trust path. Use only the
// reviewed public roots, never inherited user or proxy configuration.
const ca = readFileSync('/ca.pem');
const { files, remaining } = JSON.parse(readFileSync(0, 'utf8'));
let tcpBytes = 0;

for (const { url, filename, bytes } of files) {
  if (!/^https:\/\/(files\.pythonhosted\.org\/packages|download-r2\.pytorch\.org\/whl\/cpu)\//.test(url)
      || !/^[\w.+-]+\.(whl|tar\.gz)$/.test(filename)) throw Error('unexpected package origin or filename');
  // Meter the underlying TCP stream, not just decoded HTTP bodies. Leave
  // headroom for in-flight TLS records when cutting off a connection.
  const host = new URL(url).hostname;
  const signal = AbortSignal.timeout(120000);
  // TLS owns the underlying handle once wrapped. Only observe the TCP
  // counters; cancellation and teardown must go through the TLS socket.
  const socket = connect({ host, port: 443 });
  const tls = secure({ socket, servername: host, ca, signal });
  const used = () => socket.bytesRead + socket.bytesWritten;
  const limit = remaining - tcpBytes - (1 << 20);
  function checkBudget() {
    if (used() > limit) tls.destroy(Error('transfer limit'));
  }
  const timer = setInterval(checkBudget, 100);
  try {
    const response = await new Promise((resolve, reject) => {
      get(url, { createConnection: () => tls, signal }, resolve).on('error', reject);
    });
    if (response.statusCode !== 200 || response.headers['content-length'] !== bytes || response.headers['transfer-encoding']) {
      response.destroy();
      throw Error(`unexpected HTTP status or length: ${filename} (${response.statusCode})`);
    }
    response.on('data', checkBudget);
    await pipeline(response, createWriteStream(`/out/${filename}`, { flags: 'wx', mode: 0o600 }));
    if (used() < Number(bytes) || used() > limit) throw Error(`invalid TCP byte count: ${filename}`);
    tcpBytes += used();
  } finally {
    clearInterval(timer);
    tls.destroy();
  }
}
console.log(JSON.stringify({ tcpBytes, maxRSSKiB: process.resourceUsage().maxRSS }));
