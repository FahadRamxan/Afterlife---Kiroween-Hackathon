---
name: resurrect-legacy-app
description: Raise a legacy DOS business app (Clipper, FoxPro, dBASE) step by step with the afterlife-emulator tools. Boot it, map its screens, record what each action does to its .DBF data, and write a Kiro spec of its rules.
---

# Resurrect a legacy DOS app

You drive a real DOS program in js-dos through the `afterlife-emulator` MCP server. The program is
the only source of truth: never guess a rule you have not seen it apply to its data.

## The tools

| Tool            | Use it to                                                                      |
| --------------- | ------------------------------------------------------------------------------ |
| `list_apps`     | see which apps can start (id, name, DOS clock)                                 |
| `boot_app`      | start an app by id from its original files; returns its first screen           |
| `read_screen`   | read the 80x25 screen text and its ScreenModel (title, menu, fields, messages) |
| `send_keys`     | type keys, wait for the screen to settle; says which data files changed        |
| `snapshot_data` | remember every .DBF file now                                                   |
| `diff_data`     | what was inserted, deleted or changed since `snapshot_data`, with exact deltas |
| `read_table`    | read a .DBF table's fields and first records (at most 100)                     |
| `reset`         | start the app again from its original files; every change is gone              |

Key syntax for `send_keys`: plain text is typed as is; `{Enter}`, `{Esc}`, `{Tab}`, `{F1}` to
`{F12}`, `{Up}`, `{PgDn}`, `{Alt+X}` press keys; `{{}` types a brace. Send one action at a time: the
DOS keyboard buffer holds 15 keys.

## Steps

1. **Pick the app.** Call `list_apps`, then `boot_app` with its id. Note the DOS clock: dates in the
   app's data follow it, not today's date.
2. **Map the screens.** From the main menu, open each menu item with `send_keys`, `read_screen`, and
   go back with `{Esc}`. Write down each screen's title, its fields and the keys it shows. Every
   screen change that is not a save should report "No data changed".
3. **Read the data first.** `read_table` each .DBF file the app uses. Note the field names, types,
   widths and decimals: a `N 10.2` field holds money to the paisa.
4. **Record one action.** `snapshot_data`, then perform one business action (for example a bill
   with one line), then `diff_data` and `read_table` the changed tables. Write the action as: the
   keys, the screen before and after, and every field that changed with its old and new value.
5. **Find the rule behind each number.** Repeat the action with inputs that cross a boundary (a
   bill just under and just over a discount threshold, a quantity of 0, more than the stock). After
   each, `reset` so the cases do not affect each other. A rule is learned only when it explains
   every recorded case to the paisa. Cut (trunc) and round give different paisa: check which.
6. **Note what the app refuses.** A message such as "OUT OF STOCK" or "ALREADY IN BILL" with no data
   change is a refusal rule. Write the condition that triggers it.
7. **Note the bugs.** Something the app accepts that it should not (a quantity of 0, a two-digit
   year) is a ghost. Keep it in the rules as observed, and list it separately as a ghost to fix.
8. **Write the spec.** Use the templates in `references/`: `requirements.md` (EARS lines, one
   requirement per action), `design.md` (data model and the rules as expressions) and `tasks.md`
   (each task names the test that proves it). Put them in `.kiro/specs/<app-id>-rebirth/`.

## Rules for the agent

- One action per `send_keys` call, then read the screen before the next one.
- Never claim a rule without the recorded case that shows it; cite the case.
- Money is in paisa (integers) or exact decimals, never floats.
- `reset` before an experiment whose result must not depend on earlier ones.

## References

- `references/requirements-template.md`: requirements in EARS, in the shape Kiro's spec check asks for.
- `references/design-template.md`: the design, with correctness properties.
- `references/tasks-template.md`: the tasks and their dependency graph.
