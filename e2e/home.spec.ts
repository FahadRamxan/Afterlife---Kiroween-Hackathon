import { expect, test } from '@playwright/test';

test('landing shows the Afterlife heading and tagline', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Afterlife' })).toBeVisible();
  await expect(page.getByText('Software that outlives its source code.')).toBeVisible();
});

test('landing says who it is for, how it works and that the samples are ours', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2, name: 'Who it is for' })).toBeVisible();
  await expect(page.getByText(/S\.R\.O\. 709 and S\.R\.O\. 1413/)).toBeVisible();
  const steps = page.getByRole('heading', { level: 2, name: 'How it works' });
  await expect(steps).toBeVisible();
  for (const step of ['Possess', 'Archaeology', 'Rebirth', 'Undertake', 'Prove', 'Exorcise'])
    await expect(page.getByRole('heading', { level: 3, name: step, exact: true })).toBeVisible();
  await expect(page.getByText(/written by our team in 2026/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'How we used Kiro' })).toHaveAttribute(
    'href',
    /docs\/kiro-usage\.md$/,
  );
});

test('the landing buttons go to how it works and to the Graveyard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'How it works' }).click();
  await expect(page).toHaveURL(/#how$/);
  await expect(page.getByRole('heading', { level: 2, name: 'How it works' })).toBeInViewport();
  await page.getByRole('link', { name: 'Raise a dead app' }).click();
  await expect(page).toHaveURL(/\/graveyard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'The Graveyard' })).toBeVisible();
});
