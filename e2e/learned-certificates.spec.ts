// @spec learned-certificates#3.3 Prompt 81 done when: Iqra's unfinished action shows "not reborn
// yet". Its recorded run, made without a model: the Archaeologist did not find how the old app works
// out Iqra's fees, so the Surgeon published nothing, and the Proof tab says what the action is
// missing instead of failing 50 of 50 cases.
import { expect, test } from '@playwright/test';
async function raiseRecorded(page: import('@playwright/test').Page, name: string) {
  test.setTimeout(240_000);
  await page.goto('/graveyard');
  await page.getByRole('button', { name: `Watch a recorded run of ${name}` }).click();
  await expect(page).toHaveURL(/\/raise\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  await expect(page.getByTestId('steps').getByRole('progressbar')).toHaveAccessibleName(
    /^6 of 6 steps run/,
    { timeout: 180_000 },
  );
}
for (const [name, actions, missing] of [
  ['Iqra School Fees', ['Add a payment'], 'payment FEE'],
] as const)
  test(`${name}: each unfinished action is "not reborn yet", with what it is missing`, async ({
    page,
  }) => {
    await raiseRecorded(page, name);
    await page.getByRole('tab', { name: 'Proof', exact: true }).click();
    const list = page.getByTestId('proof-not-reborn');
    await expect(list).toContainText('Not reborn yet, so not proved:', { timeout: 30_000 });
    for (const a of actions) await expect(list).toContainText(a);
    await expect(list).toContainText(missing);
    // No case was run, so none differs: the certificate line says why there is none.
    await expect(page.getByTestId('proof-certificate')).toContainText(
      'No action is reborn yet, so there is nothing to prove',
    );
  });

// @spec blind-test#5.3 Prompt 82 done when: without a model, Barkat's two actions are reborn and
// proved. Its recorded run learned KIND and BALANCE per action ("S" and add on a sale, "P" and
// subtract on a payment), so both actions are published and both are in the proof.
test('Barkat Kiryana Ledger: both actions reborn and proved, its rules per action', async ({
  page,
}) => {
  await raiseRecorded(page, 'Barkat Kiryana Ledger');
  await page.getByRole('tab', { name: 'Soul', exact: true }).click();
  const panel = page.getByRole('tabpanel');
  await expect(
    panel.getByTestId('rule-actions').filter({ hasText: 'Only on: Sale on credit' }),
  ).toHaveCount(2, { timeout: 30_000 });
  await expect(
    panel.getByTestId('rule-actions').filter({ hasText: 'Only on: Payment received' }),
  ).toHaveCount(2);
  await page.getByRole('tab', { name: 'Proof', exact: true }).click();
  await expect(page.getByTestId('proof-counter')).toHaveText(
    /^50 \/ 50 cases · \d+ differences?$/,
    {
      timeout: 60_000,
    },
  );
  await expect(page.getByTestId('proof-not-reborn')).toHaveCount(0);
});
