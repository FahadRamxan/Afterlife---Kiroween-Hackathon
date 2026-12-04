# How we use Kiro

A running log of how Kiro builds Afterlife. Prompt 98 turns this into the final write-up.

## Steering

Files in `.kiro/steering/`, all `inclusion: always` except `pre-commit-check.md` (manual).

| File                  | Purpose                                                                          |
| --------------------- | -------------------------------------------------------------------------------- |
| `product.md`          | What Afterlife is, the users, the six Crew agents, the demo flow                 |
| `tech.md`             | The stack, and "always prefer these libraries"                                   |
| `structure.md`        | Repo layout and naming rules                                                     |
| `crew.md`             | Each agent's role, inputs and outputs                                            |
| `testing-rule.md`     | Tests first, then UI, then e2e, then commit and push. The rule that matters most |
| `pre-commit-check.md` | On-demand `/pre-commit-check`: runs `pnpm verify` and summarises it              |

Check from Prompt 3: asked "what stack do we use for queues?", Kiro answered pg-boss, from `tech.md`. `tests/steering.test.ts` also checks that `tech.md` names pg-boss as the queue.

## Hooks

Hook files are in `.kiro/hooks/`. We created them with Kiro's own hook tool, which writes the `version: "v1"` format. Each hook runs `node scripts/hooks/run.mjs <name>`. The script reads the event JSON from stdin, and its logic is unit-tested in `tests/hooks-lib.test.ts` and `tests/hooks.test.ts`. Each run is appended to `.kiro/.hook-runs.jsonl`, which is git-ignored.

| Hook                   | Trigger           | Matcher                                    | What it does                                                                                |
| ---------------------- | ----------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `test-on-save`         | `PostFileSave`    | `packages/*/src/**.ts(x)`                  | Runs that package's Vitest project                                                          |
| `pbt-on-oracle-change` | `PostFileSave`    | `packages/oracle/**`, `packages/vessel/**` | Runs the oracle and vessel property suites                                                  |
| `spec-sync`            | `PostTaskExec`    | none                                       | Checks every `- [x]` task in `.kiro/specs/*/tasks.md` has a test tagged `@spec <spec>#<id>` |
| `a11y-check`           | `PostFileSave`    | `apps/web/app/**/page.tsx`                 | Runs `e2e/a11y.spec.ts` (axe) on that page's route                                          |
| `soul-check`           | `PostFileSave`    | `packages/soul/src/**`                     | Runs the soul package's Vitest project through `run.mjs` (Prompt 94)                        |
| `pre-commit-check`     | manual (steering) | n/a                                        | `/pre-commit-check` runs `pnpm verify` and summarises the result                            |

`pre-commit-check` is a manual steering file because Kiro IDE 1.0 has no manual hook trigger (see `docs/kiro-formats.md`).

### First firing (Prompt 7)

Each hook was fired once by piping it a save event. Firing inside the IDE was confirmed later, once the workspace was trusted (see "Confirmed in the IDE" below).

Real firings are logged to `.kiro/.hook-runs.jsonl` with `"source": "kiro"`. Test runs go to a temp file with `"source": "test"`, so that log only holds real firings.

| Hook                   | Event                                              | Result                                                   |
| ---------------------- | -------------------------------------------------- | -------------------------------------------------------- |
| `test-on-save`         | save `packages/dbf/src/index.ts`                   | `PASS @afterlife/dbf`                                    |
| `test-on-save`         | save a deliberately failing test in `packages/dbf` | exit 1, `FAIL @afterlife/dbf`, `× broken on purpose`     |
| `pbt-on-oracle-change` | save `packages/oracle/src/index.ts`                | `PASS oracle + vessel property suites`                   |
| `spec-sync`            | task finished, no specs yet                        | `All 0 completed spec task(s) are referenced by a test.` |
| `spec-sync`            | a temporary spec with `- [x] 1.` and no test       | exit 1, `tmp-demo#1 Something done without a test`       |
| `a11y-check`           | save `apps/web/app/page.tsx`                       | `PASS axe on /`                                          |

### Every real firing (17 to 25 November)

`.kiro/.hook-runs.jsonl` is gitignored (it is local to the PC Kiro ran on), so here is its count. All 559 firings came from Kiro (`"source": "kiro"`), between 17 and 25 November, while Kiro built Prompts 15 to 82:

| Hook                   | Firings | Passed | Failed | First and last   |
| ---------------------- | ------- | ------ | ------ | ---------------- |
| `test-on-save`         | 477     | 226    | 251    | 17 Nov to 25 Nov |
| `pbt-on-oracle-change` | 46      | 18     | 28     | 20 Nov to 25 Nov |
| `spec-sync`            | 31      | 27     | 4      | 21 Nov to 24 Nov |
| `a11y-check`           | 5       | 5      | 0      | 17 Nov to 19 Nov |

More than half of the `test-on-save` firings failed, and that is the point: Kiro saved a new test before the code that makes it pass, the hook said so, and the next save went green (the red step of test-first work, `.kiro/steering/testing-rule.md`). `soul-check`, the fifth hook (Prompt 94), fired on the teammate's PC.

## MCP

### MCP: Kiro driving a 1998 app

Prompt 33. A real Kiro IDE chat on 2026-11-19, the session in which this section was written. Fahad asked Kiro to explore Shifa itself with the `afterlife-emulator` MCP server (`.kiro/settings/mcp.json`, `packages/mcp-emulator`). Kiro made the calls below, one at a time, in this order. Each result is copied as the server returned it. Where a result is long or repeats an earlier one, it is cut, and a `[trimmed: ...]` line says what was left out. Nothing else was changed.

The bill's results are saved as a test fixture: `packages/soul/src/examples/__fixtures__/mcp-pan500-bill.json`. `shifa-mcp.test.ts` checks them against the reference Soul's rules (subtotal, 10% discount over Rs 5,000, 17% GST truncated, total, stock decrement).

**1. `list_apps` `{}`**

```text
barkat: Barkat Kiryana Ledger (DOS clock 1996-11-20 10:00:00)
iqra: Iqra School Fees (DOS clock 2001-03-12 10:00:00)
shifa: Shifa Medical Store (DOS clock 1998-07-15 10:00:00)
```

**2. `boot_app` `{"name": "shifa"}`**

```text
Screen: MAIN MENU
 SHIFA MEDICAL STORE  v2.3         MAIN MENU                           15/07/98


                     S H I F A   M E D I C A L   S T O R E
                           Satellite Town, Rawalpindi


                           ┌────────────────────────┐
                           │                        │
                           │    1  New Bill         │
                           │    2  Stock            │
                           │    3  Customers        │
                           │    4  Daily Report     │
                           │    5  Exit             │
                           │                        │
                           └────────────────────────┘


                                Choice:





 1-5 Select    (C) 1998 Shifa Software House, Rawalpindi
```

**3. `read_screen` `{}`** (the main menu)

```text
Screen: MAIN MENU
 SHIFA MEDICAL STORE  v2.3         MAIN MENU                           15/07/98
[trimmed: the other 24 lines, the same as the boot_app result above]
```

**4. `send_keys` `{"keys": "2"}`** (open Stock)

```text
Screen: STOCK
 SHIFA MEDICAL STORE  v2.3           STOCK                             15/07/98

 Medicines in stock
 CODE   NAME                 BATCH    EXPIRY       PRICE    QTY
 PAN500 PANADOL 500MG STRIP  B98031   31/12/99     12.50    240
 BRU400 BRUFEN 400MG STRIP   B97112   30/06/99     18.75    180
 AUG625 AUGMENTIN 625MG      A98020   31/03/99    165.00     60
 FLA400 FLAGYL 400MG STRIP   F98011   30/11/99      9.80    300
 DIS500 DISPRIN 300MG STRIP  D98004   31/08/99      6.25    400
 ARI050 ARINAC FORTE         R98010   28/02/99     22.40    150
 SEP200 SEPTRAN DS           S97090   30/06/98     14.00     90  EXPIRED
 VEN100 VENTOLIN INHALER     V98055   31/10/99     95.00     35
 INS100 INSULIN MIXTARD 10ML I98021   31/01/99    650.00     12
[trimmed: 8 more medicine rows, CAL500 to GRA001; ORS001 is marked EXPIRED]

 Page 1 of 3   40 items

 PgDn=Next page  PgUp=Previous page  Esc=Back

No data changed.
```

**5. `send_keys` `{"keys": "{PgDn}"}`**

```text
Screen: STOCK
 SHIFA MEDICAL STORE  v2.3           STOCK                             15/07/98

 Medicines in stock
 CODE   NAME                 BATCH    EXPIRY       PRICE    QTY
 DEX004 DEXAMETHASONE INJ    X98003   30/06/99      7.50    100
 MUL200 MULTIVITAMIN SYRUP   U98022   31/03/01     55.00     45  EXPIRED
 CEF250 CEFSPAN 400MG        E98010   30/09/99    210.00     30
[trimmed: 14 more medicine rows, RIS001 to POL001]

 Page 2 of 3   40 items

 PgDn=Next page  PgUp=Previous page  Esc=Back

No data changed.
```

**6. `read_screen` `{}`** (page 2)

```text
Screen: STOCK
 SHIFA MEDICAL STORE  v2.3           STOCK                             15/07/98
[trimmed: the other 24 lines, the same as the {PgDn} result above, without "No data changed."]
```

**7. `send_keys` `{"keys": "{Esc}"}`**

```text
Screen: MAIN MENU
 SHIFA MEDICAL STORE  v2.3         MAIN MENU                           15/07/98
[trimmed: the other 24 lines, the same as the boot_app result above]

No data changed.
```

**8. `snapshot_data` `{}`**

```text
BILLITEM.DBF: 4 records
BILLS.DBF: 3 records
CUSTOMER.DBF: 8 records
MEDICINE.DBF: 40 records
```

**9. `send_keys` `{"keys": "1"}`** (New Bill)

```text
Screen: NEW BILL
 SHIFA MEDICAL STORE  v2.3          NEW BILL                           15/07/98

 Customer ID (blank = walk-in):
[trimmed: 21 blank lines]
 Enter=Continue  Esc=Back to menu

No data changed.
```

**10. `send_keys` `{"keys": "{Enter}"}`** (walk-in customer)

```text
Screen: NEW BILL
 SHIFA MEDICAL STORE  v2.3          NEW BILL                           15/07/98

 Customer: WALK-IN

  # CODE   NAME                 BATCH        PRICE   QTY      AMOUNT
[trimmed: 14 blank lines]
 ───────────────────────────────────────────────────────────────────
                                             SUBTOTAL           0.00
 Code:          Qty:


 Enter=Add  Enter on blank code=Finish  F3=Edit last qty  Esc=Cancel

No data changed.
```

**11. `send_keys` `{"keys": "PAN500{Enter}2{Enter}"}`**

```text
Screen: NEW BILL
 SHIFA MEDICAL STORE  v2.3          NEW BILL                           15/07/98

 Customer: WALK-IN

  # CODE   NAME                 BATCH        PRICE   QTY      AMOUNT
  1 PAN500 PANADOL 500MG STRIP  B98031       12.50     2       25.00
[trimmed: 13 blank lines]
 ───────────────────────────────────────────────────────────────────
                                             SUBTOTAL          25.00
 Code:          Qty:


 Enter=Add  Enter on blank code=Finish  F3=Edit last qty  Esc=Cancel

No data changed.
```

**12. `send_keys` `{"keys": "{Enter}"}`** (a blank code finishes the bill)

```text
Screen: NEW BILL
 SHIFA MEDICAL STORE  v2.3          NEW BILL                           15/07/98

 Customer: WALK-IN

  # CODE   NAME                 BATCH        PRICE   QTY      AMOUNT
  1 PAN500 PANADOL 500MG STRIP  B98031       12.50     2       25.00
[trimmed: 12 blank lines]
 ───────────────────────────────────────────────────────────────────
                                         SUBTOTAL              25.00
                                         DISCOUNT 10%           0.00
                                         GST 17%                4.25
                                         TOTAL                 29.25

 F2=Save bill  Esc=Cancel

No data changed.
```

**13. `send_keys` `{"keys": "{F2}"}`** (save)

```text
Screen: NEW BILL
[trimmed: the 19 lines above the totals, the same as the result above]
                                         SUBTOTAL              25.00
                                         DISCOUNT 10%           0.00
                                         GST 17%                4.25
                                         TOTAL                 29.25
  BILL 9807-0001 SAVED - PRESS ANY KEY
 F2=Save bill  Esc=Cancel

Data changed: BILLITEM.DBF, BILLS.DBF, MEDICINE.DBF
```

**14. `read_screen` `{}`**

```text
Screen: NEW BILL
[trimmed: the 25 lines, the same as the {F2} result above, without "Data changed: ..."]
```

**15. `diff_data` `{}`**

```text
BILLITEM.DBF: 1 inserted, 0 deleted, 0 changed
BILLS.DBF: 1 inserted, 0 deleted, 0 changed
MEDICINE.DBF: 0 inserted, 0 deleted, 1 changed
```

`diff_data` gives counts only, so Kiro read the three changed tables to see the values.

**16. `read_table` `{"file": "BILLS.DBF"}`**

```text
BILLS.DBF: 4 records
BILL_NO | BILL_DATE | CUST_ID | SUBTOTAL | DISCOUNT | GST | TOTAL
9806-0001 | 19980610 | C0001 | 250.00 | 0.00 | 42.50 | 292.50
9806-0002 | 19980622 |  | 5600.00 | 560.00 | 856.80 | 5896.80
9806-0003 | 19980630 | C0006 | 98.00 | 0.00 | 16.66 | 114.66
9807-0001 | 19980715 |  | 25.00 | 0.00 | 4.25 | 29.25
```

**17. `read_table` `{"file": "BILLITEM.DBF"}`**

```text
BILLITEM.DBF: 5 records
BILL_NO | LINE | CODE | QTY | PRICE | AMOUNT
9806-0001 | 1 | PAN500 | 20 | 12.50 | 250.00
9806-0002 | 1 | INS100 | 8 | 650.00 | 5200.00
9806-0002 | 2 | FOL005 | 100 | 4.00 | 400.00
9806-0003 | 1 | DUP001 | 1 | 98.00 | 98.00
9807-0001 | 1 | PAN500 | 2 | 12.50 | 25.00
```

**18. `read_table` `{"file": "MEDICINE.DBF", "limit": 3}`**

```text
MEDICINE.DBF: 40 records
CODE | NAME | BATCH | EXPIRY | PRICE | QTY
PAN500 | PANADOL 500MG STRIP | B98031 | 19991231 | 12.50 | 238
BRU400 | BRUFEN 400MG STRIP | B97112 | 19990630 | 18.75 | 180
AUG625 | AUGMENTIN 625MG | A98020 | 19990331 | 165.00 | 60
```

**19. `reset` `{}`**

```text
Screen: MAIN MENU
 SHIFA MEDICAL STORE  v2.3         MAIN MENU                           15/07/98
[trimmed: the other 24 lines, the same as the boot_app result above]
```

What the run shows:

- The bill for 2 x PAN500 at Rs 12.50 is Rs 25.00. It gets no discount, because Rs 25.00 is not over Rs 5,000. GST is 17% of 25.00, which is 4.25 exactly. The total is 29.25. The bill number is 9807-0001: the first bill of July 1998, by the DOS clock.
- PAN500's stock went from 240 (Stock screen, step 4) to 238 (`MEDICINE.DBF`, step 18).
- Esc on Stock went back to the main menu, and every screen change before F2 said "No data changed".

What the chat showed of each result:

- Each tool returns its text and a `structuredContent` object (`packages/mcp-emulator/src/server.ts`): the ScreenModel for the screens, and the changed records with their values for `diff_data`. Kiro IDE showed the agent only the text, so this transcript is the text. That is why the bill's values were read with `read_table` after `diff_data`.

## Specs

Thirteen specs are in `.kiro/specs/`. Each has requirements (EARS), a design and a task list, and each task names the test that proves it with `@spec <spec>#<task-id>`, which the `spec-sync` hook checks. The task counts are the checkboxes in each `tasks.md` today.

- **`claude-api`** (4 of 4 tasks). Asked for the worker and API to read their `.env` files and for the Claude API as a model provider next to Amazon Bedrock. Its tasks added the `LLM_PROVIDER` switch (`bedrock`, `anthropic`, `none`) behind the same `LlmClient` interface.
- **`archaeologist-completion`** (11 of 11). Written after the review of Prompts 51 to 60 found that a live raise never reached the reborn app: no actions, no rules without a model, no probes. Its tasks added action inference and the probe loop, so a Soul from a real possession runs in the Vessel.
- **`vessel-receipts`** (10 of 10). Prompt 61: a receipt for each bill (80 mm print, WhatsApp text, PDF) that keeps the order of the old NEW BILL screen.
- **`code-export`** (8 of 8). Prompt 62: the zip of the reborn app with the Kiro spec, steering and a property test suite, so a developer can carry on in Kiro without Afterlife.
- **`surgeon`** (9 of 9). Prompt 63: compile the Soul, lay out each action, smoke-test it on a copy of the old records, and publish the Vessel URL.
- **`undertaker`** (12 of 12). Prompts 64 to 66: field-by-field migration into Postgres, a list of rejected records with reasons, and control totals that must match exactly.
- **`oracle-proof`** (13 of 13). Prompts 67 to 70: cases made from the Soul, run in the old app and the Vessel from the same records, differences compared in the DBF diff format and shrunk to the smallest case.
- **`rebirth-certificate`** (11 of 11). Prompts 71 and 72: the Ed25519 certificate over RFC 8785 canonical JSON, checkable in a browser.
- **`exorcist`** (10 of 10). Prompts 73 to 75: deterministic detectors for legacy bugs, ghost cards, and the owner's Keep or Fix choice.
- **`ghost-twin`** (13 of 13). Prompts 76 to 79: the capture tool that watches the old app's data folder, replays each change in the reborn app, and compares.
- **`living-soul`** (5 of 7). Prompts 80 to 83: a spoken rule change, transcribed, proposed, verified and approved. Task 1, the speech client, is done. Two tasks are still open.
- **`learned-certificates`** (10 of 10). Prompt 81: a certificate from the Soul the pipeline learns, not only the reference Soul. The spec started from a measured gap: Iqra and Barkat differed on 50 of 50 proof cases.
- **`blind-test`** (0 of 16). Prompt 82: a holdout app our reviewer wrote (Madina Computer Kanta) stalled at its main menu. Kiro wrote the spec and ran out of credits on 26 Nov. Claude Code did the rest on 1 and 2 Dec (see `docs/progress.md`, where the prompt is `partial`). The task boxes are unticked, so 0 of 16 is the checkbox count, not a measure of the work.

What changed because of a spec is stated in each spec's own `requirements.md`. We did not keep a separate record of every change a spec caused, so this section does not claim one.

### Bug found and fixed: paths with spaces (local-CI fix)

The review found that a hook given a full path reported "nothing to test" and exited 0. The cause: `looksLikeFile` rejected paths with spaces, and this repo lives in `Matrix AE Hackathons`. Reproduced before the fix:

```text
[test-on-save] No package source file in the event, nothing to test.   (exit 0, tested nothing)
```

After the fix, the same event gives `PASS @afterlife/dbf`. `file://` URIs are decoded. An event with no usable path now runs every package (or every route for `a11y-check`) and names the event's keys, so a hook can never look green without testing.

### Confirmed in the IDE (Prompts 15 to 20)

The hooks did not fire at first because Kiro IDE had the repo folder in Restricted Mode (VS Code
Workspace Trust, banner hidden in our settings). An untrusted workspace disables v2 hooks, skips the
workspace steering files, and asks before every shell command even when `permissions.yaml` allows
it. Kiro's log said `hooks.v2.executionDisabledUntrustedWorkspace` at session start. After
**Workspaces: Manage Workspace Trust → Trust** and a restart (17 Nov, 20:11 PKT), the hooks fired on
their own while Kiro built Prompts 15 to 20. `.kiro/.hook-runs.jsonl` holds 22 real firings
(`"source": "kiro"`) between 15:11 and 19:13 UTC on 17 Nov:

| Hook           | Package or route      | Pass | Fail |
| -------------- | --------------------- | ---- | ---- |
| `test-on-save` | `@afterlife/dbf`      | 1    | 9    |
| `test-on-save` | `@afterlife/ui`       | 3    | 4    |
| `test-on-save` | `@afterlife/screen`   | 1    | 1    |
| `test-on-save` | `@afterlife/emulator` | 0    | 2    |
| `a11y-check`   | axe on `/design`      | 1    | 0    |

The failures are the red step of test-first work: Kiro saved a new test before the code that makes
it pass, the hook reported the failure, and the next save went green.

| Check                                                                                  | Result                  |
| -------------------------------------------------------------------------------------- | ----------------------- |
| `test-on-save` runs by itself when Kiro saves a package file                           | confirmed, 21 firings   |
| `a11y-check` runs by itself when a page file is saved                                  | confirmed, `/design`    |
| Timeout the Hooks panel shows for `a11y-check` (300 s is set at hook and action level) | not checked yet         |
| Screenshot of the Hooks panel for the write-up                                         | still to take (a human) |

## Custom agents

`.kiro/agents/proof-reviewer.md` (Prompt 94) is a custom agent in Kiro's Markdown format: YAML frontmatter, and the body is the prompt. It reads a proof run (the Oracle's cases, differences and shrunk counterexample) and explains each difference in plain words: the case, the Soul rule it points to, and whether it is a ghost the Exorcist already found. Its tools are `read` and the `afterlife-emulator` MCP server, with no write or shell tool, and `tests/kiro-formats.test.ts` checks that. Custom agents do not get steering by themselves, so its `resources` list loads `file://.kiro/steering/**/*.md`.

Kiro CLI loads JSON agents only, so the same agent has a JSON form, `.kiro/agents/proof-reviewer.json`: the same tools, and it loads `proof-reviewer.md` as its instructions, so the prompt lives in one place. `tests/kiro-formats.test.ts` checks both.

| Evidence                                                                                           | Status                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The agent's file and the test of its format                                                        | done, in this repo                                                                                                                                                                                                                                                                                                                                                                                  |
| The agent run on a real proof run (a Shifa proof with Y2K differences), with its answer saved here | done (4 December), from Kiro CLI: [docs/evidence/kiro-cli-proof-reviewer.md](evidence/kiro-cli-proof-reviewer.md). It found the cause of all 18 failed cases (the old app refuses medicine it wrongly treats as expired), and it also read the line numbers that shift after a refused line as an ordering rule. The bill totals rule that out; the file has its answer and our check side by side. |

## Powers

`powers/afterlife/` (Prompt 94) follows the Agent Plugins layout described in `docs/kiro-formats.md`: `plugin.json`, `mcp.json` and `skills/resurrect-legacy-app/` with the spec templates in `references/`. `mcp.json` starts the same `afterlife-emulator` server as `.kiro/settings/mcp.json`, through `packages/mcp-emulator/bin/afterlife-emulator.mjs`, because a project outside this repo has no `tsx` for `node --import tsx`. The launcher path uses the `AFTERLIFE_ROOT` variable, the folder of a clone of this repo. A power carries no hooks or steering, so `soul-check` stays in the project's `.kiro/hooks/`. Install steps are in `powers/afterlife/README.md`.

| Evidence                                                                                                   | Status                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The power's files and `tests/kiro-formats.test.ts` (format, files the paths point at, skill and templates) | done, in this repo                                                                                                                                                                                                                                                                                                                                                         |
| Installed in an empty folder in Kiro, asked to list the Graveyard apps and read Shifa's first screen       | done (4 December), from Kiro CLI: [docs/evidence/kiro-cli-power.md](evidence/kiro-cli-power.md). Kiro listed the three apps and booted Shifa to its main menu in 14 seconds. With kiro-cli 3.4 the power's skill loaded but its MCP server had to be added with one `kiro-cli mcp add` command; the file shows all three tries. Not tried yet from the IDE's Powers panel. |

## Kiro CLI and Kiro Web

| Evidence                                 | Status                                                                                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One real use of Kiro CLI                 | done (4 December): the proof-reviewer run and the power run above, both with kiro-cli 3.4.0, saved as transcripts in `docs/evidence/`; and Kiro Crew runs its jobs through Kiro CLI (below)                              |
| One real use of Kiro Web at app.kiro.dev | not done. Kiro's cloud sessions (`kiro-cli chat --cloud`, the cloud Kiro Web uses) answered "A subscription is required to create a space" on our account, and attaching the repo needs GitHub connected at app.kiro.dev |

## Where Kiro surprised us

1. **Kiro drove a 1998 DOS pharmacy app by itself over our own MCP server** (Prompt 33). It listed the apps, booted Shifa, paged through Stock, saved a bill and read the changed records. The transcript is in "MCP: Kiro driving a 1998 app" above, and the bill is a test fixture (`packages/soul/src/examples/__fixtures__/mcp-pan500-bill.json`).
2. **Kiro's own spec checker found 22 problems in the Kiro spec our app writes** (Prompt 43). We changed the generator to Kiro's format, and the Shifa spec now shows none. Evidence: the "fix" row for Prompts 41 to 50 in `docs/progress.md`, and the heading table in `docs/kiro-formats.md`.
3. **The hooks did nothing at first, because the folder was in Restricted Mode** (Prompt 7). Evidence: "Confirmed in the IDE" above, and the 559 firings counted under "Every real firing".
4. **A property test found a date field too narrow for any date format** (Prompt 49). Evidence: the Prompt 49 row in `docs/progress.md`, and the property test for `typeField` in `packages/crew`.
5. **The Possessor found the old app's own bug and a rule nobody wrote down.** A quantity of 0 is taken without the stock check (the Exorcist's detector in `packages/crew/src/exorcist/detectors.ts`, with its test), and a code already on the bill is refused with ALREADY IN BILL (it appears in `apps/worker/recorded/shifa.json` and the Shifa golden spec in `packages/soul/src/__golden__/shifa/`).
6. **Our proof-reviewer agent explained a 50-case proof by itself, and got one thing wrong** (4 December). Run from Kiro CLI on the recorded Shifa proof, it found the cause of all 18 failed cases: the old app refuses medicine it wrongly treats as expired, the Y2K ghost. It then read the line numbers that shift after a refused line as an ordering rule; the bill totals rule that out. The model proposes, the data decides, for our own agents too. Evidence: [docs/evidence/kiro-cli-proof-reviewer.md](evidence/kiro-cli-proof-reviewer.md).

## IDE vs CLI vs Crew

GitHub Actions is off for this repo, so the git hooks are the gate: the pre-commit runs every unit and property test, and the pre-push runs `pnpm verify` with every e2e test.

On top of that, a Kiro Crew job checks `main` every night: `afterlife-nightly-ci`, scheduled on 4 December for 2 AM Pakistan time, in a checkout of its own (the job text and the command that added it are in `docs/kiro-formats.md`). Crew wakes a Kiro agent, which pulls, installs, runs `pnpm ci:local` (lint, typecheck, audit, every test with 2000 property runs, e2e, the export check, the Shifa proof, and the Docker builds and smoke test) and reports one line. We started it by hand three times on 4 December:

- **First run.** Kiro ran `ci:local`, but Kiro runs each shell command with a 10-minute limit and `ci:local` takes longer, so it was cut off. Kiro then read the saved output by itself and reported: lint and typecheck clean, the tests that finished green, and one property test (`runtime.prop.test.ts` in `packages/vessel`, "is deterministic") that failed under the full suite's load and passed when it ran it alone. We changed the job to keep `ci:local` running past that limit.
- **Second run.** Kiro first started `ci:local` as a PowerShell background job, found after 5 minutes that such a job does not outlive its tool call, and ran it again directly with a longer limit. Lint, typecheck and audit passed, and so did every unit and property test with 2000 runs each (266 files, 2314 tests; the test from the first run passed too). Crew then ended the run after its default 30-minute budget, during the e2e tests, so there is no final line from this run. The job now has two hours (`--timeout-secs 7200`).
- **Third run: green.** With the two-hour budget, Kiro started `ci:local` in the background, checked its log every 5 minutes and reported each step as it went. `ci:local` passed all 11 steps in about 36 minutes: lint, typecheck, audit, 2316 unit and property tests with 2000 runs each, 181 e2e tests, the export check, the Shifa proof (200 strict cases, 0 different), the two Docker builds, the Docker smoke test and the graveyard toolchain. Kiro's messages and the end of the log: [docs/evidence/crew-nightly-ci-2026-12-04.md](evidence/crew-nightly-ci-2026-12-04.md).

The Kiro Crew app, "Afterlife Shopkeeper", is planned for a separate repo and was not finished when this was written (4 December).

## Other tools

Kiro built Afterlife. We also used Claude Code (Anthropic), and say plainly what it did:

- **Reviews.** After each batch of about ten prompts, Claude Code reviewed Kiro's work. Its findings went back to Kiro as prompts, and for some batches Claude Code also wrote the fixes, which Kiro committed in the review pull requests (#22 to #95).
- **The plan.** Claude Code helped write the prompt plan, `prompt.md`.
- **Its own commits**, 21 up to the model-run fix on 4 December: `7c5885d`, `5903b2f`, `b933f9a`, `470ce9f`, `3404a1c`, `e6215e5`, `343cddd`, `908935a`, `0bab888`, `50fb4d1`, `01203fe`, `5486b2e`, `cd1e308`, `c8d81a3`, `c916fff`, `bcf6805`, `9c33189`, `6a67edb`, `d4a9605`, `95da34c` and `189115a`. They cover:
  - on 24 November, the fixes from its review of Prompts 61 to 80, and the docs on who Afterlife is for, the UI reference and the plan for Prompts 81 to 100;
  - finishing Prompt 82 after Kiro's credits ran out on 26 November (typed date formats in macros, the Iqra re-record);
  - Prompt 84: the one-server deploy (AWS Lightsail and Vercel), the `LIVE_RAISES` kill switch, and the live checks;
  - Prompt 91, short version: the landing page;
  - on 4 December, with the deadline close and Kiro too slow on the teammate's PC: Prompt 92 (the Judge Playground), 93 (rules in plain words, the phone layout), 83 (certificate version 2 and twin restarts), 86 and the receipt part of 87 (the FBR invoice), 96 (the security policy, a logger that redacts secrets, the dependency audit and its two fixes), 95 (the golden e2e, without the model), 97 (accessibility checks in English and Urdu and on phones), and this write-up's update (98);
  - later on 4 December: the smoke tests and counts, the Vercel build fix, the Kiro CLI and Crew evidence, and the fix the model run found ([docs/evidence/model-run-2026-12-04.md](evidence/model-run-2026-12-04.md)).
- **What Kiro did after 26 November**, with a teammate's Kiro account: Prompt 94 (the power, the proof-reviewer agent, the soul-check hook and their evidence).

We do not claim Claude Code's work as Kiro's, or the other way round.
