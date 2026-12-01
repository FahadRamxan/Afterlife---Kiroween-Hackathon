# Requirements Document

## Introduction

Prompt 82: what the blind test found. A holdout app our reviewer wrote (Madina Computer Kanta, a 1999 weighbridge program, in `samples/holdout/kanta`) stalled at its main menu and could not save its main transaction. It has things our samples never had: "1. Item" menus, "Save? (Y/N)" prompts, labels with units ("Gross (kg):"), fields that keep a refused value. Prompt 81 also left work: refusals on every typed field and against the same record, rules that belong to one action, the screen reader's unlabelled Qty box and cursor blink, Barkat without a model. The holdout is learned only by running it through Afterlife, like any upload, and its score is reported as "after the fixes it led to".

## Glossary

- **Holdout**: an app the pipeline was never tuned for; its answers stay outside the repository.
- **Action rule**: a rule that holds for one action's saves only (Barkat: KIND is "S" on a sale, "P" on a payment), kept with an `actions` list.
- **Constant field**: a field every save of an action writes with the same value, and no key types.
- **Fresh boot**: the first step after the old app starts again; its records are the data files'.

## Requirements

### Requirement 1: Screen reader

**User Story:** As the Possessor, I want every field on the old app's screen named, so I know what I am typing into.

#### Acceptance Criteria

1. A label with a unit in brackets ("Gross (kg):", "Fee month (MMYYYY):") SHALL name the field after it.
2. A box right after another field's value ("Code: PAN500 Qty:") SHALL get its own label, and the field the cursor was on SHALL stay focused while the cursor blinks off.

### Requirement 2: Possessor

**User Story:** As a shop owner, I want the Possessor to work my app the way I do.

#### Acceptance Criteria

1. THE Possessor SHALL clear a field before typing into it (Home, then Backspace for its width), and again after a refusal; it SHALL never type a refused value twice.
2. THE Possessor SHALL take typical numbers from existing records of the same field, and SHALL answer Y to every "(Y/N)" save prompt it reaches.

### Requirement 3: Archaeologist

**User Story:** As a shop owner, I want the rules of my app found without a model.

#### Acceptance Criteria

1. THE Archaeologist SHALL explain whole-number outputs too, skipping only the fields the macro types, and SHALL read a linked record as it was at that observation.
2. THE Archaeologist SHALL try `(a - b) * c`, `(a - b) / c`, `round(x, 0)` and thresholds with a non-zero else.
3. A rule that fits every save of one action but not another's SHALL be kept for that action only, and the Vessel, the Surgeon, the workable check and the Oracle SHALL use it only there; a field every save of an action writes with the same value, and no key types, SHALL be that value.

### Requirement 4: Refusals

**User Story:** As a shop owner, I want the reborn app to refuse what my old app refuses, on any field.

#### Acceptance Criteria

1. Refusals SHALL be read on every typed number, against the linked record, the same record, and one sum (`party.balance + ledger.amount <= party.limit`).
2. A message SHALL be a refusal only when the save after it leaves the value out; the records SHALL start again at every boot (séances and stored probes included).

### Requirement 5: Uploads and the holdout

**User Story:** As the team, we want to learn from the blind test honestly.

#### Acceptance Criteria

1. THE owner SHALL be able to record a séance on an uploaded app.
2. `pnpm score:archaeology` SHALL score the holdout only when `HOLDOUT_SCORE_DIR` is set, printing only its summary and each id's status.
3. THE three Graveyard runs SHALL be recorded again with these fixes.
