import { test, expect } from '@playwright/test';
import { seedSnapshots, seedLeagueRankings } from './helpers/seed';
import type { PlayerPositions } from '../src/fields/positions';

async function openEditorFor(page: import('@playwright/test').Page, position: PlayerPositions) {
  const strikers = Array.from({ length: 10 }, (_, i) => ({ uid: 100 + i, name: `Striker ${i}` }));
  const fullbacks = Array.from({ length: 10 }, (_, i) => ({
    uid: 200 + i,
    name: `Fullback ${i}`,
    position: [{ type: 'D', side: ['L'] }] as PlayerPositions,
  }));
  await page.goto('/import');
  await seedSnapshots(page, [
    { id: 's', date: '2035-01-24', players: [{ uid: 1, name: 'Subject', position }, ...strikers, ...fullbacks] },
  ]);
  await seedLeagueRankings(page, ['Premier League']);
  await page.goto('/players/1');
  await expect(page.getByText(/Compared to \d+ players/)).toBeVisible();
  await page.getByText('✎').click();
  return page.getByRole('dialog');
}

function positionOption(dialog: import('@playwright/test').Locator, type: string) {
  return dialog.locator('label').filter({ hasText: new RegExp(`^${type}$`) });
}

test('moving a player out of the role on screen keeps the profile up', async ({ page }) => {
  const dialog = await openEditorFor(page, [{ type: 'ST', side: ['C'] }]);
  await positionOption(dialog, 'ST').click();
  await positionOption(dialog, 'D').click();
  await positionOption(dialog, 'D').locator('xpath=..').getByText('L', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText('D(L)', { exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Fullback' })).toHaveAttribute('aria-selected', 'true');
});

test('a sideless DM can be saved and survives an edit', async ({ page }) => {
  const dialog = await openEditorFor(page, [{ type: 'DM' }]);
  const save = dialog.getByRole('button', { name: 'Save' });
  await expect(save).toBeEnabled();

  await positionOption(dialog, 'M').click();
  await positionOption(dialog, 'M').locator('xpath=..').getByText('C', { exact: true }).click();
  await save.click();

  await expect(page.getByText('DM, M(C)', { exact: true })).toBeVisible();
});
