// Prompt 92: the Judge Playground. From /playground, a recorded run of Shifa, every step of the
// guided path, Fix on the Y2K ghost, the certificate verifying, and the reborn app. Tagged @smoke,
// so `pnpm smoke:prod <url>` runs it against the deployed site too, where the Fix's proof runs on
// the real 1998 program (about 6 minutes on the server).
import { expect, test, type Page } from '@playwright/test';

const LOCAL_API = 'http://localhost:4000';

const tourStep = (page: Page, step: string) =>
  page.getByTestId('judge-tour').locator(`[data-testid="tour-step"][data-step="${step}"]`);

test('the guided path goes from a recorded run to a verified certificate and the reborn app @smoke', async ({
  page,
}) => {
  test.setTimeout(900_000);
  await page.goto('/playground');
  await expect(page.getByRole('heading', { level: 1, name: 'Judge Playground' })).toBeVisible();
  await expect(page).toHaveTitle('Judge Playground · Afterlife');
  await expect(tourStep(page, 'pick')).toHaveAttribute('data-state', 'current');
  // "Try a rule" is still there, under the path.
  await expect(page.getByRole('heading', { name: 'Try a rule' })).toBeVisible();

  await page.getByRole('button', { name: 'Start with a recorded run of Shifa' }).click();
  await expect(page).toHaveURL(/\/playground\?project=[0-9a-f-]{36}$/, { timeout: 30_000 });
  const id = new URL(page.url()).searchParams.get('project')!;

  // The recorded run finishes its six steps; the path waits at the Fix, with the steps before it done.
  await expect(tourStep(page, 'exorcise')).toHaveAttribute('data-state', 'current', {
    timeout: 240_000,
  });
  for (const step of ['pick', 'possess', 'rules', 'proof'])
    await expect(tourStep(page, step)).toHaveAttribute('data-state', 'done');
  await expect(
    tourStep(page, 'rules').getByRole('link', { name: 'See the rules' }),
  ).toHaveAttribute('href', `/raise/${id}?tab=soul`);

  // A refresh keeps the place.
  await page.reload();
  await expect(tourStep(page, 'exorcise')).toHaveAttribute('data-state', 'current', {
    timeout: 30_000,
  });

  // Fix the Y2K ghost where the path sends the judge.
  await tourStep(page, 'exorcise').getByRole('link', { name: 'Open the Exorcism tab' }).click();
  await expect(page).toHaveURL(new RegExp(`/raise/${id}\\?tab=exorcism$`));
  const y2k = page.locator(
    '[data-testid="ghost-card"][data-code="two-digit-year:medicine.expiry"]',
  );
  await y2k.getByRole('button', { name: 'Fix', exact: true }).click();
  await expect(y2k).toHaveCount(0);

  // Back on the path: the fixed app is proved again, then the certificate opens and verifies.
  await page.goto(`/playground?project=${id}`);
  await expect(tourStep(page, 'bill')).toHaveAttribute('data-state', 'current', {
    timeout: 720_000,
  });
  await expect(tourStep(page, 'certificate')).toHaveAttribute('data-state', 'done');
  await tourStep(page, 'certificate').getByRole('link', { name: 'Open the certificate' }).click();
  await expect(page).toHaveURL(/\/verify\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole('status').filter({ hasText: 'Valid: signed with the Afterlife key' }),
  ).toBeVisible({ timeout: 60_000 });

  // The last step opens the reborn app.
  await page.goto(`/playground?project=${id}`);
  await tourStep(page, 'bill').getByRole('link', { name: 'Open the reborn app' }).click();
  await expect(page).toHaveURL(new RegExp(`/vessel/${id}$`));
  await expect(page.getByRole('button', { name: 'Save bill' }).first()).toBeVisible({
    timeout: 60_000,
  });

  if (!process.env.BASE_URL) await page.request.delete(`${LOCAL_API}/api/projects/${id}`);
});

test('the guided path reads right to left in Urdu, with the step numbers kept as "1." @smoke', async ({
  page,
}) => {
  await page.goto('/playground');
  await page.getByRole('button', { name: 'اردو' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'رہنما راستہ' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const first = page.getByTestId('judge-tour').locator('[data-testid="tour-step"]').first();
  await expect(first.locator('span[dir="ltr"]')).toHaveText('1.');
  await expect(first).toContainText('ایک مردہ ایپ چنیں');
});
