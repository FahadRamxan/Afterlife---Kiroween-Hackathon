// Prompt 96: the API's logger never prints a token, a key or a cookie.
import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { loggerOptions } from './logger';

function capture() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      lines.push(String(chunk));
      done();
    },
  });
  return { log: pino(loggerOptions('info'), stream), lines };
}

describe('loggerOptions', () => {
  it('blanks the authorization and cookie headers of a request', () => {
    const { log, lines } = capture();
    log.info(
      {
        req: {
          method: 'POST',
          headers: { authorization: 'Bearer tw_secret-token', cookie: 'a=b' },
        },
      },
      'twin event',
    );
    expect(lines.join('')).not.toContain('tw_secret-token');
    expect(lines.join('')).not.toContain('a=b');
    expect(lines.join('')).toContain('[redacted]');
  });

  it('blanks tokens, keys and passwords in any logged object', () => {
    const { log, lines } = capture();
    log.warn({ fbr: { token: 'fbr-tok' }, env: { CERT_SIGNING_KEY: 'ab'.repeat(32) } }, 'start');
    log.error({ err: { password: 'hunter2', secretKey: 'k' } }, 'oops');
    const out = lines.join('');
    for (const secret of ['fbr-tok', 'ab'.repeat(32), 'hunter2']) expect(out).not.toContain(secret);
  });
});
