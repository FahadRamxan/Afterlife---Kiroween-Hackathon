// @spec blind-test#3 Archaeologist.
// @spec blind-test#3.3 Action rules and a constant per action (Prompt 82). A Barkat-like ledger:
// a sale and a payment write the same LEDGER record and change the party's BALANCE.
import type { SnapshotDiff } from '@afterlife/dbf';
import type { Action, Entity } from '@afterlife/soul';
import { describe, expect, it } from 'vitest';
import { constantRules, constantsToConfirm, dslString } from './constants';
import type { EffectObservation } from './hypotheses';
import { anotherSave, inferRules } from './infer';
import { typedFields } from './workable';

const f = (name: string, type: 'C' | 'N' | 'D', length: number, decimals = 0) => ({
  name,
  type,
  length,
  decimals,
});
const ENTITIES: Entity[] = [
  {
    id: 'ledger',
    name: 'Ledger',
    file: 'LEDGER.DBF',
    key: ['ENTRY'],
    fields: [
      f('ENTRY', 'N', 5),
      f('PARTY_ID', 'C', 4),
      f('KIND', 'C', 1),
      f('AMOUNT', 'N', 8, 2),
      f('NOTE', 'C', 20),
      f('BALANCE', 'N', 8, 2),
    ],
    foreignKeys: [{ fields: ['PARTY_ID'], references: { entity: 'party', fields: ['PARTY_ID'] } }],
    counters: [{ field: 'ENTRY', pattern: 'n+1' }],
  },
  {
    id: 'party',
    name: 'Party',
    file: 'PARTY.DBF',
    key: ['PARTY_ID'],
    fields: [f('PARTY_ID', 'C', 4), f('BALANCE', 'N', 8, 2)],
    foreignKeys: [],
    counters: [],
  },
];
const action = (id: string, name: string): Action => ({
  id,
  name,
  screen: 'fp_00000000000000aa',
  keys: '{@PARTY_ID}{Enter}{@AMOUNT}{Enter}{@NOTE}{Enter}Y',
  effects: [
    {
      entity: 'ledger',
      kind: 'insert',
      fields: ['ENTRY', 'PARTY_ID', 'KIND', 'AMOUNT', 'NOTE', 'BALANCE'],
    },
    { entity: 'party', kind: 'update', fields: ['BALANCE'] },
  ],
});
const ACTIONS = [action('sale', 'Sale on credit'), action('payment', 'Payment received')];
const TABLES = {
  'PARTY.DBF': [
    { values: { PARTY_ID: 'P001', BALANCE: '500.00' } },
    { values: { PARTY_ID: 'P002', BALANCE: '900.00' } },
  ],
};
const money = (n: number) => n.toFixed(2);
/** A save: the ledger line and the party's balance going from `was` by `sign * amount`. */
const save = (
  id: string,
  kind: 'sale' | 'payment',
  entry: number,
  party: string,
  amount: number,
  was: number,
): EffectObservation => {
  const now = kind === 'sale' ? was + amount : was - amount;
  return {
    id,
    keys: 'Y',
    action: kind,
    screenBefore: {},
    dbfDiff: {
      tables: {
        'LEDGER.DBF': {
          key: 'ENTRY',
          inserted: [
            {
              key: String(entry),
              recno: entry,
              values: {
                ENTRY: String(entry),
                PARTY_ID: party,
                KIND: kind === 'sale' ? 'S' : 'P',
                AMOUNT: money(amount),
                NOTE: 'TEST',
                BALANCE: money(now),
              },
            },
          ],
          updated: [],
          deleted: [],
          schema: { added: [], removed: [] },
        },
        'PARTY.DBF': {
          key: 'PARTY_ID',
          inserted: [],
          updated: [
            {
              key: party,
              beforeRecno: 0,
              afterRecno: 0,
              changes: [
                {
                  field: 'BALANCE',
                  before: money(was),
                  after: money(now),
                  delta: money(now - was),
                },
              ],
            },
          ],
          deleted: [],
          schema: { added: [], removed: [] },
        },
      },
      unchanged: [],
      addedTables: [],
      removedTables: [],
    } as SnapshotDiff,
  };
};
// The balances carry on from save to save: P001 500 -> 600 -> 560 -> 810 -> 735.
const RUNS = [
  save('o1', 'sale', 1, 'P001', 100, 500),
  save('o2', 'payment', 2, 'P001', 40, 600),
  save('o3', 'sale', 3, 'P001', 250, 560),
  save('o4', 'payment', 4, 'P002', 75, 900),
];
const OPTS = {
  tables: TABLES,
  typed: typedFields({ entities: ENTITIES, actions: ACTIONS }),
  actions: ACTIONS,
};

describe('action rules', () => {
  it('BALANCE adds on a sale and subtracts on a payment; KIND is S and P', async () => {
    const r = await inferRules(null, ENTITIES, RUNS, OPTS);
    const of = (target: string, a?: string) =>
      r.rules.find((x) => x.target === target && (a ? x.actions?.includes(a) : !x.actions))
        ?.expression;
    expect(of('ledger.balance', 'sale')).toMatch(
      /^(party\.balance \+ ledger\.amount|ledger\.amount \+ party\.balance)$/,
    );
    expect(of('ledger.balance', 'payment')).toBe('party.balance - ledger.amount');
    expect(of('ledger.kind', 'sale')).toBe("'S'");
    expect(of('ledger.kind', 'payment')).toBe("'P'");
    // What the owner typed has no rule, and the party's balance is the ledger line's.
    expect(r.rules.map((x) => x.target)).not.toContain('ledger.note');
    expect(of('party.balance')).toBe('ledger.balance');
    expect(r.unexplained).toEqual([]);
  });

  it('one save of an action asks for another, with the same party and another amount', () => {
    const one = [RUNS[0]!, RUNS[1]!];
    expect(constantRules(one, ENTITIES, OPTS.typed)).toEqual([]);
    expect(constantsToConfirm(one, ENTITIES, OPTS.typed)).toEqual([
      { action: 'sale', target: 'ledger.kind' },
      { action: 'payment', target: 'ledger.kind' },
    ]);
    expect(anotherSave('sale', 'ledger.kind', one, ENTITIES, ACTIONS)).toMatchObject({
      field: 'ledger.amount',
      values: ['200.00', '50.00'],
      actionId: 'sale',
      base: { PARTY_ID: 'P001', NOTE: 'TEST' },
    });
  });

  it('a text every action writes the same is one rule for all', () => {
    const same = RUNS.map((o) => ({
      ...o,
      dbfDiff: {
        ...o.dbfDiff,
        tables: {
          ...o.dbfDiff.tables,
          'LEDGER.DBF': {
            ...o.dbfDiff.tables['LEDGER.DBF']!,
            inserted: o.dbfDiff.tables['LEDGER.DBF']!.inserted.map((x) => ({
              ...x,
              values: { ...x.values, KIND: 'X' },
            })),
          },
        },
      },
    }));
    const [rule] = constantRules(same, ENTITIES, OPTS.typed);
    expect(rule).toMatchObject({ target: 'ledger.kind', expression: "'X'" });
    expect(rule!.actions).toBeUndefined();
  });

  it('writes a text as a DSL string', () => {
    expect(dslString("it's")).toBe("'it\\'s'");
  });
});
