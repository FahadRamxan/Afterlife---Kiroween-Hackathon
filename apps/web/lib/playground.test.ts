// Prompt 92: the Judge Playground's path, worked out from the project's own state.
import { describe, expect, it } from 'vitest';
import {
  EMPTY_TOUR,
  TOUR_STEPS,
  tourLink,
  tourProgress,
  tourUrl,
  type TourState,
} from './playground';

const ID = '01a235f2-4433-7cd0-9cf4-d05fb50bf1c4';
const ALL_DONE = {
  possess: 'done',
  archaeology: 'done',
  rebirth: 'done',
  undertake: 'done',
  prove: 'done',
  exorcise: 'done',
};
const state = (over: Partial<TourState>): TourState => ({ ...EMPTY_TOUR, ...over });

describe('tourProgress', () => {
  it('starts by picking an app', () => {
    expect(tourProgress(EMPTY_TOUR)).toEqual({ current: 'pick', done: [] });
  });

  it('watches possession while it runs', () => {
    expect(tourProgress(state({ projectId: ID, steps: { possess: 'running' } }))).toEqual({
      current: 'possess',
      done: ['pick'],
    });
  });

  it('shows the rules once possession is done and archaeology is running', () => {
    expect(
      tourProgress(state({ projectId: ID, steps: { possess: 'done', archaeology: 'running' } })),
    ).toEqual({ current: 'rules', done: ['pick', 'possess'] });
  });

  it('asks for a Fix once the recorded run has finished', () => {
    expect(tourProgress(state({ projectId: ID, steps: ALL_DONE }))).toEqual({
      current: 'exorcise',
      done: ['pick', 'possess', 'rules', 'proof'],
    });
  });

  it('waits for the certificate after the Fix, then ends on a bill', () => {
    expect(tourProgress(state({ projectId: ID, steps: ALL_DONE, fixed: true })).current).toBe(
      'certificate',
    );
    expect(
      tourProgress(state({ projectId: ID, steps: ALL_DONE, fixed: true, certificateId: 'c1' })),
    ).toEqual({
      current: 'bill',
      done: ['pick', 'possess', 'rules', 'proof', 'exorcise', 'certificate'],
    });
  });

  it('never counts a step as behind while one before it is not', () => {
    // A certificate with no project makes no sense; the path still starts at "pick".
    expect(tourProgress(state({ certificateId: 'c1', fixed: true })).current).toBe('pick');
  });
});

describe('tourLink', () => {
  it('has no links before there is a project', () => {
    for (const step of TOUR_STEPS) expect(tourLink(step, EMPTY_TOUR)).toBeNull();
  });

  it('opens each step where it is seen, once it can be opened', () => {
    const s = state({ projectId: ID, steps: ALL_DONE, certificateId: 'c1' });
    expect(tourLink('possess', s)).toBe(`/raise/${ID}?tab=possession`);
    expect(tourLink('rules', s)).toBe(`/raise/${ID}?tab=soul`);
    expect(tourLink('proof', s)).toBe(`/raise/${ID}?tab=proof`);
    expect(tourLink('exorcise', s)).toBe(`/raise/${ID}?tab=exorcism`);
    expect(tourLink('certificate', s)).toBe('/verify/c1');
    expect(tourLink('bill', s)).toBe(`/vessel/${ID}`);
  });

  it('keeps a step closed until the pipeline reaches it', () => {
    const s = state({ projectId: ID, steps: { possess: 'done' } });
    expect(tourLink('possess', s)).toBe(`/raise/${ID}?tab=possession`);
    expect(tourLink('rules', s)).toBeNull();
    expect(tourLink('proof', s)).toBeNull();
    expect(tourLink('certificate', s)).toBeNull();
    expect(tourLink('bill', s)).toBeNull();
  });

  it('keeps the project in the playground URL', () => {
    expect(tourUrl(ID)).toBe(`/playground?project=${ID}`);
  });
});
