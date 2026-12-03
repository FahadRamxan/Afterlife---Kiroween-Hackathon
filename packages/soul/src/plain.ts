// Rules in the owner's words (Prompt 93). Without a model, the Archaeologist names a rule after its
// expression ("The bill gst is trunc((bill.subtotal - bill.discount) * 0.17, 2)."), which reads
// like code. This turns the shapes it finds into a plain sentence, in English and Urdu, with no
// model: "GST: 17% of the subtotal less the discount, rounded down to the paisa." A shape it does
// not know gives null, and the rule keeps its own sentence. The Urdu is null when a word in it has
// no Urdu in the glossary below, rather than a sentence half in English.
import { D, parseExpr, type Expr } from './dsl';
import type { Rule } from './ir';

type Gender = 'm' | 'f';
type Word = { en: string; ur: string | null; g: Gender; money?: boolean };
/** A piece of a sentence. `head` is the gender of its main noun, for the Urdu verb and "کا/کی". */
type Phrase = { en: string; ur: string | null; head: Gender; money?: boolean };

const FIELDS: Record<string, Word> = {
  qty: { en: 'quantity', ur: 'مقدار', g: 'f' },
  quantity: { en: 'quantity', ur: 'مقدار', g: 'f' },
  price: { en: 'price', ur: 'قیمت', g: 'f', money: true },
  rate: { en: 'rate', ur: 'ریٹ', g: 'm', money: true },
  amount: { en: 'amount', ur: 'رقم', g: 'f', money: true },
  amt: { en: 'amount', ur: 'رقم', g: 'f', money: true },
  subtotal: { en: 'subtotal', ur: 'ذیلی ٹوٹل', g: 'm', money: true },
  discount: { en: 'discount', ur: 'رعایت', g: 'f', money: true },
  gst: { en: 'GST', ur: 'جی ایس ٹی', g: 'm', money: true },
  tax: { en: 'tax', ur: 'ٹیکس', g: 'm', money: true },
  total: { en: 'total', ur: 'کل رقم', g: 'f', money: true },
  balance: { en: 'balance', ur: 'بقایا', g: 'm', money: true },
  fee: { en: 'fee', ur: 'فیس', g: 'f', money: true },
  late_fee: { en: 'late fee', ur: 'لیٹ فیس', g: 'f', money: true },
  paid: { en: 'amount paid', ur: 'ادا شدہ رقم', g: 'f', money: true },
  bill_date: { en: 'bill date', ur: 'بل کی تاریخ', g: 'f' },
  date: { en: 'date', ur: 'تاریخ', g: 'f' },
  expiry: { en: 'expiry date', ur: 'میعاد', g: 'f' },
  stock: { en: 'stock', ur: 'اسٹاک', g: 'm' },
};

const ENTITIES: Record<string, Word> = {
  bill: { en: 'bill', ur: 'بل', g: 'm' },
  bill_item: { en: 'bill line', ur: 'بل کی لائن', g: 'f' },
  medicine: { en: 'medicine', ur: 'دوا', g: 'f' },
  customer: { en: 'customer', ur: 'گاہک', g: 'm' },
};

const words = (name: string, table: Record<string, Word>): Word =>
  table[name] ?? { en: name.replace(/_/g, ' '), ur: null, g: 'm' };

const of = (g: Gender) => (g === 'f' ? 'کی' : 'کا');
const both = (en: string, ur: string | null, head: Gender, money?: boolean): Phrase => ({
  en,
  ur,
  head,
  money,
});
const urJoin = (...parts: (string | null)[]) =>
  parts.some((p) => p === null) ? null : parts.join(' ');

/** "5000" as "5,000"; "0.5" stays "0.5". */
function grouped(value: string): string {
  const [int, frac] = value.split('.');
  const g = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${g}.${frac}` : g;
}

/** The percent a factor between 0 and 1 stands for ("0.17" is "17"), or null. */
function percentOf(e: Expr): string | null {
  if (e.type !== 'num') return null;
  const v = new D(e.value);
  if (v.lte(0) || v.gte(1)) return null;
  const p = v.times(100);
  return p.decimalPlaces() > 2 ? null : p.toString();
}

type Ctx = { entity: string | null; param?: string };

function field(entity: string, name: string, ctx: Ctx): Phrase {
  const f = words(name, FIELDS);
  if (entity === ctx.entity) return both(`the ${f.en}`, f.ur, f.g, f.money);
  const e = words(entity, ENTITIES);
  return both(
    `the ${e.en}'s ${f.en}`,
    e.ur && f.ur ? `${e.ur} ${of(f.g)} ${f.ur}` : null,
    f.g,
    f.money,
  );
}

const COMPARE: Record<string, { en: string; ur: (l: string, r: string) => string }> = {
  '>': { en: 'over', ur: (l, r) => `${l} ${r} سے زیادہ ہو` },
  '>=': { en: 'at least', ur: (l, r) => `${l} کم از کم ${r} ہو` },
  '<': { en: 'under', ur: (l, r) => `${l} ${r} سے کم ہو` },
  '<=': { en: 'at most', ur: (l, r) => `${l} زیادہ سے زیادہ ${r} ہو` },
  '=': { en: 'equal to', ur: (l, r) => `${l} ${r} کے برابر ہو` },
  '!=': { en: 'not equal to', ur: (l, r) => `${l} ${r} کے برابر نہ ہو` },
};

function describe(e: Expr, ctx: Ctx, moneyHint = false): Phrase | null {
  switch (e.type) {
    case 'num': {
      const n = grouped(e.value);
      return moneyHint ? both(`Rs ${n}`, `${n} روپے`, 'm') : both(n, n, 'm');
    }
    case 'ref': {
      if (e.path.length === 1 && e.path[0] === 'today')
        return both("today's date", 'آج کی تاریخ', 'f');
      if (e.path.length === 2 && e.path[0] !== ctx.param) return field(e.path[0]!, e.path[1]!, ctx);
      return null;
    }
    case 'binary': {
      if (e.op === '*') {
        const pl = percentOf(e.left);
        const pr = percentOf(e.right);
        if (pl !== null || pr !== null) {
          const other = describe(pl !== null ? e.right : e.left, ctx);
          if (!other) return null;
          const compound = (pl !== null ? e.right : e.left).type === 'binary';
          const p = pl ?? pr!;
          return both(
            `${p}% of ${other.en}`,
            other.ur === null ? null : `${compound ? `(${other.ur})` : other.ur} کا ${p}%`,
            'm',
            other.money,
          );
        }
      }
      if (e.op in COMPARE) {
        const l = describe(e.left, ctx);
        const r = l ? describe(e.right, ctx, l.money) : null;
        if (!l || !r) return null;
        const c = COMPARE[e.op]!;
        return both(`${l.en} is ${c.en} ${r.en}`, l.ur && r.ur ? c.ur(l.ur, r.ur) : null, l.head);
      }
      const l = describe(e.left, ctx);
      const r = describe(e.right, ctx);
      if (!l || !r) return null;
      const OPS: Partial<Record<string, [string, string]>> = {
        '+': ['plus', 'جمع'],
        '-': ['less', 'منفی'],
        '*': ['times', 'ضرب'],
        '/': ['divided by', 'تقسیم'],
        and: ['and', 'اور'],
        or: ['or', 'یا'],
      };
      const op = OPS[e.op];
      if (!op) return null;
      return both(
        `${l.en} ${op[0]} ${r.en}`,
        urJoin(l.ur, op[1], r.ur),
        l.head,
        l.money || r.money,
      );
    }
    case 'call': {
      const [x, places] = e.args;
      if ((e.fn === 'trunc' || e.fn === 'round') && x) {
        const inner = describe(x, ctx);
        if (!inner) return null;
        const p = places?.type === 'num' ? places.value : places ? null : '0';
        if (p === '2')
          return e.fn === 'trunc'
            ? both(
                `${inner.en}, rounded down to the paisa`,
                inner.ur && `${inner.ur}، پیسے تک کاٹ کر`,
                inner.head,
                inner.money,
              )
            : both(
                `${inner.en}, rounded to the paisa`,
                inner.ur && `${inner.ur}، پیسے تک گول کر کے`,
                inner.head,
                inner.money,
              );
        if (p === '0')
          return e.fn === 'trunc'
            ? both(
                `${inner.en}, rounded down to a whole number`,
                inner.ur && `${inner.ur}، پورے عدد تک کاٹ کر`,
                inner.head,
                inner.money,
              )
            : both(
                `${inner.en}, rounded to a whole number`,
                inner.ur && `${inner.ur}، پورے عدد تک گول کر کے`,
                inner.head,
                inner.money,
              );
        return null;
      }
      if (e.fn === 'sum' && e.args.length === 2 && e.args[1]!.type === 'lambda') {
        const lambda = e.args[1]!;
        const body = lambda.body;
        if (body.type !== 'ref' || body.path.length !== 2 || body.path[0] !== lambda.param)
          return null;
        const f = words(body.path[1]!, FIELDS);
        return both(
          `the sum of every line's ${f.en}`,
          f.ur ? `تمام لائنوں ${of(f.g)} ${f.ur} کا مجموعہ` : null,
          'm',
          f.money,
        );
      }
      return null;
    }
    case 'if': {
      const cond = describe(e.cond, ctx);
      const then = describe(e.then, ctx);
      const none = e.else.type === 'num' && new D(e.else.value).isZero();
      const otherwise = none ? both('none', 'کچھ نہیں', 'm') : describe(e.else, ctx);
      if (!cond || !then || !otherwise) return null;
      return both(
        `${then.en}, when ${cond.en}; otherwise ${otherwise.en}`,
        cond.ur && then.ur && otherwise.ur
          ? `جب ${cond.ur} تو ${then.ur}؛ ورنہ ${otherwise.ur}`
          : null,
        then.head,
        then.money,
      );
    }
    default:
      return null;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Urdu verb endings by the gender of the main noun. */
const goes = (g: Gender) => (g === 'f' ? 'جاتی' : 'جاتا');
const can = (g: Gender) => (g === 'f' ? 'سکتی' : 'سکتا');

export type PlainRule = { en: string; ur: string | null };

/**
 * The rule in the owner's words, made from its expression with no model, or null for a shape this
 * does not know (the rule then keeps its own sentence).
 */
export function plainRule(rule: Pick<Rule, 'kind' | 'target' | 'expression'>): PlainRule | null {
  let e: Expr;
  try {
    e = parseExpr(rule.expression);
  } catch {
    return null;
  }
  const [entity, name] = rule.target?.split('.') ?? [];
  if (rule.kind === 'compute' && entity && name) {
    const d = describe(e, { entity });
    if (!d) return null;
    const t = words(name, FIELDS);
    return { en: `${cap(t.en)}: ${d.en}.`, ur: t.ur && d.ur ? `${t.ur}: ${d.ur}۔` : null };
  }
  if (rule.kind === 'effect' && entity && name) {
    const self = (x: Expr) =>
      x.type === 'ref' && x.path.length === 2 && x.path[0] === entity && x.path[1] === name;
    if (e.type === 'binary' && (e.op === '-' || e.op === '+') && self(e.left)) {
      const target = field(entity, name, { entity: null });
      const by = describe(e.right, { entity: null });
      if (!by) return null;
      const down = e.op === '-';
      return {
        en: `${cap(target.en)} goes ${down ? 'down' : 'up'} by ${by.en}.`,
        ur:
          target.ur && by.ur
            ? `${target.ur} ${by.ur} جتنی ${down ? 'کم' : 'زیادہ'} ہو ${goes(target.head)} ہے۔`
            : null,
      };
    }
    return null;
  }
  if (rule.kind === 'validate' && e.type === 'binary' && e.op in COMPARE) {
    const l = describe(e.left, { entity: null });
    const r = l ? describe(e.right, { entity: null }, l.money) : null;
    if (!l || !r) return null;
    const ur = l.ur && r.ur;
    switch (e.op) {
      case '<=':
        return {
          en: `${cap(l.en)} can be at most ${r.en}; more is refused.`,
          ur: ur
            ? `${l.ur} زیادہ سے زیادہ ${r.ur} جتنی ہو ${can(l.head)} ہے؛ اس سے زیادہ رد ہو ${goes(l.head)} ہے۔`
            : null,
        };
      case '>=':
        return {
          en: `${cap(l.en)} must be at least ${r.en}; less is refused.`,
          ur: ur ? `${l.ur} کم از کم ${r.ur} ہونی چاہیے؛ اس سے کم رد ہو ${goes(l.head)} ہے۔` : null,
        };
      case '>':
        return {
          en: `${cap(l.en)} must be over ${r.en}; otherwise it is refused.`,
          ur: ur ? `${l.ur} ${r.ur} سے زیادہ ہونی چاہیے؛ ورنہ رد ہو ${goes(l.head)} ہے۔` : null,
        };
      case '<':
        return {
          en: `${cap(l.en)} must be under ${r.en}; otherwise it is refused.`,
          ur: ur ? `${l.ur} ${r.ur} سے کم ہونی چاہیے؛ ورنہ رد ہو ${goes(l.head)} ہے۔` : null,
        };
      default:
        return null;
    }
  }
  return null;
}

/** A sentence that only repeats the rule's code, or uses the data files' short names. */
const READS_LIKE_CODE = /\b(qty|amt|trunc|round)\b|[*<>=]|\bif\b.*\bthen\b/;

/**
 * What to show for a rule: its own sentence when a person or the model wrote it, else the plain
 * sentence made from its expression. The Urdu is the rule's own, else the plain one, else empty.
 */
export function ownerWords(rule: Pick<Rule, 'kind' | 'target' | 'expression' | 'en' | 'ur'>): {
  en: string;
  ur: string;
  plain: boolean;
} {
  const plain = plainRule(rule);
  const codeLike = rule.en.includes(rule.expression) || READS_LIKE_CODE.test(rule.en);
  const en = plain && codeLike ? plain.en : rule.en;
  const ur = rule.ur.trim() || (plain && codeLike ? (plain.ur ?? '') : '');
  return { en, ur, plain: en !== rule.en || ur !== rule.ur };
}
