// pnpm pipeline:record [app ...]: runs the real pipeline on each Graveyard app (a throwaway
// Postgres in Docker, this worker, headless js-dos) and saves the run in recorded/<app>.json for
// demo mode. Run it again whenever a step changes what it does.
//
// pnpm pipeline:record --upload <zip> --out <file> [--dos-time "YYYY-MM-DD HH:MM:SS"]: raises an
// uploaded app as the Studio does (Prompt 82): the zip is checked, scanned (with the EICAR-only
// test scanner: no ClamAV here), bundled, and run through the pipeline. Used for the holdout, whose
// run is kept next to it (samples/holdout/kanta), never with the Graveyard's.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  SEED_PROJECTS,
  asc,
  createBoss,
  createDb,
  eq,
  migrateUp,
  observations,
  projects,
  uploads,
} from '@afterlife/db';
import { startTestPostgres } from '@afterlife/db/testing/postgres';
import { isDosTime, unpackDeadApp } from '@afterlife/emulator';
import { runPipeline, waitForPipeline } from './pipeline';
import { RECORDED_DIR, recordRun } from './recording';
import { EicarTestScanner } from './scanner';
import { startWorker } from './worker';

/** The --upload, --out and --dos-time options, and the Graveyard apps named. */
export function recordArgs(
  argv: string[],
): { upload: string; out: string; dosTime: string | null } | { apps: string[] } {
  const opt = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const upload = opt('--upload');
  const out = opt('--out');
  const dosTime = opt('--dos-time');
  if (upload && !out) throw new Error('--upload needs --out <file> for the recorded run');
  if (dosTime && !isDosTime(dosTime)) throw new Error('--dos-time is YYYY-MM-DD HH:MM:SS');
  const taken = new Set(['--upload', '--out', '--dos-time'].flatMap((o) => [o, opt(o)]));
  const apps = argv.filter((a) => !taken.has(a));
  return upload ? { upload, out: out!, dosTime: dosTime ?? null } : { apps };
}

/** The steps that failed, with their errors. */
const failures = (s: Awaited<ReturnType<typeof waitForPipeline>>) =>
  s.steps
    .filter((x) => x.status === 'failed')
    .map((x) => `${x.step}: ${x.error}`)
    .join('; ');

/** A failed run's steps that wrote data, with their screens, to see why (in the temp folder). */
async function dumpSaves(db: ReturnType<typeof createDb>, projectId: string, name: string) {
  const rows = await db
    .select()
    .from(observations)
    .where(eq(observations.projectId, projectId))
    .orderBy(asc(observations.seq));
  const title = (s: unknown) =>
    (s as { model?: { title?: { name?: string } | null } | null })?.model?.title?.name ?? '';
  const out = rows.map((o) => ({
    seq: o.seq,
    keys: o.keys,
    before: title(o.screenBefore),
    after: title(o.screenAfter),
    hint: o.hint,
    wrote: Object.keys((o.dbfDiff as { tables?: object })?.tables ?? {}),
  }));
  const file = path.join(tmpdir(), `afterlife-record-${name}.json`);
  writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`The steps of the failed run are in ${file}`);
}

async function main() {
  const args = recordArgs(process.argv.slice(2));
  const pg = await startTestPostgres();
  const db = createDb(pg.url);
  const boss = createBoss(pg.url, { background: false });
  let worker: Awaited<ReturnType<typeof startWorker>> | undefined;
  try {
    await migrateUp(db.$client);
    worker = await startWorker({
      databaseUrl: pg.url,
      pollingIntervalSeconds: 0.5,
      log: () => {},
      scanner: new EicarTestScanner(),
    });
    await boss.start();
    if ('upload' in args) {
      const zip = new Uint8Array(readFileSync(args.upload));
      const app = unpackDeadApp(zip);
      if (!app.ok) throw new Error(`${args.upload}: ${app.message}`);
      const fileName = path.basename(args.upload);
      const [p] = await db
        .insert(projects)
        .values({
          name: `${app.executable.replace(/\.(EXE|COM)$/, '')} (uploaded)`,
          source: 'upload',
          sourceApp: fileName,
          dosTime: args.dosTime ?? app.dosTime,
        })
        .returning();
      await db.insert(uploads).values({
        projectId: p!.id,
        fileName,
        sha256: createHash('sha256').update(zip).digest('hex'),
        size: zip.length,
        executable: app.executable,
        zip,
      });
      await runPipeline(boss, db, p!.id, { from: 'scan-upload' });
      const state = await waitForPipeline(db, p!.id, 20 * 60_000);
      if (state.status !== 'done')
        throw new Error(`${fileName}: the pipeline ended ${state.status}: ${failures(state)}`);
      const rec = await recordRun(db, p!.id);
      mkdirSync(path.dirname(args.out), { recursive: true });
      writeFileSync(args.out, `${JSON.stringify(rec, null, 2)}\n`);
      console.log(
        `recorded ${fileName}: ${rec.steps.map((s) => `${s.step}=${s.status}`).join(' ')}`,
      );
      return;
    }
    const apps = args.apps.length ? args.apps : SEED_PROJECTS.map((p) => p.sourceApp);
    mkdirSync(RECORDED_DIR, { recursive: true });
    for (const app of apps) {
      const seed = SEED_PROJECTS.find((p) => p.sourceApp === app);
      if (!seed) throw new Error(`${app} is not a Graveyard app`);
      const [p] = await db
        .insert(projects)
        .values({ name: seed.name, source: 'graveyard', sourceApp: app })
        .returning();
      await runPipeline(boss, db, p!.id);
      const state = await waitForPipeline(db, p!.id, 25 * 60_000);
      if (state.status !== 'done') await dumpSaves(db, p!.id, app);
      if (state.status !== 'done')
        throw new Error(`${app}: the pipeline ended ${state.status}: ${failures(state)}`);
      const rec = await recordRun(db, p!.id);
      writeFileSync(`${RECORDED_DIR}${app}.json`, `${JSON.stringify(rec, null, 2)}\n`);
      console.log(`recorded ${app}: ${rec.steps.map((s) => `${s.step}=${s.status}`).join(' ')}`);
    }
  } finally {
    await worker?.stop();
    await boss.stop({ graceful: false });
    await db.$client.end();
    pg.stop();
  }
}

if (process.argv[1] && /record\.ts$/.test(process.argv[1])) await main();
