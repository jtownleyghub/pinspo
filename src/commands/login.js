import { setTimeout as sleep } from 'node:timers/promises';
import { execFile } from 'node:child_process';
import { launchProfile, isSignedIn } from '../browser.js';
import { baseUrl } from '../pinterest/urls.js';
import { PinspoError, summarize } from '../summary.js';

/**
 * Wait until Pinterest signs the person in. Gives up when the time runs out or the window is closed:
 * on a Mac, closing the last window leaves the browser running, so an empty context counts as closed.
 */
export async function waitForSignIn(context, { timeoutSec = 600, pollMs = 2000 } = {}) {
  let closed = false;
  context.on('close', () => { closed = true; });
  const deadline = Date.now() + timeoutSec * 1000;
  while (!closed && context.pages().length > 0 && Date.now() < deadline) {
    if (await isSignedIn(context).catch(() => false)) return true;
    await sleep(pollMs);
  }
  return false;
}

/**
 * Open a visible window on Pinterest's sign-in page and wait for the person to sign in.
 * pinspo never sees, types or stores the password: Pinterest's own session cookie is all that's kept.
 */
export async function runLogin({ timeoutSec = 600, env = process.env } = {}) {
  const context = await launchProfile({ headless: false, env });
  let signedIn = false;
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(`${baseUrl(env)}/login/`);
    if (process.platform === 'darwin') {
      // Best effort: bring the window in front of everything else so it's easy to find.
      execFile('osascript', ['-e', 'tell application "Google Chrome for Testing" to activate'], () => {});
    }
    process.stderr.write(
      'Sign in with the email and password of your separate Pinterest account (not a work account).\n' +
      "This window closes by itself once you're signed in.\n",
    );
    signedIn = await waitForSignIn(context, { timeoutSec });
  } finally {
    await context.close().catch(() => {});
  }
  if (!signedIn) {
    throw new PinspoError('Not signed in: the window was closed or the time ran out. Run `pinspo login` again.');
  }
  return summarize({ command: 'login', signed_in: true, message: 'Signed in. pinspo can search Pinterest now.' });
}
