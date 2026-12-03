import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { JudgeTour } from '../../components/JudgeTour';
import { PageShell } from '../../components/PageShell';
import { RuleTryout } from '../../components/RuleTryout';
import { isProjectId } from '../../lib/projects';

type Props = { searchParams: Promise<{ project?: string | string[] }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('playground');
  return { title: `${t('title')} · Afterlife` };
}

/** The Judge Playground (Prompt 92): the guided path first, then "Try a rule". */
export default async function PlaygroundPage({ searchParams }: Props) {
  const t = await getTranslations('playground');
  const { project } = await searchParams;
  const id = Array.isArray(project) ? project[0] : project;
  return (
    <PageShell title={t('title')}>
      <p className="mt-2 max-w-3xl text-bone/80">{t('subtitle')}</p>
      <JudgeTour projectId={id && isProjectId(id) ? id.toLowerCase() : null} />
      <div className="mt-16">
        <RuleTryout />
      </div>
    </PageShell>
  );
}
