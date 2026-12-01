// @spec blind-test#2 Possessor.
// @spec blind-test#2.2 A typical number the app refused (a payment over what is owed): the smallest
// the records hold, then the smallest that fits, before the boundary values (Prompt 82).
import { describe, expect, it } from 'vitest';
import type { FieldInfo } from './actions';
import { dataValueChooser, type DataSample } from './values';

const field: FieldInfo = { label: 'Amount Rs', length: 10, row: 8, col: 20, kind: 'reverse' };
const SAMPLES: DataSample[] = [
  {
    file: 'LEDGER.DBF',
    fields: [
      { name: 'PARTY_ID', type: 'C', length: 4 },
      { name: 'AMOUNT', type: 'N', length: 10 },
    ],
    records: ['3200.00', '500.00', '7800.00', '45.00', '9100.00'].map((AMOUNT) => ({
      PARTY_ID: 'P001',
      AMOUNT,
    })),
  },
];
const choose = async (tried: string[], refused: string[] = []) => {
  const v = await dataValueChooser.choose({
    field,
    title: 'PAYMENT RECEIVED',
    screen: [],
    samples: SAMPLES,
    tried,
    refused,
  });
  return typeof v === 'string' ? v : v.value;
};

describe('the value after a refusal', () => {
  it('types the smallest amount first, and the boundary values after it', async () => {
    expect(await choose([])).toBe('45.00');
    expect(await choose(['45.00'])).toBe('0.00');
  });
  it('after the typical value was refused: the smallest that fits', async () => {
    expect(await choose(['45.00'], ['45.00'])).toBe('1.00');
    // Then on to the boundary values, as before.
    expect(await choose(['45.00', '1.00'], ['45.00', '1.00'])).toBe('0.00');
  });
});
