# Implementation Plan: <app name> rebirth

## Overview

Tests first, then the rules, then the screens.

## Tasks

- [ ] 1. Rules
  - [ ] 1.1 Write the property test for each correctness property
    - _Requirements: 1.1, 1.2_
  - [ ] 1.2 Implement the rules until the tests pass
    - _Requirements: 1.1, 1.2_
- [ ] 2. Screens
  - [ ] 2.1 Build the screen for each action, with the old app's keys
    - _Requirements: 1.1_
  - [ ] 2.2 Write an end-to-end test that does the action as the user would
    - _Requirements: 1.1, 1.2_

## Notes

- Each task names the test that proves it.
- Money is in paisa (integers), never floats.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] }
  ]
}
```
