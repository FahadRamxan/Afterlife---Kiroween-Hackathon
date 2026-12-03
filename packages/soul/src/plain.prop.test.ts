// Prompt 93: for any rule the language can write, the plain sentence never fails and never reads
// like code.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { printExpr, type Expr } from './dsl';
import { exprArbitrary } from './dsl-arbitrary';
import { ownerWords, plainRule } from './plain';

const KINDS = ['compute', 'validate', 'effect', 'counter'] as const;
const target = fc.constantFrom(
  'bill.total',
  'bill.gst',
  'bill_item.amount',
  'medicine.qty',
  'slip.net',
);
/** Code that must never be left in a sentence meant for the owner. */
const CODE_WORDS = ['trunc', 'round', 'sum', 'if', 'then', 'else'];
const CODE = new RegExp(`=>|[*/<>=]|\\b(${CODE_WORDS.join('|')})\\b`);

/** Every name in an expression: a field the generator happens to call "sum" is not code. */
function names(e: Expr): string[] {
  switch (e.type) {
    case 'ref':
      return e.path;
    case 'unary':
      return names(e.arg);
    case 'binary':
      return [...names(e.left), ...names(e.right)];
    case 'if':
      return [...names(e.cond), ...names(e.then), ...names(e.else)];
    case 'call':
      return e.args.flatMap(names);
    case 'lambda':
      return [e.param, ...names(e.body)];
    default:
      return [];
  }
}

describe('plainRule, on any expression', () => {
  it('never throws; a sentence it gives is plain, ends with a full stop, and has no code', () => {
    fc.assert(
      fc.property(exprArbitrary, fc.constantFrom(...KINDS), target, (e, kind, t) => {
        fc.pre(!names(e).some((n) => CODE_WORDS.includes(n)));
        const p = plainRule({ kind, target: t, expression: printExpr(e) });
        if (!p) return;
        expect(p.en.trim().length).toBeGreaterThan(3);
        expect(p.en.endsWith('.')).toBe(true);
        expect(p.en).not.toMatch(CODE);
        if (p.ur !== null) {
          expect(p.ur.endsWith('۔')).toBe(true);
          expect(p.ur).not.toMatch(CODE);
        }
      }),
    );
  });

  it('ownerWords always gives a sentence, its own or a plain one', () => {
    fc.assert(
      fc.property(exprArbitrary, fc.constantFrom(...KINDS), target, (e, kind, t) => {
        const expression = printExpr(e);
        const en = `The ${t.replace('.', ' ')} is ${expression}.`;
        const w = ownerWords({ kind, target: t, expression, en, ur: '' });
        expect(w.en.length).toBeGreaterThan(0);
        // Either a plain sentence replaced the code, or there was no plain one to give.
        if (w.en === en) expect(plainRule({ kind, target: t, expression })).toBeNull();
      }),
    );
  });
});
