// @spec blind-test#4 Refusals.
// @spec blind-test#4.1 Every typed field, against the same record and one sum (Prompt 82).
// @spec blind-test#4.2 A refusal only when the save leaves the value out; fresh at every boot.
import type { SnapshotDiff } from '@afterlife/dbf';
import type { Entity, Soul } from '@afterlife/soul';
import { describe, expect, it } from 'vitest';
import { inferRefusals, lineAttempts, type AttemptStep } from './refusals';
const N = (name: string) => ({ name, type: 'N' as const, length: 8, decimals: 0 });
const C = (name: string) => ({ name, type: 'C' as const, length: 8, decimals: 0 });
const NS = { added: [], removed: [] };
const NONE: SnapshotDiff = { tables: {}, unchanged: [], addedTables: [], removedTables: [] };
const form =
  (labels: string[]) =>
  (focus: string | null, messages: string[] = []) => ({
    model: {
      fields: labels.map((label) => ({ label, focused: label === focus, value: '' })),
      messages: messages.map((text) => ({ text })),
    },
  });
const insert = (
  file: string,
  values: Record<string, string>,
  update?: SnapshotDiff['tables'],
): SnapshotDiff => ({
  tables: {
    [file]: {
      key: null,
      inserted: [{ key: null, recno: 1, values }],
      updated: [],
      deleted: [],
      schema: NS,
    },
    ...(update ?? {}),
  },
  unchanged: [],
  addedTables: [],
  removedTables: [],
});
let n = 0;
const step = (
  keys: string,
  before: unknown,
  after: unknown,
  dbfDiff = NONE,
  fresh = false,
): AttemptStep =>
  ({
    id: `o${++n}`,
    keys,
    screenBefore: before,
    screenAfter: after,
    dbfDiff,
    ...(fresh ? { fresh } : {}),
  }) as AttemptStep;
describe('refusals on a record’s own fields: a weighbridge slip', () => {
  const ENTITIES = [
    {
      id: 'slip',
      name: 'Slip',
      file: 'SLIP.DBF',
      key: ['SLIP_NO'],
      fields: [N('SLIP_NO'), N('GROSS'), N('TARE'), N('NET')],
      foreignKeys: [],
      counters: [],
    },
  ] as unknown as Entity[];
  const ACTION = {
    id: 'weigh',
    name: 'Weigh',
    screen: 'fp',
    keys: '{@GROSS}{Enter}{@TARE}{Enter}Y',
    effects: [{ kind: 'insert', entity: 'slip', fields: ['SLIP_NO', 'GROSS', 'TARE', 'NET'] }],
  } as unknown as Soul['actions'][number];
  const draft = { entities: ENTITIES, actions: [ACTION] };
  const s = form(['Gross (kg)', 'Tare (kg)']);
  const slip = (gross: string, tares: [string, boolean][]) => {
    const out = [step(`${gross}{Enter}`, s('Gross (kg)'), s('Tare (kg)'))];
    for (const [t, refused] of tares)
      out.push(
        step(
          `${t}{Enter}`,
          s('Tare (kg)'),
          s('Tare (kg)', refused ? ['TARE MUST BE LESS THAN GROSS'] : []),
        ),
      );
    const kept = tares.find(([, r]) => !r)![0];
    out.push(
      step('Y', s(null), s(null), insert('SLIP.DBF', { GROSS: gross, TARE: kept, NET: '0' })),
    );
    return out;
  };
  it('a tare at or over the gross is refused, and the field keeps it until a lower one: slip.tare < slip.gross', () => {
    n = 0;
    const steps = [
      ...slip('5000', [
        ['6000', true],
        ['3000', false],
      ]),
      ...slip('9000', [
        ['9000', true],
        ['4000', false],
      ]),
    ];
    const a = lineAttempts(steps, draft, {});
    expect(a.map((x) => [x.field, x.value, x.accepted])).toEqual([
      ['GROSS', '5000', true],
      ['TARE', '6000', false],
      ['TARE', '3000', true],
      ['GROSS', '9000', true],
      ['TARE', '9000', false],
      ['TARE', '4000', true],
    ]);
    expect(inferRefusals(a, draft).rules.map((r) => [r.expression, r.actions])).toEqual([
      ['slip.tare < slip.gross', ['weigh']],
    ]);
  });
  it('a message on a value the save still writes is a warning, not a refusal', () => {
    n = 0;
    const steps = [
      step('5000{Enter}', s('Gross (kg)'), s('Tare (kg)', ['HEAVY VEHICLE'])),
      step('1000{Enter}', s('Tare (kg)'), s(null)),
      step('Y', s(null), s(null), insert('SLIP.DBF', { GROSS: '5000', TARE: '1000', NET: '0' })),
    ];
    expect(lineAttempts(steps, draft, {}).every((x) => x.accepted)).toBe(true);
  });
});
describe('refusals against one sum: a credit limit', () => {
  const ENTITIES = [
    {
      id: 'ledger',
      name: 'Ledger',
      file: 'LEDGER.DBF',
      key: ['ENTRY'],
      fields: [N('ENTRY'), C('PARTY_ID'), N('AMOUNT')],
      foreignKeys: [
        { fields: ['PARTY_ID'], references: { entity: 'party', fields: ['PARTY_ID'] } },
      ],
      counters: [],
    },
    {
      id: 'party',
      name: 'Party',
      file: 'PARTY.DBF',
      key: ['PARTY_ID'],
      fields: [C('PARTY_ID'), N('LIMIT'), N('BALANCE')],
      foreignKeys: [],
      counters: [],
    },
  ] as unknown as Entity[];
  const ACTION = {
    id: 'sale-on-credit',
    name: 'Sale on credit',
    screen: 'fp',
    keys: '{@PARTY_ID}{Enter}{@AMOUNT}{Enter}Y',
    effects: [
      { kind: 'insert', entity: 'ledger', fields: ['ENTRY', 'PARTY_ID', 'AMOUNT'] },
      { kind: 'update', entity: 'party', fields: ['BALANCE'] },
    ],
  } as unknown as Soul['actions'][number];
  const draft = { entities: ENTITIES, actions: [ACTION] };
  const TABLES = {
    'PARTY.DBF': [{ values: { PARTY_ID: 'P001', LIMIT: '10000', BALANCE: '8000' } }],
  };
  const s = form(['Party', 'Amount']);
  const sale = (amount: string, ok: boolean, balance: string) => [
    step('P001{Enter}', s('Party'), s('Amount')),
    step(`${amount}{Enter}`, s('Amount'), s(null, ok ? [] : ['OVER CREDIT LIMIT'])),
    ok
      ? step(
          'Y',
          s(null),
          s(null),
          insert(
            'LEDGER.DBF',
            { PARTY_ID: 'P001', AMOUNT: amount },
            {
              'PARTY.DBF': {
                key: 'PARTY_ID',
                inserted: [],
                updated: [
                  {
                    key: 'P001',
                    beforeRecno: 1,
                    afterRecno: 1,
                    changes: [
                      {
                        field: 'BALANCE',
                        before: balance,
                        after: String(Number(balance) + Number(amount)),
                        delta: null,
                      },
                    ],
                  },
                ],
                deleted: [],
                schema: NS,
              },
            },
          ),
        )
      : step('{Esc}', s(null), s(null)),
  ];
  it('balance + amount over the limit is refused, the balance as each sale left it: party.balance + ledger.amount <= party.limit', () => {
    n = 0;
    const steps = [
      ...sale('3000', false, '8000'),
      ...sale('1500', true, '8000'),
      ...sale('500', true, '9500'),
      ...sale('1', false, '10000'),
    ];
    const a = lineAttempts(steps, draft, TABLES);
    expect(a.map((x) => [x.value, x.linked?.values.BALANCE, x.accepted])).toEqual([
      ['3000', '8000', false],
      ['1500', '8000', true],
      ['500', '9500', true],
      ['1', '10000', false],
    ]);
    expect(inferRefusals(a, draft).rules.map((r) => r.expression)).toEqual([
      'party.balance + ledger.amount <= party.limit',
    ]);
  });
  it('the records start again at every boot: a fresh step reads the data files’ balance', () => {
    n = 0;
    const steps = [...sale('1500', true, '8000'), ...sale('500', true, '9500')];
    steps.push(...sale('2000', true, '8000'));
    steps[6] = { ...steps[6]!, fresh: true };
    const a = lineAttempts(steps, draft, TABLES);
    expect(a.map((x) => x.linked?.values.BALANCE)).toEqual(['8000', '9500', '8000']);
  });
});
