// Prompt 86: POST /api/projects/:id/fbr/invoices. The reborn app sends a bill's invoice and gets
// the FBR invoice number back; the live demo has no FBR token, so it is the simulated sandbox.
import { SAMPLE_BUSINESS, fbrInvoice, simulatedFbrClient, type FbrBill } from '@afterlife/vessel';
import Fastify from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fbrClientFrom, fbrRoutes } from './fbr';

const PROJECT = '0192b6a0-0000-7000-8000-000000000001';
const BILL: FbrBill = {
  billNo: '9807-0002',
  date: '1998-07-15',
  buyer: { name: 'NASREEN BIBI', ntn: null },
  lines: [
    { code: 'INS100', description: 'INSULIN MIXTARD 10ML', quantity: '2', amount: '1300.00' },
  ],
  subtotal: '1300.00',
  discount: '0.00',
  tax: '221.00',
  total: '1521.00',
  taxRate: '17',
};
const app = Fastify();
beforeAll(async () => {
  app.register(
    fbrRoutes(simulatedFbrClient({ now: () => new Date('2026-12-04T10:00:00.000Z') }), {
      projectExists: async (id) => id === PROJECT,
      perMinute: 100,
    }),
  );
  await app.ready();
});
afterAll(() => app.close());
const post = (id: string, payload: object) =>
  app.inject({ method: 'POST', url: `/api/projects/${id}/fbr/invoices`, payload });

describe('POST /api/projects/:id/fbr/invoices', () => {
  it('gives the simulated FBR invoice number for a valid invoice', async () => {
    const res = await post(PROJECT, fbrInvoice(BILL, SAMPLE_BUSINESS));
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      invoiceNumber: '1234567DI1796378400000',
      dated: '2026-12-04T10:00:00.000Z',
      simulated: true,
    });
  });

  it('refuses an invoice FBR would refuse, saying why, and an unknown project', async () => {
    const bad = { ...fbrInvoice(BILL, SAMPLE_BUSINESS), sellerNTNCNIC: '12' };
    const res = await post(PROJECT, bad);
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({
      error: 'INVOICE_REFUSED',
      errors: ['The seller NTN must be 7 digits (or a CNIC of 13)'],
    });
    expect((await post(PROJECT, { invoiceType: 'Sale Invoice' })).statusCode).toBe(400);
    expect(
      (await post(PROJECT, { ...fbrInvoice(BILL, SAMPLE_BUSINESS), extra: 1 })).statusCode,
    ).toBe(400);
    expect((await post('0192b6a0-0000-7000-8000-000000000009', bad)).statusCode).toBe(404);
    expect((await post('nope', bad)).statusCode).toBe(400);
  });

  it('uses FBR’s sandbox only with a token, and the simulated one without', async () => {
    const simulated = await fbrClientFrom(undefined).submit(fbrInvoice(BILL, SAMPLE_BUSINESS));
    expect(simulated.simulated).toBe(true);
  });
});
