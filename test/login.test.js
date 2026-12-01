import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchPlain } from '../src/browser.js';
import { waitForSignIn } from '../src/commands/login.js';

let browser;
before(async () => { browser = await launchPlain(); });
after(() => browser.close());

test('waitForSignIn gives up as soon as the last window is closed', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const started = Date.now();
  const waiting = waitForSignIn(context, { timeoutSec: 30, pollMs: 50 });
  setTimeout(() => page.close(), 150);
  assert.equal(await waiting, false);
  assert.ok(Date.now() - started < 5000);
  await context.close();
});

test('waitForSignIn returns true once Pinterest sets _auth', async () => {
  const context = await browser.newContext();
  await context.newPage();
  const waiting = waitForSignIn(context, { timeoutSec: 30, pollMs: 50 });
  setTimeout(() => context.addCookies([{ name: '_auth', value: '1', domain: '.pinterest.com', path: '/' }]), 150);
  assert.equal(await waiting, true);
  await context.close();
});
