import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pinspoHome, profileDir } from './paths.js';
import { PinspoError } from './summary.js';
import { acquireLock } from './lock.js';

const IN_USE = 'Another pinspo run is using the browser profile. Wait for it to finish, then try again.';

/** A throwaway headless Chromium, for work that never touches Pinterest (sheets). */
export function launchPlain() {
  return chromium.launch({ headless: true });
}

/**
 * Launch options for the saved profile. Headed and headless must use the same full Chromium build
 * (channel 'chromium'): the default headless build can't read cookies the headed window wrote at
 * `pinspo login` and deletes them, signing pinspo out.
 */
export function profileLaunchOptions({ headless = true } = {}) {
  return { channel: 'chromium', headless, viewport: { width: 1280, height: 900 }, locale: 'en-GB' };
}

/** Chromium with the saved Pinterest profile. Only one may be open at a time. */
export async function launchProfile({ headless = true, env = process.env } = {}) {
  await mkdir(profileDir(env), { recursive: true });
  const release = await acquireLock(join(pinspoHome(env), 'profile.lock'), { wait: false, busyMessage: IN_USE });
  try {
    const context = await chromium.launchPersistentContext(profileDir(env), profileLaunchOptions({ headless }));
    // Release the lock before close() resolves (the 'close' event alone can lag), and also
    // when the person closes the window themselves. release() is safe to call twice.
    const close = context.close.bind(context);
    context.close = async (...args) => {
      try {
        await close(...args);
      } finally {
        await release();
      }
    };
    context.on('close', release);
    return context;
  } catch (err) {
    await release();
    if (/ProcessSingleton|SingletonLock|already (in use|running)/i.test(err.message)) throw new PinspoError(IN_USE);
    throw err;
  }
}

/** Pinterest sets _auth=1 for a signed-in session. */
export async function isSignedIn(context) {
  const cookies = await context.cookies();
  return cookies.some((c) => c.name === '_auth' && c.value === '1' && /pinterest\.com$/.test(c.domain.replace(/^\./, '')));
}
