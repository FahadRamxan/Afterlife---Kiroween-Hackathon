// Prompts 86 and 87: the FBR digital invoice in the reborn app. A bill saved online gets its FBR
// invoice number (from the simulated sandbox: the e2e API has no FBR token) with a QR code, on the
// receipt and in its printout; a bill saved offline waits and gets its number when the phone is
// back online. The Soul tab says why now. After a save the totals card no longer covers the
// receipt, and "Start a new bill" clears it.
import { expect, test, type Page } from '@playwright/test';
import { API, raiseShifaWithSoul } from './helpers/raise';

async function openVessel(page: Page) {
  const id = await raiseShifaWithSoul(page);
  await page.goto(`/raise/${id}?tab=soul`);
  await expect(page.getByTestId('why-now')).toContainText(
    'Your old program cannot issue FBR digital invoices.',
    { timeout: 30_000 },
  );
  await page.getByRole('link', { name: 'Open the reborn app' }).click();
  await expect(page).toHaveURL(new RegExp(`/vessel/${id}$`));
  await expect(page.getByTestId('vessel-app')).toBeVisible({ timeout: 30_000 });
  return id;
}

async function billOfInsulin(page: Page, qty: number) {
  const find = page.getByRole('combobox', { name: 'Add a Medicine' });
  await find.fill('insu');
  await page
    .getByRole('option')
    .getByRole('button', { name: /INSULIN MIXTARD 10ML/ })
    .click();
  for (let i = 1; i < qty; i++)
    await page.getByRole('button', { name: 'One more on line 1' }).click();
  await page.getByRole('button', { name: 'Save bill' }).click();
}

const FBR_NUMBER = /^1234567DI\d{13}$/;

test.describe('the FBR digital invoice', () => {
  test.setTimeout(180_000);

  test('a bill gets its FBR number and QR code, on the receipt and in its printout', async ({
    page,
  }) => {
    const id = await openVessel(page);
    await page.getByLabel('Customer (blank: walk-in)').fill('C0002');
    await billOfInsulin(page, 2);
    await expect(page.getByTestId('vessel-saved')).toHaveText(
      'Bill 9807-0001 saved. Total Rs 1,521.00.',
    );
    const fbr = page.getByTestId('vessel-fbr');
    await expect(fbr).toHaveAttribute('data-phase', 'issued', { timeout: 30_000 });
    await expect(fbr.getByTestId('vessel-fbr-number')).toHaveText(FBR_NUMBER);
    await expect(fbr.getByTestId('vessel-fbr-label')).toContainText(
      'FBR-ready (sandbox, simulated)',
    );
    await expect(fbr.getByTestId('vessel-fbr-qr').locator('svg')).toBeVisible();
    await expect(fbr).toContainText('only within 72 hours');
    await expect(fbr).toContainText('Seller: Shifa Medical Store, NTN 1234567 (sample values');
    // The printed receipt carries the number too.
    await expect(page.getByTestId('vessel-receipt')).toContainText('FBR INVOICE NO');
    await expect(page.getByTestId('vessel-receipt')).toContainText(
      'FBR-READY (SANDBOX, SIMULATED)',
    );

    // After the save the totals card is not sticky, so it cannot cover the receipt; then a new bill.
    await expect(page.getByTestId('vessel-totals')).toHaveClass(/\bstatic\b/);
    await page.getByTestId('vessel-new-bill').click();
    await expect(page.getByTestId('vessel-receipt')).toHaveCount(0);
    await expect(page.getByTestId('vessel-totals')).toHaveClass(/\bsticky\b/);
    await page.request.delete(`${API}/api/projects/${id}`);
  });

  test('a bill saved offline waits, and gets its FBR number when the phone is back online', async ({
    page,
    context,
  }) => {
    const id = await openVessel(page);
    await context.setOffline(true);
    await billOfInsulin(page, 1);
    const fbr = page.getByTestId('vessel-fbr');
    await expect(fbr).toHaveAttribute('data-phase', 'waiting', { timeout: 30_000 });
    await expect(fbr).toContainText('No network: the invoice waits on this phone');
    await context.setOffline(false);
    await expect(fbr).toHaveAttribute('data-phase', 'issued', { timeout: 30_000 });
    await expect(fbr.getByTestId('vessel-fbr-number')).toHaveText(FBR_NUMBER);
    await page.request.delete(`${API}/api/projects/${id}`);
  });
});
