'use client';
import { Button, ProgressCandle } from '@afterlife/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import type { LiveEvent } from '../lib/live';
import { applyStepEvents, getSteps, rerunStep, type StepState } from '../lib/steps';
import { crossingProgress } from '../lib/crossing';
import { DataCrossing } from './DataCrossing';
import { RebornCard } from './RebornCard';

const API = process.env.NEXT_PUBLIC_API_URL;
const SETTLED = new Set(['done', 'skipped', 'failed']);

/** True on a phone-sized screen (under Tailwind's md, 768 px). */
function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return phone;
}

/** The six pipeline steps: where each one is, why it was skipped, and "Run again" (alone). */
export function StepsList({
  projectId,
  events,
  app,
}: {
  projectId: string;
  events: LiveEvent[];
  /** The dead app, for the tombstone of the reborn moment (Prompt 63). */
  app?: { name: string; born: number; died: number };
}) {
  const t = useTranslations('raise.steps');
  const [base, setBase] = useState<StepState[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const phone = usePhone();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let alive = true;
    getSteps(API, projectId).then((r) => {
      if (!alive) return;
      if (r.ok) setBase(r.steps);
      else setError('message' in r ? r.message : t(`unavailable.${r.reason}`));
    });
    return () => {
      alive = false;
    };
  }, [projectId, t]);

  // The API's answer, moved along by every live step event since.
  const steps = useMemo(() => (base ? applyStepEvents(base, events) : null), [base, events]);
  // The rebirth step just finished: what it published comes with the steps, so read them again.
  const rebirth = steps?.find((s) => s.step === 'rebirth');
  const undertake = steps?.find((s) => s.step === 'undertake');
  const needReborn =
    (rebirth?.status === 'done' && !rebirth.vessel) ||
    (undertake?.status === 'done' && !undertake.crossing);
  const progress = useMemo(() => crossingProgress(events), [events]);
  useEffect(() => {
    if (!needReborn) return;
    let alive = true;
    getSteps(API, projectId).then((r) => alive && r.ok && setBase(r.steps));
    return () => {
      alive = false;
    };
  }, [needReborn, projectId]);

  async function again(step: string) {
    setBusy(step);
    setError(null);
    const r = await rerunStep(API, projectId, step);
    if (!r.ok) setError('message' in r ? r.message : t(`unavailable.${r.reason}`));
    setBusy(null);
  }

  if (!steps)
    return error ? (
      <p role="alert" className="mt-4 text-sm">
        {error}
      </p>
    ) : null;
  const settled = steps.filter((s) => SETTLED.has(s.status)).length;
  // Said in the headline too: "6 of 6 steps finished" read as finished work when every step was a
  // placeholder that skipped itself.
  const skipped = steps.filter((s) => s.status === 'skipped').length;
  return (
    <>
      <section aria-labelledby="steps-heading" data-testid="steps" className="mt-6">
        <h2 id="steps-heading" className="text-lg font-semibold">
          {t('title')}
        </h2>
        <ProgressCandle
          value={settled}
          max={steps.length}
          label={t('progress', { settled, total: steps.length, skipped })}
          className="mt-2 max-w-sm"
        />
        {/* On a phone, finished steps fold away under the candle (Prompt 93). */}
        {phone && settled === steps.length && !expanded ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            data-testid="steps-show"
            onClick={() => setExpanded(true)}
          >
            {t('show')}
          </Button>
        ) : (
          <ol className="mt-3 space-y-2">
            {steps.map((s) => (
              <li
                key={s.step}
                data-testid={`step-${s.step}`}
                data-status={s.status}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
              >
                <span className="w-28 font-mono" lang="en" dir="ltr">
                  {s.step}
                </span>
                <span data-testid="step-status">{t(`status.${s.status}`)}</span>
                {s.attempts > 1 ? (
                  <span className="text-bone/70">{t('attempts', { n: s.attempts })}</span>
                ) : null}
                {s.reason ? (
                  <span className="text-bone/70" lang="en" dir="ltr">
                    {s.reason}
                  </span>
                ) : null}
                {/* A step that did its work in a recorded run says so too (product.md: label it). */}
                {s.recorded && !s.reason ? (
                  <span data-testid="step-recorded" className="text-bone/70">
                    {t('recordedDone')}
                  </span>
                ) : null}
                {s.error ? (
                  <span className="text-bone" lang="en" dir="ltr">
                    {s.error}
                  </span>
                ) : null}
                {SETTLED.has(s.status) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => again(s.step)}
                    aria-label={t('again', { step: s.step })}
                  >
                    {t('againShort')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        {error ? (
          <p role="alert" className="mt-2 text-sm">
            {error}
          </p>
        ) : null}
      </section>
      {/* After the steps, not inside them: each has a progress bar of its own. */}
      {undertake &&
      (undertake.status !== 'pending' || progress.length) &&
      undertake.status !== 'skipped' ? (
        <DataCrossing
          running={undertake.status === 'running' || undertake.status === 'queued'}
          progress={progress}
          crossing={undertake.status === 'done' ? undertake.crossing : null}
        />
      ) : null}
      {rebirth?.status === 'done' && rebirth.vessel ? (
        <RebornCard reborn={rebirth.vessel} {...(app ? { app } : {})} />
      ) : null}
    </>
  );
}
