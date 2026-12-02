# Requirements Document

## Introduction

<App name> (<year>, <language: Clipper / FoxPro / dBASE>) is a <what the business does> app. This
spec describes what it does, as observed in the emulator, so a new app can do the same.

## Glossary

- **Old_App**: the original DOS program, run in js-dos.
- **New_App**: the rebuilt app.
- **<Table>**: the `<TABLE>.DBF` file, fields `<FIELD (type width.decimals)>`, ...

## Requirements

### Requirement 1: <Action name, for example "Make a bill">

**User Story:** As a <shopkeeper / clerk>, I want to <action>, so that <outcome>.

#### Acceptance Criteria

1. WHEN <the user does X>, THE New_App SHALL <result, with the exact rule, for example "set GST to 17% of the subtotal after the discount, cut to the paisa">.
2. IF <a refusal condition, for example "a line asks for more than the stock">, THEN THE New_App SHALL <refuse, with the old app's message> and SHALL NOT change any data.
3. WHILE <a state>, THE New_App SHALL <behaviour>.

### Requirement 2: <Next action>

**User Story:** As a <role>, I want to <action>, so that <outcome>.

#### Acceptance Criteria

1. WHEN <...>, THE New_App SHALL <...>.
