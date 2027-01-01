import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Vibration isolation lab: soft springs, stiff springs, resonance, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('transmissibility');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-anti-vibration').click();
  await expect(page).toHaveURL(/\/lab\/transmiss$/);

  await expect(page.getByTestId('tmi-answer')).toHaveText('Frequency ratio 3.927. 44.02 N of the 500 N reaches the floor, 8.804 %. The springs hold back 91.2 %.');
  await expect(page.getByTestId('tmi-speeds')).toHaveText('Resonance is at 382 rev/min. The springs help above 540.2 rev/min. The weight presses them down by 6.131 mm.');
  await expect(page.getByTestId('tmi-need')).toContainText('Yours are soft enough.');
  await auditBoth(page, '/lab/transmiss soft springs', findings);

  await page.getByTestId('tmi-example-1').click();
  await expect(page.getByTestId('tmi-answer')).toHaveText('Frequency ratio 0.6413. The shaking force is 500 N, but 836.6 N reaches the floor, 167.3 %. The springs make it worse: the machine turns too slowly for them.');
  await expect(page.getByTestId('tmi-need')).toContainText('Yours are stiffer.');
  await page.getByTestId('tmi-example-2').click();
  await expect(page.getByTestId('tmi-answer')).toContainText('This is close to resonance, the worst place to run.');
  await auditBoth(page, '/lab/transmiss resonance', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tmi-zeta').fill('2');
  await expect(page.getByTestId('tmi-error')).toHaveText('The damping ratio must be a number from 0 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('tmi-answer')).toContainText('close to resonance');
  await page.getByTestId('tmi-zeta').fill('0');
  await page.getByTestId('tmi-speed').fill('4500');
  await expect(page.getByTestId('tmi-error')).toHaveCount(0);
  await expect(page.getByTestId('tmi-answer')).toContainText('Frequency ratio 3. 62.5');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=transmiss&seed=7');
  const set = practiceSet(7, 5, ['transmiss']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Vibration isolation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
