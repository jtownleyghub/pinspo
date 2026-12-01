import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { slugify } from './paths.js';
import { PinspoError } from './summary.js';

const REFS = 'refs.json';
const key = (ref) => `${ref.source}:${ref.id}`;

/** All references in a job folder; [] when the folder has none yet. */
export async function loadRefs(dir) {
  let text;
  try {
    text = await readFile(join(dir, REFS), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new PinspoError(`${join(dir, REFS)}: refs.json is not valid JSON. Fix or remove it, then run again.`);
  }
}

/** Write via a temp file and rename, so an interrupted run never leaves half a refs.json. */
export async function saveRefs(dir, refs) {
  const target = join(dir, REFS);
  const tmp = `${target}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  await writeFile(tmp, `${JSON.stringify(refs, null, 2)}\n`);
  await rename(tmp, target);
}

/** Number new references after the highest existing n, skipping any source+id already present. */
export function mergeRefs(existing, incoming) {
  const seen = new Set(existing.map(key));
  let next = existing.reduce((max, r) => Math.max(max, r.n), 0) + 1;
  const added = [];
  let skipped = 0;
  for (const ref of incoming) {
    if (seen.has(key(ref))) {
      skipped++;
      continue;
    }
    seen.add(key(ref));
    added.push({ ...ref, n: next++, file: null });
  }
  return { all: [...existing, ...added], added, skipped };
}

export function imageFileName(ref, ext) {
  const id = slugify(ref.id).slice(0, 40).replace(/-+$/, '');
  return `${String(ref.n).padStart(3, '0')}-${ref.source}-${id}.${ext}`;
}

const TYPES = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

export function extFromContentType(contentType, url) {
  const type = String(contentType ?? '').split(';')[0].trim().toLowerCase();
  if (TYPES[type]) return TYPES[type];
  let path = '';
  try {
    path = new URL(url).pathname;
  } catch {
    path = String(url ?? '');
  }
  const m = path.toLowerCase().match(/\.(jpe?g|png|webp|gif)$/);
  if (!m) return 'jpg';
  return m[1] === 'jpeg' ? 'jpg' : m[1];
}
