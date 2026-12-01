import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('has safe local defaults', () => {
    expect(parseEnv({})).toEqual({
      PORT: 4000,
      HOST: '0.0.0.0',
      WEB_ORIGINS: ['http://localhost:3000'],
      LOG_LEVEL: 'info',
      // Off unless asked: trusting X-Forwarded-For without a proxy lets anyone pick their address.
      TRUST_PROXY: false,
      SEANCE_STORAGE_MB: 200,
      RATE_LIMIT_PER_MINUTE: 300,
      RATE_LIMIT_CREATE_PER_MINUTE: 20,
      LLM_TOKEN_BUDGET: 200_000,
      // The demo's kill switch is off unless asked (Prompt 84): live raises are allowed.
      LIVE_RAISES: true,
      // Ghost Twin's switch-over rule: 7 days, 200 matched, 0 open mismatches.
      TWIN_READY_DAYS: 7,
      TWIN_READY_MATCHED: 200,
      TWIN_READY_MISMATCHES: 0,
      // No speech service unless asked (Prompt 80): typed requests still work.
      SPEECH_PROVIDER: 'none',
    });
  });
  it('takes Amazon Transcribe as the speech service, and refuses another', () => {
    expect(
      parseEnv({ SPEECH_PROVIDER: 'Transcribe', TRANSCRIBE_BUCKET: 'shop-voice' }),
    ).toMatchObject({ SPEECH_PROVIDER: 'transcribe', TRANSCRIBE_BUCKET: 'shop-voice' });
    expect(() => parseEnv({ SPEECH_PROVIDER: 'whisper' })).toThrow('SPEECH_PROVIDER');
  });
  it('refuses a switch-over rule that could never be met or is nonsense', () => {
    expect(() => parseEnv({ TWIN_READY_DAYS: '0' })).toThrow();
    expect(() => parseEnv({ TWIN_READY_MISMATCHES: '-1' })).toThrow();
    expect(parseEnv({ TWIN_READY_MATCHED: '50' }).TWIN_READY_MATCHED).toBe(50);
  });

  it('reads a comma-separated list of allowed web origins', () => {
    expect(
      parseEnv({ WEB_ORIGINS: 'https://afterlife.vercel.app, http://localhost:3000' }).WEB_ORIGINS,
    ).toEqual(['https://afterlife.vercel.app', 'http://localhost:3000']);
  });

  it('rejects a bad port, a bad origin and an unknown log level', () => {
    expect(() => parseEnv({ PORT: 'eighty' })).toThrow(/PORT/);
    expect(() => parseEnv({ PORT: '70000' })).toThrow(/PORT/);
    expect(() => parseEnv({ WEB_ORIGINS: 'not a url' })).toThrow(/WEB_ORIGINS/);
    expect(() => parseEnv({ LOG_LEVEL: 'loud' })).toThrow(/LOG_LEVEL/);
  });

  it('reads a Postgres DATABASE_URL, and refuses anything else', () => {
    const url = 'postgres://u:p@ep-x.neon.tech/afterlife?sslmode=require';
    expect(parseEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
    expect(parseEnv({ DATABASE_URL: 'postgresql://localhost/a' }).DATABASE_URL).toBe(
      'postgresql://localhost/a',
    );
    expect(() => parseEnv({ DATABASE_URL: 'mysql://localhost/a' })).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'nonsense' })).toThrow(/DATABASE_URL/);
    // An empty value (a blank line in .env) means "no database", not an error.
    expect(parseEnv({ DATABASE_URL: '' }).DATABASE_URL).toBeUndefined();
  });

  it('never puts the database password in its error message', () => {
    expect(() => parseEnv({ DATABASE_URL: 'mysql://u:hunter2@h/a' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
    );
  });

  it('property: every valid port string parses to the same number', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 65535 }), (p) => {
        expect(parseEnv({ PORT: String(p) }).PORT).toBe(p);
      }),
    );
  });
});
