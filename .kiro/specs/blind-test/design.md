# Design Document

## Overview

Fixes in four places, each found by the holdout or left by Prompt 81: the screen reader names every field, the Possessor types the way an owner does, the Archaeologist explains more of what the old app works out (and per action), and refusals are read on every typed number. Then the three Graveyard runs are recorded again and the holdout is raised as an upload.

## Architecture

- `packages/screen/src/semantics.ts`: `labelBefore` takes the words after the last wide gap before a field, units in brackets included; the focused field is kept when the cursor is off on one frame (`ScreenModel.cursor` stays the decoder's, `focused` follows the last cursor seen on the same layout).
- `packages/crew/src/possessor`: typing clears the field first; refused values are remembered per field; number values come from the matching DBF field's records; "(Y/N)" prompts get Y.
- `packages/crew/src/archaeologist`: `hypotheses.ts` (whole numbers, new shapes, linked records as of each observation), action rules (`Rule.actions`), constant fields; `refusals.ts` (every typed field, the same record, one sum, a save that leaves the value out, fresh boots).
- `packages/soul`: `Rule.actions?: string[]`; `packages/vessel`, `packages/crew/src/surgeon`, `workable.ts` and `packages/oracle` apply a rule only to the actions it lists.
- `apps/web` and `apps/api`: séances on uploaded apps.
- `scripts/score-archaeology.ts`: the holdout from `HOLDOUT_SCORE_DIR`.

## Components and Interfaces

- `Rule.actions`: absent means every action; present, the rule is used only when one of those actions runs.
- Holdout score input: `answers.json` (`knownRules`, `knownBugs` with neutral ids) and `evidence.json` (`EffectObservation[]` and the starting records).

## Data Models

- `souls.ir` rules may carry `actions`. No table changes.

## Correctness Properties

### Property 1: A label is the words before its field

For any row of fields written "Label (unit): value Next:", each field gets its own label.
**Validates: Requirements 1.1, 1.2**

### Property 2: An action rule changes nothing for other actions

For any Soul and any action rule, performing an action it does not list gives the same effects as without the rule.
**Validates: Requirements 3.3**

## Error Handling

- No `HOLDOUT_SCORE_DIR`: the holdout is not scored, and the script says so in one line.
- A message on a step whose value the save still writes: a warning, not a refusal.

## Testing Strategy

- Unit tests for each item; properties for labels and action rules; the holdout's score reader with a fake folder; re-recorded Graveyard runs and their fixtures; `e2e/exorcism.spec.ts` for Shifa's certificate after the Fix.
