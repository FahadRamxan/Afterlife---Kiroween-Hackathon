# Afterlife Kiro power

Drive a dead DOS business app from Kiro chat. The power adds the `afterlife-emulator` MCP server,
which boots the Afterlife Graveyard apps (Shifa Medical Store 1998, Barkat Kiryana Ledger 1996,
Iqra School Fees 2001) in js-dos, reads their screens as text, types keys and diffs their .DBF
data. Its `resurrect-legacy-app` skill walks Kiro through raising an app step by step and writing a
Kiro spec of its rules.

Keywords that activate it: dos, dbf, legacy, resurrect, foxpro, clipper.

## What is in it

| File                                      | What it is                                         |
| ----------------------------------------- | -------------------------------------------------- |
| `plugin.json`                             | The manifest: name, version, keywords              |
| `mcp.json`                                | The `afterlife-emulator` MCP server (stdio)        |
| `skills/resurrect-legacy-app/SKILL.md`    | How to raise a legacy app with the emulator tools  |
| `skills/resurrect-legacy-app/references/` | Spec templates: requirements (EARS), design, tasks |

## Quick start

The MCP server runs from a clone of the Afterlife repo, so you need one first.

1. Clone and install the repo: `git clone https://github.com/FahadRamxan/Afterlife---Kiroween-Hackathon`, then `pnpm install` in it.
2. Set the environment variable `AFTERLIFE_ROOT` to the clone's folder, for example
   `setx AFTERLIFE_ROOT "C:\dev\afterlife"` on Windows, and restart Kiro. Kiro asks you to approve
   the variable the first time the server starts.
3. In Kiro, open the Powers panel, choose **Add Custom Power**, then either **Import power from a
   folder** (pick `powers/afterlife` in the clone) or **Import power from GitHub** with the repo URL.
4. Open any project and ask about a DOS or DBF app. The power activates on its keywords.

### From Kiro CLI

`kiro-cli powers install <clone>/powers/afterlife` installs the power, and its skill loads through Kiro's
Powers tool. With kiro-cli 3.4 its MCP server was not registered for chat in our runs, so add it once in
the project where you use it (the same launcher the power's `mcp.json` names):

```text
kiro-cli mcp add --name afterlife-emulator --scope workspace --command node --args <clone>/packages/mcp-emulator/bin/afterlife-emulator.mjs --env AFTERLIFE_ROOT=<clone>
kiro-cli chat --trust-tools=@afterlife-emulator "List the legacy DOS apps you can start, then boot Shifa and read its first screen."
```

Our run from an empty folder, with Kiro's answer: [docs/evidence/kiro-cli-power.md](../../docs/evidence/kiro-cli-power.md).

## Example chat

> **You:** List the legacy DOS apps you can start, then boot Shifa and read its first screen.
>
> **Kiro** calls `list_apps`:
>
> ```text
> barkat: Barkat Kiryana Ledger (DOS clock 1996-11-20 10:00:00)
> iqra: Iqra School Fees (DOS clock 2001-03-12 10:00:00)
> shifa: Shifa Medical Store (DOS clock 1998-07-15 10:00:00)
> ```
>
> then `boot_app` with `{ "name": "shifa" }`, which returns the 1998 program's first screen (cut here):
>
> ```text
> Screen: MAIN MENU
>  SHIFA MEDICAL STORE  v2.3         MAIN MENU                           15/07/98
>                      S H I F A   M E D I C A L   S T O R E
>                            Satellite Town, Rawalpindi
>                            │    1  New Bill         │
>                            │    2  Stock            │
>                            │    3  Customers        │
>                            │    4  Daily Report     │
>                            │    5  Exit             │
>                                 Choice:
>  1-5 Select    (C) 1998 Shifa Software House, Rawalpindi
> ```
>
> Kiro then sums it up: Shifa is on its main menu, dated 15/07/98 by the DOS clock, with five
> options.
