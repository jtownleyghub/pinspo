import { setTimeout as sleep } from 'node:timers/promises';
import { SELECTORS, DETAIL, LABEL_SUFFIX } from './selectors.js';
import { detectStop } from './detect.js';
import { pinUrl, imageCandidates, pinIdFromUrl } from './urls.js';

/** Random pause between scrolls, like a person browsing. PINSPO_PAUSE_MS fixes it (test-only). */
export function pauseFromEnv(env = process.env) {
  if (env.PINSPO_PAUSE_MS !== undefined && env.PINSPO_PAUSE_MS !== '') {
    const ms = Number(env.PINSPO_PAUSE_MS);
    return [ms, ms];
  }
  return [600, 1400];
}

// Runs inside the page: every Pin card currently in the DOM, in order, with absolute image URLs.
function extractVisiblePins(sel) {
  const out = [];
  for (const a of document.querySelectorAll(sel.pinAnchor)) {
    const img = a.querySelector(sel.pinImage);
    if (!img) continue;
    const m = (a.getAttribute('href') || '').match(/\/pin\/(?:[^/?#]*--)?(\d{5,})(?=$|[/?#])/);
    if (!m) continue;
    const srcset = (img.getAttribute('srcset') || '')
      .split(',')
      .map((entry) => {
        const [u, d] = entry.trim().split(/\s+/);
        return u ? `${new URL(u, location.href).href}${d ? ` ${d}` : ''}` : '';
      })
      .filter(Boolean)
      .join(', ');
    out.push({
      id: m[1],
      href: a.href,
      src: img.currentSrc || img.src,
      srcset,
      alt: img.getAttribute('alt') || '',
      title: a.getAttribute('aria-label') || a.getAttribute('title') || '',
    });
  }
  return out;
}

const randomBetween = ([min, max]) => min + Math.random() * (max - min);

/**
 * Scroll and read Pins until `count` new ones, a stop page, or `maxIdle` rounds with nothing new.
 * @returns {Promise<{pins: RawPin[], stop: null|'signin'|'captcha', exhausted: boolean}>}
 */
export async function collectPins(page, { count, excludeIds = new Set(), pauseMs = pauseFromEnv(), maxIdle = 4 }) {
  const pins = [];
  const seen = new Set(excludeIds);
  let idle = 0;
  for (;;) {
    const stop = await detectStop(page);
    if (stop) return { pins, stop, exhausted: false };

    let fresh = 0;
    for (const pin of await page.evaluate(extractVisiblePins, SELECTORS)) {
      if (seen.has(pin.id)) continue;
      seen.add(pin.id);
      pins.push(pin);
      fresh++;
      if (pins.length >= count) return { pins, stop: null, exhausted: false };
    }
    idle = fresh ? 0 : idle + 1;
    if (idle >= maxIdle) return { pins, stop: null, exhausted: true };

    await page.evaluate(() => new Promise((resolve) => {
      window.scrollBy(0, Math.round(window.innerHeight * 0.9));
      requestAnimationFrame(() => setTimeout(resolve, 50));
    }));
    await sleep(randomBetween(pauseMs));
  }
}

/** @returns {IncomingRef} */
export function toPinterestRef(raw, { query, rank }, env = process.env) {
  return {
    source: 'pinterest',
    id: raw.id,
    url: pinUrl(raw.id, env),
    title: (raw.title || '').replace(LABEL_SUFFIX, '') || raw.alt || null,
    alt: raw.alt || null,
    description: null,
    image_url: imageCandidates(raw.src, raw.srcset).at(-1),
    width: null,
    height: null,
    query: query ?? null,
    rank,
    source_url: null,
  };
}

/** The open Pin page's own details: meta tags when present, otherwise the rendered page. */
export async function readPinDetail(page) {
  await page.waitForSelector(DETAIL.ready, { timeout: 8000 }).catch(() => {});
  const meta = await page.evaluate((d) => {
    const read = (s) => document.querySelector(s)?.getAttribute('content') || null;
    const abs = (u) => (u ? new URL(u, location.href).href : null);
    const first = (selectors, get) => {
      for (const s of selectors) {
        const el = document.querySelector(s);
        const value = el && get(el);
        if (value) return value;
      }
      return null;
    };
    const text = (el) => el.innerText.trim().replace(/\s+/g, ' ') || null;
    const isExternal = (href) => /^https?:/.test(href) && !/(^|\.)pinterest\.[a-z.]+$/i.test(new URL(href).hostname);
    const externalLink = () => [...document.querySelectorAll('a[href^="http"]')].map((a) => a.href).find(isExternal) || null;
    return {
      title: read(d.title) || first(d.titleEl, text),
      description: read(d.description) || first(d.descriptionEl, text),
      image_url: abs(read(d.image)) || first(d.imageEl, (img) => img.currentSrc || img.src),
      url: read(d.url),
      source_url: d.source.map(read).find(Boolean) || first(d.sourceEl, (a) => a.href) || externalLink(),
    };
  }, DETAIL);
  return {
    id: pinIdFromUrl(meta.url || '') || pinIdFromUrl(page.url()),
    title: meta.title,
    description: meta.description,
    source_url: meta.source_url,
    image_url: meta.image_url,
  };
}
