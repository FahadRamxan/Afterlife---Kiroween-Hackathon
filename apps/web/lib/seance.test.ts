import { printKeys } from '@afterlife/emulator';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { actionTimes, keyFromEvent, thumbnailSize, uploadSeance } from './seance';

describe('actionTimes (Prompt 50)', () => {
  it('counts from the voice note when there is one, else from the séance', () => {
    expect(actionTimes([1500.4, 3000, 9000], 1000, 0)).toEqual([500, 2000, 8000]);
    expect(actionTimes([1500, 3000], null, 1000)).toEqual([500, 2000]);
    // A key before the microphone started is at its start.
    expect(actionTimes([500, 2500], 1000, 0)).toEqual([0, 1500]);
  });
  it('whole, never negative, and in the order pressed (invariant)', () => {
    fc.assert(
      fc.property(
        fc
          .array(fc.double({ min: 0, max: 1e7, noNaN: true }), { maxLength: 30 })
          .map((a) => a.sort((x, y) => x - y)),
        fc.option(fc.double({ min: 0, max: 1e7, noNaN: true }), { nil: null }),
        (keys, voice) => {
          const t = actionTimes(keys, voice, 0);
          for (let i = 0; i < t.length; i++) {
            expect(Number.isInteger(t[i])).toBe(true);
            expect(t[i]).toBeGreaterThanOrEqual(0);
            if (i) expect(t[i]).toBeGreaterThanOrEqual(t[i - 1]!);
          }
        },
      ),
    );
  });
});

const ev = (
  key: string,
  mods: Partial<{ ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }> = {},
) => ({
  key,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('keyFromEvent (a key pressed on the DOS screen)', () => {
  it.each([
    ['Enter', '{Enter}'],
    ['Escape', '{Esc}'],
    ['Tab', '{Tab}'],
    ['Backspace', '{Backspace}'],
    ['Delete', '{Del}'],
    ['Insert', '{Ins}'],
    ['Home', '{Home}'],
    ['End', '{End}'],
    ['PageUp', '{PgUp}'],
    ['PageDown', '{PgDn}'],
    ['ArrowUp', '{Up}'],
    ['ArrowDown', '{Down}'],
    ['ArrowLeft', '{Left}'],
    ['ArrowRight', '{Right}'],
    ['F1', '{F1}'],
    ['F12', '{F12}'],
    ['2', '2'],
    ['a', 'a'],
    ['P', 'P'],
    [' ', ' '],
    ['{', '{{}'],
  ])('%j is %s', (key, seq) => {
    expect(printKeys([keyFromEvent(ev(key))!])).toBe(seq);
  });

  it('Ctrl and Alt combinations', () => {
    expect(printKeys([keyFromEvent(ev('x', { altKey: true }))!])).toBe('{Alt+X}');
    expect(printKeys([keyFromEvent(ev('C', { ctrlKey: true, shiftKey: true }))!])).toBe(
      '{Ctrl+Shift+C}',
    );
    expect(printKeys([keyFromEvent(ev('F3', { shiftKey: true }))!])).toBe('{Shift+F3}');
  });

  it('ignores keys DOS cannot get: modifiers alone, the system key, non-ASCII', () => {
    for (const k of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Unidentified', 'é', 'ش'])
      expect(keyFromEvent(ev(k)), k).toBeNull();
    expect(keyFromEvent(ev('r', { metaKey: true }))).toBeNull();
  });

  it('every printable ASCII key is typed as itself', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0x20, max: 0x7e }), (c) => {
        const ch = String.fromCharCode(c);
        expect(keyFromEvent(ev(ch))).toEqual({ kind: 'text', text: ch });
      }),
    );
  });
});

describe('thumbnailSize', () => {
  it('keeps the 8:5 shape of a 640x400 or 720x400 screen', () => {
    expect(thumbnailSize(640, 400, 160)).toEqual({ width: 160, height: 100 });
    expect(thumbnailSize(720, 400, 160)).toEqual({ width: 160, height: 89 });
  });
});

// @spec blind-test#5.1 Séances on uploaded apps (Prompt 82).
describe('uploadSeance', () => {
  it('boots the upload from the API, under a séance id made from its file name', () => {
    expect(
      uploadSeance('http://localhost:4000/', {
        id: '0192f5a0-0000-7000-8000-000000000001',
        sourceApp: 'Kanta v1.2.zip',
      }),
    ).toEqual({
      bundle: 'http://localhost:4000/api/uploads/0192f5a0-0000-7000-8000-000000000001/bundle',
      seanceId: 'kanta-v1-2',
    });
  });
  it('property: the séance id is always one the API takes', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (name) => {
        const { seanceId } = uploadSeance('http://x', { id: 'p', sourceApp: name });
        expect(seanceId).toMatch(/^[a-z0-9][a-z0-9-]{0,63}$/);
      }),
    );
  });
});
