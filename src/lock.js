import { open, readFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { PinspoError } from './summary.js';

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/**
 * Take a lock file. A lock whose owning process has gone is cleared.
 * `wait: false` fails at once with `busyMessage`; `wait: true` queues for up to `timeoutMs`.
 * Returns release(), which runs once and only removes the lock if this call still owns it.
 */
export async function acquireLock(path, { wait = false, timeoutMs = 60000, pollMs = 100, busyMessage }) {
  const token = `${process.pid}:${randomUUID()}`;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const fh = await open(path, 'wx');
      await fh.writeFile(token);
      await fh.close();
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        const current = await readFile(path, 'utf8').catch(() => null);
        if (current === token) await unlink(path).catch(() => {});
      };
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    const owner = Number(String(await readFile(path, 'utf8').catch(() => '')).split(':')[0]);
    if (!owner || !alive(owner)) {
      await unlink(path).catch(() => {});
      continue;
    }
    if (!wait || Date.now() > deadline) throw new PinspoError(busyMessage);
    await sleep(pollMs);
  }
}
