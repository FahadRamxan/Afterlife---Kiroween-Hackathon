// Archaeology scoring (Prompt 56): what the Archaeologist recovers of each sample app's hidden
// rules (manifest.json `knownRules`, with the truth our team wrote from the C source).
//
// For each sample: the entities from the app's data files and its recorded run
// (apps/worker/recorded: possession, and the probes the Archaeologist had typed into the old app),
// then the rules: short expressions the enumerator lists, plus, with a model set up
// (LLM_PROVIDER=bedrock), the model's candidates; the deterministic check keeps only those that
// explain every observation. The Soul is scored against the hidden truth, with the app's scripted
// scenario runs (samples/graveyard/fixtures) as the evidence for equivalence.
//
// Usage: pnpm score:archaeology           print the scores
//        pnpm score:archaeology --write   also update docs/archaeology-score.json and the README
// `tests/archaeology-score.test.ts` fails if the score without a model ever drops.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CrewLlm,
  MemoryLlmCallLog,
  detectEntities,
  inferRules,
  llmClientFrom,
  scoreSentence,
  scoreSoul,
  inferActionSaves,
  stepFromObservation,
  typedFields,
  type EffectObservation,
  type HiddenRule,
  type LlmClient,
  type Score,
} from '@afterlife/crew';
import { readDbf, type DbfValue, type SnapshotDiff } from '@afterlife/dbf';
import type { Soul } from '@afterlife/soul';
import {
  graveyardEvidence,
  graveyardHidden,
} from '../packages/crew/src/archaeologist/testing/graveyard-runs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SCORE_FILE = path.join(ROOT, 'docs', 'archaeology-score.json');
const README = path.join(ROOT, 'README.md');
/** What the Graveyard page shows: the numbers only, no hidden rule ids or texts. */
export const WEB_SCORE_FILE = path.join(ROOT, 'apps', 'web', 'lib', 'archaeology-score.json');
export const SAMPLES = ['shifa', 'iqra', 'barkat'] as const;
/** The score when no model is set up: entities, counters and the enumerated rules. */
export const NO_MODEL = 'no-model';

export type SampleScore = { app: string; name: string; observations: number; score: Score };
export type ScoreFile = Record<string, SampleScore[]>;

type Recording = {
  steps: { step: string; events: { type: string; payload: Record<string, unknown> }[] }[];
  observations?: {
    id: string;
    keys: string;
    dbfDiff: SnapshotDiff;
    screenBefore?: unknown;
    screenAfter?: unknown;
    hint?: unknown;
  }[];
  /** The Soul the recorded run ended with: its actions say which fields the keys type. */
  soul?: { actions?: Soul['actions'] };
};

/** A recorded run, from its file. */
export const readRecording = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as Recording;
const recording = (app: string) =>
  readRecording(path.join(ROOT, 'apps', 'worker', 'recorded', `${app}.json`));

/** The observations of a recorded possession: each key step, with what it changed. */
function possessed(rec: Recording): EffectObservation[] {
  const possess = rec.steps.find((s) => s.step === 'possess');
  return (possess?.events ?? [])
    .filter((e) => e.type === 'observation' && e.payload.diff)
    .map((e, i) => ({
      id: String(e.payload.id ?? `recorded-${i}`),
      keys: String(e.payload.keys ?? ''),
      screenBefore: {},
      dbfDiff: e.payload.diff as SnapshotDiff,
    }));
}
export const recordedObservations = (app: string) => possessed(recording(app));

/**
 * Every observation of a recorded run, as the Archaeologist saw it: possession, then the probes
 * it had typed into the old app, each starting afresh (Prompt 82). Possession's alone when the
 * recording kept no observations.
 */
function run(rec: Recording): EffectObservation[] {
  const kept = rec.observations;
  if (!kept?.length) return possessed(rec);
  return kept.map((o) => ({
    id: o.id,
    keys: o.keys,
    screenBefore: {},
    dbfDiff: o.dbfDiff,
    ...((o.hint as { fresh?: boolean } | undefined)?.fresh ? { fresh: true } : {}),
  }));
}
export const recordedRun = (app: string) => run(recording(app));

/** The .DBF files of a folder, upper case, in name order. */
function dbfTables(dir: string) {
  return readdirSync(dir)
    .filter((f) => /\.DBF$/i.test(f))
    .sort()
    .map((f) => ({
      file: f.toUpperCase(),
      table: readDbf(new Uint8Array(readFileSync(path.join(dir, f)))),
    }));
}

/**
 * An app's data files, its recorded run and the entities found in it. As in the pipeline, the
 * entities come from possession (the probes come after them, each in a freshly booted app), and
 * each save is matched to its action by the screen it was typed on.
 */
async function inputsOf(rec: Recording, dir: string) {
  const tables = dbfTables(dir);
  const entities = await detectEntities(
    tables,
    possessed(rec).map((o) => o.dbfDiff),
  );
  const actions = rec.soul?.actions ?? [];
  const kept = rec.observations ?? [];
  const saves = kept.length
    ? inferActionSaves(
        kept.map((o) =>
          stepFromObservation({
            ...o,
            screenBefore: o.screenBefore ?? {},
            screenAfter: o.screenAfter ?? {},
          }),
        ),
        entities,
      ).saves
    : new Map<string, string>();
  const observations = run(rec).map((o) =>
    saves.has(o.id) ? { ...o, action: saves.get(o.id)! } : o,
  );
  return { tables, observations, entities, actions };
}

/** A sample's data files, its recorded run and the entities found in it. */
export async function sampleInputs(app: string) {
  const manifest = JSON.parse(
    readFileSync(path.join(ROOT, 'samples', 'graveyard', app, 'manifest.json'), 'utf8'),
  ) as { name: string; dosTime: string };
  const dist = path.join(ROOT, 'samples', 'graveyard', 'dist', app);
  return { manifest, ...(await inputsOf(recording(app), dist)) };
}

/** The rules the Archaeologist finds in a recorded run, as the pipeline runs it. */
async function rulesOf(
  inputs: Awaited<ReturnType<typeof inputsOf>>,
  today: string,
  llm: LlmClient | null,
  projectId: string,
) {
  const crew = llm
    ? new CrewLlm({ client: llm, log: new MemoryLlmCallLog(), projectId, budgetTokens: 400_000 })
    : null;
  // The app's own records for lookups (a bill line's medicine).
  const records = Object.fromEntries(inputs.tables.map((t) => [t.file, t.table.records]));
  const { rules } = await inferRules(crew, inputs.entities, inputs.observations, {
    today,
    tables: records,
    typed: typedFields({ entities: inputs.entities, actions: inputs.actions }),
    actions: inputs.actions,
  });
  return rules;
}

export async function scoreSample(app: string, llm: LlmClient | null): Promise<SampleScore> {
  const inputs = await sampleInputs(app);
  const rules = await rulesOf(inputs, inputs.manifest.dosTime, llm, `score-${app}`);
  const score = scoreSoul(
    graveyardHidden(app),
    { rules, entities: inputs.entities },
    graveyardEvidence(app, inputs.entities, inputs.manifest.dosTime),
  );
  return { app, name: inputs.manifest.name, observations: inputs.observations.length, score };
}

export async function scoreAll(llm: LlmClient | null): Promise<SampleScore[]> {
  const out: SampleScore[] = [];
  for (const app of SAMPLES) out.push(await scoreSample(app, llm));
  return out;
}

const pct = (n: number | null) => (n === null ? 'n/a' : `${Math.round(n * 100)}%`);

/**
 * The holdout (Prompt 82): Madina Computer Kanta, raised as an upload, never on the Graveyard.
 * Its recorded run sits next to its files; its answers stay outside the repository, in the folder
 * HOLDOUT_SCORE_DIR names (answers.json and evidence.json), read only here.
 */
export const HOLDOUT_DIR = path.join(ROOT, 'samples', 'holdout', 'kanta');
export const HOLDOUT_RUN = path.join(HOLDOUT_DIR, 'recorded.json');

export type HoldoutAnswers = {
  app: string;
  name: string;
  dosTime: string;
  knownRules: HiddenRule[];
};
export type HoldoutEvidence = {
  dosTime?: string;
  observations: EffectObservation[];
  tables: Record<string, { values: Record<string, DbfValue> }[]>;
};

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** The score folder: its answers and its evidence, checked for their shape (Prompt 82). */
export function readHoldoutScoreDir(dir: string): {
  answers: HoldoutAnswers;
  evidence: HoldoutEvidence;
} {
  const read = (name: string): unknown => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
  const a = read('answers.json');
  const e = read('evidence.json');
  const bad = (what: string) => new Error(`HOLDOUT_SCORE_DIR: ${what}`);
  if (!isObject(a) || typeof a.name !== 'string' || typeof a.dosTime !== 'string')
    throw bad('answers.json needs a name and a dosTime');
  if (!Array.isArray(a.knownRules)) throw bad('answers.json needs knownRules');
  const knownRules = a.knownRules.map((r: unknown) => {
    if (
      !isObject(r) ||
      typeof r.id !== 'string' ||
      !Array.isArray(r.scenarios) ||
      !isObject(r.truth)
    )
      throw bad('each known rule needs an id, scenarios and a truth');
    return {
      id: r.id,
      text: typeof r.text === 'string' ? r.text : '',
      scenarios: r.scenarios.map(String),
      truth: r.truth,
    } as HiddenRule;
  });
  if (!isObject(e) || !Array.isArray(e.observations) || !isObject(e.tables))
    throw bad('evidence.json needs observations and tables');
  const observations = e.observations.map((o: unknown) => {
    if (!isObject(o) || typeof o.id !== 'string' || !isObject(o.dbfDiff))
      throw bad('each observation needs an id and a dbfDiff');
    return {
      id: o.id,
      keys: typeof o.keys === 'string' ? o.keys : '',
      screenBefore: {},
      dbfDiff: o.dbfDiff as unknown as SnapshotDiff,
      ...(typeof o.today === 'string' ? { today: o.today } : {}),
      ...(o.fresh === true ? { fresh: true } : {}),
    };
  });
  return {
    answers: {
      app: typeof a.app === 'string' ? a.app : 'holdout',
      name: a.name,
      dosTime: a.dosTime,
      knownRules,
    },
    evidence: {
      ...(typeof e.dosTime === 'string' ? { dosTime: e.dosTime } : {}),
      observations,
      tables: e.tables as HoldoutEvidence['tables'],
    },
  };
}

/** The holdout's score: its recorded run's rules against the answers in the score folder. */
export async function scoreHoldout(
  dir: string,
  llm: LlmClient | null,
  run: string = HOLDOUT_RUN,
): Promise<SampleScore> {
  const { answers, evidence } = readHoldoutScoreDir(dir);
  const inputs = await inputsOf(readRecording(run), HOLDOUT_DIR);
  const rules = await rulesOf(inputs, answers.dosTime, llm, 'score-holdout');
  const score = scoreSoul(
    answers.knownRules,
    { rules, entities: inputs.entities },
    {
      observations: evidence.observations,
      entities: inputs.entities,
      options: { tables: evidence.tables, today: evidence.dosTime ?? answers.dosTime },
    },
  );
  return { app: 'holdout', name: answers.name, observations: inputs.observations.length, score };
}

/**
 * What is printed of the holdout: the summary, precision, recall and each id's status. Never a
 * hidden rule's text or expression, nor what in the Soul matched it.
 */
export function holdoutLines(s: SampleScore): string[] {
  return [
    `holdout (after the fixes it led to): ${scoreSentence(s.name, s.score)} Precision ${pct(s.score.precision)}, recall ${pct(s.score.recall)}.`,
    `  ${s.score.rules.map((r) => `${r.id} ${r.status}`).join(', ')}`,
  ];
}

/** The README block, from the score file: one line per sample and mode. */
export function readmeBlock(file: ScoreFile): string {
  const lines = ['<!-- archaeology-score:start -->'];
  for (const [mode, samples] of Object.entries(file)) {
    lines.push(
      '',
      mode === NO_MODEL
        ? '**Without a language model** (keys and counters from the data, and rules found by listing short expressions over the recorded observations, probes included, and keeping those that explain every one):'
        : `**With ${mode}:**`,
      '',
    );
    for (const s of samples)
      lines.push(
        `- ${scoreSentence(s.name, s.score)} Precision ${pct(s.score.precision)}, recall ${pct(s.score.recall)}.`,
      );
  }
  lines.push('', '<!-- archaeology-score:end -->');
  return lines.join('\n');
}

/** The Graveyard page's copy: per mode and app, recovered, exact and known. No rule ids. */
export function webScores(file: ScoreFile) {
  return Object.fromEntries(
    Object.entries(file).map(([mode, samples]) => [
      mode,
      Object.fromEntries(
        samples.map((x) => [
          x.app,
          { recovered: x.score.recovered, exact: x.score.exact, known: x.score.known },
        ]),
      ),
    ]),
  );
}

export function readScoreFile(): ScoreFile {
  return JSON.parse(readFileSync(SCORE_FILE, 'utf8')) as ScoreFile;
}

async function main() {
  const llm = llmClientFrom(process.env);
  const mode = llm ? `${llm.provider}/${llm.model}` : NO_MODEL;
  const samples = await scoreAll(llm);
  for (const s of samples) {
    console.log(`${s.app}: ${scoreSentence(s.name, s.score)}`);
    for (const r of s.score.rules)
      console.log(`  ${r.status.padEnd(10)} ${r.id}${r.by ? ` (${r.by})` : ''}`);
    for (const x of s.score.extra)
      console.log(`  extra      ${x.label}${x.verified ? ' (right)' : ''}`);
  }
  // The holdout, next to the samples, only when its answers are given; never written to a file.
  const dir = process.env.HOLDOUT_SCORE_DIR;
  if (dir) for (const line of holdoutLines(await scoreHoldout(dir, llm))) console.log(line);
  if (process.argv.includes('--write')) {
    let file: ScoreFile = {};
    try {
      file = readScoreFile();
    } catch {
      // The first run writes it.
    }
    file[mode] = samples;
    writeFileSync(SCORE_FILE, `${JSON.stringify(file, null, 2)}\n`);
    writeFileSync(WEB_SCORE_FILE, `${JSON.stringify(webScores(file), null, 2)}\n`);
    const readme = readFileSync(README, 'utf8');
    const block = /<!-- archaeology-score:start -->[\s\S]*<!-- archaeology-score:end -->/;
    if (!block.test(readme)) throw new Error('README.md has no archaeology-score block');
    writeFileSync(README, readme.replace(block, readmeBlock(file)));
    console.log(`Wrote ${path.relative(ROOT, SCORE_FILE)} and README.md (${mode})`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
