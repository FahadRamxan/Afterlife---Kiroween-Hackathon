// Prompt 97: no serious axe violations on any route, in English and in Urdu, including a real
// raised project with each of its tabs and its reborn app; every page fits a 360 px phone with no
// sideways scrolling; the raise page's tabs work with the keyboard alone.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { API, raiseShifa } from './helpers/raise';

// The a11y-check Kiro hook sets A11Y_ROUTES to the pages that were just saved.
// Without it, every known route is checked.
const routes = (
  process.env.A11Y_ROUTES ??
  '/,/graveyard,/raise/shifa,/vessel/demo,/verify/demo,/playground,/design,/docs/mcp'
)
  .split(',')
  .filter(Boolean);

async function serious(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
}

/** Switches the page to Urdu; false for a page prerendered in English only (/docs/mcp). */
async function inUrdu(page: Page): Promise<boolean> {
  await page.context().addCookies([{ name: 'afterlife-locale', value: 'ur', url: page.url() }]);
  await page.reload();
  return (await page.locator('html').getAttribute('dir')) === 'rtl';
}

for (const route of routes) {
  test(`no serious axe violations on ${route}, in English and in Urdu`, async ({ page }) => {
    await page.goto(route);
    expect(await serious(page)).toEqual([]);
    if (await inUrdu(page)) expect(await serious(page)).toEqual([]);
    else expect(route).toBe('/docs/mcp');
  });

  test(`${route} fits a 360 px phone with no sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(route);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('a raised project: every tab and its reborn app, in English and Urdu, with no serious violations', async ({
  page,
}) => {
  const id = await raiseShifa(page, { recorded: true });
  for (const tab of ['possession', 'soul', 'proof', 'exorcism', 'ghost-twin', 'living-soul']) {
    await page.goto(`/raise/${id}?tab=${tab}`);
    await expect(page.getByRole('tab', { selected: true })).toBeVisible();
    expect(await serious(page), `the ${tab} tab`).toEqual([]);
  }
  await page.goto(`/vessel/${id}`);
  await expect(page.getByTestId('vessel-app')).toBeVisible({ timeout: 30_000 });
  expect(await serious(page), 'the reborn app').toEqual([]);
  expect(await inUrdu(page)).toBe(true);
  await expect(page.getByTestId('vessel-app')).toBeVisible({ timeout: 30_000 });
  expect(await serious(page), 'the reborn app in Urdu').toEqual([]);
  await page.goto(`/raise/${id}?tab=soul`);
  expect(await serious(page), 'the Soul tab in Urdu').toEqual([]);
  await page.request.delete(`${API}/api/projects/${id}`);
});

test('the raise page tabs work with the keyboard alone', async ({ page }) => {
  const id = await raiseShifa(page, { recorded: true });
  const possession = page.getByRole('tab', { name: 'Possession', exact: true });
  await possession.focus();
  await expect(possession).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const soul = page.getByRole('tab', { name: 'Soul', exact: true });
  await expect(soul).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(soul).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(new RegExp(`/raise/${id}\\?tab=soul$`));
  await page.request.delete(`${API}/api/projects/${id}`);
});
