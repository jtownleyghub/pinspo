import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadRefs, saveRefs, mergeRefs, imageFileName, extFromContentType } from '../src/refs.js';

const inc = (source, id) => ({ source, id, url: `u/${id}`, title: null, alt: null, description: null,
  image_url: `i/${id}`, width: null, height: null, query: 'q', rank: 1, source_url: null });

test('mergeRefs continues numbering and skips duplicates', () => {
  const existing = [{ ...inc('pinterest', 'a'), n: 7, file: 'images/007-pinterest-a.jpg' }];
  const r = mergeRefs(existing, [inc('pinterest', 'a'), inc('mobbin', 'a'), inc('pinterest', 'b'), inc('pinterest', 'b')]);
  assert.deepEqual(r.added.map(x => [x.n, x.source, x.id]), [[8, 'mobbin', 'a'], [9, 'pinterest', 'b']]);
  assert.equal(r.skipped, 2);
  assert.equal(r.all.length, 3);
  assert.equal(r.added[0].file, null);
  assert.equal(existing.length, 1, 'does not mutate the existing array');
});

test('mergeRefs starts at 1 for an empty folder', () => {
  assert.equal(mergeRefs([], [inc('pinterest', 'x')]).added[0].n, 1);
});

test('imageFileName and extFromContentType', () => {
  assert.equal(imageFileName({ n: 7, source: 'mobbin', id: 'Ab/C' }, 'webp'), '007-mobbin-ab-c.webp');
  assert.equal(extFromContentType('image/webp', 'x'), 'webp');
  assert.equal(extFromContentType('image/jpeg; charset=binary', 'x'), 'jpg');
  assert.equal(extFromContentType('application/octet-stream', 'https://x/y.png?z=1'), 'png');
  assert.equal(extFromContentType(null, 'https://x/y'), 'jpg');
});

test('saveRefs/loadRefs round trip, no temp left, bad JSON is a clear error', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  assert.deepEqual(await loadRefs(dir), []);
  await saveRefs(dir, [{ ...inc('pinterest', 'a'), n: 1, file: null }]);
  assert.equal((await loadRefs(dir))[0].id, 'a');
  assert.deepEqual((await readdir(dir)).sort(), ['refs.json']);
  await writeFile(join(dir, 'refs.json'), '{oops');
  await assert.rejects(loadRefs(dir), /refs\.json is not valid JSON/);
});
