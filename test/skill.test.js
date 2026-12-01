import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('skill frontmatter and key rules are present', async () => {
  const md = await readFile(new URL('../skill/SKILL.md', import.meta.url), 'utf8');
  assert.match(md, /^---\nname: pinspo\ndescription: .+\n---\n/s);
  for (const s of ['brand guide', 'mobbin_url', 'ai_usage_notice', 'pinspo add', 'pinspo login', 'sources.md', '600', '1440', '375']) {
    assert.ok(md.includes(s), `SKILL.md should mention ${s}`);
  }
  assert.doesNotMatch(md, /\u2014/); // no em dashes
  for (const line of md.split('\n').filter((l) => /pinspo (search|pin|board) /.test(l) && l.includes('`'))) {
    assert.match(line, /--out/, `every collect example should pass --out: ${line}`);
  }
});

test('skills only call pinspo, never a Mac-only path, so they work on Windows', async () => {
  for (const f of ['../skill/SKILL.md']) {
    const md = await readFile(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(md, /node_modules|~\/Documents\/Claude\/Projects/, f);
    assert.match(md, /pinspo shot/, f);
  }
});

test('README covers install and exit codes', async () => {
  const md = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  for (const s of ['npx playwright install chromium', 'npm link', 'pinspo login', 'PINSPO_HOME', 'Exit codes', 'Pinterest and your account', 'pinspo shot']) {
    assert.ok(md.includes(s), `README should mention ${s}`);
  }
  assert.doesNotMatch(md, /\u2014/);
});
