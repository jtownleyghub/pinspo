import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/pinspo.js', import.meta.url));

// Test-only helpers.

/** A solid-colour PNG of exactly width x height, rendered by Chromium. */
export async function makePng(context, width, height, colour = '#c00') {
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: Math.max(width, 10), height: Math.max(height, 10) });
    await page.setContent(`<body style="margin:0;background:${colour}"></body>`);
    return await page.screenshot({ clip: { x: 0, y: 0, width, height } });
  } finally {
    await page.close();
  }
}

/** A Ref with only the fields a test cares about filled in. */
export function ref(n, source, file, extra = {}) {
  return {
    n, source, id: String(n), url: '', title: null, alt: null, description: null,
    image_url: '', width: null, height: null, query: null, rank: null, source_url: null, file, ...extra,
  };
}

/** Run the CLI in a child process; json is the parsed stdout (null if it wasn't JSON). */
export function runCli(args, { env = {}, cwd } = {}) {
  return new Promise((resolve) => {
    execFile(process.execPath, [BIN, ...args], { env: { ...process.env, ...env }, cwd, timeout: 120000 },
      (err, stdout, stderr) => {
        let json = null;
        try { json = JSON.parse(stdout); } catch {}
        resolve({ code: err ? (err.code ?? 1) : 0, stdout, stderr, json });
      });
  });
}
