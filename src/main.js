import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Is this module the program being run? Compares real paths, so a symlinked or npm-linked
 * launcher counts. fileURLToPath (not URL.pathname) keeps Windows drive letters and spaces right.
 */
export function isMainModule(argv1, metaUrl) {
  if (!argv1) return false;
  try {
    return realpathSync(argv1) === realpathSync(fileURLToPath(metaUrl));
  } catch {
    return false;
  }
}
