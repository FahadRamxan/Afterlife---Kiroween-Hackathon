'use client';
import { Button, cn } from '@afterlife/ui';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getExorcisms } from '../lib/exorcism';
import {
  EMPTY_TOUR,
  TOUR_STEPS,
  tourLink,
  tourProgress,
  tourUrl,
  type TourState,
} from '../lib/playground';
import { createProject, type Failure } from '../lib/projects';
import { getSteps } from '../lib/steps';

const API = process.env.NEXT_PUBLIC_API_URL;
const POLL_MS = 3_000;

/**
 * The Judge Playground's guided path (Prompt 92): one recorded run of Shifa, from possession to the
 * certificate and a bill in the reborn app. Each step says what is happening and why, and opens the
 * page where it is seen. The project is kept in ?project=, so a refresh keeps the place.
 */
export function JudgeTour({ projectId }: { projectId: string | null }) {
  const t = useTranslations('playground.tour');
  const router = useRouter();
  const [state, setState] = useState<TourState>({ ...EMPTY_TOUR, projectId });
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    setState({ ...EMPTY_TOUR, projectId });
    setGone(false);
    if (!projectId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      const [steps, ghosts] = await Promise.all([
        getSteps(API, projectId),
        getExorcisms(API, projectId),
      ]);
      if (stop) return;
      if (steps.ok) {
        const prove = steps.steps.find((s) => s.step === 'prove');
        setState({
          projectId,
          steps: Object.fromEntries(steps.steps.map((s) => [s.step, s.status])),
          fixed: ghosts.ok && ghosts.findings.some((f) => f.decision === 'fix'),
          certificateId: prove?.proof?.certificate.id ?? null,
        });
      } else if ('message' in steps && /404|not found|no such project/i.test(steps.message)) {
        setGone(true);
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [projectId]);

  async function start() {
    setStarting(true);
    setFailure(null);
    const r = await createProject(API, 'shifa', fetch, 'recorded');
    if (r.ok) router.replace(tourUrl(r.project.id));
    else setFailure(r);
    setStarting(false);
  }

  const progress = tourProgress(state);
  const proving = state.fixed && !state.certificateId;

  return (
    <section aria-labelledby="tour-title" className="mt-6" data-testid="judge-tour">
      <h2 id="tour-title" className="text-xl font-semibold">
        {t('title')}
      </h2>
      <p className="mt-2 max-w-3xl text-bone/85">{t('intro')}</p>
      {gone ? (
        <p role="alert" className="mt-4 text-sm text-candle">
          {t('gone')}
        </p>
      ) : null}
      <ol className="mt-6 space-y-3" data-testid="tour-steps">
        {TOUR_STEPS.map((step, i) => {
          const done = progress.done.includes(step);
          const current = !done && progress.current === step;
          const href = gone ? null : tourLink(step, state);
          return (
            <li
              key={step}
              data-testid="tour-step"
              data-step={step}
              data-state={done ? 'done' : current ? 'current' : 'next'}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'rounded-xl border p-4',
                current ? 'border-ectoplasm bg-ectoplasm/5' : 'border-bone/15',
                !done && !current && 'opacity-75',
              )}
            >
              <h3 className="font-mono text-sm text-phosphor">
                {/* dir="ltr": on the Urdu page "1." would otherwise show as ".1". */}
                <span aria-hidden="true" dir="ltr">
                  {i + 1}.
                </span>{' '}
                {t(`steps.${step}.title`)}
                {done ? <span className="ms-2 text-xs text-ectoplasm">{t('done')}</span> : null}
              </h3>
              <p className="mt-1 text-sm text-bone/85">{t(`steps.${step}.why`)}</p>
              {step === 'exorcise' && proving ? (
                <p role="status" className="mt-2 text-sm text-candle" data-testid="tour-proving">
                  {t('proving')}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {step === 'pick' && (!state.projectId || gone) ? (
                  <Button type="button" onClick={start} disabled={starting} size="sm">
                    {starting ? t('starting') : t('start')}
                  </Button>
                ) : null}
                {step === 'pick' && state.projectId && !gone ? (
                  <>
                    <span className="text-xs text-bone/75">{t('started')}</span>
                    <Link
                      href="/playground"
                      className="text-xs underline underline-offset-4 hover:text-phosphor"
                    >
                      {t('again')}
                    </Link>
                  </>
                ) : null}
                {step !== 'pick' && href ? (
                  <Button asChild size="sm" variant={current ? 'primary' : 'secondary'}>
                    <Link href={href}>{t(`steps.${step}.open`)}</Link>
                  </Button>
                ) : null}
              </div>
              {step === 'pick' && failure ? (
                <p role="alert" className="mt-2 text-xs text-bone">
                  {t(`failed.${failure.reason}`)}
                  {'message' in failure ? ` ${failure.message}` : ''}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
