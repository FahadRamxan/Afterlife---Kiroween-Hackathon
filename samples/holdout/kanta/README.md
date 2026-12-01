# Holdout: Madina Computer Kanta v1.2 (1999)

A weighbridge program for the Okara grain market, written on 24 November 2026 by our reviewer as a
blind test of Afterlife. It was built with the same DOS toolchain as the Graveyard samples but
differs from them on purpose, and Afterlife had never seen it before it was uploaded.

## What is here

Only what a shop would upload:

- `KANTA.EXE`, the program;
- `PARTY.DBF`, `ITEM.DBF` and `SLIP.DBF`, its data files as the shop had them;
- `kanta.zip`, the same four files as one upload (the zip used on 24 November).

The reviewer ran it with the DOS clock at 19 October 1999, 09:00, the day after the last slips in
`SLIP.DBF`.

Kept outside the repository on purpose: the source code, the seed CSVs (their comments describe the
fields), the reviewer's test scripts, and the answers.

## Rules

- Learn this app only by running it through Afterlife, like any upload. Do not decompile
  `KANTA.EXE`, read strings out of it, or look for its source or its answers.
- It is not a Graveyard sample: it stays off the Graveyard page and out of the demo.
- Prompt 82 names some of what it showed us (its menus, its Y/N prompts, labels with units, a
  refused value that stays in its field, and some of the rules Afterlife missed), so it is no
  longer fully blind. Report its score as "after the fixes it led to". A new holdout, from another
  domain and another author, is needed before claiming generality again.

## Score

`pnpm score:archaeology` scores it only when `HOLDOUT_SCORE_DIR` points to the folder with its
answers, outside the repository:

- `answers.json`: `{ app, name, dosTime, knownRules, knownBugs }`, the shape of a sample manifest's
  `knownRules` and `knownBugs`, with neutral ids (`h01`, `b1`); each rule's `scenarios` lists
  observation ids in `evidence.json`;
- `evidence.json`: `{ dosTime, observations, tables }`, one observation per transaction of the
  owner's demonstration (its typed keys, its day, what it wrote), and the records it started from,
  by file name (`SLIP.DBF`).

It prints the summary and each id's status, never a rule's text or expression.
