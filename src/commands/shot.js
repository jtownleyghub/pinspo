import { access } from 'node:fs/promises';
import { resolve, dirname, basename, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchPlain } from '../browser.js';
import { PinspoError, summarize } from '../summary.js';

/** Screenshot a local HTML mockup at each width, full height: <name>-<width>.png next to the file. */
export async function runShot(file, { width = '600' } = {}) {
  if (!file) throw new PinspoError('pinspo shot needs an HTML file, for example: pinspo shot mockups/acme-email-1.html --width 600,375');
  const path = resolve(file);
  await access(path).catch(() => { throw new PinspoError(`Can't find ${path}`); });
  const widths = String(width).split(',').map((w) => Number(w.trim()));
  if (!widths.length || widths.some((w) => !Number.isInteger(w) || w < 200 || w > 3000)) {
    throw new PinspoError(`--width must be whole pixel widths from 200 to 3000, comma separated (got "${width}")`);
  }
  const stem = join(dirname(path), basename(path, extname(path)));
  const browser = await launchPlain();
  const files = [];
  try {
    const page = await browser.newPage();
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 400 });
      await page.goto(pathToFileURL(path).href, { waitUntil: 'load' });
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); // web fonts
      const out = `${stem}-${w}.png`;
      await page.screenshot({ path: out, fullPage: true });
      files.push(out);
    }
  } finally {
    await browser.close();
  }
  return summarize({ command: 'shot', dir: dirname(path), files });
}
