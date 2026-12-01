import { describe, expect, it } from 'vitest';
import type { FieldInfo } from './actions';
import { fitsType, probes, screenDate, typeField, typicalValue } from './inputs';
import type { DataSample } from './values';

const f = (label: string, length: number | null): FieldInfo => ({
  label,
  length,
  row: 21,
  col: 7,
  kind: 'reverse',
});

/** The first records of Shifa's and Barkat's data files, as readSamples gives them. */
const SHIFA: DataSample[] = [
  {
    file: 'MEDICINE.DBF',
    fields: [
      { name: 'CODE', type: 'C', length: 6 },
      { name: 'EXPIRY', type: 'D', length: 8 },
      { name: 'QTY', type: 'N', length: 5 },
    ],
    records: [
      { CODE: 'PAN500', EXPIRY: '19991231', QTY: '240' },
      { CODE: 'BRU400', EXPIRY: '19990630', QTY: '180' },
    ],
  },
  {
    file: 'CUSTOMER.DBF',
    fields: [
      { name: 'CUST_ID', type: 'C', length: 5 },
      { name: 'NAME', type: 'C', length: 25 },
    ],
    records: [{ CUST_ID: 'C0001', NAME: 'MRS. RUBINA' }],
  },
];
const BARKAT: DataSample[] = [
  {
    file: 'LEDGER.DBF',
    fields: [
      { name: 'PARTY_ID', type: 'C', length: 4 },
      { name: 'AMOUNT', type: 'N', length: 10 },
    ],
    records: [{ PARTY_ID: 'P001', AMOUNT: '75000.00' }],
  },
];

describe('typeField', () => {
  it('reads a type from the label, the width on screen, and the data files', () => {
    expect(typeField(f('Code', 6), SHIFA)).toMatchObject({
      type: { kind: 'code' },
      width: 6,
      dbf: { file: 'MEDICINE.DBF', name: 'CODE' },
      existing: ['PAN500', 'BRU400'],
    });
    expect(typeField(f('Qty', 4), SHIFA).type).toEqual({ kind: 'quantity' });
    expect(typeField(f('Customer ID (blank = walk-in)', 5), SHIFA)).toMatchObject({
      type: { kind: 'code' },
      dbf: { name: 'CUST_ID' },
      blankOk: true,
    });
    expect(typeField(f('Amount Rs', 9), BARKAT).type).toEqual({ kind: 'money', decimals: 2 });
    expect(typeField(f('Fee month (MMYYYY)', 6), []).type).toEqual({
      kind: 'month',
      format: 'MMYYYY',
    });
    expect(typeField(f('Expiry', 8), SHIFA).type).toEqual({ kind: 'date', format: 'DD/MM/YY' });
    expect(typeField(f('Phone', 12), SHIFA).type).toEqual({ kind: 'phone' });
    expect(typeField(f('Note', 20), BARKAT).type).toEqual({ kind: 'text' });
  });

  it('"Party Code" is the code of the file named PARTY, not of the first file with a code', () => {
    // A 1999 weighbridge Afterlife was never shown: ITEM.DBF (I_CODE) came first, so every slip
    // was typed with an item code as the party and refused.
    const KANTA: DataSample[] = [
      {
        file: 'ITEM.DBF',
        fields: [{ name: 'I_CODE', type: 'C', length: 3 }],
        records: [{ I_CODE: 'WHT' }, { I_CODE: 'RIC' }],
      },
      {
        file: 'PARTY.DBF',
        fields: [{ name: 'P_CODE', type: 'C', length: 4 }],
        records: [{ P_CODE: 'A001' }, { P_CODE: 'A002' }],
      },
    ];
    expect(typeField(f('Party Code', 4), KANTA)).toMatchObject({
      dbf: { file: 'PARTY.DBF', name: 'P_CODE' },
      existing: ['A001', 'A002'],
    });
    expect(typeField(f('Item Code', 3), KANTA)).toMatchObject({
      dbf: { file: 'ITEM.DBF', name: 'I_CODE' },
      existing: ['WHT', 'RIC'],
    });
    // A whole number in the data (BAGS 220) is typed without decimals, not as "1.00".
    const SLIP: DataSample[] = [
      {
        file: 'SLIP.DBF',
        fields: [{ name: 'BAGS', type: 'N', length: 4 }],
        records: [{ BAGS: '220' }, { BAGS: '60' }],
      },
    ];
    expect(typeField(f('Bags', 4), SLIP).type).toEqual({ kind: 'money', decimals: 0 });
  });

  it('a prompt without a width on screen takes the data field width', () => {
    expect(typeField(f('Party ID', null), BARKAT).width).toBe(4);
  });
});

describe('typicalValue', () => {
  it('gets through the screen: a real code, a typical number from the data, the app date', () => {
    const today = { y: 1998, m: 7, d: 15 };
    expect(typicalValue(typeField(f('Code', 6), SHIFA), today)).toBe('PAN500');
    expect(typicalValue(typeField(f('Customer ID (blank = walk-in)', 5), SHIFA), today)).toBe('');
    // No data for the field: a quantity of 1, a small amount.
    expect(typicalValue(typeField(f('Qty', 4), []), today)).toBe('1');
    expect(typicalValue(typeField(f('Amount Rs', 9), []), today)).toBe('100.00');
    expect(typicalValue(typeField(f('Fee month (MMYYYY)', 6), []), { y: 2001, m: 3, d: 12 })).toBe(
      '032001',
    );
  });
});

// @spec blind-test#2 Possessor.
// @spec blind-test#2.2 Typical numbers from the field's own records (Prompt 82): not 100 everywhere,
// so a weighbridge's gross is more than its tare.
describe('typicalValue from the data', () => {
  const today = { y: 1999, m: 10, d: 19 };
  const weigh: DataSample[] = [
    {
      file: 'SLIP.DBF',
      fields: [
        { name: 'GROSS', type: 'N', length: 7 },
        { name: 'TARE', type: 'N', length: 7 },
        { name: 'AMOUNT', type: 'N', length: 9 },
      ],
      records: [
        { GROSS: '18000', TARE: '7000', AMOUNT: '450.00' },
        { GROSS: '21500', TARE: '7400', AMOUNT: '1200.50' },
        { GROSS: '24000', TARE: '8100', AMOUNT: '300.00' },
        { GROSS: '30500', TARE: '9900', AMOUNT: '2000.00' },
      ],
    },
  ];
  it('a quantity is the lower quartile of what the field holds; an amount its smallest', () => {
    expect(typicalValue(typeField(f('Gross (kg)', 7), weigh), today)).toBe('18000');
    expect(typicalValue(typeField(f('Tare (kg)', 7), weigh), today)).toBe('7000');
    expect(typicalValue(typeField(f('Amount Rs', 9), weigh), today)).toBe('300.00');
  });
  it('an amount is the smallest the field holds: a sale stays under the width of a balance', () => {
    // Barkat: a sale of the quartile (3200) took P001's 98,500 past N(8,2), 99,999.99.
    const ledger: DataSample[] = [
      {
        file: 'LEDGER.DBF',
        fields: [{ name: 'AMOUNT', type: 'N', length: 8 }],
        records: ['3200.00', '100.00', '7800.00', '5000.00'].map((AMOUNT) => ({ AMOUNT })),
      },
    ];
    expect(typicalValue(typeField(f('Amount Rs', 8), ledger), today)).toBe('100.00');
  });
  it('gross typed is more than tare typed (invariant on the data above)', () => {
    const g = Number(typicalValue(typeField(f('Gross (kg)', 7), weigh), today));
    const t = Number(typicalValue(typeField(f('Tare (kg)', 7), weigh), today));
    expect(g).toBeGreaterThan(t);
  });
});

describe('probes', () => {
  const at = { y: 1998, m: 7, d: 15 };
  it('a quantity: 0, the widest number, a negative', () => {
    expect(probes(typeField(f('Qty', 4), SHIFA), at)).toEqual([
      { value: '0', why: 'zero' },
      { value: '9999', why: 'max-width' },
      { value: '-1', why: 'negative' },
    ]);
  });

  it('a code: one that does not exist (shaped like the real ones), another real one, blank', () => {
    expect(probes(typeField(f('Code', 6), SHIFA), at)).toEqual([
      { value: 'ZZZ999', why: 'new-key' },
      { value: 'BRU400', why: 'existing-key' },
      { value: '', why: 'blank' },
    ]);
  });

  it('a date: long ago, later, and the other side of 2000', () => {
    expect(probes(typeField(f('Expiry', 8), SHIFA), at).map((p) => p.value)).toEqual([
      '01/01/80',
      '31/12/00',
      '01/01/00',
    ]);
    // An app in 2001 gets 31/12/1999.
    expect(
      probes(typeField(f('Fee month (MMYYYY)', 6), []), { y: 2001, m: 3, d: 12 }).map(
        (p) => p.value,
      ),
    ).toEqual(['011980', '122003', '121999']);
  });

  it('an amount: zero, a negative, the widest', () => {
    expect(probes(typeField(f('Amount Rs', 9), BARKAT), at).map((p) => p.value)).toEqual([
      '0.00',
      '-1.00',
      '999999.00',
    ]);
  });
});

describe('screenDate', () => {
  it('reads the app date from its title bar', () => {
    expect(screenDate([' SHIFA MEDICAL STORE  v2.3   MAIN MENU     15/07/98'])).toEqual({
      y: 1998,
      m: 7,
      d: 15,
    });
    expect(screenDate([' IQRA SCHOOL FEES 1.1   MAIN MENU   12-03-2001'])).toEqual({
      y: 2001,
      m: 3,
      d: 12,
    });
    expect(screenDate(['no date here'])).toBeNull();
  });
});

describe('fitsType', () => {
  it('refuses a value wider than the field, or not written as its type', () => {
    const qty = typeField(f('Qty', 4), SHIFA);
    expect(fitsType('12', qty)).toBe(true);
    expect(fitsType('12345', qty)).toBe(false);
    expect(fitsType('two', qty)).toBe(false);
    expect(fitsType('', qty)).toBe(true);
  });
});
