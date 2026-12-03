// Prompt 92: as a project moves forward, the playground never goes back a step.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TOUR_STEPS, tourProgress, type TourState } from './playground';

const PIPELINE = ['possess', 'archaeology', 'rebirth', 'undertake', 'prove', 'exorcise'] as const;
const STATUSES = ['pending', 'queued', 'running', 'done', 'failed'] as const;

/** Ranks a status by how far it is along: a project only ever moves to a higher rank. */
const rank = (s: string) => (s === 'done' ? 2 : s === 'running' || s === 'failed' ? 1 : 0);

const stateArb = fc.record({
  projectId: fc.option(fc.constant('p1'), { nil: null }),
  steps: fc.record(
    Object.fromEntries(PIPELINE.map((p) => [p, fc.constantFrom(...STATUSES)])) as Record<
      (typeof PIPELINE)[number],
      fc.Arbitrary<string>
    >,
  ),
  fixed: fc.boolean(),
  certificateId: fc.option(fc.constant('c1'), { nil: null }),
});

/** b is a's project, later: nothing that happened in a is undone in b. */
const later = (a: TourState, b: TourState) =>
  (a.projectId === null || b.projectId !== null) &&
  (!a.fixed || b.fixed) &&
  (a.certificateId === null || b.certificateId !== null) &&
  PIPELINE.every((p) => rank(b.steps[p] ?? 'pending') >= rank(a.steps[p] ?? 'pending'));

const index = (s: TourState) => TOUR_STEPS.indexOf(tourProgress(s).current);

describe('tourProgress, as a project moves forward', () => {
  it('never goes back a step, and never forgets a step that was behind', () => {
    fc.assert(
      fc.property(stateArb, stateArb, (a, b) => {
        fc.pre(later(a, b));
        expect(index(b)).toBeGreaterThanOrEqual(index(a));
        for (const step of tourProgress(a).done) expect(tourProgress(b).done).toContain(step);
      }),
    );
  });

  it('lists as behind exactly the steps before the current one', () => {
    fc.assert(
      fc.property(stateArb, (s) => {
        const p = tourProgress(s);
        expect(p.done).toEqual(TOUR_STEPS.slice(0, TOUR_STEPS.indexOf(p.current)));
      }),
    );
  });
});
