// Renders the README images at 2x: node docs/images/src/build.mjs (from the repo root).
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..');

const browser = await chromium.launch();
const page = await (await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } })).newPage();

async function shoot(file, width, height, path, dark = false) {
  await page.setViewportSize({ width, height });
  await page.goto('file://' + join(here, file) + (dark ? '?dark' : ''));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path });
  console.log('wrote', path);
}

// The made-up Acme mockup the other two images show.
await shoot('acme-hero.html', 1440, 900, join(here, 'acme.png'));
await shoot('hero.html', 1280, 640, join(out, 'hero.png'));
await shoot('how-it-works.html', 1280, 524, join(out, 'how-it-works.png'));
await shoot('hero.html', 1280, 640, join(out, 'hero-dark.png'), true);
await shoot('how-it-works.html', 1280, 524, join(out, 'how-it-works-dark.png'), true);

await browser.close();
