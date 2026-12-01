import { mkdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { loadRefs, saveRefs, mergeRefs, imageFileName } from './refs.js';
import { downloadFirst } from './download.js';
import { renderSheets, nextSheetIndex } from './sheet.js';
import { imageCandidates } from './pinterest/urls.js';
import { acquireLock } from './lock.js';

const FOLDER_BUSY = 'Another pinspo command is still writing to this job folder. Try again when it finishes.';

/** Hold the job folder's lock while fn runs, so parallel commands queue instead of clashing. */
export async function withJobLock(dir, fn) {
  await mkdir(dir, { recursive: true });
  const release = await acquireLock(join(dir, '.pinspo.lock'), { wait: true, timeoutMs: 120000, busyMessage: FOLDER_BUSY });
  try {
    return await fn();
  } finally {
    await release();
  }
}

/**
 * Add references to a job folder: number them, download images, draw sheets for the new ones, save refs.json.
 * A reference whose image can't be downloaded is left out and reported in `failures`.
 */
export async function addToJob({ dir, incoming, context, fetchImpl = fetch }) {
  return withJobLock(dir, () => addLocked({ dir, incoming, context, fetchImpl }));
}

async function addLocked({ dir, incoming, context, fetchImpl }) {
  await mkdir(join(dir, 'images'), { recursive: true });
  const { all, added, skipped } = mergeRefs(await loadRefs(dir), incoming);

  const ok = [];
  const failures = [];
  for (const ref of added) {
    const candidates = ref.source === 'pinterest' ? imageCandidates(ref.image_url) : [ref.image_url];
    const base = join(dir, 'images', imageFileName(ref, 'x').slice(0, -2));
    const result = await downloadFirst(candidates, base, { fetchImpl });
    if (result.ok) {
      ref.file = relative(dir, result.path).split(sep).join('/');
      ref.image_url = result.url;
      ok.push(ref);
    } else {
      failures.push({ ref, error: result.error });
    }
  }

  const failed = new Set(failures.map((f) => f.ref));
  const kept = all.filter((r) => !failed.has(r));
  const { sheets, dims } = ok.length
    ? await renderSheets(context, dir, ok, { startIndex: await nextSheetIndex(dir) })
    : { sheets: [], dims: {} };
  for (const ref of ok) {
    if (dims[ref.n]) Object.assign(ref, dims[ref.n]);
  }
  await saveRefs(dir, kept);
  return { added: ok, skipped, total: kept.length, sheets, failures };
}
