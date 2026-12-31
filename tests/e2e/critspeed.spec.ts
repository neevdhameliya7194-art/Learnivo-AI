import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Shaft critical speed lab: Dunkerley, Rayleigh, running speed, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dunkerley shaft');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 809');
  await page.getByTestId('lab-critical').click();
  await expect(page).toHaveURL(/\/lab\/critspeed$/);

  await expect(page.getByTestId('csp-answer')).toHaveText('The first critical speed is 1103 rpm. Dunkerley gives 1063 rpm (low side) and Rayleigh 1103 rpm (high side).');
  await expect(page.getByTestId('csp-verdict')).toHaveText('Keep out of 809.3 to 1324 rpm. At 1500 rpm it runs above, so it must pass the critical speed quickly each time it starts and stops.');
  await expect(page.getByTestId('csp-shaft')).toContainText('1/N² = 1/1063² + 1/3304², so N = 1012 rpm.');
  await auditBoth(page, '/lab/critspeed two pulleys', findings);

  await page.getByTestId('csp-example-0').click();
  await expect(page.getByTestId('csp-answer')).toHaveText('The first critical speed is 916.1 rpm. With one disc all methods agree.');
  await expect(page.getByTestId('csp-verdict')).toContainText('At 600 rpm it runs safely below.');
  await page.getByTestId('csp-speed').fill('900');
  await expect(page.getByTestId('csp-verdict')).toContainText('At 900 rpm this shaft is too close to its critical speed.');
  await page.getByTestId('csp-example-2').click();
  await expect(page.getByTestId('csp-table')).toContainText('1.478');
  await auditBoth(page, '/lab/critspeed three discs', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('csp-discs').fill('40@2.5');
  await expect(page.getByTestId('csp-error')).toHaveText('The disc at 2.5 m is not between the bearings (0 to 2 m). Showing the last answer that worked.');
  await expect(page.getByTestId('csp-answer')).toContainText('840 rpm');
  await page.getByTestId('csp-discs').fill('60@1');
  await expect(page.getByTestId('csp-error')).toHaveCount(0);
  await expect(page.getByTestId('csp-answer')).toContainText('1077 rpm');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=critspeed&seed=7');
  const set = practiceSet(7, 5, ['critspeed']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Critical speed of a shaft');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
