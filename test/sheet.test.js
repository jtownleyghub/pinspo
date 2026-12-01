import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { launchPlain } from '../src/browser.js';
import { PER_SHEET, sheetHtml, renderSheets, rebuildSheets, nextSheetIndex } from '../src/sheet.js';
import { makePng, ref } from './helpers.js';

let browser, context;
before(async () => { browser = await launchPlain(); context = await browser.newContext(); });
after(() => browser.close());

async function jobWith(count) {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  await mkdir(join(dir, 'images'));
  const png = await makePng(context, 40, 30, '#c00');
  const refs = [];
  for (let n = 1; n <= count; n++) {
    const file = `images/${String(n).padStart(3, '0')}-pinterest-${n}.png`;
    await writeFile(join(dir, file), png);
    refs.push(ref(n, 'pinterest', file));
  }
  return { dir, refs };
}

test('sheetHtml numbers tiles, marks source, skips refs without files', () => {
  assert.equal(PER_SHEET, 24);
  const html = sheetHtml([ref(7, 'mobbin', 'images/007-mobbin-7.png'), ref(8, 'pinterest', null)]);
  assert.match(html, /images\/007-mobbin-7\.png/);
  assert.match(html, />7</);
  assert.match(html, />M</);
  assert.doesNotMatch(html, />8</);
});

test('renderSheets writes 2 sheets for 30 refs and reports image sizes', async () => {
  const { dir, refs } = await jobWith(30);
  const r = await renderSheets(context, dir, refs, { startIndex: 3 });
  assert.deepEqual(r.sheets.map(p => basename(p)), ['sheet-3.png', 'sheet-4.png']);
  assert.deepEqual(r.dims[1], { width: 40, height: 30 });
  assert.deepEqual(r.dims[30], { width: 40, height: 30 });
  assert.equal(existsSync(join(dir, '.sheet-tmp.html')), false);
  assert.equal(await nextSheetIndex(dir), 5);
});

test('rebuildSheets replaces old sheets and starts at 1', async () => {
  const { dir, refs } = await jobWith(5);
  await renderSheets(context, dir, refs, { startIndex: 4 });
  const r = await rebuildSheets(context, dir, refs);
  assert.deepEqual(r.sheets.map(p => basename(p)), ['sheet-1.png']);
  assert.deepEqual((await readdir(dir)).filter(f => f.startsWith('sheet-')), ['sheet-1.png']);
});

test('a part-filled sheet is cropped to its tiles', async () => {
  const { dir, refs } = await jobWith(1);
  const r = await renderSheets(context, dir, refs);
  const png = await readFile(r.sheets[0]);
  assert.ok(png.readUInt32BE(20) < 500, `sheet is ${png.readUInt32BE(20)}px tall`);
});

test('nextSheetIndex is 1 for an empty folder', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo-'));
  assert.equal(await nextSheetIndex(dir), 1);
});
