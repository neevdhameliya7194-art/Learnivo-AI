import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Stirling engine lab: cycle, regenerator, gases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stirling helium');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 827');
  await page.getByTestId('lab-stirling').click();
  await expect(page).toHaveURL(/\/lab\/stirlingeng$/);

  await expect(page.getByTestId('ste-answer')).toHaveText('Each kg of gas gives 238.7 kJ of work per cycle from 444.2 kJ of heat: 53.74% efficient. The Carnot limit is 66.67%.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2→3: at constant volume the gas warms from 300 to 900 K. It needs 430.8 kJ/kg: 344.6 from the regenerator, 86.16 from the burner.');
  await expect(page.getByTestId('ste-mep')).toHaveText('Mean effective pressure: 369.7 kPa.');
  await auditBoth(page, '/lab/stirlingeng air', findings);

  await page.getByTestId('ste-example-1').click();
  await expect(page.getByTestId('ste-answer')).toContainText('30.26% efficient');
  await page.getByTestId('ste-regen').fill('100');
  await expect(page.getByTestId('ste-answer')).toContainText('66.67% efficient. The Carnot limit is 66.67%.');
  await page.getByTestId('ste-example-2').click();
  await expect(page.getByTestId('ste-answer')).toContainText('62.12% efficient');
  await auditBoth(page, '/lab/stirlingeng helium', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ste-hot').fill('20');
  await expect(page.getByTestId('ste-error')).toHaveText('The hot side must be warmer than the cold side. Showing the last answer that worked.');
  await expect(page.getByTestId('ste-answer')).toContainText('62.12% efficient');
  await page.getByTestId('ste-hot').fill('373');
  await expect(page.getByTestId('ste-error')).toHaveCount(0);
  await expect(page.getByTestId('ste-answer')).toContainText('The Carnot limit is 50%.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stirlingeng&seed=7');
  const set = practiceSet(7, 5, ['stirlingeng']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stirling engine');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
