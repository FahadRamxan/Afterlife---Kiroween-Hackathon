import { Button, CRTFrame, GhostCursor } from '@afterlife/ui';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { loadCatalog } from '../lib/graveyard';
import { REPO_URL } from '../lib/readme';

/** The six steps of a raise, in the order the Raise page runs them. */
const STEPS = ['possess', 'archaeology', 'rebirth', 'undertake', 'prove', 'exorcise'] as const;

/** Shifa's "Choice:" prompt on its main menu, where the old app waits for a key. */
const CHOICE = { col: 40, row: 18 };

export default function Home() {
  const t = useTranslations('home');
  const shifa = loadCatalog().apps.find((a) => a.id === 'shifa');
  return (
    <main className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_auto]">
        <div>
          <h1 className="font-mono text-4xl font-semibold text-phosphor">{t('title')}</h1>
          <p className="mt-4 text-lg">{t('tagline')}</p>
          <p className="mt-1 text-bone/75">{t('subline')}</p>
          <p className="mt-6 max-w-xl text-bone/90">{t('pitch')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/graveyard">{t('cta')}</Link>
            </Button>
            <Button asChild variant="secondary">
              <a href="#how">{t('how')}</a>
            </Button>
          </div>
        </div>
        {shifa ? (
          <CRTFrame label={t('screen')} className="w-full max-w-md justify-self-center">
            <div className="relative text-[5.4px] leading-[1.25] sm:text-[8px]">
              <pre aria-hidden="true">{shifa.preview.join('\n')}</pre>
              <GhostCursor col={CHOICE.col} row={CHOICE.row} />
            </div>
          </CRTFrame>
        ) : null}
      </section>

      <section aria-labelledby="who" className="mt-20">
        <h2 id="who" className="text-2xl font-semibold">
          {t('who.title')}
        </h2>
        <p className="mt-4 max-w-3xl">{t('who.people')}</p>
        <p className="mt-3 max-w-3xl">{t('who.whyNow')}</p>
        <p className="mt-3 max-w-3xl text-bone/80">{t('who.dos')}</p>
        <p className="mt-3 text-sm">
          <a
            className="underline underline-offset-4 hover:text-phosphor"
            href={`${REPO_URL}/blob/main/docs/who-it-is-for.md`}
            target="_blank"
            rel="noreferrer"
          >
            {t('who.sources')}
          </a>
        </p>
      </section>

      <section aria-labelledby="how" className="mt-20 scroll-mt-8">
        <h2 id="how" className="text-2xl font-semibold">
          {t('steps.title')}
        </h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step} className="rounded-xl border border-bone/15 p-4">
              <h3 className="font-mono text-sm text-phosphor">
                {/* dir="ltr": on the Urdu page "1." would otherwise show as ".1". */}
                <span aria-hidden="true" dir="ltr">
                  {i + 1}.
                </span>{' '}
                {t(`steps.${step}.name`)}
              </h3>
              <p className="mt-2 text-sm text-bone/85">{t(`steps.${step}.text`)}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-3xl text-sm text-bone/75">{t('honest')}</p>
      </section>

      <section aria-labelledby="kiro" className="mt-20">
        <h2 id="kiro" className="text-2xl font-semibold">
          {t('kiro.title')}
        </h2>
        <p className="mt-4 max-w-3xl">{t('kiro.text')}</p>
        <p className="mt-3 text-sm">
          <a
            className="underline underline-offset-4 hover:text-phosphor"
            href={`${REPO_URL}/blob/main/docs/kiro-usage.md`}
            target="_blank"
            rel="noreferrer"
          >
            {t('kiro.link')}
          </a>
        </p>
      </section>
    </main>
  );
}
