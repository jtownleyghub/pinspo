import { writeFile } from 'node:fs/promises';
import { extFromContentType } from './refs.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36';

/**
 * Try each candidate URL in order; save the first real image to `${destBase}.${ext}`.
 * Never throws for HTTP or network failures: they come back as { ok: false, error }.
 */
export async function downloadFirst(candidates, destBase, { fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  const attempts = [];
  for (const url of candidates) {
    try {
      const res = await fetchImpl(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeoutMs) });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !type.toLowerCase().startsWith('image/')) {
        attempts.push(`${url} -> ${res.status} ${type || 'no content-type'}`);
        continue;
      }
      const ext = extFromContentType(type, url);
      const path = `${destBase}.${ext}`;
      await writeFile(path, Buffer.from(await res.arrayBuffer()));
      return { ok: true, path, url, ext };
    } catch (err) {
      attempts.push(`${url} -> ${err.name === 'TimeoutError' ? `timed out after ${timeoutMs} ms` : err.message}`);
    }
  }
  return { ok: false, error: attempts.join('; ') || 'no image URL to try' };
}
