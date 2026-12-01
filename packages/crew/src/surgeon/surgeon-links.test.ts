// @spec blind-test#5.3 Barkat reborn (Prompt 82): a sale needs its party, so the smoke test tries
// the old app's parties when a blank one is refused (Shifa's walk-in bill still goes blank first).
import { SoulSchema, type Rule } from '@afterlife/soul';
import { MemoryEntityStore } from '@afterlife/vessel';
import { describe, expect, it } from 'vitest';
import { readCsv } from '../archaeologist/testing/graveyard-runs';
import { operate } from './surgeon';

const f = (name: string, type: 'C' | 'N' | 'D', length: number, decimals = 0) => ({
  name,
  type,
  length,
  decimals,
});
const action = (id: string, name: string) => ({
  id,
  name,
  screen: 'fp_00000000000000aa',
  keys: '{@PARTY_ID}{Enter}{@AMOUNT}{Enter}{@NOTE}{Enter}Y',
  effects: [
    {
      entity: 'ledger',
      kind: 'insert' as const,
      fields: ['ENTRY', 'TX_DATE', 'PARTY_ID', 'KIND', 'AMOUNT', 'BALANCE', 'NOTE'],
    },
    { entity: 'party', kind: 'update' as const, fields: ['BALANCE'] },
  ],
});
const rule = (id: string, target: string, expression: string, actions?: string[]): Rule => ({
  id,
  kind: target.startsWith('party.') ? 'effect' : 'compute',
  target,
  en: `${target} is ${expression}`,
  ur: '',
  expression,
  evidence: ['o1'],
  confidence: 0.6,
  ...(actions ? { actions } : {}),
});
const SOUL = SoulSchema.parse({
  schemaVersion: 1,
  app: { id: 'barkat', name: 'Barkat Kiryana Ledger' },
  version: 1,
  provenance: {
    createdAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'archaeologist',
    observationCount: 4,
  },
  entities: [
    {
      id: 'ledger',
      name: 'Ledger',
      file: 'LEDGER.DBF',
      key: ['ENTRY'],
      fields: [
        f('ENTRY', 'N', 5),
        f('TX_DATE', 'D', 8),
        f('PARTY_ID', 'C', 4),
        f('KIND', 'C', 1),
        f('AMOUNT', 'N', 8, 2),
        f('BALANCE', 'N', 8, 2),
        f('NOTE', 'C', 20),
      ],
      foreignKeys: [
        { fields: ['PARTY_ID'], references: { entity: 'party', fields: ['PARTY_ID'] } },
      ],
      counters: [{ field: 'ENTRY', pattern: 'n+1' }],
    },
    {
      id: 'party',
      name: 'Party',
      file: 'PARTY.DBF',
      key: ['PARTY_ID'],
      fields: [
        f('PARTY_ID', 'C', 4),
        f('NAME', 'C', 25),
        f('AREA', 'C', 15),
        f('LIMIT', 'N', 9, 2),
        f('BALANCE', 'N', 8, 2),
        f('LAST_PAY', 'D', 8),
      ],
      foreignKeys: [],
      counters: [],
    },
  ],
  screens: [{ id: 'fp_00000000000000aa', title: 'MAIN', fields: [], navigation: [] }],
  actions: [
    action('sale-on-credit', 'Sale on credit'),
    action('payment-received', 'Payment received'),
  ],
  rules: [
    rule('date', 'ledger.tx_date', 'today'),
    rule('kind-sale', 'ledger.kind', "'S'", ['sale-on-credit']),
    rule('kind-pay', 'ledger.kind', "'P'", ['payment-received']),
    rule('bal-sale', 'ledger.balance', 'party.balance + ledger.amount', ['sale-on-credit']),
    rule('bal-pay', 'ledger.balance', 'party.balance - ledger.amount', ['payment-received']),
    rule('party-balance', 'party.balance', 'ledger.balance'),
  ],
});

describe('the smoke test of an action that needs its party', () => {
  it('tries a party when a blank one is refused: both of Barkat actions are published', async () => {
    const store = new MemoryEntityStore();
    for (const file of ['LEDGER', 'PARTY'])
      await store.load(`${file}.DBF`, readCsv(`barkat/seed/${file}.csv`).records);
    const op = await operate(SOUL, store, { today: '1996-11-20', url: '/vessel/p1' });
    expect(op.smoke.map((s) => [s.actionId, s.ok])).toEqual([
      ['sale-on-credit', true],
      ['payment-received', true],
    ]);
    expect(op.smoke[0]!.inputs?.values?.PARTY_ID).toMatch(/^P\d{3}$/);
    expect(op.published).toBe(true);
  });
});
