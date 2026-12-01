// @spec archaeologist-completion#1.1 The macro language and its round-trip property.
import { parseKeys } from '@afterlife/emulator';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MacroError, expandMacro, isMacro, macroFields, typedAs } from './macro';

const BILL = '{@CUST_ID}{Enter}{lines}{#CODE}{Enter}{#QTY}{Enter}{/lines}{Enter}{F2}';

describe('expandMacro', () => {
  it("gives Shifa's own keys for a bill (samples/graveyard/shifa/scenarios/bill-small.keys)", () => {
    expect(
      expandMacro(BILL, {
        values: { CUST_ID: '' },
        lines: [
          { CODE: 'PAN500', QTY: '4' },
          { CODE: 'BRU400', QTY: '2' },
        ],
      }),
    ).toBe('{Enter}PAN500{Enter}4{Enter}BRU400{Enter}2{Enter}{Enter}{F2}');
    expect(
      expandMacro('A{@NAME}{Enter}{@PHONE}{Enter}', { values: { NAME: 'ALI', PHONE: '051' } }),
    ).toBe('A' + 'ALI{Enter}051{Enter}');
  });

  it('types a brace in a value as a brace, so the keys always parse (invariant)', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[ -~]{0,8}$/),
        fc.array(
          fc.record({
            CODE: fc.stringMatching(/^[ -~]{0,6}$/),
            QTY: fc.nat({ max: 999 }).map(String),
          }),
          {
            maxLength: 4,
          },
        ),
        (cust, lines) => {
          const keys = expandMacro(BILL, { values: { CUST_ID: cust }, lines });
          const text = parseKeys(keys)
            .filter((s) => s.kind === 'text')
            .map((s) => (s.kind === 'text' ? s.text : ''))
            .join('');
          expect(text).toBe(cust + lines.map((l) => l.CODE + l.QTY).join(''));
        },
      ),
    );
  });
});

describe('macroFields and isMacro', () => {
  it('lists the fields asked for, and refuses a macro that is not well formed', () => {
    expect(macroFields(BILL)).toEqual({ record: ['CUST_ID'], line: ['CODE', 'QTY'] });
    expect(isMacro(BILL)).toBe(true);
    expect(isMacro('{Enter}{F2}')).toBe(false);
    for (const bad of ['{#CODE}', '{lines}{#CODE}', '{/lines}', '{lines}{lines}{/lines}{/lines}'])
      expect(() => macroFields(bad), bad).toThrow(MacroError);
  });
});

// Review of Prompt 82: Iqra's fee month is typed 032001 and stored 200103. The macro says how it
// is typed, so a stored value fills it in the way the old app takes it.
describe('a field typed in another form than it is stored', () => {
  const PAY = '{@STU_ID}{Enter}{@FEE_MONTH:MMYYYY}{Enter}{F2}';

  it('fills in a stored month or day the way the owner types it', () => {
    expect(expandMacro(PAY, { values: { STU_ID: 'S0001', FEE_MONTH: '200103' } })).toBe(
      'S0001{Enter}032001{Enter}{F2}',
    );
    expect(typedAs('MM/YYYY', '200103')).toBe('03/2001');
    expect(typedAs('DD/MM/YYYY', '19980715')).toBe('15/07/1998');
    expect(typedAs('DD-MM-YYYY', '19980715')).toBe('15-07-1998');
    expect(
      expandMacro('{lines}{#EXPIRY:DD/MM/YYYY}{Enter}{/lines}', {
        lines: [{ EXPIRY: '20030501' }],
      }),
    ).toBe('01/05/2003{Enter}');
  });

  it('leaves a value that is not in the stored form as it is (already typed, or blank)', () => {
    expect(typedAs('MMYYYY', '032001')).toBe('032001');
    expect(typedAs('MMYYYY', '')).toBe('');
    expect(typedAs('DD/MM/YYYY', '15/07/1998')).toBe('15/07/1998');
    expect(typedAs(undefined, '200103')).toBe('200103');
  });

  it('asks for the field by its name, and is still a macro', () => {
    expect(macroFields(PAY)).toEqual({ record: ['STU_ID', 'FEE_MONTH'], line: [] });
    expect(isMacro(PAY)).toBe(true);
    // A format it does not know is not a field: the braces stay plain keys and nothing is asked.
    expect(macroFields('{@FEE_MONTH:YYMM}')).toEqual({ record: [], line: [] });
  });
});
