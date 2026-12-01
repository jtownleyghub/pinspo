import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchPlain } from '../src/browser.js';
import { detectStop } from '../src/pinterest/detect.js';
import { collectPins, toPinterestRef, readPinDetail, pauseFromEnv } from '../src/pinterest/collect.js';
import { startFixtureServer } from './fixtures/server.js';
import { makePng } from './helpers.js';

const FIRST_ID = '900000001';
const FAST = { pauseMs: [0, 0] };
let browser, context, server;

before(async () => {
  browser = await launchPlain();
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  server = await startFixtureServer({ png: await makePng(context, 40, 30) });
});
after(async () => { await browser.close(); await server.close(); });

async function open(path) {
  const page = await context.newPage();
  await page.goto(server.base + path);
  return page;
}

test('collects in DOM order, de-duplicates, ignores imageless anchors', async () => {
  const page = await open('/grid.html');
  const r = await collectPins(page, { count: 25, ...FAST });
  assert.equal(r.pins.length, 25);
  assert.equal(r.stop, null);
  assert.equal(new Set(r.pins.map((p) => p.id)).size, 25);
  assert.equal(r.pins[0].id, FIRST_ID);
  assert.ok(!r.pins.some((p) => p.id === '999999999'));
  assert.match(r.pins[0].src, /^http:\/\/127\.0\.0\.1:\d+\/i\.pinimg\.com\/236x\//);
  assert.match(r.pins[0].srcset, /^http:\/\/127\.0\.0\.1:\d+\/i\.pinimg\.com\/236x\/.* 1x, http/);
});

test('stops when the grid runs out', async () => {
  const page = await open('/grid.html');
  const r = await collectPins(page, { count: 100, ...FAST, maxIdle: 2 });
  assert.equal(r.pins.length, 40);
  assert.equal(r.exhausted, true);
});

test('respects excludeIds', async () => {
  const page = await open('/grid.html');
  const r = await collectPins(page, { count: 5, excludeIds: new Set([FIRST_ID]), ...FAST });
  assert.equal(r.pins.length, 5);
  assert.ok(!r.pins.some((p) => p.id === FIRST_ID));
});

test('sign-in overlay stops collection but keeps earlier pins and leaves overlay untouched', async () => {
  const page = await open('/signin.html');
  const r = await collectPins(page, { count: 40, ...FAST });
  assert.equal(r.stop, 'signin');
  assert.ok(r.pins.length >= 10 && r.pins.length < 40, `got ${r.pins.length}`);
  assert.equal(await page.locator('[role="dialog"]').isVisible(), true);
});

test('captcha page stops immediately', async () => {
  const page = await open('/captcha.html');
  const r = await collectPins(page, { count: 10, ...FAST });
  assert.equal(r.stop, 'captcha');
  assert.equal(r.pins.length, 0);
});

test('an invisible reCAPTCHA frame (on every live Pinterest page) is not a stop', async () => {
  const page = await open('/grid-recaptcha.html');
  assert.equal(await detectStop(page), null);
  const r = await collectPins(page, { count: 25, ...FAST });
  assert.equal(r.stop, null);
  assert.equal(r.pins.length, 25);
});

test('a visible reCAPTCHA challenge is a stop', async () => {
  const page = await open('/challenge.html');
  assert.equal(await detectStop(page), 'captcha');
});

test('detectStop is null on a normal grid', async () => {
  const page = await open('/grid.html');
  assert.equal(await detectStop(page), null);
});

test('toPinterestRef shapes an IncomingRef', () => {
  const ref = toPinterestRef({ id: '123456', href: '/pin/123456/', src: 'https://i.pinimg.com/236x/a/b.jpg',
    srcset: '', alt: 'Alt', title: '' }, { query: 'q', rank: 3 }, {});
  assert.equal(ref.url, 'https://www.pinterest.com/pin/123456/');
  assert.equal(ref.title, 'Alt');
  assert.equal(ref.source, 'pinterest');
  assert.equal(ref.rank, 3);
  assert.equal(ref.image_url, 'https://i.pinimg.com/236x/a/b.jpg');
  assert.equal(ref.width, null);
});

test('readPinDetail reads the Pin page meta tags', async () => {
  const page = await open('/pin.html');
  const d = await readPinDetail(page);
  assert.equal(d.id, '111111');
  assert.equal(d.title, 'Cosy Christmas email');
  assert.equal(d.description, 'A festive email layout with a big hero');
  assert.equal(d.source_url, 'https://reallygoodemails.com/x');
  assert.match(d.image_url, /\/i\.pinimg\.com\/originals\/bb\/111111\.jpg$/);
});

test('readPinDetail falls back to the page elements a signed-in Pin page uses (no meta tags)', async () => {
  const page = await open('/pin/222222/');
  const d = await readPinDetail(page);
  assert.equal(d.id, '222222');
  assert.equal(d.title, 'Black Friday Email Campaigns');
  assert.equal(d.description, 'Bold black and green Black Friday email layouts.');
  assert.equal(d.source_url, 'https://payhip.com/shop/black-friday?utm_source=Pinterest');
  assert.match(d.image_url, /\/i\.pinimg\.com\/736x\/dd\/222222\.jpg$/);
});

test('toPinterestRef strips Pinterest\'s " pin page" label suffix', () => {
  const ref = toPinterestRef({ id: '123456', href: '', src: 'https://i.pinimg.com/236x/a/b.jpg', srcset: '',
    alt: '', title: 'Techwear Fashion Landing Page pin page' }, { query: null, rank: 1 }, {});
  assert.equal(ref.title, 'Techwear Fashion Landing Page');
});

test('pauseFromEnv', () => {
  assert.deepEqual(pauseFromEnv({}), [600, 1400]);
  assert.deepEqual(pauseFromEnv({ PINSPO_PAUSE_MS: '0' }), [0, 0]);
});
