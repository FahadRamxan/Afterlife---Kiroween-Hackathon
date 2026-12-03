// Prompt 93: the raise page in words a judge reads. A recorded run of Shifa: its learned rules in
// plain words (English and Urdu) with the expression under them, a plain sentence under each tab,
// the Proof tab sending the differences to the Exorcism tab, a refresh keeping the place, the
// verify page's own title, and on a phone the tabs first and the finished steps folded away.
import { expect, test } from '@playwright/test';
import { API, raiseShifa } from './helpers/raise';

test('learned rules read in plain words, with the code under them, in English and Urdu', async ({
  page,
}) => {
  const id = await raiseShifa(page, { recorded: true });
  await page.getByRole('tab', { name: 'Soul', exact: true }).click();
  const gst = page.getByTestId('rule-bill-gst');
  await expect(gst.getByTestId('rule-en')).toHaveText(
    'GST: 17% of the subtotal less the discount, rounded down to the paisa.',
    { timeout: 30_000 },
  );
  await expect(gst.locator('pre code')).toHaveText(
    'trunc((bill.subtotal - bill.discount) * 0.17, 2)',
  );
  await expect(page.getByTestId('rule-bill-discount').getByTestId('rule-en')).toHaveText(
    'Discount: 10% of the subtotal, rounded down to the paisa, when the subtotal is over Rs 5,000; otherwise none.',
  );
  // The Urdu reads first on the Urdu page.
  await page.getByRole('button', { name: 'اردو' }).click();
  await expect(page.getByTestId('rule-bill-gst').getByTestId('rule-ur')).toHaveText(
    'جی ایس ٹی: (ذیلی ٹوٹل منفی رعایت) کا 17%، پیسے تک کاٹ کر۔',
    { timeout: 30_000 },
  );
  await page.request.delete(`${API}/api/projects/${id}`);
});

test('every tab says what it is; the Proof tab sends its differences to the Exorcism tab', async ({
  page,
}) => {
  const id = await raiseShifa(page, { recorded: true });
  for (const [tab, words] of [
    ['Possession', 'The Possessor explores the old program by itself'],
    ['Soul', 'What the Archaeologist found'],
    ['Exorcism', 'The old app’s own bugs'],
  ] as const) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.getByRole('tabpanel').getByTestId('tab-intro')).toContainText(words);
  }
  await page.getByRole('tab', { name: 'Proof', exact: true }).click();
  const ghosts = page.getByTestId('proof-ghosts');
  await expect(ghosts).toContainText('The Exorcist found 2 ghosts in the old app itself', {
    timeout: 30_000,
  });
  await ghosts.getByRole('link', { name: 'Open the Exorcism tab' }).click();
  await expect(page).toHaveURL(new RegExp(`/raise/${id}\\?tab=exorcism$`));
  await expect(page.getByRole('tab', { name: 'Exorcism', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.request.delete(`${API}/api/projects/${id}`);
});

test('a refresh mid-run keeps the tab and never moves the run back', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/graveyard');
  await page.getByRole('button', { name: 'Watch a recorded run of Shifa Medical Store' }).click();
  await expect(page).toHaveURL(/\/raise\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  const id = page.url().split('/').at(-1)!;
  await page.getByRole('tab', { name: 'Proof', exact: true }).click();
  const candle = page.getByTestId('steps').getByRole('progressbar');
  await expect(candle).toBeVisible({ timeout: 30_000 });
  const before = Number(await candle.getAttribute('aria-valuenow'));
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/raise/${id}\\?tab=proof$`));
  await expect(page.getByRole('tab', { name: 'Proof', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(candle).toBeVisible({ timeout: 30_000 });
  expect(Number(await candle.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(before);
  await expect(candle).toHaveAccessibleName(/^6 of 6 steps run/, { timeout: 180_000 });
  await page.request.delete(`${API}/api/projects/${id}`);
});

test('the verify page has its own title', async ({ page }) => {
  await page.goto('/verify/00000000-0000-4000-8000-000000000000');
  await expect(page).toHaveTitle('Verify a certificate · Afterlife');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('the tabs come first, and the finished steps fold away until asked for', async ({
    page,
  }) => {
    const id = await raiseShifa(page, { recorded: true });
    const tabs = await page.getByRole('tablist').boundingBox();
    const steps = await page.getByRole('heading', { name: 'Rebirth steps' }).boundingBox();
    expect(tabs!.y).toBeLessThan(steps!.y);
    await expect(page.getByTestId('step-possess')).toHaveCount(0);
    await page.getByTestId('steps-show').click();
    await expect(page.getByTestId('step-possess')).toBeVisible();
    await page.request.delete(`${API}/api/projects/${id}`);
  });
});
