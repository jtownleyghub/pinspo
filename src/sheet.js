import { writeFile, unlink, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

export const PER_SHEET = 24;
const SHEET = /^sheet-(\d+)\.png$/;
const MARK = { pinterest: 'P', mobbin: 'M' };

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** A 4-column grid of numbered tiles. Image paths are relative to the job folder. */
export function sheetHtml(refs) {
  const tiles = refs
    .filter((r) => r.file)
    .map((r) => `<figure data-n="${r.n}"><img src="${escapeAttr(r.file)}" alt=""><span class="n">${r.n}</span><span class="src">${MARK[r.source] ?? 'O'}</span></figure>`)
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:12px;background:#fff;font-family:-apple-system,Helvetica,Arial,sans-serif}
main{display:grid;grid-template-columns:repeat(4,290px);gap:12px}
figure{position:relative;margin:0;width:290px;height:350px;background:#f2f2f2;border-radius:6px;overflow:hidden}
img{width:100%;height:100%;object-fit:contain;display:block}
.n{position:absolute;top:8px;left:8px;background:#111;color:#fff;font:700 28px/1 -apple-system,Helvetica,Arial,sans-serif;padding:6px 12px;border-radius:999px}
.src{position:absolute;top:10px;right:10px;background:#fff;color:#111;border:2px solid #111;font:700 16px/1 -apple-system,Helvetica,Arial,sans-serif;padding:4px 8px;border-radius:999px}
</style></head><body><main>
${tiles}
</main></body></html>`;
}

export async function nextSheetIndex(dir) {
  const files = await readdir(dir).catch(() => []);
  const nums = files.map((f) => f.match(SHEET)).filter(Boolean).map((m) => Number(m[1]));
  return nums.length ? Math.max(...nums) + 1 : 1;
}

/**
 * Screenshot the refs as numbered sheets (PER_SHEET per image), starting at sheet-<startIndex>.png.
 * Also returns each image's real pixel size, keyed by n.
 */
export async function renderSheets(context, dir, refs, { startIndex = 1 } = {}) {
  const withFiles = refs.filter((r) => r.file);
  const sheets = [];
  const dims = {};
  if (!withFiles.length) return { sheets, dims };
  const tmp = join(dir, `.sheet-tmp-${process.pid}-${randomUUID().slice(0, 8)}.html`);
  const page = await context.newPage();
  try {
    // A short viewport so a part-filled sheet is cropped to its tiles (fullPage grows to fit).
    await page.setViewportSize({ width: 1240, height: 100 });
    for (let i = 0; i < withFiles.length; i += PER_SHEET) {
      await writeFile(tmp, sheetHtml(withFiles.slice(i, i + PER_SHEET)));
      await page.goto(pathToFileURL(tmp).href);
      await page.waitForFunction(() => [...document.images].every((img) => img.complete));
      const sizes = await page.evaluate(() => [...document.querySelectorAll('figure')].map((f) => {
        const img = f.querySelector('img');
        return { n: Number(f.dataset.n), width: img.naturalWidth, height: img.naturalHeight };
      }));
      for (const s of sizes) if (s.width) dims[s.n] = { width: s.width, height: s.height };
      const out = join(dir, `sheet-${startIndex + sheets.length}.png`);
      await page.screenshot({ path: out, fullPage: true });
      sheets.push(out);
    }
  } finally {
    await page.close();
    await unlink(tmp).catch(() => {});
  }
  return { sheets, dims };
}

/** Delete every sheet in the folder and render them all again from sheet-1.png. */
export async function rebuildSheets(context, dir, refs) {
  const files = await readdir(dir).catch(() => []);
  await Promise.all(files.filter((f) => SHEET.test(f)).map((f) => unlink(join(dir, f))));
  return renderSheets(context, dir, refs, { startIndex: 1 });
}
