#!/usr/bin/env node
// pinspo: collect Pinterest (and Mobbin) design references into numbered job folders.
// stdout is always exactly one JSON object; guidance goes to stderr.
import { parseArgs } from 'node:util';
import { PinspoError, summarize, emit } from '../src/summary.js';
import { runAdd } from '../src/commands/add.js';
import { runSheet } from '../src/commands/sheet.js';
import { runStatus } from '../src/commands/status.js';
import { runLogin } from '../src/commands/login.js';
import { runCollect } from '../src/commands/collect.js';
import { runShot } from '../src/commands/shot.js';
import { isMainModule } from '../src/main.js';

const HELP = `pinspo - collect design references into a numbered job folder

  pinspo login                        open a window and sign in to Pinterest yourself
  pinspo status                       is the saved Pinterest session signed in?
  pinspo search "<query>" [--count 30] [--out <dir>] [--show] [--details]
  pinspo pin <url|id> [--count 20] [--out <dir>] [--show]
  pinspo board <url> [--count 50] [--out <dir>] [--show]
  pinspo add --image <url> --link <url> [--title "<t>"] [--id <id>] [--query "<q>"] [--source mobbin] --out <dir>
  pinspo add --from <refs.json> --out <dir>
  pinspo sheet <dir>                  redraw every overview sheet
  pinspo shot <file.html> [--width 600,375]   screenshot a mockup at each width

Exit codes: 0 complete, 2 partial (sign-in needed), 3 blocked (security check), 1 error.
`;

const OPTIONS = {
  count: { type: 'string' },
  out: { type: 'string' },
  show: { type: 'boolean' },
  details: { type: 'boolean' },
  source: { type: 'string' },
  image: { type: 'string' },
  link: { type: 'string' },
  title: { type: 'string' },
  id: { type: 'string' },
  query: { type: 'string' },
  from: { type: 'string' },
  timeout: { type: 'string' },
  width: { type: 'string' },
};

export async function main(argv) {
  const [command, ...rest] = argv;
  if (!command || ['help', '--help', '-h'].includes(command)) {
    process.stderr.write(HELP);
    return summarize({ command: 'help', message: 'Usage is printed on stderr.' });
  }
  const { values, positionals } = parseArgs({ args: rest, options: OPTIONS, allowPositionals: true, strict: true });
  switch (command) {
    case 'status':
      return runStatus();
    case 'login':
      return runLogin({ timeoutSec: values.timeout ? Number(values.timeout) : undefined });
    case 'add':
      return runAdd(values);
    case 'sheet':
      return runSheet(positionals[0]);
    case 'shot':
      return runShot(positionals[0], { width: values.width });
    case 'search':
    case 'pin':
    case 'board':
      return runCollect(command, positionals.join(' ').trim() || undefined, {
        count: values.count, out: values.out, show: values.show, details: values.details,
      });
    default:
      throw new PinspoError(`Unknown command "${command}". Run pinspo --help.`);
  }
}

const invokedDirectly = isMainModule(process.argv[1], import.meta.url);

if (invokedDirectly) {
  try {
    emit(await main(process.argv.slice(2)));
  } catch (err) {
    emit(summarize({
      command: process.argv[2] ?? null,
      status: err instanceof PinspoError ? err.status : 'error',
      message: err.message,
    }));
  }
}
