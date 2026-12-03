// Ghost Twin capture (Prompt 76): watches the shop's data folder (the DOS app's C:\ in DOSBox, or
// the emulator's drive in the demo) and turns each change to its DBF files into a twin event: the
// diff, in the data files' own format, and when it happened. Polling, not file-system events: a
// DOS program writes a DBF in several steps, and on some Windows folders watch events do not come.
// A file caught half written cannot be read; it is read again on the next look.
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  diffSnapshots,
  isEmptyDiff,
  snapshot,
  type Snapshot,
  type SnapshotDiff,
} from '@afterlife/dbf';

export type TwinEvent = {
  /** 1, 2, 3, ... from the start of this capture. */
  seq: number;
  occurredAt: string;
  /** The DBF files that changed. */
  files: string[];
  diff: SnapshotDiff;
  /** Made at a restart, from the changes made while afterlife-twin was off (Prompt 83). */
  catchUp?: true;
};

/** What afterlife-twin keeps between runs: the data files as last sent, and the last number. */
type SavedState = { seq: number; files: Record<string, string> };

/** The folder's .DBF files, as bytes (a snapshot keeps only what it parsed). */
function readDbfFiles(dir: string): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  for (const name of readdirSync(dir)) {
    if (!/\.dbf$/i.test(name)) continue;
    files[name] = new Uint8Array(readFileSync(path.join(dir, name)));
  }
  return files;
}

const toBase64 = (files: Record<string, Uint8Array>) =>
  Object.fromEntries(Object.entries(files).map(([k, v]) => [k, Buffer.from(v).toString('base64')]));
const fromBase64 = (files: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(files).map(([k, v]) => [k, new Uint8Array(Buffer.from(v, 'base64'))]),
  );

export type CaptureOptions = {
  dir: string;
  /**
   * Sends one event, and may give the number the API keeps it under; throws when it could not (it
   * is sent again, before newer ones). An error with `fatal: true` stops the capture instead.
   */
  post: (e: TwinEvent) => Promise<number | void>;
  intervalMs?: number;
  now?: () => Date;
  /** Told what happened, for the CLI's output. */
  log?: (message: string) => void;
  /** Told once when the capture stops for good (the shop switched over). */
  onFatal?: (e: Error) => void;
  /** For tests: runs before each look (a slow disk). */
  beforeLook?: () => Promise<void> | void;
  /**
   * Where to keep what was last sent, so a restart sends the changes made while it was off, as
   * one catch-up change, and never one twice (Prompt 83). Absent: every start is a fresh start.
   */
  stateFile?: string;
};

export type Capture = {
  /** Looks at the folder once; gives the event it made, or null. */
  tick(): Promise<TwinEvent | null>;
  /** Events made but not taken by the API yet. */
  pending(): number;
  /** Starts looking at the interval; resolves once the first look (the starting point) is taken. */
  start(): Promise<void>;
  stop(): Promise<void>;
};

const changed = (d: SnapshotDiff) =>
  [
    ...new Set([
      ...Object.keys(d.tables).filter((f) => !d.unchanged.includes(f)),
      ...d.addedTables,
      ...d.removedTables,
    ]),
  ].sort();

export function createCapture(opts: CaptureOptions): Capture {
  const now = opts.now ?? (() => new Date());
  const log = opts.log ?? (() => {});
  let last: Snapshot | null = null;
  let seq = 0;
  /** Each change waiting to be sent, with the data files as they were after it. */
  const queue: { event: TwinEvent; files: Record<string, Uint8Array> }[] = [];
  let loaded = false;
  let resumed = false;

  function save(state: SavedState) {
    if (!opts.stateFile) return;
    mkdirSync(path.dirname(opts.stateFile), { recursive: true });
    const tmp = `${opts.stateFile}.tmp`;
    writeFileSync(tmp, JSON.stringify(state));
    renameSync(tmp, opts.stateFile);
  }

  /** The state from the last run: the files as last sent become the starting point. */
  async function load() {
    if (loaded || !opts.stateFile) return;
    loaded = true;
    let saved: SavedState;
    try {
      saved = JSON.parse(readFileSync(opts.stateFile, 'utf8')) as SavedState;
    } catch {
      return;
    }
    last = await snapshot(fromBase64(saved.files));
    seq = saved.seq;
    resumed = true;
    log(`resuming after change ${seq}: what changed while afterlife-twin was off is sent first`);
  }
  let timer: ReturnType<typeof setInterval> | null = null;
  let running: Promise<unknown> = Promise.resolve();
  let stopped = false;

  async function flush() {
    while (queue.length && !stopped) {
      try {
        const next = queue[0]!;
        const taken = await opts.post(next.event);
        log(`sent change ${typeof taken === 'number' ? taken : next.event.seq}`);
        queue.shift();
        save({ seq: next.event.seq, files: toBase64(next.files) });
      } catch (e) {
        if ((e as { fatal?: boolean }).fatal) {
          // Nothing more will be taken: stop looking instead of sending it again every interval.
          stopped = true;
          if (timer) clearInterval(timer);
          timer = null;
          log(`stopped: ${(e as Error).message}`);
          opts.onFatal?.(e as Error);
          return;
        }
        log(`could not send change ${queue[0]!.event.seq} yet: ${(e as Error).message}`);
        return;
      }
    }
  }

  async function tick(): Promise<TwinEvent | null> {
    if (stopped) return null;
    await load();
    let next: Snapshot;
    let files: Record<string, Uint8Array>;
    await opts.beforeLook?.();
    try {
      files = readDbfFiles(opts.dir);
      next = await snapshot(files);
    } catch (e) {
      // Half written, or the folder is busy: the next look reads it.
      log(`skipped a look: ${(e as Error).message}`);
      await flush();
      return null;
    }
    const before = last;
    last = next;
    let event: TwinEvent | null = null;
    if (before) {
      const diff = diffSnapshots(before, next);
      if (!isEmptyDiff(diff)) {
        event = { seq: ++seq, occurredAt: now().toISOString(), files: changed(diff), diff };
        if (resumed) event.catchUp = true;
        queue.push({ event, files });
        log(`change ${event.seq}${event.catchUp ? ' (catch-up)' : ''}: ${event.files.join(', ')}`);
      }
    } else save({ seq, files: toBase64(files) });
    resumed = false;
    await flush();
    return event;
  }

  return {
    tick,
    pending: () => queue.length,
    async start() {
      if (timer || stopped) return;
      const look = () => {
        running = running.then(tick, tick);
      };
      look();
      timer = setInterval(look, opts.intervalMs ?? 1000);
      await running;
    },
    async stop() {
      if (timer) clearInterval(timer);
      timer = null;
      await running;
    },
  };
}
