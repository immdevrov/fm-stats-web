import { test, expect, type Page } from '@playwright/test';
import { seedPlayersAndCompareList, seedSettings } from './helpers/seed';

const MY_CLUB = 'My FC';

type Seed = { uid: number; name: string; overrides: Record<string, unknown> };

async function seedLeague(page: Page, extra: Seed[] = []) {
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
      ...extra,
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

test('the legend hides league points and under-900 players, and shows them again', async ({ page }) => {
  await seedLeague(page, [
    { uid: 11, name: 'Kid Rookie', overrides: { Club: MY_CLUB, Mins: 600, xAPer90: 0.2, NPxGPer90: 0.3 } },
  ]);
  await page.goto('/my-team/charts');

  const card = page.locator('[data-chart-id="creator-scorer"]');
  const league = card.locator('[data-group="league"]');
  const rookie = card.locator('[data-group="squad"][data-uid="11"]');
  const regular = card.locator('[data-group="squad"][data-uid="1"]');
  await expect(rookie).toHaveCount(1);
  const leagueCount = await league.count();
  expect(leagueCount).toBeGreaterThan(0);

  const leagueToggle = card.getByRole('button', { name: 'League', exact: true });
  await leagueToggle.click();
  await expect(leagueToggle).toHaveAttribute('aria-pressed', 'false');
  await expect(league).toHaveCount(0);
  await expect(regular).toHaveCount(1);
  await expect(card.locator('[data-guide="medians"]')).toHaveCount(1);

  const smallToggle = card.getByRole('button', { name: 'Under 900 min', exact: true });
  await smallToggle.click();
  await expect(rookie).toHaveCount(0);
  await expect(regular).toHaveCount(1);

  await leagueToggle.click();
  await smallToggle.click();
  await expect(league).toHaveCount(leagueCount);
  await expect(rookie).toHaveCount(1);
});

test('a chart enlarges into a dialog that shares its settings', async ({ page }) => {
  await seedLeague(page);
  await page.goto('/my-team/charts');

  const card = page.locator('[data-chart-id="creator-scorer"]');
  await card.getByRole('button', { name: 'Enlarge chart' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Creator or scorer?' })).toBeVisible();
  const cardHeight = (await card.locator('svg[data-chart]').boundingBox())!.height;
  const dialogHeight = (await dialog.locator('svg[data-chart]').boundingBox())!.height;
  expect(dialogHeight).toBeGreaterThan(cardHeight);

  await dialog.getByRole('button', { name: 'League', exact: true }).click();
  await expect(dialog.locator('[data-group="league"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(card.locator('[data-group="league"]')).toHaveCount(0);
});

test('the top-right zone is tinted good and the bottom-left weak', async ({ page }) => {
  await seedLeague(page);
  await page.goto('/my-team/charts');

  const card = page.locator('[data-chart-id="creator-scorer"]');
  await expect(card.locator('[data-zone]')).toHaveCount(2);
  const good = (await card.locator('[data-zone="good"]').boundingBox())!;
  const weak = (await card.locator('[data-zone="weak"]').boundingBox())!;
  expect(good.x).toBeGreaterThan(weak.x);
  expect(good.y).toBeLessThan(weak.y);
});
