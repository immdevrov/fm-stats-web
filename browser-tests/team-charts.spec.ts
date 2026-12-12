import { test, expect, type Page } from '@playwright/test';
import { seedPlayersAndCompareList, seedSettings } from './helpers/seed';

const MY_CLUB = 'My FC';

async function seedLeague(page: Page) {
  await page.goto('/import');
  await expect(page.getByRole('heading', { name: 'Import Player Data' })).toBeVisible();
  const striker = (uid: number, name: string, overrides: Record<string, unknown> = {}) => ({
    uid,
    name,
    overrides: { Club: 'Test FC', xAPer90: uid / 20, NPxGPer90: uid / 10, ...overrides },
  });
  await seedPlayersAndCompareList(
    page,
    [
      striker(1, 'Zed Finisher', { Club: MY_CLUB }),
      striker(2, 'Ann Two'),
      striker(3, 'Bea Three'),
      striker(4, 'Cat Four'),
      striker(5, 'Dee Five'),
      striker(6, 'Eve Six'),
      striker(7, 'Fay Wide', { Position: [{ type: 'ST' }, { type: 'AM', side: ['L'] }] }),
      striker(8, 'Gus Middle', { Position: [{ type: 'M', side: ['C'] }] }),
      striker(9, 'Hal Abroad', { Division: 'Other League' }),
      striker(10, 'Ivy Fresh', { Mins: 600 }),
    ],
    []
  );
  await seedSettings(page, { myClub: MY_CLUB });
}

test('a squad player is labelled on the chart and opens his profile', async ({ page }) => {
  await seedLeague(page);
  await page.goto('/my-team/charts');

  const card = page.locator('[data-chart-id="creator-scorer"]');
  const point = card.locator('[data-group="squad"][data-uid="1"]');
  await expect(point.getByText('Finisher', { exact: true })).toBeVisible();

  await point.click();
  await expect(page).toHaveURL(/\/players\/1$/);
});

test('the position filter plots every player in any chosen role exactly once', async ({ page }) => {
  await seedLeague(page);
  await page.goto('/my-team/charts');

  const card = page.locator('[data-chart-id="creator-scorer"]');
  await card.getByRole('button', { name: 'Attacking mid', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Attacking mid', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(card.getByRole('button', { name: 'Winger', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByRole('button', { name: 'Striker', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await expect(card.locator('[data-group="league"][data-uid="7"]')).toHaveCount(1);
  const uids = await card
    .locator('[data-group][data-uid]')
    .evaluateAll((nodes) => nodes.map((n) => Number(n.getAttribute('data-uid'))));
  expect(uids.toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});
