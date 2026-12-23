import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isolationProbe } from './isolate.mjs';

test('FAC-06 offline control: private scratch, denied socket and bounded output', t => {
  const result = isolationProbe();
  t.diagnostic(JSON.stringify(result));
  assert.equal(result.stdinBytes, 0);
  assert.equal(result.socket, 'EPERM');
  assert.equal(result.scratchLimit, 65536);
  assert.equal(result.scratchUsed, result.scratchLimit);
  assert.equal(result.overflow, 'ENOBUFS');
  assert.ok(result.outputBytes > 0 && result.outputBytes <= 4096);
  assert.ok(result.guestMaxRSSKiB > 0 && result.guestMaxRSSKiB <= 256 * 1024);
  assert.ok(result.servicePeakBytes > 0 && result.servicePeakBytes <= 256 * 1024 * 1024);
  assert.ok(result.wallMs > 0 && result.wallMs < 15000);
});
