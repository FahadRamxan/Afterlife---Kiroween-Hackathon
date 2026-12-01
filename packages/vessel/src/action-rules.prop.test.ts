// @spec blind-test#3 Archaeologist.
// @spec blind-test#3.3 Action rules (Prompt 82): a rule that names actions holds for those only.
// Barkat's two actions write the same ledger record: KIND is "S" on a sale and "P" on a payment,
// and BALANCE adds on a sale and subtracts on a payment.
import type { DbfRecord } from '@afterlife/dbf';
import { SoulSchema, type Rule, type Soul } from '@afterlife/soul';
import Decimal from 'decimal.js';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createVessel } from './runtime';
import { MemoryEntityStore } from './store';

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
  keys: '{@PARTY_ID}{Enter}{@AMOUNT}{Enter}',
  effects: [
    {
      entity: 'ledger',
      kind: 'insert' as const,
      fields: ['ENTRY', 'PARTY_ID', 'KIND', 'AMOUNT', 'BALANCE'],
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
const BARKAT: Soul = SoulSchema.parse({
  schemaVersion: 1,
  app: { id: 'barkat', name: 'Barkat' },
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
        f('ENTRY', 'N', 6),
        f('PARTY_ID', 'C', 4),
        f('KIND', 'C', 1),
        f('AMOUNT', 'N', 10, 2),
        f('BALANCE', 'N', 10, 2),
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
      fields: [f('PARTY_ID', 'C', 4), f('BALANCE', 'N', 10, 2)],
      foreignKeys: [],
      counters: [],
    },
  ],
  screens: [{ id: 'fp_00000000000000aa', title: 'MAIN', fields: [], navigation: [] }],
  actions: [action('sale', 'Sale on credit'), action('payment', 'Payment received')],
  rules: [
    rule('kind-sale', 'ledger.kind', "'S'", ['sale']),
    rule('kind-payment', 'ledger.kind', "'P'", ['payment']),
    rule('balance-sale', 'ledger.balance', 'party.balance + ledger.amount', ['sale']),
    rule('balance-payment', 'ledger.balance', 'party.balance - ledger.amount', ['payment']),
    rule('party-balance', 'party.balance', 'ledger.balance'),
  ],
});
const PARTIES: DbfRecord[] = ['P001', 'P002'].map((id, i) => ({
  values: { PARTY_ID: id, BALANCE: `${(i + 1) * 1000}.00` },
  deleted: false,
}));
const store = async () => {
  const s = new MemoryEntityStore();
  await s.load('PARTY.DBF', PARTIES);
  await s.load('LEDGER.DBF', []);
  return s;
};
const balance = async (s: MemoryEntityStore, id: string) =>
  new Decimal(
    String((await s.records('PARTY.DBF')).find((r) => r.values.PARTY_ID === id)!.values.BALANCE),
  );

describe('action rules', () => {
  it('a sale writes S and adds; a payment writes P and subtracts', async () => {
    const s = await store();
    const v = createVessel(BARKAT, s, { today: () => '1996-11-20' });
    const sale = await v.performAction('sale', { values: { PARTY_ID: 'P001', AMOUNT: '100.00' } });
    expect(sale.ok && sale.record).toMatchObject({ KIND: 'S', BALANCE: '1100.00' });
    const pay = await v.performAction('payment', { values: { PARTY_ID: 'P001', AMOUNT: '40.00' } });
    expect(pay.ok && pay.record).toMatchObject({ KIND: 'P', BALANCE: '1060.00' });
    expect((await balance(s, 'P001')).toFixed(2)).toBe('1060.00');
  });

  it('a change rule applies only to the actions whose effects name that field', async () => {
    // Barkat's payment stamps the party's LAST_PAY; a sale does not change it.
    const party = BARKAT.entities[1]!;
    const soul = SoulSchema.parse({
      ...BARKAT,
      entities: [
        BARKAT.entities[0],
        { ...party, fields: [...party.fields, f('LAST_PAY', 'D', 8)] },
      ],
      actions: BARKAT.actions.map((a) =>
        a.id === 'payment'
          ? {
              ...a,
              effects: a.effects.map((e) =>
                e.kind === 'update' ? { ...e, fields: ['BALANCE', 'LAST_PAY'] } : e,
              ),
            }
          : a,
      ),
      rules: [...BARKAT.rules, rule('last-pay', 'party.last_pay', 'today')],
    });
    const s = await store();
    const v = createVessel(soul, s, { today: () => '1996-11-20' });
    const sale = await v.performAction('sale', { values: { PARTY_ID: 'P001', AMOUNT: '10.00' } });
    expect(sale.ok).toBe(true);
    const fields = (r: typeof sale) =>
      r.ok ? (r.effects.tables['PARTY.DBF']?.updated[0]?.changes ?? []).map((c) => c.field) : [];
    expect(fields(sale)).toEqual(['BALANCE']);
    const pay = await v.performAction('payment', { values: { PARTY_ID: 'P001', AMOUNT: '10.00' } });
    expect(fields(pay)).toEqual(['BALANCE', 'LAST_PAY']);
  });

  it('an action rule changes nothing for the other actions (property)', async () => {
    const step = fc.record({
      action: fc.constantFrom('sale', 'payment'),
      party: fc.constantFrom('P001', 'P002'),
      paisa: fc.integer({ min: 1, max: 500_00 }),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 6 }), async (steps) => {
        const s = await store();
        const v = createVessel(BARKAT, s, { today: () => '1996-11-20' });
        // Without the other action's rules: what each action does on its own.
        const only = (id: string) =>
          createVessel(
            { ...BARKAT, rules: BARKAT.rules.filter((r) => !r.actions || r.actions.includes(id)) },
            s,
            { today: () => '1996-11-20' },
          );
        for (const x of steps) {
          const amount = new Decimal(x.paisa).div(100).toFixed(2);
          const inputs = { values: { PARTY_ID: x.party, AMOUNT: amount } };
          const alone = await only(x.action).previewAction(x.action, inputs);
          const before = await balance(s, x.party);
          const r = await v.performAction(x.action, inputs);
          expect(r.ok).toBe(true);
          if (!r.ok || !alone.ok) return;
          expect(r.record).toEqual(alone.record);
          expect(r.record.KIND).toBe(x.action === 'sale' ? 'S' : 'P');
          const after = await balance(s, x.party);
          expect(after.minus(before).toFixed(2)).toBe(x.action === 'sale' ? amount : `-${amount}`);
        }
      }),
    );
  });
});
