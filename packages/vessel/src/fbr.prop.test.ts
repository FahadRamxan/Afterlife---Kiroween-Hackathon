// Prompt 86 done when: a property test checks that every saved bill gives a valid invoice whose
// totals equal the bill's. Bills worked out with Shifa's own rules, in decimals.
import Decimal from 'decimal.js';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SAMPLE_BUSINESS, fbrInvoice, invoiceTotals, shareOut, validateFbrInvoice } from './fbr';

const D = Decimal.clone({ precision: 40 });
const trunc2 = (x: Decimal) => x.toDecimalPlaces(2, Decimal.ROUND_DOWN);

/** A bill as Shifa works it out: 10% off over Rs 5,000, GST 17% after it, both cut to the paisa. */
const billArb = fc
  .array(
    fc.record({
      qty: fc.integer({ min: 1, max: 50 }),
      paisa: fc.integer({ min: 1, max: 200_000 }),
    }),
    { minLength: 1, maxLength: 6 },
  )
  .map((lines) => {
    const amounts = lines.map((l) => new D(l.paisa).div(100).times(l.qty));
    const subtotal = amounts.reduce((a, b) => a.plus(b), new D(0));
    const discount = subtotal.gt(5000) ? trunc2(subtotal.times('0.1')) : new D(0);
    const tax = trunc2(subtotal.minus(discount).times('0.17'));
    return {
      billNo: '9807-0001',
      date: '1998-07-15',
      buyer: { name: '', ntn: null },
      lines: lines.map((l, i) => ({
        code: `M${i}`,
        description: `MEDICINE ${i}`,
        quantity: String(l.qty),
        amount: amounts[i]!.toFixed(2),
      })),
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      tax: tax.toFixed(2),
      total: subtotal.minus(discount).plus(tax).toFixed(2),
      taxRate: '17',
    };
  });

describe('fbrInvoice, on any bill', () => {
  it('gives a valid invoice whose totals equal the bill’s, to the paisa', () => {
    fc.assert(
      fc.property(billArb, (bill) => {
        const inv = fbrInvoice(bill, SAMPLE_BUSINESS);
        expect(validateFbrInvoice(inv)).toEqual([]);
        expect(invoiceTotals(inv)).toEqual({
          value: new D(bill.subtotal).minus(bill.discount).toFixed(2),
          tax: bill.tax,
          total: bill.total,
        });
      }),
    );
  });
});

describe('shareOut, on any total and weights', () => {
  it('its parts add up to the total exactly, none below zero, none with part of a paisa', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.array(fc.integer({ min: 0, max: 1_000_000 }), { minLength: 1, maxLength: 8 }),
        (paisa, weights) => {
          const total = new D(paisa).div(100).toFixed(2);
          const parts = shareOut(total, weights.map(String));
          expect(parts.reduce((a, p) => a.plus(p), new D(0)).toFixed(2)).toBe(total);
          for (const p of parts) {
            expect(new D(p).gte(0)).toBe(true);
            expect(new D(p).decimalPlaces()).toBeLessThanOrEqual(2);
          }
        },
      ),
    );
  });
});
