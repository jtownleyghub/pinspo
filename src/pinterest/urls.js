// Pinterest URL parsing and building. PINSPO_BASE_URL is a test-only override.

const PIN_ID = /(?:^|\/pin\/(?:[^/?#]*--)?)(\d{5,})(?=$|[/?#])/;
const SIZE_SEGMENT = /(pinimg\.com\/)(\d+x|originals)\//;
const NOT_BOARDS = new Set(['pin', 'search', 'ideas', 'today', 'settings', '_']);
const PINTEREST_HOST = /(^|\.)pinterest\.[a-z]{2,3}(\.[a-z]{2})?$/i;

/** Add https:// to bare links people paste, like "pin.it/abc" or "pinterest.co.uk/user/board". */
export function normalizeInput(input) {
  const text = String(input ?? '').trim();
  return /^(pin\.it|([a-z0-9-]+\.)*pinterest\.[a-z.]+)\//i.test(text) ? `https://${text}` : text;
}

export function baseUrl(env = process.env) {
  return (env.PINSPO_BASE_URL || 'https://www.pinterest.com').replace(/\/+$/, '');
}

/** Pin id from a bare id, a /pin/ path or a full (possibly slugged, any-locale) Pin URL. */
export function pinIdFromUrl(input) {
  const m = String(input ?? '').trim().match(PIN_ID);
  return m ? m[1] : null;
}

/** pin.it share links need opening before their Pin id is known. */
export function isShortLink(input) {
  try {
    return new URL(normalizeInput(input)).hostname.toLowerCase() === 'pin.it';
  } catch {
    return false;
  }
}

export function pinUrl(id, env = process.env) {
  return `${baseUrl(env)}/pin/${id}/`;
}

export function searchUrl(query, env = process.env) {
  return `${baseUrl(env)}/search/pins/?q=${encodeURIComponent(query)}&rs=typed`;
}

// A board is /<user>/<board>/, or /<user>/<board>/<section>/ for a board section.
function boardParts(input, env = process.env) {
  let url;
  try {
    url = new URL(normalizeInput(input));
  } catch {
    throw new Error(`Not a Pinterest board URL: ${input}`);
  }
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);
  const onBase = url.host === new URL(baseUrl(env)).host;
  if (!(PINTEREST_HOST.test(host) || onBase) || parts.length < 2 || parts.length > 3 || NOT_BOARDS.has(parts[0].toLowerCase())) {
    throw new Error(`Not a Pinterest board URL (expected https://www.pinterest.com/<user>/<board>/): ${input}`);
  }
  return parts;
}

/** Normalised board URL on the base host, dropping country domains and query strings. */
export function boardUrl(input, env = process.env) {
  return `${baseUrl(env)}/${boardParts(input, env).join('/')}/`;
}

export function boardLabel(input, env = process.env) {
  return boardParts(input, env).join('-');
}

function largestFromSrcset(srcset) {
  let best = null;
  for (const entry of String(srcset ?? '').split(',')) {
    const [url, descriptor = '1x'] = entry.trim().split(/\s+/);
    if (!url) continue;
    const size = parseFloat(descriptor) || 1;
    if (!best || size > best.size) best = { url, size };
  }
  return best?.url ?? null;
}

/**
 * Download candidates, best first: originals, 736x, then the largest image the page offered.
 * Non-pinimg URLs are returned as-is.
 */
export function imageCandidates(src, srcset) {
  const seen = largestFromSrcset(srcset) || src;
  if (!SIZE_SEGMENT.test(seen)) return [seen];
  const list = [
    seen.replace(SIZE_SEGMENT, '$1originals/'),
    seen.replace(SIZE_SEGMENT, '$1736x/'),
    seen,
  ];
  return [...new Set(list)];
}
