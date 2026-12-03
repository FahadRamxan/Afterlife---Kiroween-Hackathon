// Prompt 93: the rules the Archaeologist learns from Shifa, in the owner's words.
import { describe, expect, it } from 'vitest';
import { ownerWords, plainRule } from './plain';

/** The rules of the recorded run of Shifa (apps/worker/recorded/shifa.json), as learned. */
const SHIFA = {
  billDate: { kind: 'compute', target: 'bill.bill_date', expression: 'today' },
  price: { kind: 'compute', target: 'bill_item.price', expression: 'medicine.price' },
  stock: { kind: 'effect', target: 'medicine.qty', expression: 'medicine.qty - bill_item.qty' },
  amount: {
    kind: 'compute',
    target: 'bill_item.amount',
    expression: 'bill_item.qty * bill_item.price',
  },
  subtotal: { kind: 'compute', target: 'bill.subtotal', expression: 'sum(items, x => x.amount)' },
  discount: {
    kind: 'compute',
    target: 'bill.discount',
    expression: 'if bill.subtotal > 5000 then trunc(bill.subtotal * 0.1, 2) else 0',
  },
  gst: {
    kind: 'compute',
    target: 'bill.gst',
    expression: 'trunc((bill.subtotal - bill.discount) * 0.17, 2)',
  },
  total: {
    kind: 'compute',
    target: 'bill.total',
    expression: 'bill.subtotal - bill.discount + bill.gst',
  },
  refusal: { kind: 'validate', expression: 'bill_item.qty <= medicine.qty' },
} as const;

describe('plainRule, on the rules learned from Shifa', () => {
  it('GST: a percent of a difference, cut to the paisa', () => {
    expect(plainRule(SHIFA.gst)).toEqual({
      en: 'GST: 17% of the subtotal less the discount, rounded down to the paisa.',
      ur: 'جی ایس ٹی: (ذیلی ٹوٹل منفی رعایت) کا 17%، پیسے تک کاٹ کر۔',
    });
  });

  it('the discount: a threshold in rupees, and none below it', () => {
    expect(plainRule(SHIFA.discount)).toEqual({
      en: 'Discount: 10% of the subtotal, rounded down to the paisa, when the subtotal is over Rs 5,000; otherwise none.',
      ur: 'رعایت: جب ذیلی ٹوٹل 5,000 روپے سے زیادہ ہو تو ذیلی ٹوٹل کا 10%، پیسے تک کاٹ کر؛ ورنہ کچھ نہیں۔',
    });
  });

  it('the total, the amount, the subtotal, the price and the date', () => {
    expect(plainRule(SHIFA.total)?.en).toBe('Total: the subtotal less the discount plus the GST.');
    expect(plainRule(SHIFA.total)?.ur).toBe('کل رقم: ذیلی ٹوٹل منفی رعایت جمع جی ایس ٹی۔');
    expect(plainRule(SHIFA.amount)?.en).toBe('Amount: the quantity times the price.');
    expect(plainRule(SHIFA.amount)?.ur).toBe('رقم: مقدار ضرب قیمت۔');
    expect(plainRule(SHIFA.subtotal)?.en).toBe("Subtotal: the sum of every line's amount.");
    expect(plainRule(SHIFA.subtotal)?.ur).toBe('ذیلی ٹوٹل: تمام لائنوں کی رقم کا مجموعہ۔');
    expect(plainRule(SHIFA.price)?.en).toBe("Price: the medicine's price.");
    expect(plainRule(SHIFA.price)?.ur).toBe('قیمت: دوا کی قیمت۔');
    expect(plainRule(SHIFA.billDate)?.en).toBe("Bill date: today's date.");
  });

  it('the stock goes down by what a line sells', () => {
    expect(plainRule(SHIFA.stock)).toEqual({
      en: "The medicine's quantity goes down by the bill line's quantity.",
      ur: 'دوا کی مقدار بل کی لائن کی مقدار جتنی کم ہو جاتی ہے۔',
    });
  });

  it('the refusal: a line cannot sell more than the stock', () => {
    expect(plainRule(SHIFA.refusal)).toEqual({
      en: "The bill line's quantity can be at most the medicine's quantity; more is refused.",
      ur: 'بل کی لائن کی مقدار زیادہ سے زیادہ دوا کی مقدار جتنی ہو سکتی ہے؛ اس سے زیادہ رد ہو جاتی ہے۔',
    });
  });

  it('gives no Urdu when a word has none, rather than half English', () => {
    const r = plainRule({
      kind: 'compute',
      target: 'slip.net',
      expression: 'slip.gross - slip.tare',
    });
    expect(r?.en).toBe('Net: the gross less the tare.');
    expect(r?.ur).toBeNull();
  });

  it('gives null for a shape it does not know, and for an expression that does not parse', () => {
    expect(
      plainRule({ kind: 'compute', target: 'bill.total', expression: 'max(bill.a, 2)' }),
    ).toBeNull();
    expect(plainRule({ kind: 'compute', target: 'bill.total', expression: '((' })).toBeNull();
    expect(
      plainRule({ kind: 'counter', target: 'bill.bill_no', expression: 'next(bill_no)' }),
    ).toBeNull();
  });
});

describe('ownerWords', () => {
  it("replaces a sentence that only repeats the rule's code, and fills the missing Urdu", () => {
    const w = ownerWords({
      ...SHIFA.gst,
      en: 'The bill gst is trunc((bill.subtotal - bill.discount) * 0.17, 2).',
      ur: '',
    });
    expect(w.en).toBe('GST: 17% of the subtotal less the discount, rounded down to the paisa.');
    expect(w.ur).toBe('جی ایس ٹی: (ذیلی ٹوٹل منفی رعایت) کا 17%، پیسے تک کاٹ کر۔');
    expect(w.plain).toBe(true);
  });

  it('keeps a sentence a person or the model wrote, and its Urdu', () => {
    const own = {
      ...SHIFA.gst,
      en: 'GST is 17% of the bill after discount, truncated (not rounded) to the paisa.',
      ur: 'رعایت کے بعد بل پر 17% جی ایس ٹی لگتا ہے۔',
    };
    expect(ownerWords(own)).toEqual({ en: own.en, ur: own.ur, plain: false });
  });

  it('replaces a sentence in the data files\' short names ("qty")', () => {
    const w = ownerWords({
      ...SHIFA.refusal,
      en: 'A bill item qty larger than the medicine qty is refused when it is typed.',
      ur: '',
    });
    expect(w.en).toBe(
      "The bill line's quantity can be at most the medicine's quantity; more is refused.",
    );
  });
});
