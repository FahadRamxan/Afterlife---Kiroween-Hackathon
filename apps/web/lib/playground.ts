// The Judge Playground (Prompt 92): a guided path through one raise of Shifa, from the recorded run
// to the certificate and a bill in the reborn app. Which step the judge is on is worked out from
// the project's own state, so a refresh (or a second tab) shows the same place.
import type { RaiseTab } from './raise-tabs';

export const TOUR_STEPS = [
  'pick',
  'possess',
  'rules',
  'proof',
  'exorcise',
  'certificate',
  'bill',
] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

/** What the playground knows about its project. */
export type TourState = {
  projectId: string | null;
  /** Pipeline step name to its status ('done', 'running', ...). */
  steps: Record<string, string>;
  /** The owner pressed Fix on at least one ghost. */
  fixed: boolean;
  /** The newest Rebirth Certificate's id, once one is issued. */
  certificateId: string | null;
};

export const EMPTY_TOUR: TourState = {
  projectId: null,
  steps: {},
  fixed: false,
  certificateId: null,
};

const done = (s: TourState, step: string) => s.steps[step] === 'done';

/** When each tour step is behind the judge. The last one, a bill, is never "done" for us. */
const REACHED: Record<Exclude<TourStep, 'bill'>, (s: TourState) => boolean> = {
  pick: (s) => s.projectId !== null,
  possess: (s) => s.projectId !== null && done(s, 'possess'),
  rules: (s) => s.projectId !== null && done(s, 'archaeology'),
  proof: (s) => s.projectId !== null && done(s, 'prove'),
  exorcise: (s) => s.projectId !== null && s.fixed,
  certificate: (s) => s.projectId !== null && s.certificateId !== null,
};

export type TourProgress = { current: TourStep; done: TourStep[] };

/**
 * The step to show now (the first one not behind the judge yet) and the ones behind. A step only
 * counts as behind when every step before it is too, so the path never skips one.
 */
export function tourProgress(s: TourState): TourProgress {
  const behind: TourStep[] = [];
  for (const step of TOUR_STEPS) {
    if (step === 'bill') return { current: 'bill', done: behind };
    if (!REACHED[step](s)) return { current: step, done: behind };
    behind.push(step);
  }
  return { current: 'bill', done: behind };
}

/** Where each step is seen, or null while it cannot be opened yet. */
export function tourLink(step: TourStep, s: TourState): string | null {
  const id = s.projectId;
  if (!id) return null;
  const raise = (tab: RaiseTab) => `/raise/${encodeURIComponent(id)}?tab=${tab}`;
  switch (step) {
    case 'pick':
    case 'possess':
      return raise('possession');
    case 'rules':
      return done(s, 'archaeology') ? raise('soul') : null;
    case 'proof':
      return done(s, 'prove') ? raise('proof') : null;
    case 'exorcise':
      return done(s, 'exorcise') ? raise('exorcism') : null;
    case 'certificate':
      return s.certificateId ? `/verify/${encodeURIComponent(s.certificateId)}` : null;
    case 'bill':
      return done(s, 'rebirth') ? `/vessel/${encodeURIComponent(id)}` : null;
  }
}

/** The playground's own URL for a project, so a refresh keeps the place. */
export const tourUrl = (projectId: string) =>
  `/playground?project=${encodeURIComponent(projectId)}`;
