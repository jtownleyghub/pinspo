import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { launchPlain } from '../browser.js';
import { addToJob } from '../job.js';
import { PinspoError, summarize } from '../summary.js';

function defaultId(url, imageUrl) {
  try {
    const last = new URL(url).pathname.split('/').filter(Boolean).at(-1);
    if (last) return last;
  } catch {}
  return createHash('sha1').update(String(imageUrl)).digest('hex').slice(0, 12);
}

function toIncoming(item, index, defaultSource) {
  if (!item || !item.image_url || !item.url) {
    throw new PinspoError(`Item ${index + 1} needs both image_url and url (the Mobbin link).`);
  }
  return {
    source: item.source || defaultSource,
    id: String(item.id || defaultId(item.url, item.image_url)),
    url: item.url,
    title: item.title ?? null,
    alt: null,
    description: null,
    image_url: item.image_url,
    width: null,
    height: null,
    query: item.query ?? null,
    rank: null,
    source_url: null,
  };
}

/** File references found elsewhere (normally Mobbin, via its connector) into a job folder. */
export async function runAdd({ from, source = 'mobbin', image, link, title, id, query, out, cwd = process.cwd(), fetchImpl } = {}) {
  if (!out) throw new PinspoError('pinspo add needs --out <job folder>, so these references land with the rest of the job.');
  let items;
  if (from) {
    try {
      items = JSON.parse(await readFile(resolve(cwd, from), 'utf8'));
    } catch (err) {
      throw new PinspoError(`Could not read ${from} as JSON: ${err.message}`);
    }
    if (!Array.isArray(items)) throw new PinspoError(`${from} must contain a JSON array of references.`);
  } else {
    if (!image || !link) throw new PinspoError('pinspo add needs --image <url> and --link <url>, or --from <file.json>.');
    items = [{ source, image_url: image, url: link, title, id, query }];
  }
  const incoming = items.map((item, i) => toIncoming(item, i, source));
  const dir = resolve(cwd, out);

  const browser = await launchPlain();
  let result;
  try {
    result = await addToJob({ dir, incoming, context: await browser.newContext(), ...(fetchImpl && { fetchImpl }) });
  } finally {
    await browser.close();
  }
  const warnings = result.failures.map((f) => `Could not download ${f.ref.url}: ${f.error}`);
  return summarize({
    command: 'add',
    status: result.failures.length ? 'error' : 'complete',
    dir,
    requested: items.length,
    collected: items.length,
    added: result.added.length,
    skipped: result.skipped,
    total: result.total,
    sheets: result.sheets,
    warnings,
    message: result.failures.length ? `${result.failures.length} image(s) could not be downloaded. The rest were added.` : '',
  });
}
