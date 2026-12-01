import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainModule } from '../src/main.js';

test('isMainModule handles folders with spaces and symlinked launchers', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pinspo with space-'));
  const file = join(dir, 'pinspo.js');
  await writeFile(file, '');
  const link = join(dir, 'launcher');
  await symlink(file, link);
  const url = pathToFileURL(file).href; // contains %20, like a Windows or spaced path would
  assert.equal(isMainModule(file, url), true);
  assert.equal(isMainModule(link, url), true);
  assert.equal(isMainModule(join(dir, 'other.js'), url), false);
  assert.equal(isMainModule(undefined, url), false);
});
