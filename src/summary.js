/** An expected failure with a status the CLI maps to an exit code. */
export class PinspoError extends Error {
  constructor(message, status = 'error') {
    super(message);
    this.name = 'PinspoError';
    this.status = status;
  }
}

export const STATUS_EXIT = { complete: 0, partial: 2, blocked: 3, error: 1 };

/** Fill the summary contract's defaults; extra fields (like signed_in) pass through. */
export function summarize(fields = {}) {
  return {
    status: 'complete',
    command: null,
    dir: null,
    requested: null,
    collected: 0,
    added: 0,
    skipped: 0,
    total: 0,
    sheets: [],
    warnings: [],
    message: '',
    ...fields,
  };
}

/** Exactly one JSON line on stdout, and the matching exit code. */
export function emit(summary) {
  process.stdout.write(`${JSON.stringify(summary)}\n`);
  process.exitCode = STATUS_EXIT[summary.status] ?? 1;
}

export function stopToStatus(stop, kept) {
  if (stop === 'signin') {
    return { status: 'partial', message: `Pinterest asked you to sign in. Kept ${kept} results. Run \`pinspo login\`.` };
  }
  if (stop === 'captcha') {
    return { status: 'blocked', message: `Pinterest showed a security check. Kept ${kept} results. A person needs to look before running again.` };
  }
  return { status: 'complete', message: '' };
}
