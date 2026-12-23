// Network namespace helper for prepare.mjs. The only writable host mount
// is a newly created private directory. Nothing downloaded runs here.
import { get } from 'node:https';
import { readFileSync, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';

function request(url) {
  return new Promise((resolve, reject) => {
    get(url, { agent: false, signal: AbortSignal.timeout(120000) }, resolve).on('error', reject);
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
