// Prompt 86: the reborn app's FBR invoice: issued, refused with why, or waiting for the network.
import { SAMPLE_BUSINESS, fbrInvoice, type FbrBill, type Receipt } from '@afterlife/vessel';
import { describe, expect, it, vi } from 'vitest';
import { receiptWithFbr, submitFbrInvoice } from './fbr-client';

const PROJECT = '0192b6a0-0000-7000-8000-000000000001';
const BILL: FbrBill = {
  billNo: '9807-0002',
  date: '1998-07-15',
  buyer: { name: 'NASREEN BIBI', ntn: null },
  lines: [{ code: 'INS100', description: 'INSULIN', quantity: '2', amount: '1300.00' }],
  subtotal: '1300.00',
  discount: '0.00',
  tax: '221.00',
  total: '1521.00',
  taxRate: '17',
};
const invoice = fbrInvoice(BILL, SAMPLE_BUSINESS);
const answer = (status: number, body: unknown) =>
  vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch;

describe('submitFbrInvoice', () => {
  it('gives the FBR number the API answers with', async () => {
    const f = answer(200, {
      invoiceNumber: '1234567DI1796378400000',
      dated: '2026-12-04T10:00:00.000Z',
      simulated: true,
    });
    expect(await submitFbrInvoice('https://api.test/', PROJECT, invoice, f)).toEqual({
      phase: 'issued',
      invoice,
      result: {
        invoiceNumber: '1234567DI1796378400000',
        dated: '2026-12-04T10:00:00.000Z',
        simulated: true,
      },
    });
    expect((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toBe(
      `https://api.test/api/projects/${PROJECT}/fbr/invoices`,
    );
  });

  it('says why FBR would refuse it', async () => {
    const f = answer(422, {
      error: 'INVOICE_REFUSED',
      errors: ['The seller NTN must be 7 digits'],
    });
    expect(await submitFbrInvoice('https://api.test', PROJECT, invoice, f)).toMatchObject({
      phase: 'refused',
      errors: ['The seller NTN must be 7 digits'],
    });
  });

  it('says the server does not send FBR invoices when it has no FBR route', async () => {
    expect(
      (await submitFbrInvoice('https://api.test', PROJECT, invoice, answer(404, {}))).phase,
    ).toBe('off');
  });

  it('keeps it waiting with no network, with FBR down, or with no API', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect((await submitFbrInvoice('https://api.test', PROJECT, invoice, offline)).phase).toBe(
      'waiting',
    );
    expect(
      (await submitFbrInvoice('https://api.test', PROJECT, invoice, answer(502, {}))).phase,
    ).toBe('waiting');
    expect((await submitFbrInvoice(undefined, PROJECT, invoice)).phase).toBe('waiting');
  });
});

describe('receiptWithFbr', () => {
  it('puts the FBR number on the receipt, and says sandbox and simulated', () => {
    const r: Receipt = { shop: 'Shifa', header: [], columns: [], rows: [], totals: [] };
    expect(
      receiptWithFbr(r, { invoiceNumber: '1234567DI1796378400000', dated: '', simulated: true })
        .header,
    ).toEqual([
      { label: 'FBR INVOICE NO', value: '1234567DI1796378400000' },
      { label: 'FBR', value: 'FBR-READY (SANDBOX, SIMULATED)' },
    ]);
  });
});
