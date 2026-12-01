import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { launchPlain } from '../src/browser.js';
import { startFixtureServer } from './fixtures/server.js';
import { makePng, runCli } from './helpers.js';

let server, base, cwd, env;
const pad = (n) => String(n).padStart(2, '0');
const d = new Date();
const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

before(async () => {
  const browser = await launchPlain();
  const png = await makePng(await browser.newContext(), 40, 30);
  await browser.close();
  server = await startFixtureServer({ png });
  base = server.base;
  cwd = await mkdtemp(join(tmpdir(), 'pinspo-cwd-'));
  env = { PINSPO_HOME: await mkdtemp(join(tmpdir(), 'pinspo-home-')), PINSPO_BASE_URL: base, PINSPO_PAUSE_MS: '0' };
});
after(() => server.close());

const run = (args) => runCli(args, { env, cwd });
const refsIn = async (dir) => JSON.parse(await readFile(join(dir, 'refs.json'), 'utf8'));

test('search twice on the same day appends to one folder', async () => {
  let r = await run(['search', 'Christmas email header', '--count', '12']);
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.equal(r.json.added, 12);
  assert.ok(r.json.dir.endsWith(`inspo/${today}-christmas-email-header`), r.json.dir);
  r = await run(['search', 'Christmas email header', '--count', '12']);
  assert.equal(r.json.added, 12);
  assert.equal(r.json.total, 24);
  const refs = await refsIn(r.json.dir);
  assert.deepEqual(refs.map((x) => x.n), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.equal(new Set(refs.map((x) => x.id)).size, 24);
  assert.equal(refs[0].query, 'Christmas email header');
  assert.equal(refs[0].source, 'pinterest');
  assert.deepEqual(r.json.sheets.map((s) => basename(s)), ['sheet-2.png']);
});

test('search reports a short grid as complete with a warning', async () => {
  const r = await run(['search', 'tiny', '--count', '100', '--out', 'inspo/x']);
  assert.equal(r.code, 0, r.stdout);
  assert.equal(r.json.collected, 40);
  assert.match(r.json.warnings.join(' '), /only returned 40/);
});

test('pin via a share link saves the Pin first, then related', async () => {
  const r = await run(['pin', `${base}/pin.it-test`, '--count', '3', '--out', 'inspo/p']);
  assert.equal(r.code, 0, r.stdout);
  const refs = await refsIn(join(cwd, 'inspo/p'));
  assert.equal(refs[0].id, '111111');
  assert.equal(refs[0].rank, 0);
  assert.equal(refs[0].source_url, 'https://reallygoodemails.com/x');
  assert.equal(refs.length, 4);
});

test('pin keeps the main Pin when the page has no meta tags (signed-in layout)', async () => {
  const r = await run(['pin', `${base}/pin/222222/`, '--count', '2', '--out', 'inspo/spa']);
  assert.equal(r.code, 0, r.stdout);
  assert.deepEqual(r.json.warnings, []);
  const refs = await refsIn(join(cwd, 'inspo/spa'));
  assert.equal(refs[0].id, '222222');
  assert.equal(refs[0].title, 'Black Friday Email Campaigns');
  assert.equal(refs[0].source_url, 'https://payhip.com/shop/black-friday?utm_source=Pinterest');
  assert.equal(refs.length, 3);
});

test('board accepts a locale URL', async () => {
  const r = await run(['board', 'https://uk.pinterest.com/jane/email-ideas/', '--count', '5']);
  assert.equal(r.code, 0, r.stdout);
  assert.ok(r.json.dir.endsWith(`${today}-jane-email-ideas`), r.json.dir);
  assert.equal(r.json.added, 5);
});

test('--details fills description and source for each Pin', async () => {
  const r = await run(['search', 'details please', '--count', '2', '--details', '--out', 'inspo/d']);
  assert.equal(r.code, 0, r.stdout);
  assert.equal(r.json.added, 2);
});

test('board via a share link resolves to the board', async () => {
  const r = await run(['board', `${base}/board.it-test`, '--count', '3']);
  assert.equal(r.code, 0, r.stdout);
  assert.ok(r.json.dir.endsWith(`${today}-jane-email-ideas`), r.json.dir);
});

test('a share link that lands on a security check exits 3, not 1', async () => {
  const r = await run(['pin', `${base}/captcha.html`, '--out', 'inspo/sc']);
  assert.equal(r.code, 3, r.stdout);
  assert.equal(r.json.status, 'blocked');
});

test('sign-in wall gives exit 2 and keeps results', async () => {
  const r = await run(['search', 'walled', '--count', '40', '--out', 'inspo/w']);
  assert.equal(r.code, 2, r.stdout);
  assert.equal(r.json.status, 'partial');
  assert.ok(r.json.added >= 10);
  assert.match(r.json.message, /pinspo login/);
});

test('captcha gives exit 3', async () => {
  const r = await run(['search', 'captcha', '--out', 'inspo/c']);
  assert.equal(r.code, 3, r.stdout);
  assert.equal(r.json.status, 'blocked');
  assert.equal(r.json.added, 0);
});

test('bad input is a clear error', async () => {
  let r = await run(['pin', 'not-a-pin']);
  assert.equal(r.code, 1);
  assert.match(r.json.message, /Pin/);
  r = await run(['search']);
  assert.equal(r.code, 1);
  r = await run(['search', 'x', '--count', '0']);
  assert.equal(r.code, 1);
  assert.match(r.json.message, /1-100/);
});
