// @spec blind-test#5 Uploads and the holdout.
// @spec blind-test#5.2 The holdout's score (Prompt 82): read only from HOLDOUT_SCORE_DIR, and what
// is printed never shows a hidden rule's text or expression. A fake score folder, made here.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Score } from '@afterlife/crew';
import { afterAll, describe, expect, it } from 'vitest';
import { holdoutLines, readHoldoutScoreDir } from '../scripts/score-archaeology';

const dir = mkdtempSync(path.join(tmpdir(), 'holdout-score-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const SECRET = 'net is gross less tare';
const write = (answers: unknown, evidence: unknown) => {
  writeFileSync(path.join(dir, 'answers.json'), JSON.stringify(answers));
  writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify(evidence));
};
const DIFF = { tables: {}, unchanged: [], addedTables: [], removedTables: [] };
const ANSWERS = {
  app: 'kanta',
  name: 'Madina Computer Kanta',
  dosTime: '1999-10-19 09:00:00',
  knownRules: [
    {
      id: 'h01',
      text: SECRET,
      scenarios: ['e1'],
      truth: { kind: 'compute', target: 'slip.net', expression: 'slip.gross - slip.tare' },
    },
  ],
  knownBugs: [{ id: 'b1' }],
};
const EVIDENCE = {
  dosTime: '1999-10-19 09:00:00',
  observations: [{ id: 'e1', keys: '1{Enter}', dbfDiff: DIFF }],
  tables: { 'SLIP.DBF': [{ values: { SLIP_NO: '1' } }] },
};

describe('readHoldoutScoreDir', () => {
  it('reads the answers and the evidence', () => {
    write(ANSWERS, EVIDENCE);
    const { answers, evidence } = readHoldoutScoreDir(dir);
    expect(answers).toMatchObject({
      name: 'Madina Computer Kanta',
      dosTime: '1999-10-19 09:00:00',
    });
    expect(answers.knownRules.map((r) => [r.id, r.scenarios])).toEqual([['h01', ['e1']]]);
    expect(evidence.observations).toEqual([
      { id: 'e1', keys: '1{Enter}', screenBefore: {}, dbfDiff: DIFF },
    ]);
    expect(Object.keys(evidence.tables)).toEqual(['SLIP.DBF']);
  });
  it('refuses a folder whose files have the wrong shape', () => {
    write({ name: 'x' }, EVIDENCE);
    expect(() => readHoldoutScoreDir(dir)).toThrow(/answers\.json/);
    write(ANSWERS, { observations: 'none' });
    expect(() => readHoldoutScoreDir(dir)).toThrow(/evidence\.json/);
  });
});

describe('holdoutLines', () => {
  it('prints the summary, precision, recall and each id, never a rule itself', () => {
    const score = {
      known: 2,
      recovered: 1,
      exact: 1,
      precision: 0.5,
      recall: 0.5,
      rules: [
        { id: 'h01', status: 'exact', by: 'rule slip-net' },
        { id: 'h02', status: 'missed' },
      ],
      extra: [{ label: 'rule slip-fee', verified: false }],
    } as unknown as Score;
    const lines = holdoutLines({
      app: 'holdout',
      name: 'Madina Computer Kanta',
      observations: 9,
      score,
    });
    const text = lines.join('\n');
    expect(text).toContain('after the fixes it led to');
    expect(text).toContain('Precision 50%, recall 50%.');
    expect(text).toContain('h01 exact, h02 missed');
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/slip\.|slip-|gross|tare/);
  });
});
