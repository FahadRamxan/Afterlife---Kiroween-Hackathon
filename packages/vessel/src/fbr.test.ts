// Prompt 86: a bill the reborn app saved, as an FBR digital invoice, and the clients that send it.
import type { Soul } from '@afterlife/soul';
import { describe, expect, it, vi } from 'vitest';
import {
  FBR_SANDBOX_URL,
  FbrInvoiceError,
  SAMPLE_BUSINESS,
  fbrBillFrom,
  fbrInvoice,
  invoiceTotals,
  sandboxFbrClient,
  shareOut,
  simulatedFbrClient,
  validateFbrInvoice,
} from './fbr';
import { createVessel } from './runtime';
import { SHIFA, SHIFA_TODAY, shifaStore } from './testing/shifa';

async function savedBill(lines: { CODE: string; QTY: string }[], cust = '', soul: Soul = SHIFA) {
  const store = await shifaStore();
  const v = createVessel(soul, store, { today: () => SHIFA_TODAY });
  const r = await v.performAction('save-bill', { values: { CUST_ID: cust }, lines });
  if (!r.ok) throw new Error(JSON.stringify(r.refused));
  return (await fbrBillFrom(soul, 'save-bill', r, store))!;
}

describe('fbrBillFrom', () => {
  it("reads a saved Shifa bill: its number, date, buyer, lines, totals and the rule's tax rate", async () => {
    expect(await savedBill([{ CODE: 'INS100', QTY: '8' }], 'C0002')).toEqual({
      billNo: '9807-0001',
      date: '1998-07-15',
      buyer: { name: 'NASREEN BIBI', ntn: null },
      lines: [
        { code: 'INS100', description: 'INSULIN MIXTARD 10ML', quantity: '8', amount: '5200.00' },
      ],
      subtotal: '5200.00',
      discount: '520.00',
      tax: '795.60',
      total: '5475.60',
      taxRate: '17',
    });
  });

  it('gives null for an app that makes no sales tax bills', async () => {
    const noTax: Soul = {
      ...SHIFA,
      entities: SHIFA.entities.map((e) =>
        e.id === 'bill' ? { ...e, fields: e.fields.filter((f) => f.name !== 'GST') } : e,
      ),
    };
    const store = await shifaStore();
    const r = { record: { BILL_NO: '1' }, lines: [] };
    expect(await fbrBillFrom(noTax, 'save-bill', r, store)).toBeNull();
  });
});

describe('fbrInvoice', () => {
  it('one line: the discount and the GST on it, and totals equal to the bill', async () => {
    const bill = await savedBill([{ CODE: 'INS100', QTY: '8' }], 'C0002');
    const inv = fbrInvoice(bill, SAMPLE_BUSINESS);
    expect(inv).toMatchObject({
      invoiceType: 'Sale Invoice',
      invoiceDate: '1998-07-15',
      sellerNTNCNIC: '1234567',
      sellerProvince: 'Punjab',
      buyerBusinessName: 'NASREEN BIBI',
      buyerRegistrationType: 'Unregistered',
      invoiceRefNo: '9807-0001',
    });
    expect(inv.items).toEqual([
      expect.objectContaining({
        hsCode: '3004.9099',
        productDescription: 'INSULIN MIXTARD 10ML',
        rate: '17%',
        quantity: 8,
        discount: 520,
        valueSalesExcludingST: 4680,
        salesTaxApplicable: 795.6,
        totalValues: 5475.6,
      }),
    ]);
    expect(invoiceTotals(inv)).toEqual({ value: '4680.00', tax: '795.60', total: '5475.60' });
    expect(validateFbrInvoice(inv)).toEqual([]);
  });

  it('two lines: the paisa left over goes to the bigger line, so the totals still match', async () => {
    const bill = await savedBill([
      { CODE: 'PAN500', QTY: '3' },
      { CODE: 'INS100', QTY: '8' },
    ]);
    expect(bill).toMatchObject({ subtotal: '5237.50', discount: '523.75', tax: '801.33' });
    const inv = fbrInvoice(bill, SAMPLE_BUSINESS);
    expect(inv.buyerBusinessName).toBe('Walk-in customer');
    expect(
      inv.items.map((i) => [i.discount, i.valueSalesExcludingST, i.salesTaxApplicable]),
    ).toEqual([
      [3.75, 33.75, 5.73],
      [520, 4680, 795.6],
    ]);
    expect(invoiceTotals(inv)).toEqual({ value: '4713.75', tax: '801.33', total: bill.total });
  });
});

describe('shareOut', () => {
  it('adds up to the total exactly, and gives none to a line of nothing', () => {
    expect(shareOut('10.00', ['1', '1', '1'])).toEqual(['3.34', '3.33', '3.33']);
    expect(shareOut('0.00', ['5', '7'])).toEqual(['0.00', '0.00']);
    expect(shareOut('2.00', ['0', '0'])).toEqual(['0.00', '2.00']);
  });
});

describe('validateFbrInvoice', () => {
  it('names what is wrong before anything is sent', async () => {
    const inv = fbrInvoice(await savedBill([{ CODE: 'PAN500', QTY: '2' }]), {
      ...SAMPLE_BUSINESS,
      ntn: '12',
      province: 'Atlantis' as never,
      defaultHsCode: '3004',
    });
    inv.items[0]!.totalValues += 1;
    expect(validateFbrInvoice(inv)).toEqual([
      'The seller NTN must be 7 digits (or a CNIC of 13)',
      expect.stringMatching(/^The seller province must be one of: Punjab/),
      'Item 1: the HS code must look like 3004.9099',
      'Item 1: totalValues must be the value without tax plus the sales tax',
    ]);
  });
});

describe('the FBR clients', () => {
  it('the simulated sandbox gives a new FBR-shaped number: NTN, DI, 13 digits (22 characters)', async () => {
    const at = new Date('2026-12-04T10:00:00.000Z');
    const fbr = simulatedFbrClient({ now: () => at });
    const inv = fbrInvoice(await savedBill([{ CODE: 'PAN500', QTY: '2' }]), SAMPLE_BUSINESS);
    const a = await fbr.submit(inv);
    const b = await fbr.submit(inv);
    expect(a).toMatchObject({ simulated: true, invoiceNumber: '1234567DI1796378400000' });
    expect(a.invoiceNumber).toHaveLength(22);
    expect(b.invoiceNumber).not.toBe(a.invoiceNumber);
    await expect(fbr.submit({ ...inv, sellerNTNCNIC: 'x' })).rejects.toBeInstanceOf(
      FbrInvoiceError,
    );
  });

  it("the real sandbox client posts to FBR's sandbox with the token, and only then", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ invoiceNumber: '1234567DI1796378400001', dated: '2026-12-04 15:00:00' }),
    );
    const fbr = sandboxFbrClient({ token: 'tok', fetcher: fetcher as unknown as typeof fetch });
    const inv = fbrInvoice(await savedBill([{ CODE: 'PAN500', QTY: '2' }]), SAMPLE_BUSINESS);
    expect(await fbr.submit(inv)).toEqual({
      invoiceNumber: '1234567DI1796378400001',
      dated: '2026-12-04 15:00:00',
      simulated: false,
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(FBR_SANDBOX_URL);
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body as string)).toMatchObject({ scenarioId: 'SN001' });
    // An invalid invoice never leaves the machine.
    await expect(fbr.submit({ ...inv, items: [] })).rejects.toBeInstanceOf(FbrInvoiceError);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
