import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { launchPlain } from '../src/browser.js';
import { makePng, runCli } from './helpers.js';

let home, srv, server;

const run = (args) => runCli(args, { env: { PINSPO_HOME: home } });

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'pinspo-home-'));
  const browser = await launchPlain();
  const png = await makePng(await browser.newContext(), 40, 30);
  await browser.close();
  server = createServer((req, res) => {
    if (req.url === '/a.png') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(png); }
    res.writeHead(403); res.end('expired');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  srv = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));

test('status reports signed out', async () => {
  const { code, json } = await run(['status']);
  assert.equal(code, 0);
  assert.equal(json.status, 'complete');
  assert.equal(json.signed_in, false);
});

test('add one Mobbin ref, then the same again is skipped', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const args = ['add', '--image', `${srv}/a.png`, '--link', 'https://mobbin.com/screens/abc', '--title', 'App - Hero', '--out', dir];
  let r = await run(args);
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.equal(r.json.added, 1);
  assert.equal(r.json.total, 1);
  assert.ok(existsSync(join(dir, 'sheet-1.png')));
  assert.ok(existsSync(join(dir, 'images', '001-mobbin-abc.png')));
  r = await run(args);
  assert.equal(r.json.added, 0);
  assert.equal(r.json.skipped, 1);
});

test('add --from with a dead link exits 1 but keeps the good one', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const listPath = join(dir, 'list.json');
  await writeFile(listPath, JSON.stringify([{ image_url: `${srv}/a.png`, url: 'https://mobbin.com/x/1' },
    { image_url: `${srv}/dead.png`, url: 'https://mobbin.com/x/2' }]));
  const r = await run(['add', '--from', listPath, '--out', join(dir, 'job')]);
  assert.equal(r.code, 1);
  assert.equal(r.json.status, 'error');
  assert.equal(r.json.added, 1);
  assert.match(r.json.warnings.join(' '), /403/);
});

test('add without --out, and unknown commands, are errors with JSON', async () => {
  let r = await run(['add', '--image', 'x', '--link', 'y']);
  assert.equal(r.code, 1);
  assert.match(r.json.message, /--out/);
  r = await run(['frobnicate']);
  assert.equal(r.code, 1);
  assert.equal(r.json.status, 'error');
  r = await run(['status', '--nope']);
  assert.equal(r.code, 1);
  assert.equal(r.json.status, 'error');
});

test('sheet rebuilds from refs.json', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  await run(['add', '--image', `${srv}/a.png`, '--link', 'https://mobbin.com/screens/zz', '--out', dir]);
  const r = await run(['sheet', dir]);
  assert.equal(r.code, 0, r.stdout);
  assert.deepEqual(r.json.sheets.map((s) => basename(s)), ['sheet-1.png']);
});

test('shot screenshots an HTML file at each width', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo shot-'));
  const html = join(dir, 'acme-email-1.html');
  await writeFile(html, '<!doctype html><body style="margin:0"><div style="height:900px;background:#002060"></div></body>');
  const r = await run(['shot', html, '--width', '600,375']);
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.deepEqual(r.json.files.map((f) => basename(f)), ['acme-email-1-600.png', 'acme-email-1-375.png']);
  const { readFile } = await import('node:fs/promises');
  const png600 = await readFile(join(dir, 'acme-email-1-600.png'));
  assert.equal(png600.readUInt32BE(16), 600);
  assert.equal(png600.readUInt32BE(20), 900);
  assert.equal((await readFile(join(dir, 'acme-email-1-375.png'))).readUInt32BE(16), 375);
});

test('shot without a file, or with a missing one, is a clear error', async () => {
  let r = await run(['shot']);
  assert.equal(r.code, 1);
  assert.match(r.json.message, /pinspo shot needs/);
  r = await run(['shot', '/nope/missing.html']);
  assert.equal(r.code, 1);
  assert.match(r.json.message, /missing\.html/);
});

test('stdout is exactly one JSON object', async () => {
  const { stdout } = await run(['status']);
  assert.equal(stdout.trim().split('\n').length, 1);
});
