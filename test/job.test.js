import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { launchPlain, launchProfile, profileLaunchOptions, isSignedIn } from '../src/browser.js';
import { addToJob } from '../src/job.js';
import { loadRefs } from '../src/refs.js';
import { STATUS_EXIT, summarize, stopToStatus } from '../src/summary.js';
import { makePng } from './helpers.js';

let browser, context, png;
before(async () => {
  browser = await launchPlain();
  context = await browser.newContext();
  png = await makePng(context, 40, 30);
});
after(() => browser.close());

const mob = (id, image_url) => ({ source: 'mobbin', id, url: `https://mobbin.com/screens/${id}`, title: `App ${id}`,
  alt: null, description: null, image_url, width: null, height: null, query: 'hero', rank: null, source_url: null });

test('addToJob keeps good refs, reports a dead link, writes one sheet and dims', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const fetchImpl = async (url) => url.includes('dead') ? new Response('gone', { status: 403 })
    : new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
  const r = await addToJob({ dir, context, fetchImpl, incoming: [mob('a', 'https://m/a.png'), mob('b', 'https://m/dead.png')] });
  assert.equal(r.added.length, 1);
  assert.equal(r.failures.length, 1);
  assert.match(r.failures[0].error, /403/);
  assert.equal(r.total, 1);
  const refs = await loadRefs(dir);
  assert.equal(refs.length, 1);
  assert.equal(refs[0].file, 'images/001-mobbin-a.png');
  assert.deepEqual([refs[0].width, refs[0].height], [40, 30]);
  assert.deepEqual(r.sheets.map((s) => basename(s)), ['sheet-1.png']);
});

test('addToJob with nothing new writes no sheet', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const fetchImpl = async () => new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
  await addToJob({ dir, context, fetchImpl, incoming: [mob('a', 'https://m/a.png')] });
  const r = await addToJob({ dir, context, fetchImpl, incoming: [mob('a', 'https://m/a.png')] });
  assert.equal(r.added.length, 0);
  assert.equal(r.skipped, 1);
  assert.deepEqual(r.sheets, []);
});

test('second launchProfile on the same home fails clearly', async () => {
  const env = { PINSPO_HOME: await mkdtemp(join(tmpdir(), 'pinspo-')) };
  const first = await launchProfile({ env });
  try {
    await assert.rejects(launchProfile({ env }), /Another pinspo run is using the browser profile/);
  } finally {
    await first.close();
  }
  const again = await launchProfile({ env }); // lock released on close
  await again.close();
});

test('headed and headless profile launches use the same full Chromium build', () => {
  // Playwright's default headless build (chromium-headless-shell) can't read cookies the headed
  // build wrote and deletes them, which silently signs pinspo out after `pinspo login`.
  assert.equal(profileLaunchOptions({ headless: true }).channel, 'chromium');
  assert.equal(profileLaunchOptions({ headless: false }).channel, 'chromium');
  assert.equal(profileLaunchOptions({ headless: true }).headless, true);
  assert.equal(profileLaunchOptions({ headless: false }).headless, false);
});

test('a sign-in cookie written by the full Chromium build survives a pinspo relaunch', async () => {
  // pinspo login writes cookies with the full build; the old headless build deleted them.
  const env = { PINSPO_HOME: await mkdtemp(join(tmpdir(), 'pinspo-')) };
  const writer = await chromium.launchPersistentContext(join(env.PINSPO_HOME, 'profile'), { channel: 'chromium', headless: true });
  await writer.addCookies([{ name: '_auth', value: '1', domain: '.pinterest.com', path: '/', expires: Math.floor(Date.now() / 1000) + 86400 }]);
  await writer.close();
  const reader = await launchProfile({ env });
  try {
    assert.equal(await isSignedIn(reader), true);
  } finally {
    await reader.close();
  }
});

test('parallel addToJob calls into one folder keep every reference with its own number', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  const fetchImpl = async () => new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
  const results = await Promise.all(['a', 'b', 'c'].map((id) => addToJob({ dir, context, fetchImpl, incoming: [mob(id, `https://m/${id}.png`)] })));
  assert.deepEqual(results.map((r) => r.added.length), [1, 1, 1]);
  const refs = await loadRefs(dir);
  assert.deepEqual(refs.map((r) => r.n).sort(), [1, 2, 3]);
  assert.equal(new Set(refs.map((r) => r.file)).size, 3);
  const files = await readdir(dir);
  assert.deepEqual(files.filter((f) => f.startsWith('sheet-')).sort(), ['sheet-1.png', 'sheet-2.png', 'sheet-3.png']);
  assert.ok(!files.some((f) => f.includes('.tmp') || f.includes('.lock') || f.includes('sheet-tmp')), files.join(','));
});

test('summary contract', () => {
  assert.deepEqual(STATUS_EXIT, { complete: 0, partial: 2, blocked: 3, error: 1 });
  const s = summarize({ command: 'status', signed_in: false });
  assert.equal(s.status, 'complete');
  assert.equal(s.signed_in, false);
  assert.deepEqual(s.warnings, []);
  assert.equal(s.collected, 0);
  assert.deepEqual(stopToStatus(null, 5), { status: 'complete', message: '' });
  assert.equal(stopToStatus('signin', 5).status, 'partial');
  assert.match(stopToStatus('signin', 5).message, /Kept 5 results.*pinspo login/);
  assert.equal(stopToStatus('captcha', 0).status, 'blocked');
  assert.match(stopToStatus('captcha', 0).message, /security check/);
});
