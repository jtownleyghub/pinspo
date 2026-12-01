import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { downloadFirst } from '../src/download.js';

test('downloadFirst falls through to the first working image', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return url.endsWith('/1') ? new Response('nope', { status: 404 })
      : new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/webp' } });
  };
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const r = await downloadFirst(['https://x/1', 'https://x/2'], join(dir, '001-mobbin-a'), { fetchImpl });
  assert.equal(r.ok, true);
  assert.equal(r.url, 'https://x/2');
  assert.equal(r.ext, 'webp');
  assert.ok(r.path.endsWith('001-mobbin-a.webp'));
  assert.equal((await readFile(r.path)).length, 3);
  assert.deepEqual(calls, ['https://x/1', 'https://x/2']);
});

test('downloadFirst rejects non-images and reports every failure', async () => {
  const fetchImpl = async (url) => url.endsWith('/1') ? new Response('x', { status: 403 })
    : new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } });
  const r = await downloadFirst(['https://x/1', 'https://x/2'], '/tmp/never', { fetchImpl });
  assert.equal(r.ok, false);
  assert.match(r.error, /403/);
  assert.match(r.error, /text\/html/);
});

test('downloadFirst reports network errors instead of throwing', async () => {
  const fetchImpl = async () => { throw new Error('ECONNREFUSED'); };
  const r = await downloadFirst(['https://x/1'], '/tmp/never', { fetchImpl });
  assert.equal(r.ok, false);
  assert.match(r.error, /ECONNREFUSED/);
});

test('downloadFirst gives up on a hung download', async () => {
  const fetchImpl = (url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const started = Date.now();
  const r = await downloadFirst(['https://x/slow'], '/tmp/never', { fetchImpl, timeoutMs: 50 });
  assert.equal(r.ok, false);
  assert.match(r.error, /timed out|abort/i);
  assert.ok(Date.now() - started < 2000);
});
