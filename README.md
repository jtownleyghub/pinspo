<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.png">
  <img alt="pinspo: Pinterest references on one numbered sheet, so Claude can pick the best and build from them" src="docs/images/hero.png">
</picture>

## Every reference on one numbered sheet

[![Stars][stars-shield]][stars-url]
[![Forks][forks-shield]][forks-url]
[![Issues][issues-shield]][issues-url]
[![License][license-shield]][license-url]
[![Node][node-shield]][node-url]
[![Claude skill][claude-shield]](#use-it-with-claude)

##### [Install](#install) · [How it works](#how-it-works) · [Use it with Claude](#use-it-with-claude) · [Report a bug](https://github.com/jtownleyghub/pinspo/issues/new)

</div>

pinspo is a command line tool that collects Pinterest design references into a numbered job folder and draws overview sheets of them, so you, or Claude, can see every option in one look and build from the best.

## Features

* **One search, thirty references.** `pinspo search` saves the pins for a search, a Pin or a board into one job folder, with full-size images and every link in `refs.json`.
* **Everything in one look.** Each run draws numbered overview sheets, about 24 pins to a page, so comparing options takes one glance instead of an afternoon of tabs.
* **Made for Claude.** The included skill has Claude read the sheets, shortlist by number with a reason for each, and build a mockup with your brand guide.
* **Every reference credited.** Mockups come with a `sources.md` that links each pick back to its Pin and says what was borrowed.
* **Mix in other sources.** File references from Mobbin or anywhere else with `pinspo add`. They're marked **M** on the sheets, Pinterest ones **P**.
* **Careful with your account.** It uses your own sign-in, runs one collection at a time and stops at every human check. See [Pinterest and your account](#pinterest-and-your-account).

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/how-it-works-dark.png">
  <img alt="How it works: 1 search, 2 numbered sheet, 3 Claude picks by number, 4 mockup built from the picks" src="docs/images/how-it-works.png">
</picture>

The sheet tiles in these images are drawn placeholders, not real Pins. Acme is a made-up brand.

## Requirements

- Node 24 or newer
- Playwright Chromium: `npx playwright install chromium`

## Install

```bash
git clone https://github.com/jtownleyghub/pinspo.git
cd pinspo
npm install
npx playwright install chromium
npm link
pinspo status
```

`npm link` puts the `pinspo` command on your PATH. `pinspo status` should print one JSON line with `"signed_in":false` until you sign in.

## Commands

| Command | What it does |
|---|---|
| `pinspo login` | open a window and sign in to Pinterest yourself |
| `pinspo status` | is the saved Pinterest session signed in? |
| `pinspo search "<query>" [--count 30] [--out <dir>] [--show] [--details]` | collect Pinterest search results |
| `pinspo pin <url\|id> [--count 20] [--out <dir>] [--show]` | collect one Pin plus "More like this" |
| `pinspo board <url> [--count 50] [--out <dir>] [--show]` | collect a board's Pins |
| `pinspo add --image <url> --link <url> [--title "<t>"] [--id <id>] [--query "<q>"] [--source mobbin] --out <dir>` | file one reference you found elsewhere |
| `pinspo add --from <refs.json> --out <dir>` | file several from a JSON file |
| `pinspo sheet <dir>` | redraw every overview sheet |
| `pinspo shot <file.html> [--width 600,375]` | screenshot an HTML file at each width |

Options:

- `--count` sets how many to collect. Defaults are 30 for search, 20 for pin and 50 for board. The maximum is 100.
- `--out` sets the job folder. The default is `./inspo/<YYYY-MM-DD>-<slug>`.
- `--show` opens a visible browser window.
- `--details` visits each Pin for its source link and description. It is slow.

A job folder holds `refs.json` (every reference, numbered), an `images/` folder, and `sheet-N.png` overview sheets. Running more commands into the same folder adds to it. Numbers continue and duplicates are skipped.

Example:

```bash
pinspo search "email hero with price table" --count 20 --out inspo/2026-12-01-acme-price-drop-email
```

### Output and exit codes

Every command prints exactly one JSON object on stdout. Guidance goes to stderr.

Exit codes:

| Code | Status | Meaning |
|---|---|---|
| 0 | complete | Done. Check `warnings`. |
| 2 | partial | Pinterest wants a sign-in. Results so far are kept. |
| 3 | blocked | Pinterest showed a security check. Results so far are kept. |
| 1 | error | Anything else. |

## Mobbin

pinspo does not talk to Mobbin. The only Mobbin support is in `pinspo add`: it files a reference you give it (an image URL and a link) into the job folder, tags it `mobbin` by default (`--source mobbin`), and marks it **M** on the sheets. Pinterest Pins are marked **P**. How you find the Mobbin references is up to you. With Claude, the Mobbin connector can search and the skill files the results with `pinspo add`.

## Use it with Claude

The `skill/` folder is a Claude skill that runs the whole routine: search, file, review the sheets, shortlist, then build a mockup from the brand's own guide skill or a brand guide file you name.

Copy it into your skills folder:

```bash
mkdir -p ~/.claude/skills
cp -R skill ~/.claude/skills/pinspo
```

## Pinterest and your account

- pinspo is for personal moodboards.
- You sign in yourself with `pinspo login`. You type your password into Pinterest's own page: pinspo never sees, types or stores it. Only Pinterest's session cookie is kept, in `~/.pinspo/profile`. Use a separate Pinterest account if you can.
- It stops at every human check or CAPTCHA and never tries to solve one. It does not close pop-ups, and it runs one collection at a time.
- Pinterest's terms do not allow automated collection. Use pinspo sparingly and at your own risk. Your account could be limited or banned.
- pinspo is not affiliated with Pinterest or Mobbin.

## Development

```bash
npm test
```

Tests run against local fake Pinterest pages and never touch the real site. Test-only environment variables: `PINSPO_HOME` (state folder, default `~/.pinspo`), `PINSPO_BASE_URL` (default `https://www.pinterest.com`), `PINSPO_PAUSE_MS` (fixed scroll pause). Every Pinterest page assumption lives in `src/pinterest/selectors.js`.

## License

MIT. See LICENSE.

[stars-shield]: https://img.shields.io/github/stars/jtownleyghub/pinspo?style=for-the-badge
[stars-url]: https://github.com/jtownleyghub/pinspo/stargazers
[forks-shield]: https://img.shields.io/github/forks/jtownleyghub/pinspo?style=for-the-badge
[forks-url]: https://github.com/jtownleyghub/pinspo/network/members
[issues-shield]: https://img.shields.io/github/issues/jtownleyghub/pinspo?style=for-the-badge
[issues-url]: https://github.com/jtownleyghub/pinspo/issues
[license-shield]: https://img.shields.io/github/license/jtownleyghub/pinspo?style=for-the-badge
[license-url]: https://github.com/jtownleyghub/pinspo/blob/main/LICENSE
[node-shield]: https://img.shields.io/badge/node-24%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white
[node-url]: https://nodejs.org
[claude-shield]: https://img.shields.io/badge/Claude_skill-included-D97757?style=for-the-badge&logo=claude&logoColor=white
