// Prompt 84: the demo's kill switch. With LIVE_RAISES=off the API raises only recorded runs: a
// live raise and an upload are refused with why, and /health says so. A recorded run is raised as
// before, so the judges' demo keeps working however busy the site gets.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from './app';
import { parseEnv } from './env';
import { LIVE_PAUSED_MESSAGE } from './projects';

vi.setConfig({ testTimeout: 20_000 });

const apps: ReturnType<typeof buildApp>[] = [];
function app(liveRaises?: string) {
  const a = buildApp(
    parseEnv({
      WEB_ORIGINS: 'https://afterlife.example',
      ...(liveRaises === undefined ? {} : { LIVE_RAISES: liveRaises }),
    }),
    { logger: false },
    {},
    {},
  );
  apps.push(a);
  return a;
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

const raise = (a: ReturnType<typeof app>, body: object) =>
  a.inject({ method: 'POST', url: '/api/projects', payload: body });

describe('LIVE_RAISES', () => {
  it('is on unless it is set to off, and refuses anything else', () => {
    expect(parseEnv({}).LIVE_RAISES).toBe(true);
    expect(parseEnv({ LIVE_RAISES: 'on' }).LIVE_RAISES).toBe(true);
    expect(parseEnv({ LIVE_RAISES: ' OFF ' }).LIVE_RAISES).toBe(false);
    expect(() => parseEnv({ LIVE_RAISES: 'maybe' })).toThrow(/LIVE_RAISES/);
  });

  it('off: a live raise is refused with why, and a recorded run is raised as before', async () => {
    const a = app('off');
    const live = await raise(a, { source: 'graveyard', app: 'shifa' });
    expect(live.statusCode).toBe(503);
    expect(live.json()).toEqual({ error: 'LIVE_PAUSED', message: LIVE_PAUSED_MESSAGE });
    expect((await raise(a, { source: 'graveyard', app: 'shifa', mode: 'live' })).statusCode).toBe(
      503,
    );
    const recorded = await raise(a, { source: 'graveyard', app: 'shifa', mode: 'recorded' });
    expect(recorded.statusCode).toBe(201);
    expect(recorded.json()).toMatchObject({ sourceApp: 'shifa', mode: 'recorded' });
  });

  it('off: an upload is refused before anything is read, and /health says live raises are off', async () => {
    const a = app('off');
    const up = await a.inject({ method: 'POST', url: '/api/uploads', payload: {} });
    expect(up.statusCode).toBe(503);
    expect(up.json()).toMatchObject({ error: 'LIVE_PAUSED' });
    const health = await a.inject({ method: 'GET', url: '/health' });
    expect(health.json()).toMatchObject({ status: 'ok', liveRaises: false });
  });

  it('on (the default): live raises work and /health says so', async () => {
    const a = app();
    expect((await raise(a, { source: 'graveyard', app: 'shifa' })).statusCode).toBe(201);
    expect((await a.inject({ method: 'GET', url: '/health' })).json()).toMatchObject({
      liveRaises: true,
    });
  });
});
