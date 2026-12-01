// @spec blind-test#3 Archaeologist.
// @spec blind-test#3.2 New forms (Prompt 82): (a - b) * c, (a - b) / c, round(x, 0), and a threshold
// between two constants. A made-up weighbridge slip, in whole kg and whole rupees.
import Decimal from 'decimal.js';
import fc from 'fast-check';
import type { SnapshotDiff } from '@afterlife/dbf';
import { describe, expect, it } from 'vitest';
import { enumerateCandidates, roundAbove, roundAtLeast } from './enumerate';
import { effectsOf, type EffectObservation } from './hypotheses';
import { inferRules } from './infer';
import type { VerifyEntity } from './verify';

const N = (name: string) => ({ name, type: 'N', length: 8, decimals: 0 });
const ENTITIES = [
  {
    id: 'slip',
    name: 'Slip',
    file: 'SLIP.DBF',
    key: ['SLIP_NO'],
    fields: [N('SLIP_NO'), N('GROSS'), N('TARE'), N('NET'), N('RATE'), N('AMOUNT'), N('FEE')],
    foreignKeys: [],
    counters: [{ field: 'SLIP_NO', pattern: 'n' }],
  },
] as unknown as (VerifyEntity & Parameters<typeof inferRules>[1][number])[];

const slip = (i: number, gross: number, tare: number, rate: number): EffectObservation => {
  const net = gross - tare;
  const values = {
    SLIP_NO: String(i),
    GROSS: String(gross),
    TARE: String(tare),
    NET: String(net),
    RATE: String(rate),
    AMOUNT: String(net * rate),
    FEE: net > 20000 ? '100' : '50',
  };
  return {
    id: `o${i}`,
    keys: '',
    screenBefore: {},
    dbfDiff: {
      tables: {
        'SLIP.DBF': {
          key: 'SLIP_NO',
          inserted: [{ key: String(i), recno: i, values }],
          updated: [],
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

const RUNS = [
  slip(1, 30000, 12000, 95),
  slip(2, 52000, 18500, 110),
  slip(3, 45000, 30000, 125),
  slip(4, 41000, 15000, 120),
];
const TYPED = new Set(['slip.GROSS', 'slip.TARE', 'slip.RATE']);

describe('the new forms, without a model', () => {
  it('learns net, the amount, and a fee of 100 over 20,000 kg else 50', async () => {
    const r = await inferRules(null, ENTITIES, RUNS, { typed: TYPED });
    const rule = (t: string) => r.rules.find((x) => x.target === t)?.expression;
    expect(rule('slip.net')).toBe('slip.gross - slip.tare');
    expect(rule('slip.amount')).toBe('slip.net * slip.rate');
    expect(rule('slip.fee')).toBe('if slip.net > 20000 then 100 else 50');
    // What the owner typed is not explained.
    expect(r.rules.map((x) => x.target)).not.toContain('slip.gross');
  });
});

// @spec blind-test#5.3 The holdout saved one slip: one save shows no threshold, so the
// Archaeologist asks for other saves of the same action, the weight doubled and halved.
describe('one save of an action without lines', () => {
  it('asks for another save, with the first number typed changed', async () => {
    const ACTION = {
      id: 'add-slip',
      name: 'Add a slip',
      screen: 'fp_00000000000000aa',
      keys: '{@GROSS}{Enter}{@TARE}{Enter}{@RATE}{Enter}Y',
      effects: [
        {
          entity: 'slip',
          kind: 'insert' as const,
          fields: ['SLIP_NO', 'GROSS', 'TARE', 'NET', 'RATE', 'AMOUNT', 'FEE'],
        },
      ],
    };
    const one = [{ ...slip(1, 18000, 7000, 95), action: 'add-slip' }];
    const r = await inferRules(null, ENTITIES, one, { typed: TYPED, actions: [ACTION] });
    expect(r.probes).toContainEqual(
      // One save tells AMOUNT and FEE apart alike: asked once, for the first of them.
      expect.objectContaining({
        actionId: 'add-slip',
        field: 'slip.gross',
        values: ['36000', '9000'],
        base: { TARE: '7000', RATE: '95' },
      }),
    );
  });
});

describe('the forms listed', () => {
  it('lists (a - b) * c, (a - b) / c and their whole-number rounding', () => {
    const effects = effectsOf(RUNS, ENTITIES, TYPED).filter((e) => e.field === 'amount');
    const c = enumerateCandidates(effects, RUNS, ENTITIES);
    expect(c).toContain('(slip.gross - slip.tare) * slip.rate');
    expect(c).toContain('(slip.gross - slip.tare) / slip.rate');
    expect(c).toContain('round((slip.gross - slip.tare) / slip.rate, 0)');
    expect(c).toContain('round(slip.net * slip.rate, 0)');
  });
});

describe('round thresholds', () => {
  it('picks the roundest number between the sides seen', () => {
    expect(roundAtLeast(new Decimal(18000), new Decimal(22000)).toString()).toBe('20000');
    expect(roundAbove(new Decimal(4999.5), new Decimal(5200)).toString()).toBe('5000');
  });
  it('always lies between them (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 1, max: 1_000_000 }),
        (lo, gap) => {
          const a = roundAtLeast(new Decimal(lo), new Decimal(lo + gap));
          expect(a.gte(lo) && a.lt(lo + gap)).toBe(true);
          const b = roundAbove(new Decimal(lo), new Decimal(lo + gap));
          expect(b.gt(lo) && b.lte(lo + gap)).toBe(true);
        },
      ),
    );
  });
});
