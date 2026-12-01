import { homedir } from 'node:os';
import { join } from 'node:path';

export const COUNT_DEFAULTS = { search: 30, pin: 20, board: 50 };
export const COUNT_CAP = 100;

/** Where pinspo keeps its own state. PINSPO_HOME is a test-only override. */
export function pinspoHome(env = process.env) {
  return env.PINSPO_HOME || join(homedir(), '.pinspo');
}

/** The saved Pinterest browser profile (sign-in lives here, never in a project). */
export function profileDir(env = process.env) {
  return join(pinspoHome(env), 'profile');
}

/** Lowercase, dash-separated, max 60 chars; "untitled" when nothing usable remains. */
export function slugify(text) {
  const slug = String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return slug || 'untitled';
}

function localDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** ./inspo/<YYYY-MM-DD>-<slug> under cwd, using the local date. */
export function defaultJobDir(cwd, label, date = new Date()) {
  return join(cwd, 'inspo', `${localDate(date)}-${slugify(label)}`);
}

/** Default per command, hard cap 100, anything below 1 or non-numeric is an error. */
export function clampCount(kind, requested) {
  if (requested === undefined || requested === null || requested === '') return COUNT_DEFAULTS[kind];
  const n = typeof requested === 'number' ? requested : Number(String(requested).trim());
  if (!Number.isInteger(n) || n < 1) throw new Error(`--count must be a whole number from 1-100 (got "${requested}")`);
  return Math.min(n, COUNT_CAP);
}
