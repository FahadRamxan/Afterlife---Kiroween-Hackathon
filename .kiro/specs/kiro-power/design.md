# Design Document

## Overview

Everything is plain files checked by tests. No runtime code is added except the `soul-check` routing in `scripts/hooks/lib.mjs`.

## Architecture

- `powers/afterlife/plugin.json`, `mcp.json`, `README.md`, `skills/resurrect-legacy-app/` (SKILL.md and `references/`).
- `mcp.json` uses `${AFTERLIFE_ROOT}`, the clone of this repo. The launcher registers `tsx` from its own package and imports `src/main.ts`, because `node --import tsx` fails in a project that has no `tsx`.
- `.kiro/agents/proof-reviewer.md`: frontmatter plus the prompt as the body. Tools: read and the emulator MCP.
- `.kiro/hooks/soul-check.json` and the routing in `scripts/hooks/lib.mjs`, run by `scripts/hooks/run.mjs`.

## Components and Interfaces

- The power: `plugin.json`, `mcp.json`, the launcher and the skill with its templates.
- The agent: one Markdown file read by Kiro.
- The hook: `soul-check.json` calling `node scripts/hooks/run.mjs soul-check`.

## Data Models

No new data. The hook log line is the existing `{at, hook, source, ok, summary}` in `.kiro/.hook-runs.jsonl`.

## Correctness Properties

### Property 1: Only paths under packages/soul/src reach the soul tests

For every path, soul-check runs the soul package exactly when the path is under `packages/soul/src/`.

**Validates: Requirements 4.1, 4.2**

### Property 2: Every path the power names exists

With `${AFTERLIFE_ROOT}` set to this repo, every file in the power's `mcp.json` args exists.

**Validates: Requirements 1.2**

## Error Handling

An event with no usable path runs the soul tests and names the event's keys, like the other hooks, so the hook never looks green without testing.

## Testing Strategy

`tests/kiro-formats.test.ts` checks the power, skill and agent files. `tests/hooks.test.ts` and `tests/hooks-lib.test.ts` check the hook routing, and run the hook on a real event.
