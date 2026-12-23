// Network namespace helper for prepare.mjs. The only writable host mount
// is a newly created private directory. Nothing downloaded runs here.
import { createHash } from 'node:crypto';
import { get } from 'node:https';
import { readFileSync, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';

// The cleared namespace has no default OpenSSL trust path. Use only the
// reviewed public roots, never inherited user or proxy configuration.
const ca = readFileSync('/ca.pem');
if (createHash('sha256').update(ca).digest('hex') !== '81ffe9877138a9e9bee56e067479a5abd59c65cdbb310d830b13108e1afe4e33') {
  throw Error('unexpected acquisition CA bundle');
}

function request(url) {
  return new Promise((resolve, reject) => {
    get(url, { ca, agent: false, signal: AbortSignal.timeout(120000) }, resolve).on('error', reject);
  });
}

for (const { url, filename, bytes } of JSON.parse(readFileSync(0, 'utf8'))) {
  if (!/^https:\/\/(files\.pythonhosted\.org\/packages|download-r2\.pytorch\.org\/whl\/cpu)\//.test(url)
      || !/^[\w.+-]+\.(whl|tar\.gz)$/.test(filename)) throw Error('unexpected package origin or filename');
  const response = await request(url);
  if (response.statusCode !== 200 || response.headers['content-length'] !== bytes || response.headers['transfer-encoding']) {
    response.destroy();
    throw Error(`unexpected HTTP status or length: ${filename} (${response.statusCode})`);
  }
  await pipeline(response, createWriteStream(`/out/${filename}`, { flags: 'wx', mode: 0o600 }));
}
