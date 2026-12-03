# Implementation Plan: The Kiro power and evidence

## Overview

Prompt 94. Tasks 1 to 4 are files and their tests. Task 5 is the documents and the part that needs Kiro itself.

## Tasks

- [x] 1. The power's manifest and MCP server
  - [x] 1.1 Write plugin.json, mcp.json and the launcher, and test them
    - _Requirements: 1.1, 1.2, 1.3_
- [x] 2. The skill
  - [x] 2.1 Write SKILL.md, the three templates and the README, and test them
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
- [x] 3. The custom agent
  - [x] 3.1 Write proof-reviewer.md and test its format
    - _Requirements: 3.1, 3.2, 3.3_
- [x] 4. The soul-check hook
  - [x] 4.1 Route packages/soul/src to the soul tests and ignore other paths
    - _Requirements: 4.1, 4.2_
- [ ] 5. Documents and evidence
  - [ ] 5.1 Write the kiro-usage.md sections and the progress row
    - _Requirements: 5.1, 5.2_
  - [ ] 5.2 Install the power, run the agent, fire the hook, use Kiro CLI and Kiro Web, keep screenshots (needs Kiro)
    - _Requirements: 5.2_

## Notes

- Task 5.2 needs Kiro itself (the Powers panel, the chat, Kiro CLI, Kiro Web), so it stays open until a person does it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "4.1"] },
    { "id": 1, "tasks": ["5.1"] },
    { "id": 2, "tasks": ["5.2"] }
  ]
}
```
