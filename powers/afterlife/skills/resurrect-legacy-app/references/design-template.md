# Design Document

## Overview

What the new app does, in two or three sentences, and what stays the same as the old one (the
data, the rules, the keys).

## Architecture

The pieces and how a user action flows through them: screen, rule engine, data store.

## Components and Interfaces

- **<Component>**: what it does, its inputs and outputs.

## Data Models

| Table         | Field     | Type     | Meaning                   |
| ------------- | --------- | -------- | ------------------------- |
| `<TABLE>.DBF` | `<FIELD>` | `N 10.2` | <meaning; money in paisa> |

## Rules

| Rule   | Expression                                                         | Seen in case       |
| ------ | ------------------------------------------------------------------ | ------------------ |
| <name> | `<expression, for example trunc((subtotal - discount) * 0.17, 2)>` | <recorded case id> |

## Correctness Properties

### Property 1: <Title, for example "Totals match the old app to the paisa">

For any valid input, <statement>.

**Validates: Requirements 1.1, 1.2**

## Error Handling

What the app does when an input is refused, in the old app's words.

## Testing Strategy

Unit tests for each rule, a property test (fast-check) for each correctness property, and a
comparison of the new app with the old one on generated cases.
