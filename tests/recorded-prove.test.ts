// @spec oracle-proof#4.1 The recorded runs include the prove step (Prompt 70): the real Oracle ran
// 50 cases of each sample app's own inferred Soul on the 1998 app in js-dos and on the Vessel, an
// event per case, and the first difference shrunk and explained.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type Case = { type: string; payload: { index: number; of: number; done: number; outcome: string } };
type Rec = {
  soul: { actions: { id: string }[] };
  steps: {
    step: string;
    status: string;
    events: Case[];
    output: {
      numRuns: number;
      passed: number;
      failed: number;
      skipped: number;
      counterexample: { explanation: string; reproduced: boolean; actionId: string } | null;
      notReborn?: { actionId: string; name: string; reason: string }[];
      certificate?: { reason?: string };
    };
  }[];
};
const rec = (app: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../apps/worker/recorded/${app}.json`), 'utf8'),
  ) as Rec;

describe('the recorded prove step', () => {
  it.each(['shifa', 'barkat'])('%s: 50 cases, each one an event, every one counted', (app) => {
    const r = rec(app);
    const step = r.steps.find((s) => s.step === 'prove')!;
    expect(step.status).toBe('done');
    const o = step.output;
    expect(o.numRuns).toBe(50);
    expect(o.passed + o.failed + o.skipped).toBe(50);
    const cases = step.events.filter((e) => e.type === 'proof_case').map((e) => e.payload);
    expect(cases.map((c) => c.index).sort((a, b) => a - b)).toEqual([...Array(50).keys()]);
    expect(cases.at(-1)!.done).toBe(50);
    expect(cases.filter((c) => c.outcome === 'fail')).toHaveLength(o.failed);
    // Every case is of an action of the Soul it proved.
    const actions = new Set(r.soul.actions.map((a) => a.id));
    for (const e of step.events.filter((x) => x.type === 'proof_case'))
      expect(actions.has((e.payload as unknown as { actionId: string }).actionId)).toBe(true);
    if (o.failed) {
      expect(o.counterexample!.explanation).toMatch(/^(Old|New) app /);
      expect(actions.has(o.counterexample!.actionId)).toBe(true);
    } else expect(o.counterexample).toBeNull();
  });

  it('Shifa: some cases agree with the 1998 app, and the differences are shrunk', () => {
    const o = rec('shifa').steps.find((s) => s.step === 'prove')!.output;
    expect(o.passed).toBeGreaterThan(25);
    expect(o.counterexample?.reproduced ?? true).toBe(true);
  });
  // @spec blind-test#5.3 Barkat's two actions are proved (Prompt 82): both are in the proof.
  it('Barkat: both actions proved, none left out', () => {
    const r = rec('barkat');
    const step = r.steps.find((s) => s.step === 'prove')!;
    expect(step.output.notReborn ?? []).toEqual([]);
    const proved = new Set(
      step.events
        .filter((e) => e.type === 'proof_case')
        .map((e) => (e.payload as unknown as { actionId: string }).actionId),
    );
    expect([...proved].sort()).toEqual(['payment-received', 'sale-on-credit']);
  });
  // @spec learned-certificates#3.1 Only what was published is proved (Prompt 81): Iqra publishes
  // nothing without a model, so no case runs and each action is listed with why.
  it.each(['iqra'])('%s: no case proved, every action listed as not reborn yet', (app) => {
    const r = rec(app);
    const step = r.steps.find((s) => s.step === 'prove')!;
    expect(step.status).toBe('done');
    expect(step.output.numRuns).toBe(0);
    expect(step.events.filter((e) => e.type === 'proof_case')).toEqual([]);
    expect(step.output.notReborn!.map((n) => n.actionId)).toEqual(r.soul.actions.map((a) => a.id));
    for (const n of step.output.notReborn!) expect(n.reason).toMatch(/^Not reborn yet: /);
    expect(step.output.certificate).toEqual({
      reason: 'No action is reborn yet, so there is nothing to prove',
    });
  });
});
