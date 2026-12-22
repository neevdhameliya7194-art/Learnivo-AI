import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Schmitt trigger lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Schmitt trigger lab: thresholds, hysteresis loop, sine response, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hysteresis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 499');
  await page.getByTestId('lab-schmitt').click();
  await expect(page).toHaveURL(/\/lab\/schmitt$/);

  await expect(page.getByTestId('sch-answer')).toHaveText('Inverting Schmitt trigger: the output goes to −12 V when the input rises past UTP = 2.4 V and back to +12 V when it falls below LTP = −2.4 V. Hysteresis 4.8 V.');
  await expect(page.getByTestId('sch-working')).toContainText('Feedback fraction β = R1/(R1 + Rf) = 0.2, so the width is 2βVsat = 4.8 V.');
  await expect(page.getByTestId('sch-sine')).toHaveText('With a sine of peak 5 V the input rises past UTP at 28.69° and falls below LTP at 208.7°, so the output is a square wave that is high for 50% of each cycle.');
  await both(page, '/lab/schmitt inverting', findings);

  await page.getByTestId('sch-example-2').click();
  await expect(page.getByTestId('sch-answer')).toHaveText('Inverting Schmitt trigger: the output goes to −12 V when the input rises past UTP = 4 V and back to +12 V when it falls below LTP = −0.8 V. Hysteresis 4.8 V.');
  await expect(page.getByTestId('sch-sine')).toContainText('high for 59.49% of each cycle.');

  await page.getByTestId('sch-example-1').click();
  await expect(page.getByTestId('sch-answer')).toHaveText('Non-inverting Schmitt trigger: the output goes to +15 V when the input rises past UTP = 1.5 V and back to −15 V when it falls below LTP = −1.5 V. Hysteresis 3 V.');
  await both(page, '/lab/schmitt non-inverting', findings);

  await page.getByTestId('sch-example-3').click();
  await expect(page.getByTestId('sch-sine')).toHaveText('The input never reaches UTP (2.4 V) or LTP (−2.4 V), so the output stays at whichever level it started at.');

  // Mistakes keep the last answer.
  await page.getByTestId('sch-vref').fill('12');
  await expect(page.getByTestId('sch-error')).toContainText('The reference voltage must lie strictly between −Vsat and +Vsat (use 0 for none). Showing the last answer that worked.');
  await expect(page.getByTestId('sch-answer')).toContainText('UTP = 2.4 V');
  await page.getByTestId('sch-vref').fill('0');
  await page.getByTestId('sch-kind-noninverting').click();
  await page.getByTestId('sch-amp').fill('5');
  await expect(page.getByTestId('sch-error')).toHaveCount(0);
  await expect(page.getByTestId('sch-answer')).toHaveText('Non-inverting Schmitt trigger: the output goes to +12 V when the input rises past UTP = 3 V and back to −12 V when it falls below LTP = −3 V. Hysteresis 6 V.');
  await expect(page.getByTestId('sch-sine')).toContainText('rises past UTP at 36.87° and falls below LTP at 216.9°');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=schmitt&seed=7');
  const set = practiceSet(7, 5, ['schmitt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Schmitt trigger thresholds');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
