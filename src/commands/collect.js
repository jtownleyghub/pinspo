import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { launchProfile } from '../browser.js';
import { addToJob } from '../job.js';
import { loadRefs } from '../refs.js';
import { clampCount, defaultJobDir } from '../paths.js';
import { PinspoError, summarize, stopToStatus } from '../summary.js';
import { detectStop } from '../pinterest/detect.js';
import { collectPins, toPinterestRef, readPinDetail, pauseFromEnv } from '../pinterest/collect.js';
import { SELECTORS } from '../pinterest/selectors.js';
import {
  baseUrl, searchUrl, pinUrl, boardUrl, boardLabel, pinIdFromUrl, isShortLink, normalizeInput,
} from '../pinterest/urls.js';

const USAGE = {
  search: 'pinspo search needs a query, for example: pinspo search "christmas email header"',
  pin: 'pinspo pin needs a Pinterest Pin link or id, for example: pinspo pin https://www.pinterest.com/pin/123456789/',
  board: 'pinspo board needs a board link, for example: pinspo board https://www.pinterest.com/<user>/<board>/',
};

const randomBetween = ([min, max]) => min + Math.random() * (max - min);

// Wait (up to 15 s) until the page shows a Pin card or something pinspo must stop at.
async function waitForGrid(page) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (await detectStop(page)) return;
    if (await page.locator(`${SELECTORS.pinAnchor} img`).count()) return;
    await sleep(250);
  }
}

/** Where a command starts, before the page is opened. */
function startUrl(kind, target, env) {
  if (!target) throw new PinspoError(USAGE[kind]);
  if (kind === 'search') return { url: searchUrl(target, env), label: target, pinId: null };
  const link = normalizeInput(target);
  // Share links (pin.it) only reveal their Pin or board once opened.
  const opensToFind = isShortLink(link) || link.startsWith(`${baseUrl(env)}/`);
  if (kind === 'board') {
    try {
      return { url: boardUrl(link, env), label: boardLabel(link, env), pinId: null };
    } catch (err) {
      if (opensToFind) return { url: link, label: null, pinId: null };
      throw new PinspoError(err.message);
    }
  }
  const pinId = pinIdFromUrl(link);
  if (pinId) return { url: pinUrl(pinId, env), label: `pin-${pinId}`, pinId };
  if (opensToFind) return { url: link, label: null, pinId: null };
  throw new PinspoError(`Not a Pinterest Pin link or id: ${target}. ${USAGE.pin}`);
}

/**
 * search | pin | board: read Pins from the rendered Pinterest page into a job folder.
 * Stops (keeping what it has) at sign-in walls and security checks; never clicks them away.
 */
export async function runCollect(kind, target, { count, out, show = false, details = false, cwd = process.cwd(), env = process.env } = {}) {
  const requested = clampCount(kind, count);
  let { url, label, pinId } = startUrl(kind, target, env);
  const pauseMs = pauseFromEnv(env);
  const query = kind === 'search' ? target : null;

  const context = await launchProfile({ headless: !show, env });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url, { waitUntil: 'domcontentloaded' });

    // A share link can land straight on a sign-in or security page: report that, don't guess.
    const early = await detectStop(page);
    if (early) {
      return summarize({ command: kind, ...stopToStatus(early, 0), dir: out ? resolve(cwd, out) : null, requested });
    }
    if (kind === 'board' && !label) {
      try {
        label = boardLabel(page.url(), env);
      } catch {
        throw new PinspoError(`That link didn't open a Pinterest board: ${target}`);
      }
    }

    let mainPin = null;
    if (kind === 'pin') {
      mainPin = await readPinDetail(page);
      pinId = pinId || mainPin.id;
      if (!pinId) throw new PinspoError(`That link didn't open a Pinterest Pin: ${target}`);
      label = `pin-${pinId}`;
    }

    const dir = out ? resolve(cwd, out) : defaultJobDir(cwd, label);
    const exclude = new Set((await loadRefs(dir)).filter((r) => r.source === 'pinterest').map((r) => r.id));

    await waitForGrid(page);
    let stop = await detectStop(page);
    const incoming = [];
    const warnings = [];

    if (kind === 'pin' && !stop && !exclude.has(pinId)) {
      if (mainPin.image_url) {
        incoming.push({
          source: 'pinterest', id: pinId, url: pinUrl(pinId, env), title: mainPin.title, alt: null,
          description: mainPin.description, image_url: mainPin.image_url, width: null, height: null,
          query: null, rank: 0, source_url: mainPin.source_url,
        });
      } else {
        warnings.push("Couldn't find the Pin's own image; saved its related Pins only.");
      }
    }
    if (kind === 'pin') exclude.add(pinId);

    let exhausted = false;
    const found = [];
    if (!stop) {
      const result = await collectPins(page, { count: requested, excludeIds: exclude, pauseMs });
      stop = result.stop;
      exhausted = result.exhausted;
      found.push(...result.pins.map((raw, i) => toPinterestRef(raw, { query, rank: i + 1 }, env)));
    }

    if (details && !stop) {
      for (const ref of found) {
        await sleep(randomBetween(pauseMs));
        await page.goto(ref.url, { waitUntil: 'domcontentloaded' });
        stop = await detectStop(page);
        if (stop) break;
        const detail = await readPinDetail(page);
        ref.description = detail.description;
        ref.source_url = detail.source_url;
        ref.title = ref.title || detail.title;
      }
    }
    incoming.push(...found);

    if (exhausted) warnings.push(`Pinterest only returned ${found.length} new Pins for this ${kind}.`);
    const job = await addToJob({ dir, incoming, context });
    warnings.push(...job.failures.map((f) => `Could not download ${f.ref.url}: ${f.error}`));
    const { status, message } = stopToStatus(stop, job.added.length);

    return summarize({
      command: kind,
      status,
      dir,
      requested,
      collected: incoming.length,
      added: job.added.length,
      skipped: job.skipped,
      total: job.total,
      sheets: job.sheets,
      warnings,
      message,
    });
  } finally {
    await context.close();
  }
}
