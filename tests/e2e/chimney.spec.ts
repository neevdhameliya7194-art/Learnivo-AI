import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Chimney lab: boiler chimney, temperature for the greatest flow, cooler gases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chimney');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-chimney').click();
  await expect(page).toHaveURL(/\/lab\/chimney$/);

  await expect(page.getByTestId('chm-answer')).toHaveText('The draught is 21.04 mm of water (206.4 Pa). The gases rise at 22.54 m/s, and the chimney must be 0.6772 m wide inside.');
  await expect(page.getByTestId('chm-best')).toHaveText('The most gas goes through at 360.5 °C. At 300 °C it is 99.44 % of that.');
  await auditBoth(page, '/lab/chimney boiler', findings);

  await page.getByTestId('chm-example-1').click();
  await expect(page.getByTestId('chm-best')).toHaveText('The most gas goes through at 360.5 °C. At 360.5 °C it is 100 % of that.');
  await page.getByTestId('chm-example-2').click();
  await expect(page.getByTestId('chm-answer')).toContainText('The draught is 10.07 mm of water (98.82 Pa).');
  await expect(page.getByTestId('chm-heat')).toHaveText('Only 0.1033 % of the heat that the gases carry off becomes draught.');
  await auditBoth(page, '/lab/chimney cooler gases', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('chm-gas').fill('45');
  await expect(page.getByTestId('chm-error')).toHaveText('There is no useful draught: the gases must be at least 49 °C here to be clearly lighter than the air. Showing the last answer that worked.');
  await expect(page.getByTestId('chm-answer')).toContainText('The draught is 10.07 mm');
  await page.getByTestId('chm-gas').fill('300');
  await expect(page.getByTestId('chm-error')).toHaveCount(0);
  await expect(page.getByTestId('chm-answer')).toContainText('The draught is 21.04 mm');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chimney&seed=7');
  const set = practiceSet(7, 5, ['chimney']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chimney draught');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
