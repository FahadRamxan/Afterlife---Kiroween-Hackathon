<p align="center">
  <img src="docs/brand/afterlife-banner.svg" width="520" alt="Afterlife: software that outlives its source code. The logo is a tombstone with a DOS cursor inside it.">
</p>

# Afterlife

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> Software that outlives its source code.

Afterlife brings dead DOS business software (Clipper/dBase/FoxPro era) back to life without source code. It drives the old app in an emulator, learns its rules from `.DBF` data diffs, writes a typed "Soul" and a Kiro spec, runs it as an offline-first PWA, and proves the new app behaves like the old one with differential property-based tests.

Built for Kiroween 2026 (category: Resurrection) by Matrix AE.

**Try it live: [afterlife-kiroween.vercel.app](https://afterlife-kiroween.vercel.app).** Open the Graveyard and watch a recorded run of Shifa Medical Store (a real run, replayed and sped up). On its Exorcism tab, fix the Y2K ghost: the server proves the fixed app against the real 1998 program, case by case, and issues a signed Rebirth Certificate you can verify in your browser. The website is on Vercel; the API, the worker and Postgres run on one AWS Lightsail server ([docs/deploy.md](docs/deploy.md)).

## Try it in 5 minutes (for judges)

No login, no API key and no language model are needed: the live demo runs without one.

1. Open **https://afterlife-kiroween.vercel.app** and press **Raise a dead app**, or open the **[Judge Playground](https://afterlife-kiroween.vercel.app/playground)**, a guided path through the whole product.
2. On **Shifa Medical Store**, press **Watch a recorded run**: a real run on the 1998 program, replayed fast (about 2 minutes). **Raise** runs it live on our server instead (about 12 minutes).
3. Open the tabs in order: **Possession** (the agent driving the old program), **Soul** (the rules it found, in plain English and Urdu, and the Kiro spec), **Proof** (the old program and the reborn app side by side), **Exorcism**.
4. On **Exorcism**, press **Fix** on "Medicine expiry is compared with two-digit years". The fixed app is proved again on the real 1998 program (about 6 minutes on the server), and a **Rebirth Certificate** is issued. Open it: the signature is checked in your browser; scan its QR code with a phone.
5. Open the **reborn app** (Soul tab, "Open the reborn app"), on a phone if you can: make a bill, and its receipt gets an FBR invoice number from a simulated FBR sandbox, with a QR code. Turn the network off and make another: it waits, and gets its number when the network is back.

The three Graveyard apps were written by our team in 2026 to simulate 1990s DOS business software, with hidden rules and planted bugs. Afterlife never reads their source; that is how we can score what it finds.

## Who it is for

Registered businesses in Pakistan whose billing program was written long ago by a software house that has since closed: distributors, wholesalers, pharmacies, retail chains. The program still runs every day, and nobody has its source code. Since 2025 FBR's digital invoicing (S.R.O. 709 and S.R.O. 1413) requires every sales-tax-registered business to send each invoice to FBR and print the FBR number it gets back; a program with no source code cannot be changed to do that. Nobody runs DOS at a shop counter now: DOS is our hardest demo, and the market is the old Windows billing programs (FoxPro, Visual Basic 6, Access) whose maker is gone. Every claim, with its source: [docs/who-it-is-for.md](docs/who-it-is-for.md).

## How it differs from what exists

Tools that modernize old software need its source code. The few that watch behavior instead target mainframes or stop at a spec. Afterlife needs only the `.exe` and its data files, rebuilds the whole app, and proves it behaves the same.

In 2025 Thoughtworks showed that an AI agent can map one journey of a web ERP by clicking through it while a database log records each change; their prototype could not use the old database, and their AI parity tests were flaky ([Thoughtworks, June 2025](https://www.thoughtworks.com/en-us/insights/blog/generative-ai/blackbox-reverse-engineering-ai-rebuild-application-without-accessing-code)). Afterlife does this for a whole DOS app with no web UI and no database log: it reads the old app's own data files, checks every rule against every observation, runs the rebuilt app on the old data, and proves the match with a deterministic differential test and a signed certificate.

## How we used Kiro

The full write-up, with the evidence for each part, is [docs/kiro-usage.md](docs/kiro-usage.md). In short:

- **Specs:** every feature from the Soul onward started as a Kiro spec in `.kiro/specs/` (requirements in EARS, a design, tasks), and each task names the test that proves it (`@spec <spec>#<task>`, checked by a hook). Our own app writes Kiro specs too, in the format Kiro's spec checker accepts.
- **Steering:** seven docs in `.kiro/steering/` kept Kiro on our rules: test first, no `eval`, the model proposes and code decides.
- **Hooks:** five, and 559 real firings logged while Kiro built Prompts 15 to 82: `test-on-save`, property tests when the Oracle changes, `spec-sync`, an accessibility check, and `soul-check`.
- **MCP:** our own MCP server lets Kiro boot and drive the 1998 apps: Kiro saved a bill in the pharmacy app by itself, in a chat.
- **A power and a custom agent:** `powers/afterlife` packages the emulator MCP server and a skill for raising a legacy app; `.kiro/agents/proof-reviewer.md` explains a proof's differences. Both ran from Kiro CLI on 4 December: [the agent on a real proof run](docs/evidence/kiro-cli-proof-reviewer.md), with our check of its answer, and [the power from an empty folder](docs/evidence/kiro-cli-power.md), booting the 1998 app.
- **Kiro Crew:** a scheduled Crew job has a Kiro agent run our whole local CI (`pnpm ci:local`) on `main` every night, since GitHub Actions is off. Its third run on 4 December passed all 11 steps ([the run](docs/evidence/crew-nightly-ci-2026-12-04.md); all three runs in [docs/kiro-usage.md](docs/kiro-usage.md#ide-vs-cli-vs-crew)).
- **Property-based testing** everywhere (fast-check), the proof itself included.
- **Other tools:** Claude Code reviewed Kiro's work and built some prompts at the end; the write-up says which.

## Layout

- `apps/web`, `apps/api`, `apps/worker`: the Studio, the API and the job worker
- `packages/*`: soul, vessel, dbf, screen, emulator, oracle, crew, certificate, twin, mcp-emulator, ui, db (Drizzle schema and migrations)
- `powers/afterlife`, `samples/graveyard`, `e2e`, `docs`
- `docs/brand`: the logo (a tombstone with a DOS cursor inside it: the dead app, running again), as a mark, an app icon and this banner. All three are made from `packages/ui/src/brand.ts` and the design tokens, and a test keeps them current.

See [plan.md](plan.md) for the plan and [prompt.md](prompt.md) for the build prompts. Progress is tracked in [docs/progress.md](docs/progress.md). Deployment steps are in [docs/deploy.md](docs/deploy.md).

## Commands

| Command                  | What it does                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| `pnpm dev`               | Run all apps in dev mode                                                                       |
| `pnpm build`             | Build everything                                                                               |
| `pnpm test`              | Vitest across the workspace                                                                    |
| `pnpm e2e`               | Playwright end-to-end tests                                                                    |
| `pnpm lint`              | ESLint                                                                                         |
| `pnpm typecheck`         | TypeScript strict checks                                                                       |
| `pnpm verify`            | lint, typecheck, test and e2e, all of them                                                     |
| `pnpm ci:local`          | Everything CI did: verify with 2000 property runs, production e2e, Docker builds and smoke     |
| API docs                 | `http://localhost:4000/api/docs` (Swagger UI) and `/api/openapi.json` while `pnpm dev` runs    |
| `pnpm pipeline:record`   | Run the real pipeline on each Graveyard app and save it for demo mode (`apps/worker/recorded`) |
| `pnpm db:migrate`        | Apply the database migrations to `DATABASE_URL` (the API also does it when it starts)          |
| `pnpm db:migrate:down`   | Undo the newest migration                                                                      |
| `pnpm db:seed`           | Add the three Graveyard projects (safe to run again)                                           |
| `pnpm seed:demo`         | The demo database: the Graveyard projects (the Judge Playground starts its own recorded run)   |
| `pnpm db:generate`       | Write the next migration from `packages/db/src/schema.ts` (then write its `.down.sql`)         |
| `pnpm screenshots`       | Retake the UI tour in `docs/screenshots`                                                       |
| `pnpm mcp:gif`           | Record the MCP demo GIF from a real session (`apps/web/public/mcp/afterlife-mcp.gif`)          |
| `pnpm screen:capture`    | Record the VGA fonts and real js-dos frames of the sample apps (screen decoder fixtures)       |
| `pnpm smoke:prod <url>`  | The `@smoke` Playwright tests against a deployed site                                          |
| `pnpm test:coverage`     | Vitest with coverage (the table below; HTML report in `coverage/`)                             |
| `pnpm soul:spec`         | Write the Kiro spec of a Soul: `pnpm soul:spec <soul.json \| --example> <dir>`                 |
| `pnpm score:archaeology` | Score the Archaeologist against each sample's hidden rules (`--write` updates the score below) |
| `pnpm proof:shifa`       | The differential proof of the real 1998 Shifa against its Soul, strict and Y2K, on 4 emulators |
| `pnpm cert:key`          | Make an Ed25519 key pair for Rebirth Certificates (`CERT_SIGNING_KEY`, `CERT_PUBLIC_KEY`)      |
| `pnpm twin`              | `afterlife-twin`, the Ghost Twin capture tool for a shop PC (see `docs/twin.md`)               |
| `pnpm twin:record`       | Record a shop week in the real Shifa app for "Simulate a day in the shop"                      |

## How we test

GitHub Actions is off for this repo, so every check runs locally. The workflow files in `.github/workflows` stay as documentation.

1. **pre-commit** (Husky): ESLint and Prettier on staged files, `pnpm typecheck`, then the whole Vitest suite. The `*.pg.test.ts` tests and the e2e API run on a throwaway Postgres 16 that they start in Docker, so Docker must be running (or set `TEST_DATABASE_URL` and `E2E_DATABASE_URL` to a Postgres you own).
2. **commit-msg**: commitlint, Conventional Commits.
3. **pre-push**: `pnpm verify` (lint, typecheck, unit and property tests, Playwright e2e). A red test means nothing is pushed.
4. **Before merging a PR**: `pnpm ci:local`. It also runs every property test with `FC_NUM_RUNS=2000`, Playwright against the production build, and the API and worker Docker builds with a smoke test.
5. **Nightly** (written, not scheduled before the deadline): a Kiro Crew job that runs `pnpm ci:local` on its own clone of `main` and sends the result.
6. **After a deploy**: `pnpm smoke:prod <url>`.

Current counts: 2316 unit and property tests in 266 files (integration and Postgres tests included), and 181 Playwright tests (as of 4 December). The worker integration tests and several e2e tests run the real sample apps in js-dos (headless Chromium), so a test run boots DOS dozens of times.

## Coverage

Package code coverage from `pnpm test:coverage` (HTML report in `coverage/`). This table is refreshed with each README update (every 20 prompts).

| Metric     | %   | Covered     |
| ---------- | --- | ----------- |
| Lines      | 93% | 9684/10384  |
| Statements | 92% | 11598/12610 |
| Functions  | 94% | 2980/3161   |
| Branches   | 85% | 7108/8372   |

As of 4 December. Since Prompt 80 the code covered grew by about an eighth (8590 to 9684 lines: the learned certificates, the blind test, certificate version 2, the FBR invoice, the rules in plain words, the redacting logger), and line coverage stayed at 93%. From Prompt 60 to 80 it grew by half (receipts and export, the Surgeon, the Undertaker, the Oracle, the certificate, the Exorcist, Ghost Twin and the speech client), and line coverage rose from 91% to 93%. On a busy machine, run it with fewer workers (`pnpm exec vitest run --coverage --maxWorkers 3`): with every file at once under coverage, the Postgres and emulator tests time out. Property tests run with `FC_NUM_RUNS=100` in the git hooks and 2000 in `pnpm ci:local`.

## Status

As of 4 December 2026 (Kiroween's deadline). The full prompts are in [prompt.md](prompt.md); each one's row in [docs/progress.md](docs/progress.md) says what was built, how it was tested, and what is still open.

- **Built and merged: Prompts 1 to 84, 86, 87 and 91 to 98, with 80a.** Many are `partial`, and their rows say what is open (for 87, the daylight theme; for 97, the reborn app’s first JavaScript is 289 kB, over its 200 kB budget).
- **Not done: 85** (every DBF dialect: FoxPro, Visual FoxPro, dBASE IV), **88** (raising an app from its data folder alone), **89 and 90** (a spoken request turned into a verified rule change: they need a model), and the motion and sound of 93.
- **Built by whom.** Kiro built Afterlife, prompt by prompt, from specs. Claude Code reviewed Kiro's work after each batch of ten prompts, and built some prompts itself at the end, when Kiro's credits and a teammate's PC ran short; each of its commits says so. The full account is in [docs/kiro-usage.md](docs/kiro-usage.md), "Other tools".

### What works today

- **The whole flow on Shifa, live, with no model:** possession of the real 1998 program in an emulator, its rules found from its own data files (and typed probe bills), the reborn app, the data migrated and reconciled to the paisa, the proof on the real program, its Y2K ghost found and fixed, and a signed Rebirth Certificate that says what it covers and is checked in the browser.
- **The reborn app** on a phone, offline first, in Urdu and English, with receipts (80 mm print, WhatsApp, PDF) and an FBR invoice number for each bill from a simulated FBR sandbox (DI API v1.12 field names; the live demo has no FBR token).
- **The Judge Playground,** a guided path through all of it, and Ghost Twin, which replays a recorded week of real transactions in the reborn app before the switch-over.
- **Rules in the owner's words,** made from the rule's own expression with no model, in English and Urdu.

### What does not work yet

- **Without a model, Iqra and Barkat do not reach a certificate.** The Archaeologist does not find Iqra's fees by class and late fee, or all of Barkat's credit rules, so those actions show as "not reborn yet", each with what it misses; Barkat's proof still differs on 18 of 50 cases. We ran that check with Claude on 4 December ([docs/evidence/model-run-2026-12-04.md](docs/evidence/model-run-2026-12-04.md)): both got further and neither reached a certificate. Iqra found its hidden 15% sibling discount exactly, but one observed fee was not enough to decide the fee it depends on; Barkat's proof went from 18 differing cases of 50 to 12, after a fix for a duplicate rule id that only the model run reached.
- **On an app we never tuned for** (the holdout, a 1999 weighbridge, Prompt 82), possession saved one slip and then stopped on its item-rates screen, so without a model it learned NET, RATE, BARDANA and the date, but not FEE or AMOUNT.
- **The 200-case proof** ("200 cases, 0 differences" in `pnpm proof:shifa`) proves the reference Soul our team wrote (`SHIFA_AS_IT_RUNS_SOUL`), not the one the Archaeologist learns. The live demo's certificate proves the learned one, on 50 cases.
- **FBR:** the integration is a simulated sandbox. Going live needs a licensed integrator and the business's own FBR token (Prompt 102).
- **Spoken Urdu** goes to Amazon Transcribe as Hindi and comes back in Devanagari; turning a spoken request into a rule change is not built.
- **`afterlife-twin`** is tested on temporary folders and the recorded week, not yet on a real shop's PC.

### What is next

After judging (29 January 2027): owner accounts (101), FBR live through a licensed integrator (102), Visual Basic 6, Access and SQL Server apps (103), and a pilot in a real shop (104).

## Archaeology score

Each sample app hides its business rules in its manifest (`knownRules`, with the truth our team wrote from the C source). `pnpm score:archaeology` runs the Archaeologist on the app's data files and its recorded possession and scores the Soul it finds: a hidden rule is recovered when the Soul has the same counter, or a rule for the same value that is the same expression (exact) or gives the same value on every scripted scenario run that shows the rule (equivalent). `tests/archaeology-score.test.ts` fails if the score drops, so the nightly `pnpm ci:local` checks it.

<!-- archaeology-score:start -->

**Without a language model** (keys and counters from the data, and rules found by listing short expressions over the recorded observations, probes included, and keeping those that explain every one):

- Afterlife recovered 5 of 7 hidden rules in Shifa Medical Store (4 exact). Precision 100%, recall 71%.
- Afterlife recovered 2 of 6 hidden rules in Iqra School Fees (1 exact). Precision 100%, recall 33%.
- Afterlife recovered 2 of 5 hidden rules in Barkat Kiryana Ledger (1 exact). Precision 50%, recall 40%.

<!-- archaeology-score:end -->

## Screenshots

Taken by `pnpm screenshots` from the real app.

| Graveyard                                       | Graveyard in Urdu                                            | DBF diff                                              |
| ----------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| ![Graveyard](docs/screenshots/02-graveyard.png) | ![Graveyard in Urdu](docs/screenshots/04-graveyard-urdu.png) | ![DBF diff](docs/screenshots/08-dbf-diff-tooltip.png) |

| The real Shifa running in js-dos, read back by the decoder | An observation: saving a bill                       |
| ---------------------------------------------------------- | --------------------------------------------------- |
| ![Live js-dos](docs/screenshots/11-live-jsdos.png)         | ![Observation](docs/screenshots/12-observation.png) |

| A raised project: the worker's live screen and the six steps | Upload your own dead app                                   |
| ------------------------------------------------------------ | ---------------------------------------------------------- |
| ![Raised project](docs/screenshots/14-raised-project.png)    | ![Upload a dead app](docs/screenshots/15-upload-raise.png) |

| Possession: what the Possessor found, and what the old app refused | The Soul tab in Urdu: each rule in Urdu, English and the DSL |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| ![Possession](docs/screenshots/17-possession.png)                  | ![The Soul tab in Urdu](docs/screenshots/16-soul-urdu.png)   |

All shots are in [docs/screenshots](docs/screenshots).

## Use Afterlife's emulator from your own Kiro

The `afterlife-emulator` MCP server lets Kiro (or any MCP client) run the sample dead DOS apps and work them like a person: press keys, read the screen, and see what each action changed in the `.DBF` data files. The apps run in js-dos v8 (DOSBox in WebAssembly) in headless Chromium on your machine. The screen is read back from the emulator's pixels by glyph matching, not OCR.

![The Shifa Medical Store app (1998) driven through the afterlife-emulator MCP tools](apps/web/public/mcp/afterlife-mcp.gif)

The GIF shows the emulator's real screen after each tool call of a scripted MCP session (`pnpm mcp:gif`): `boot_app shifa`, `send_keys 2` (Stock), `{PgDn}`, `{Esc}`, `snapshot_data`, then a bill for 2 PAN500 and 1 BRU400 saved with `{F2}`, and `diff_data` (2 bill lines inserted).

### Install

1. Clone this repo and run `pnpm install` (Node 22, pnpm 10).
2. Install the browser it runs in: `pnpm --filter @afterlife/e2e exec playwright install chromium`.
3. Add the server to `.kiro/settings/mcp.json` in your workspace (or `~/.kiro/settings/mcp.json` for all workspaces). With a path outside this repo, use the full path to `main.ts`:

   ```json
   {
     "mcpServers": {
       "afterlife-emulator": {
         "command": "node",
         "args": ["--import", "tsx", "packages/mcp-emulator/src/main.ts"],
         "disabled": false,
         "autoApprove": ["list_apps", "read_screen", "read_table", "snapshot_data", "diff_data"]
       }
     }
   }
   ```

   Use `node` directly, not `pnpm`: pnpm prints to stdout, which is the MCP channel. Saving the file reloads Kiro's servers.

4. Ask Kiro: "Boot shifa and show me the stock list."

### Tools

| Tool            | What it does                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_apps`     | The apps you can start: `shifa` (pharmacy, 1998), `iqra` (school fees, 2001), `barkat` (kiryana credit ledger, 1996)                                                            |
| `boot_app`      | Starts an app from its original files, with the DOS clock set to its own year. Returns its first screen                                                                         |
| `send_keys`     | Types keys and waits until the screen settles: text as is, `{Enter}`, `{Esc}`, `{F1}`-`{F12}`, `{Up}`, `{PgDn}`, `{Alt+X}`. Returns the new screen and which data files changed |
| `read_screen`   | The 80x25 text and its ScreenModel: title, menu, fields, tables, messages                                                                                                       |
| `snapshot_data` | Remembers the `.DBF` files now, for `diff_data`                                                                                                                                 |
| `diff_data`     | What changed since `snapshot_data`: inserted, deleted and changed records, with exact numeric deltas                                                                            |
| `read_table`    | A `.DBF` table's fields and first records                                                                                                                                       |
| `reset`         | Starts the app again from its original files                                                                                                                                    |

Send one action at a time: a DOS keyboard buffer holds 15 keys. The apps never touch your files; everything runs inside the emulator.

## License

MIT, Matrix AE. The site also serves js-dos (GPL-2.0, used unmodified) and open fonts: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
