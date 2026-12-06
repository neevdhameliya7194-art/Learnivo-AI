import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

// Regression (2026-12-07): finishing onboarding and leaving the page at once used to lose the
// "onboarded" flag on the web (the save was delayed and then started too late during unload),
// so the next visit to a tab showed the welcome screen again.
test('finishing onboarding is kept even when the page is left immediately', async ({ page }) => {
  await onboard(page);
  await page.goto('/planner'); // no waiting
  await expect(page.getByRole('tab', { name: 'Planner' })).toBeVisible();
  await expect(page.getByTestId('get-started')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await expect(page.getByTestId('get-started')).toHaveCount(0);
});
