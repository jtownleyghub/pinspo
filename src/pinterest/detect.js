import { SELECTORS, CAPTCHA_TEXT, SIGNIN_PATH } from './selectors.js';

/**
 * Is Pinterest showing something pinspo must stop at? Read-only: never clicks, closes or hides anything.
 * @returns {Promise<null|'signin'|'captcha'>}
 */
export async function detectStop(page) {
  // Pinterest keeps an invisible reCAPTCHA frame on every page; only a visible one is a check.
  for (const selector of SELECTORS.captchaFrame) {
    const frames = page.locator(selector);
    for (let i = 0; i < (await frames.count()); i++) {
      if (await frames.nth(i).isVisible().catch(() => false)) return 'captcha';
    }
  }
  const text = await page.evaluate(() => (document.body?.innerText || '').slice(0, 5000)).catch(() => '');
  if (CAPTCHA_TEXT.test(text)) return 'captcha';

  let path = '';
  try {
    path = new URL(page.url()).pathname;
  } catch {}
  if (SIGNIN_PATH.test(path)) return 'signin';

  for (const selector of SELECTORS.signinOverlay) {
    if (await page.locator(selector).first().isVisible().catch(() => false)) return 'signin';
  }
  return null;
}
