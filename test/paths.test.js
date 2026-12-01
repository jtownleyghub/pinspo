import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, defaultJobDir, clampCount, pinspoHome, profileDir, COUNT_DEFAULTS, COUNT_CAP } from '../src/paths.js';

test('slugify makes safe, readable folder names', () => {
  assert.equal(slugify('Christmas Email Header!'), 'christmas-email-header');
  assert.equal(slugify('50% off / Black Friday 🎁'), '50-off-black-friday');
  assert.equal(slugify('   '), 'untitled');
  assert.ok(slugify('a'.repeat(100)).length <= 60);
  assert.ok(!slugify('ab '.repeat(30)).endsWith('-'));
});

test('defaultJobDir uses local date and slug', () => {
  assert.equal(defaultJobDir('/p', 'Acme price drop', new Date(2026, 10, 30)),
    '/p/inspo/2026-11-30-acme-price-drop');
});

test('clampCount applies defaults, cap and validation', () => {
  assert.deepEqual(COUNT_DEFAULTS, { search: 30, pin: 20, board: 50 });
  assert.equal(COUNT_CAP, 100);
  assert.equal(clampCount('search'), 30);
  assert.equal(clampCount('pin'), 20);
  assert.equal(clampCount('board', '250'), 100);
  assert.equal(clampCount('search', 12), 12);
  assert.throws(() => clampCount('search', '0'), /1-100/);
  assert.throws(() => clampCount('search', 'abc'), /1-100/);
});

test('pinspoHome honours PINSPO_HOME', () => {
  assert.equal(pinspoHome({ PINSPO_HOME: '/tmp/x' }), '/tmp/x');
  assert.equal(profileDir({ PINSPO_HOME: '/tmp/x' }), '/tmp/x/profile');
  assert.match(pinspoHome({}), /\.pinspo$/);
});
