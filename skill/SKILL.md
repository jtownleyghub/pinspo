---
name: pinspo
description: Find design inspiration on Pinterest and Mobbin and turn the best references into an on-brand HTML mockup, using the brand's own guide skill or a brand guide file the user names. Use when the user asks for inspiration, inspo, references, a moodboard, "ideas for an email/landing page/page section", to "check Pinterest" or "check Mobbin", or to "make it on-brand" from references. Runs the local `pinspo` CLI to collect Pinterest Pins into a numbered job folder, files Mobbin finds into the same folder, reads the overview sheets, and builds the mockup with the brand's own guide skill.
---

# pinspo: inspiration to on-brand mockup

`pinspo` is a local CLI that collects Pinterest references into a job folder: full-size images, `refs.json`, and numbered overview sheets (`sheet-N.png`, about 24 tiles each, marked **P** for Pinterest or **M** for Mobbin). Mobbin is searched through the Mobbin connector and filed into the same folder with `pinspo add`. Every command prints one JSON summary on stdout.

## The routine

1. **Confirm the job.** Work out the brand, the deliverable (email or page) and the sources. Default to both Pinterest and Mobbin. Follow the user if they say "Pinterest only" or "Mobbin only". Ask only if the brand or deliverable is unclear.
2. **Pick the job folder.** One folder per job, inside the current project: `inspo/<YYYY-MM-DD>-<brand>-<job-slug>`, for example `inspo/2026-12-01-acme-price-drop-email`. Pass the same `--out` to every command for this job.
3. **Search Pinterest.** Write 2-3 specific queries (layout words beat style words: "email hero with price table", not "modern email"). Run them one after another, never at the same time:
   `pinspo search "<query>" --count 20 --out <job>`
4. **Search Mobbin** (unless the user said Pinterest only):
   - Pages: `search_sections` for the sections the page needs, and `search_screens` with `platform: "web"`.
   - Emails: Mobbin has no emails, so search `search_sections` for the parts the email needs (hero, pricing or rates table, steps, logo strip, footer). Take the overall email layout from Pinterest.
   - Use `limit` 8-10, the same `task_intent` for every call in the job, and `output_destination: "code"`.
5. **File the Mobbin keepers** into the job folder, usually just the shortlist candidates:
   `pinspo add --image "<image_url>" --link "<mobbin_url>" --id "<id>" --title "<site or app> - <section>" --query "<query>" --out <job>`
   For several, write a JSON array of `{ "image_url", "url", "id", "title", "query" }` to `<job>/mobbin.json` and run `pinspo add --from <job>/mobbin.json --out <job>`.
6. **Review.** Read the sheets (`<job>/sheet-1.png` and on) with the Read tool. Shortlist 3-5 references across both sources by number (`#7`), each with a reason: layout pattern, hierarchy, or a component worth borrowing. `refs.json` has each number's link and title. To go deeper on one strong Pin: `pinspo pin <its url> --count 10 --out <job>`.
7. **Load the brand guide.** Use the brand's own guide skill, or a brand guide file the user names, and read it. If you write copy, use the brand's copy or tone guide too. If there is no guide, ask the user for one before building.
8. **Build the mockup.** Plain HTML using the guide's exact CSS custom properties, fonts and rules. Email: 600px wide. Page: 1440px desktop and 375px mobile. Take structure only (see Rules). Use placeholders or brand-approved imagery for pictures. Save as `<job>/mockups/<brand>-<email|page>-<n>.html` and screenshot it:
   `pinspo shot <job>/mockups/<file>.html --width 600,375`
   (use `--width 1440,375` for pages). It saves `<file>-<width>.png` next to the HTML.
9. **Record and show.** Write `<job>/mockups/sources.md`: for each mockup, the reference numbers it drew on, each one's link, and what was borrowed. Show the user the screenshot(s). Link every reference by its Pin URL or `mobbin_url`. If Mobbin returned an `ai_usage_notice`, a usage-limit or a paid-plan error, show its text word for word as its own block.

## Exit codes and what to do

| Code | Status | Do this |
|---|---|---|
| 0 | complete | Carry on. Read any `warnings` (for example "Pinterest only returned 12 new Pins"). |
| 2 | partial | Pinterest wants a sign-in. Results so far are kept. Ask the user to run `pinspo login` and sign in themselves, then carry on. |
| 3 | blocked | Pinterest showed a security check. Results so far are kept. Stop, tell the user, and do not retry. |
| 1 | error | Read `message`. "Another pinspo run is using the browser profile" means wait for the other run. |

If Claude Code's safety check blocks a `pinspo` command, give the user the exact command to run in a terminal, then carry on from the job folder.

## Rules

- **Structure only.** Mockups borrow layout, hierarchy and component ideas. Never reuse a reference's images, photography, logos or copy, from Pinterest or Mobbin. Reference images are never assets.
- **The user signs in, never you.** `pinspo login` opens a window; the user signs in to a separate Pinterest account with email and password. Never type, ask for or handle a Pinterest password.
- **Never get around Pinterest.** Don't close pop-ups, solve checks or retry after exit 3.
- **One pinspo command at a time.** Never run two in parallel.
- **Keep it small.** Default `--count 20` per query; the cap is 100.

## Other commands

- `pinspo status`: is the saved Pinterest session signed in?
- `pinspo board <board url> --count 50 --out <job>`: collect a board.
- `pinspo search "<query>" --details --out <job>`: also visit each Pin for its source link and description (slow; only when the source matters).
- `pinspo sheet <job>`: redraw every sheet, for example after deleting images.
