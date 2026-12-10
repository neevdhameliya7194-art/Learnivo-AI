import { expect, test } from '@playwright/test';
import { onboard } from './helpers';
test('sidebar tabs navigate on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await onboard(page);
  await page.getByRole('tab', { name: 'Study' }).click();
  await expect(page).toHaveURL(/\/study$/);
  await expect(page.getByRole('tab', { name: 'Study' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Planner' }).click();
  await expect(page).toHaveURL(/\/planner$/);
});
test('dock tabs navigate on a phone-sized screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await onboard(page);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
});
