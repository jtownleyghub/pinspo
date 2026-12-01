import { launchProfile, isSignedIn } from '../browser.js';
import { profileDir } from '../paths.js';
import { summarize } from '../summary.js';

export async function runStatus({ env = process.env } = {}) {
  const context = await launchProfile({ env });
  let signedIn;
  try {
    signedIn = await isSignedIn(context);
  } finally {
    await context.close();
  }
  return summarize({
    command: 'status',
    signed_in: signedIn,
    profile: profileDir(env),
    message: signedIn ? 'Signed in to Pinterest.' : 'Not signed in. Run `pinspo login` and sign in yourself.',
  });
}
