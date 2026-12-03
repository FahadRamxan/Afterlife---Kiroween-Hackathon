// Prompt 95: the golden e2e, without the model (the live server has none). One recorded run of
// Shifa through every step a judge sees: possession, the rules, the proof, the Fix of its Y2K ghost,
// the certificate verifying in the browser, a bill in the reborn app with its FBR invoice number
// (and one made offline that gets its number back online), and a day of Ghost Twin. Tagged @smoke,
// so `pnpm smoke:prod <url>` runs it against the live site.
import { expect, test } from '@playwright/test';

const LOCAL_API = 'http://localhost:4000';
const FBR_NUMBER = /^\d{7}DI\d{13}$/;

test('the golden path: raise, rules, proof, Fix, certificate, an FBR bill online and offline, a twin day @smoke', async ({
  page,
  context,
}) => {
  test.setTimeout(1_200_000);

  // 1. Raise: a recorded run of the real 1998 program, all six steps.
  await page.goto('/graveyard');
  await page.getByRole('button', { name: 'Watch a recorded run of Shifa Medical Store' }).click();
  await expect(page).toHaveURL(/\/raise\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const id = page.url().split('/').at(-1)!;
  await expect(page.getByTestId('steps').getByRole('progressbar')).toHaveAccessibleName(
    /^6 of 6 steps run/,
    { timeout: 240_000 },
  );

  // 2. Possession: the screens it found.
  await page.getByRole('tab', { name: 'Possession', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toContainText('screens found', { timeout: 30_000 });

  // 3. The rules, in plain words.
  await page.getByRole('tab', { name: 'Soul', exact: true }).click();
  await expect(page.getByTestId('rule-bill-gst').getByTestId('rule-en')).toHaveText(
    'GST: 17% of the subtotal less the discount, rounded down to the paisa.',
    { timeout: 30_000 },
  );

  // 4. The proof: the differences are the old app's own ghosts.
  await page.getByRole('tab', { name: 'Proof', exact: true }).click();
  await expect(page.getByTestId('proof-ghosts')).toBeVisible({ timeout: 30_000 });

  // 5. Exorcise: Fix the Y2K ghost; the fixed app is proved again on the real program.
  await page.getByRole('tab', { name: 'Exorcism', exact: true }).click();
  const y2k = page.locator(
    '[data-testid="ghost-card"][data-code="two-digit-year:medicine.expiry"]',
  );
  await y2k.getByRole('button', { name: 'Fix', exact: true }).click();
  await expect(y2k).toHaveCount(0);

  // 6. The certificate: issued, then verified in the browser.
  await page.getByRole('tab', { name: 'Proof', exact: true }).click();
  const issued = page.getByTestId('proof-certificate');
  await expect(issued).toContainText('Rebirth Certificate issued', { timeout: 900_000 });
  await issued.getByRole('link', { name: 'Verify it' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Valid: signed with the Afterlife key' }),
  ).toBeVisible({ timeout: 60_000 });

  // 7. The reborn app: a bill with its FBR invoice number.
  await page.goto(`/vessel/${id}`);
  await expect(page.getByTestId('vessel-app')).toBeVisible({ timeout: 60_000 });
  const sell = async () => {
    await page.getByRole('combobox', { name: 'Add a Medicine' }).fill('pan5');
    await page.getByRole('combobox', { name: 'Add a Medicine' }).press('Enter');
    await page.getByTestId('vessel-totals').getByRole('button', { name: 'Save bill' }).click();
  };
  await sell();
  const fbr = page.getByTestId('vessel-fbr');
  await expect(fbr).toHaveAttribute('data-phase', 'issued', { timeout: 60_000 });
  await expect(fbr.getByTestId('vessel-fbr-number')).toHaveText(FBR_NUMBER);

  // 8. Offline: the bill is saved, its invoice waits, and gets its number back online.
  await page.getByTestId('vessel-new-bill').click();
  await context.setOffline(true);
  await sell();
  await expect(fbr).toHaveAttribute('data-phase', 'waiting', { timeout: 30_000 });
  await context.setOffline(false);
  await expect(fbr).toHaveAttribute('data-phase', 'issued', { timeout: 60_000 });

  // 9. A day of Ghost Twin: every transaction of the day replayed and matched.
  await page.goto(`/raise/${id}?tab=ghost-twin`);
  const twin = page.getByTestId('ghost-twin');
  await twin.getByRole('button', { name: 'Simulate a day in the shop (1998-07-15)' }).click();
  await expect(twin.locator('[data-testid="twin-day"][data-date="1998-07-15"]')).toHaveAttribute(
    'data-candle',
    'matched',
    { timeout: 180_000 },
  );

  if (!process.env.BASE_URL) await page.request.delete(`${LOCAL_API}/api/projects/${id}`);
});
