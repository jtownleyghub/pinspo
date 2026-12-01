import { resolve } from 'node:path';
import { launchPlain } from '../browser.js';
import { loadRefs, saveRefs } from '../refs.js';
import { rebuildSheets } from '../sheet.js';
import { PinspoError, summarize } from '../summary.js';
import { withJobLock } from '../job.js';

/** Redraw every overview sheet for a job folder, from sheet-1.png. */
export async function runSheet(dirArg) {
  if (!dirArg) throw new PinspoError('pinspo sheet needs a job folder, for example: pinspo sheet inspo/2026-11-30-my-job');
  const dir = resolve(dirArg);
  return withJobLock(dir, async () => {
    const refs = await loadRefs(dir);
    if (!refs.length) throw new PinspoError(`No references found in ${dir}.`);
    const browser = await launchPlain();
    let result;
    try {
      result = await rebuildSheets(await browser.newContext(), dir, refs);
    } finally {
      await browser.close();
    }
    for (const ref of refs) {
      if (result.dims[ref.n]) Object.assign(ref, result.dims[ref.n]);
    }
    await saveRefs(dir, refs);
    return summarize({ command: 'sheet', dir, total: refs.length, sheets: result.sheets });
  });
}
