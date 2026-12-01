# Implementation Plan: What the blind test found

## Overview

Prompt 82.

## Tasks

- [ ] 1. Screen reader
  - [ ] 1.1 Labels with units, a box after another field's value, focus through a cursor blink
    - _Requirements: 1.1, 1.2_
- [ ] 2. Possessor
  - [ ] 2.1 Clear before typing and after a refusal; never a refused value twice
    - _Requirements: 2.1_
  - [ ] 2.2 Typical numbers from the records; Y to save prompts
    - _Requirements: 2.2_
- [ ] 3. Archaeologist
  - [ ] 3.1 Whole-number outputs; linked records as they were
    - _Requirements: 3.1_
  - [ ] 3.2 New expression shapes
    - _Requirements: 3.2_
  - [ ] 3.3 Action rules and constant fields
    - _Requirements: 3.3_
- [ ] 4. Refusals
  - [ ] 4.1 Every typed field, the same record and one sum
    - _Requirements: 4.1_
  - [ ] 4.2 A refusal only when the save leaves it out; fresh at every boot
    - _Requirements: 4.2_
- [ ] 5. Uploads and the holdout
  - [ ] 5.1 Séances on uploaded apps
    - _Requirements: 5.1_
  - [ ] 5.2 Score the holdout from HOLDOUT_SCORE_DIR
    - _Requirements: 5.2_
  - [ ] 5.3 Re-record the Graveyard runs; Barkat reborn and proved; the holdout raised
    - _Requirements: 5.3_

## Notes

- The holdout is learned only by running it through Afterlife. Its source, seed files and answers stay outside the repository; only the score script reads `HOLDOUT_SCORE_DIR`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "3.2", "5.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "3.1", "4.2"] },
    { "id": 2, "tasks": ["3.3", "4.1", "5.1"] },
    { "id": 3, "tasks": ["5.3"] }
  ]
}
```
