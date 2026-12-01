import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseUrl, pinIdFromUrl, isShortLink, pinUrl, searchUrl, boardUrl, boardLabel, imageCandidates } from '../src/pinterest/urls.js';

const E = {}; // default base

test('baseUrl defaults to www.pinterest.com and honours PINSPO_BASE_URL', () => {
  assert.equal(baseUrl(E), 'https://www.pinterest.com');
  assert.equal(baseUrl({ PINSPO_BASE_URL: 'http://127.0.0.1:9/' }), 'http://127.0.0.1:9');
  assert.equal(pinUrl('123456', E), 'https://www.pinterest.com/pin/123456/');
});

test('pinIdFromUrl', () => {
  assert.equal(pinIdFromUrl('424605071146444013'), '424605071146444013');
  assert.equal(pinIdFromUrl('https://uk.pinterest.com/pin/424605071146444013/'), '424605071146444013');
  assert.equal(pinIdFromUrl('/pin/424605071146444013/?mt=login'), '424605071146444013');
  assert.equal(pinIdFromUrl('https://www.pinterest.com/pin/cosy-christmas-email--424605071146444013/'), '424605071146444013');
  assert.equal(pinIdFromUrl('https://pin.it/3xYzAbC'), null);
  assert.equal(pinIdFromUrl('hello'), null);
});

test('isShortLink', () => {
  assert.equal(isShortLink('https://pin.it/3xYzAbC'), true);
  assert.equal(isShortLink('https://www.pinterest.com/pin/1234567/'), false);
  assert.equal(isShortLink('not a url'), false);
  assert.equal(isShortLink('pin.it/3xYzAbC'), true);
});

test('searchUrl encodes awkward queries', () => {
  assert.equal(searchUrl('50% off / Black Friday 🎁', E),
    'https://www.pinterest.com/search/pins/?q=50%25%20off%20%2F%20Black%20Friday%20%F0%9F%8E%81&rs=typed');
  assert.equal(searchUrl('x', { PINSPO_BASE_URL: 'http://127.0.0.1:9' }),
    'http://127.0.0.1:9/search/pins/?q=x&rs=typed');
});

test('boardUrl normalises locale domains and rejects non-boards', () => {
  assert.equal(boardUrl('https://uk.pinterest.com/jane/email-ideas/?invite=1', E),
    'https://www.pinterest.com/jane/email-ideas/');
  assert.equal(boardUrl('https://uk.pinterest.com/jane/email-ideas/', { PINSPO_BASE_URL: 'http://127.0.0.1:9' }),
    'http://127.0.0.1:9/jane/email-ideas/');
  assert.equal(boardLabel('https://uk.pinterest.com/jane/email-ideas/'), 'jane-email-ideas');
  assert.equal(boardUrl('https://www.pinterest.co.uk/jane/email-ideas/', E), 'https://www.pinterest.com/jane/email-ideas/');
  assert.equal(boardUrl('pinterest.de/jane/email-ideas', E), 'https://www.pinterest.com/jane/email-ideas/');
  assert.equal(boardUrl('https://www.pinterest.com/jane/email-ideas/headers/', E), 'https://www.pinterest.com/jane/email-ideas/headers/');
  assert.equal(boardLabel('https://www.pinterest.com/jane/email-ideas/headers/'), 'jane-email-ideas-headers');
  assert.throws(() => boardUrl('https://notpinterest.com/jane/board/', E), /Pinterest board URL/);
  assert.throws(() => boardUrl('https://example.com/jane/board/', E), /Pinterest board URL/);
  assert.throws(() => boardUrl('https://www.pinterest.com/jane/', E), /Pinterest board URL/);
  assert.throws(() => boardUrl('https://www.pinterest.com/pin/123456/', E), /Pinterest board URL/);
});

test('imageCandidates upgrades pinimg sizes', () => {
  assert.deepEqual(imageCandidates('https://i.pinimg.com/236x/93/d6/94/abc.jpg'), [
    'https://i.pinimg.com/originals/93/d6/94/abc.jpg',
    'https://i.pinimg.com/736x/93/d6/94/abc.jpg',
    'https://i.pinimg.com/236x/93/d6/94/abc.jpg',
  ]);
  assert.deepEqual(imageCandidates('https://i.pinimg.com/originals/aa/b.png'), [
    'https://i.pinimg.com/originals/aa/b.png', 'https://i.pinimg.com/736x/aa/b.png',
  ]);
  assert.deepEqual(imageCandidates('https://cdn.mobbin.com/x.webp'), ['https://cdn.mobbin.com/x.webp']);
  // srcset largest wins over src as the last fallback
  assert.equal(imageCandidates('https://i.pinimg.com/236x/a/b.jpg',
    'https://i.pinimg.com/236x/a/b.jpg 1x, https://i.pinimg.com/474x/a/b.jpg 2x').at(-1),
    'https://i.pinimg.com/474x/a/b.jpg');
});
