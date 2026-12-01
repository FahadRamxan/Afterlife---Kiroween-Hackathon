// @spec blind-test#3 Archaeologist.
// @spec blind-test#3.1 A linked record as it was at that observation (Prompt 82): a rate changed
// mid-day broke "RATE = the item's rate".
import type { SnapshotDiff } from '@afterlife/dbf';
import { describe, expect, it } from 'vitest';
import { effectsOf } from './hypotheses';
import { tablesAsOf, verifyCandidates, type VerifyEntity } from './verify';
const NS = { added: [], removed: [] };
const ENTITIES: VerifyEntity[] = [
  {
    id: 'slip',
    file: 'SLIP.DBF',
    key: ['SLIP_NO'],
    fields: [
      { name: 'SLIP_NO', type: 'N', length: 6, decimals: 0 },
      { name: 'ITEM', type: 'C', length: 4, decimals: 0 },
      { name: 'RATE', type: 'N', length: 6, decimals: 0 },
    ],
    foreignKeys: [{ fields: ['ITEM'], references: { entity: 'item', fields: ['ITEM'] } }],
  },
  {
    id: 'item',
    file: 'ITEM.DBF',
    key: ['ITEM'],
    fields: [
      { name: 'ITEM', type: 'C', length: 4, decimals: 0 },
      { name: 'RATE', type: 'N', length: 6, decimals: 0 },
    ],
  },
];
const TABLES = { 'ITEM.DBF': [{ values: { ITEM: 'WHT', RATE: '10' } }] };
const slip = (id: string, no: string, rate: string) => ({
  id,
  keys: '',
  screenBefore: {},
  dbfDiff: {
    tables: {
      'SLIP.DBF': {
        key: 'SLIP_NO',
        inserted: [{ key: no, recno: 1, values: { SLIP_NO: no, ITEM: 'WHT', RATE: rate } }],
        updated: [],
        deleted: [],
        schema: NS,
      },
    },
    unchanged: [],
    addedTables: [],
    removedTables: [],
  } as SnapshotDiff,
});
const rateChange = {
  id: 'o2',
  keys: '',
  screenBefore: {},
  dbfDiff: {
    tables: {
      'ITEM.DBF': {
        key: 'ITEM',
        inserted: [],
        updated: [
          {
            key: 'WHT',
            beforeRecno: 1,
            afterRecno: 1,
            changes: [{ field: 'RATE', before: '10', after: '12', delta: '2' }],
          },
        ],
        deleted: [],
        schema: NS,
      },
    },
    unchanged: [],
    addedTables: [],
    removedTables: [],
  } as SnapshotDiff,
};
describe('tablesAsOf', () => {
  const obs = [slip('o1', '1', '10'), rateChange, slip('o3', '2', '12')];
  it('gives each observation the records as the ones before it left them', () => {
    const at = tablesAsOf(obs, TABLES, ENTITIES);
    expect(at.get('o1')!['ITEM.DBF']![0]!.values.RATE).toBe('10');
    expect(at.get('o3')!['ITEM.DBF']![0]!.values.RATE).toBe('12');
    // A fresh boot starts from the data files again.
    const again = tablesAsOf([...obs, { ...slip('o4', '3', '10'), fresh: true }], TABLES, ENTITIES);
    expect(again.get('o4')!['ITEM.DBF']![0]!.values.RATE).toBe('10');
  });
  it('"the slip rate is the item rate" explains slips before and after the rate change', () => {
    const effects = effectsOf(obs, ENTITIES).filter(
      (e) => e.field === 'rate' && e.entity === 'slip',
    );
    expect(effects).toHaveLength(2);
    const v = verifyCandidates('slip.rate', ['item.rate'], obs, ENTITIES, { tables: TABLES });
    expect(v.selected?.expression).toBe('item.rate');
  });
});
