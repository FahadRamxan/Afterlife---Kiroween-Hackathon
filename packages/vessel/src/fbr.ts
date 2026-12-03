// The FBR digital invoice (Prompt 86). Since S.R.O. 709 (April 2025) and S.R.O. 1413 (August
// 2025), every sales-tax-registered business in Pakistan must send each invoice to FBR first and
// print the FBR invoice number it gets back, with a QR code. A program whose source is gone cannot
// learn to do that; the reborn app can, with the old app's own rules.
//
// A saved bill becomes the request body of FBR's Digital Invoicing API ("postinvoicedata",
// technical documentation for DI API v1.12, PRAL): the seller, the buyer, and each line with its
// HS code, rate, value without tax and sales tax. The bill's discount and tax are shared out over
// the lines to the paisa, so the invoice's totals equal the bill's exactly. Field names follow the
// sample request in that document; its field table must be checked line by line before going live
// through a licensed integrator (Prompt 102). Until then the app uses the simulated client below,
// and everything it shows says "FBR sandbox (simulated)".
import Decimal from 'decimal.js';
import type { DbfValue } from '@afterlife/dbf';
import { parseExpr, type Entity, type Expr, type Soul } from '@afterlife/soul';
import type { EntityStore } from './store';

export const PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu and Kashmir',
] as const;
export type Province = (typeof PROVINCES)[number];

/** The seller, as FBR knows it. Kept per project; the Graveyard's are made-up sample values. */
export type BusinessDetails = {
  /** NTN, 7 digits (or a CNIC, 13 digits). */
  ntn: string;
  /** Sales tax registration number, 13 digits. Printed on the receipt. */
  strn: string;
  name: string;
  province: Province;
  address: string;
  /** HS code per item code, and the one for items not listed. */
  hsCodes: Record<string, string>;
  defaultHsCode: string;
  /** Made-up values for a demo: the receipt says so. */
  sample: boolean;
};

/** Shifa Medical Store's business details: made up for the demo, and marked as sample values. */
export const SAMPLE_BUSINESS: BusinessDetails = {
  ntn: '1234567',
  strn: '3277876175852',
  name: 'Shifa Medical Store',
  province: 'Punjab',
  address: 'Satellite Town, Rawalpindi',
  // 3004.9099: medicaments in measured doses, other (Chapter 30).
  hsCodes: {},
  defaultHsCode: '3004.9099',
  sample: true,
};

/** What the invoice needs from a saved bill. Money as decimal strings, never floats. */
export type FbrBill = {
  billNo: string;
  /** YYYY-MM-DD. */
  date: string;
  buyer: { name: string; ntn: string | null };
  lines: { code: string; description: string; quantity: string; amount: string }[];
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  /** The sales tax rate in percent, from the Soul's rule ("17"). */
  taxRate: string;
};

export type FbrInvoiceItem = {
  hsCode: string;
  productDescription: string;
  rate: string;
  uoM: string;
  quantity: number;
  totalValues: number;
  valueSalesExcludingST: number;
  fixedNotifiedValueOrRetailPrice: number;
  salesTaxApplicable: number;
  salesTaxWithheldAtSource: number;
  extraTax: number;
  furtherTax: number;
  sroScheduleNo: string;
  fedPayable: number;
  discount: number;
  saleType: string;
  sroItemSerialNo: string;
};

export type FbrInvoice = {
  invoiceType: 'Sale Invoice';
  invoiceDate: string;
  sellerNTNCNIC: string;
  sellerBusinessName: string;
  sellerProvince: string;
  sellerAddress: string;
  buyerNTNCNIC: string;
  buyerBusinessName: string;
  buyerProvince: string;
  buyerAddress: string;
  buyerRegistrationType: 'Registered' | 'Unregistered';
  /** The shop's own bill number, so an invoice can be found from the bill. */
  invoiceRefNo: string;
  items: FbrInvoiceItem[];
};

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_DOWN });
const PAISA = new D('0.01');

/**
 * Shares `total` out over `weights` to the paisa: each part rounded down, then the paisa left
 * over given one at a time to the heaviest lines. The parts always add up to `total` exactly.
 */
export function shareOut(total: string, weights: string[]): string[] {
  const t = new D(total);
  if (!weights.length) return [];
  const w = weights.map((x) => new D(x));
  const sum = w.reduce((a, b) => a.plus(b), new D(0));
  const parts = sum.isZero()
    ? w.map((_, i) => (i === w.length - 1 ? t : new D(0)))
    : w.map((x) => t.times(x).div(sum).toDecimalPlaces(2, Decimal.ROUND_DOWN));
  let rest = t.minus(parts.reduce((a, b) => a.plus(b), new D(0)));
  const order = w.map((_, i) => i).sort((a, b) => w[b]!.cmp(w[a]!) || a - b);
  for (let k = 0; rest.gte(PAISA); k = (k + 1) % order.length) {
    parts[order[k]!] = parts[order[k]!]!.plus(PAISA);
    rest = rest.minus(PAISA);
  }
  return parts.map((p) => p.toFixed(2));
}

/** The bill as an FBR invoice: its totals equal the bill's, to the paisa. */
export function fbrInvoice(bill: FbrBill, business: BusinessDetails): FbrInvoice {
  const amounts = bill.lines.map((l) => l.amount);
  const discounts = shareOut(bill.discount, amounts);
  const values = amounts.map((a, i) => new D(a).minus(discounts[i]!).toFixed(2));
  const taxes = shareOut(bill.tax, values);
  return {
    invoiceType: 'Sale Invoice',
    invoiceDate: bill.date,
    sellerNTNCNIC: business.ntn,
    sellerBusinessName: business.name,
    sellerProvince: business.province,
    sellerAddress: business.address,
    buyerNTNCNIC: bill.buyer.ntn ?? '',
    buyerBusinessName: bill.buyer.name || 'Walk-in customer',
    buyerProvince: business.province,
    buyerAddress: '',
    buyerRegistrationType: bill.buyer.ntn ? 'Registered' : 'Unregistered',
    invoiceRefNo: bill.billNo,
    items: bill.lines.map((l, i) => ({
      hsCode: business.hsCodes[l.code] ?? business.defaultHsCode,
      productDescription: l.description || l.code,
      rate: `${bill.taxRate}%`,
      uoM: 'Numbers, pieces, units',
      quantity: Number(l.quantity),
      totalValues: new D(values[i]!).plus(taxes[i]!).toNumber(),
      valueSalesExcludingST: Number(values[i]),
      fixedNotifiedValueOrRetailPrice: 0,
      salesTaxApplicable: Number(taxes[i]),
      salesTaxWithheldAtSource: 0,
      extraTax: 0,
      furtherTax: 0,
      sroScheduleNo: '',
      fedPayable: 0,
      discount: Number(discounts[i]),
      saleType: 'Goods at standard rate (default)',
      sroItemSerialNo: '',
    })),
  };
}

/** The invoice's totals, added up in decimals. */
export function invoiceTotals(inv: FbrInvoice): { value: string; tax: string; total: string } {
  const sum = (f: (i: FbrInvoiceItem) => number) =>
    inv.items.reduce((a, i) => a.plus(new D(String(f(i)))), new D(0)).toFixed(2);
  return {
    value: sum((i) => i.valueSalesExcludingST),
    tax: sum((i) => i.salesTaxApplicable),
    total: sum((i) => i.totalValues),
  };
}

/** What is wrong with an invoice before it goes to FBR; empty when it can go. */
export function validateFbrInvoice(inv: FbrInvoice): string[] {
  const errors: string[] = [];
  if (!/^(\d{7}|\d{13})$/.test(inv.sellerNTNCNIC))
    errors.push('The seller NTN must be 7 digits (or a CNIC of 13)');
  if (!inv.sellerBusinessName.trim()) errors.push('The seller business name is missing');
  if (!(PROVINCES as readonly string[]).includes(inv.sellerProvince))
    errors.push(`The seller province must be one of: ${PROVINCES.join(', ')}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inv.invoiceDate))
    errors.push('The invoice date must be YYYY-MM-DD');
  if (inv.buyerRegistrationType === 'Registered' && !/^(\d{7}|\d{13})$/.test(inv.buyerNTNCNIC))
    errors.push('A registered buyer needs an NTN (7 digits) or a CNIC (13)');
  if (!inv.items.length) errors.push('An invoice needs at least one item');
  inv.items.forEach((it, n) => {
    const at = `Item ${n + 1}`;
    if (!/^\d{4}\.\d{4}$/.test(it.hsCode))
      errors.push(`${at}: the HS code must look like 3004.9099`);
    if (!(it.quantity > 0)) errors.push(`${at}: the quantity must be over 0`);
    for (const [k, v] of Object.entries({
      valueSalesExcludingST: it.valueSalesExcludingST,
      salesTaxApplicable: it.salesTaxApplicable,
      discount: it.discount,
    }))
      if (!(v >= 0)) errors.push(`${at}: ${k} cannot be below 0`);
    const total = new D(String(it.valueSalesExcludingST)).plus(String(it.salesTaxApplicable));
    if (!total.eq(String(it.totalValues)))
      errors.push(`${at}: totalValues must be the value without tax plus the sales tax`);
  });
  return errors;
}

export type FbrResult = {
  /** The FBR invoice number printed on the receipt, with its QR code. */
  invoiceNumber: string;
  dated: string;
  /** True for the simulated client: the receipt says "FBR sandbox (simulated)". */
  simulated: boolean;
};

export class FbrInvoiceError extends Error {
  constructor(readonly errors: string[]) {
    super(errors.join('; '));
    this.name = 'FbrInvoiceError';
  }
}

export interface FbrClient {
  submit(inv: FbrInvoice): Promise<FbrResult>;
}

/**
 * FBR's sandbox, simulated: it validates as the real client does and gives a new invoice number
 * in FBR's shape (the seller's 7-digit NTN, "DI", 13 digits of time: 22 characters). Nothing
 * leaves the machine. This is what the demo runs.
 */
export function simulatedFbrClient(opts: { now?: () => Date } = {}): FbrClient {
  const now = opts.now ?? (() => new Date());
  let last = 0;
  return {
    async submit(inv) {
      const errors = validateFbrInvoice(inv);
      if (errors.length) throw new FbrInvoiceError(errors);
      const at = now();
      last = Math.max(at.getTime(), last + 1);
      const ntn = inv.sellerNTNCNIC.slice(-7).padStart(7, '0');
      return {
        invoiceNumber: `${ntn}DI${String(last).padStart(13, '0').slice(-13)}`,
        dated: new Date(last).toISOString(),
        simulated: true,
      };
    },
  };
}

/** FBR's sandbox endpoint for posting an invoice (DI API v1.12). Never called without a token. */
export const FBR_SANDBOX_URL = 'https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb';

/**
 * FBR's real sandbox, with the security token PRAL gives a registered business (FBR_DI_TOKEN). The
 * live demo server has no token, so it never makes this client.
 */
export function sandboxFbrClient(opts: {
  token: string;
  fetcher?: typeof fetch;
  url?: string;
}): FbrClient {
  const fetcher = opts.fetcher ?? fetch;
  return {
    async submit(inv) {
      const errors = validateFbrInvoice(inv);
      if (errors.length) throw new FbrInvoiceError(errors);
      const res = await fetcher(opts.url ?? FBR_SANDBOX_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${opts.token}` },
        // The sandbox wants a test scenario: SN001 is a standard-rate sale to an unregistered buyer.
        body: JSON.stringify({ ...inv, scenarioId: 'SN001' }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        invoiceNumber?: string;
        dated?: string;
        validationResponse?: { status?: string; error?: string };
      };
      if (!res.ok || !body.invoiceNumber)
        throw new FbrInvoiceError([
          body.validationResponse?.error || `FBR's sandbox answered ${res.status}`,
        ]);
      return {
        invoiceNumber: body.invoiceNumber,
        dated: body.dated ?? new Date().toISOString(),
        simulated: false,
      };
    },
  };
}

// ---- From a saved bill in the reborn app

type Values = Record<string, DbfValue>;
const str = (v: DbfValue | undefined) => (v === null || v === undefined ? '' : String(v).trim());
const field = (e: Entity, re: RegExp) => e.fields.find((f) => re.test(f.name))?.name ?? null;

/** The sales tax rate a Soul's tax rule uses, in percent ("17"), from its factor. */
function taxRateOf(soul: Soul, target: string): string | null {
  const rule = soul.rules.find((r) => r.target === target);
  if (!rule) return null;
  let e: Expr;
  try {
    e = parseExpr(rule.expression);
  } catch {
    return null;
  }
  let rate: string | null = null;
  const walk = (x: Expr) => {
    if (rate) return;
    if (x.type === 'binary' && x.op === '*') {
      for (const side of [x.left, x.right])
        if (side.type === 'num') {
          const v = new D(side.value);
          if (v.gt(0) && v.lt(1)) rate = v.times(100).toString();
        }
    }
    if (x.type === 'binary') [x.left, x.right].forEach(walk);
    if (x.type === 'call') x.args.forEach(walk);
    if (x.type === 'if') [x.cond, x.then, x.else].forEach(walk);
  };
  walk(e);
  return rate;
}

/**
 * What an FBR invoice needs, from a bill the reborn app just saved: or null when the app does not
 * make sales tax bills (no tax and total on its header, no quantity and amount on its lines).
 */
export async function fbrBillFrom(
  soul: Soul,
  actionId: string,
  saved: { record: Values; lines: Values[] },
  store: EntityStore,
): Promise<FbrBill | null> {
  const action = soul.actions.find((a) => a.id === actionId);
  if (!action) return null;
  const byId = new Map(soul.entities.map((e) => [e.id, e]));
  const inserts = action.effects.filter((e) => e.kind === 'insert').map((e) => byId.get(e.entity)!);
  const header = inserts.find(
    (e) => !inserts.some((o) => o !== e && e.foreignKeys.some((f) => f.references.entity === o.id)),
  );
  const line = inserts.find(
    (e) => e !== header && header && e.foreignKeys.some((f) => f.references.entity === header.id),
  );
  if (!header || !line) return null;
  const tax = field(header, /^(GST|S?_?TAX|SALES_?TAX)$/);
  const total = field(header, /^(TOTAL|NET_?TOTAL|GRAND_?TOTAL|BILL_?TOTAL)$/);
  const subtotal = field(header, /^SUB_?TOTAL$/);
  const discount = field(header, /^DISC(OUNT)?$/);
  const date = header.fields.find((f) => f.type === 'D')?.name ?? null;
  const qty = field(line, /^(QTY|QUANTITY)$/);
  const amount = field(line, /^(AMOUNT|AMT|VALUE)$/);
  if (!tax || !total || !qty || !amount || !date) return null;
  const rate = taxRateOf(soul, `${header.id}.${tax.toLowerCase()}`);
  // The product a line sells: the entity its code points at, and that entity's name field.
  const productFk = line.foreignKeys.find((f) => f.references.entity !== header.id);
  const product = productFk ? byId.get(productFk.references.entity) : undefined;
  const productName = product ? field(product, /^(NAME|DESC(RIPTION)?|ITEM_?NAME)$/) : null;
  const products = product ? (await store.records(product.file)).filter((r) => !r.deleted) : [];
  const describe = (l: Values) => {
    if (!productFk || !productName) return '';
    const code = str(l[productFk.fields[0]!]);
    const p = products.find((r) => str(r.values[productFk.references.fields[0]!]) === code);
    return str(p?.values[productName]);
  };
  // The buyer: the customer the bill points at, by name; a walk-in has none.
  const custFk = header.foreignKeys.find((f) => f.fields.length === 1);
  const customer = custFk ? byId.get(custFk.references.entity) : undefined;
  const custName = customer ? field(customer, /^(NAME|CUST_?NAME|PARTY_?NAME)$/) : null;
  let buyerName = '';
  if (custFk && customer && custName) {
    const id = str(saved.record[custFk.fields[0]!]);
    const c = id
      ? (await store.records(customer.file)).find(
          (r) => !r.deleted && str(r.values[custFk.references.fields[0]!]) === id,
        )
      : undefined;
    buyerName = str(c?.values[custName]);
  }
  const money = (v: DbfValue | undefined) => new D(str(v) || '0').toFixed(2);
  const sub = subtotal
    ? money(saved.record[subtotal])
    : saved.lines.reduce((a, l) => a.plus(money(l[amount])), new D(0)).toFixed(2);
  const disc = discount ? money(saved.record[discount]) : '0.00';
  const taxValue = money(saved.record[tax]);
  const base = new D(sub).minus(disc);
  const d8 = str(saved.record[date]);
  return {
    billNo: str(saved.record[header.key[0] ?? '']) || '',
    date: /^\d{8}$/.test(d8) ? `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)}` : d8,
    buyer: { name: buyerName, ntn: null },
    lines: saved.lines.map((l) => ({
      code: productFk ? str(l[productFk.fields[0]!]) : '',
      description: describe(l),
      quantity: str(l[qty]),
      amount: money(l[amount]),
    })),
    subtotal: sub,
    discount: disc,
    tax: taxValue,
    total: money(saved.record[total]),
    taxRate:
      rate ??
      (base.isZero() ? '0' : new D(taxValue).div(base).times(100).toDecimalPlaces(2).toString()),
  };
}

/** Whether a Soul's app makes sales tax bills an FBR invoice can be made from (Prompt 87). */
export function fbrCapable(soul: Soul): boolean {
  const byId = new Map(soul.entities.map((e) => [e.id, e]));
  return soul.actions.some((a) => {
    const inserts = a.effects.filter((e) => e.kind === 'insert').map((e) => byId.get(e.entity)!);
    return inserts.some(
      (h) =>
        h &&
        field(h, /^(GST|S?_?TAX|SALES_?TAX)$/) !== null &&
        field(h, /^(TOTAL|NET_?TOTAL|GRAND_?TOTAL|BILL_?TOTAL)$/) !== null,
    );
  });
}

/** The business details the reborn app invoices with: the sample's, for the sample app only. */
export function businessFor(soul: Soul): BusinessDetails | null {
  return soul.app.name === SAMPLE_BUSINESS.name ? SAMPLE_BUSINESS : null;
}
