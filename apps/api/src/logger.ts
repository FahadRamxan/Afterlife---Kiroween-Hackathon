// The API's logger options (Prompt 96): a token, a key or a cookie never lands in a log.
import type { LoggerOptions } from 'pino';

/** Paths pino blanks out of every log line. */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-twin-token"]',
  '*.token',
  '*.secret',
  '*.password',
  '*.secretKey',
  '*.CERT_SIGNING_KEY',
  '*.ANTHROPIC_API_KEY',
  '*.FBR_DI_TOKEN',
];

export const loggerOptions = (level: string): LoggerOptions => ({
  level,
  redact: { paths: REDACT_PATHS, censor: '[redacted]' },
});
