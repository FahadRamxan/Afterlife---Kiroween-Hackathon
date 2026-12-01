// @spec blind-test#5 Uploads and the holdout.
// @spec blind-test#5.3 The holdout is raised as an upload (Prompt 82), its run kept next to it.
import { describe, expect, it } from 'vitest';
import { recordArgs } from './record';

describe('recordArgs', () => {
  it('names Graveyard apps, or one upload with where its run goes', () => {
    expect(recordArgs([])).toEqual({ apps: [] });
    expect(recordArgs(['shifa', 'iqra'])).toEqual({ apps: ['shifa', 'iqra'] });
    expect(
      recordArgs([
        '--upload',
        'samples/holdout/kanta/kanta.zip',
        '--out',
        'samples/holdout/kanta/recorded.json',
        '--dos-time',
        '1999-10-19 09:00:00',
      ]),
    ).toEqual({
      upload: 'samples/holdout/kanta/kanta.zip',
      out: 'samples/holdout/kanta/recorded.json',
      dosTime: '1999-10-19 09:00:00',
    });
  });
  it('refuses an upload without --out, and a clock that is not one', () => {
    expect(() => recordArgs(['--upload', 'a.zip'])).toThrow(/--out/);
    expect(() => recordArgs(['--upload', 'a.zip', '--out', 'x', '--dos-time', '1999'])).toThrow(
      /--dos-time/,
    );
  });
});
