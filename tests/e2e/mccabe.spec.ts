import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Distillation lab: stages, limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reflux');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 815');
  await page.getByTestId('lab-distillation').click();
  await expect(page).toHaveURL(/\/lab\/mccabe$/);

  await expect(page.getByTestId('mct-answer')).toHaveText('11 ideal stages, counting the reboiler, with the feed on stage 5. The smallest possible reflux ratio is 1.1.');
  await expect(page.getByTestId('mct-exact')).toHaveText('Counting only part of the last step: 10.39 stages.');
  await expect(page.getByTestId('lab-note')).toHaveText('Vapour 0.95 leaves stage 1. Go across to the curve: the liquid leaving it is 0.8837. Go down to the top line: 0.9058.');
  await expect(page.getByTestId('mct-least')).toContainText('(0.95 − 0.7143) ÷ (0.7143 − 0.5) = 1.1.');
  await expect(page.getByTestId('mct-fenske')).toHaveText('Fewest stages (Fenske, all vapour sent back): ln[(0.95 ÷ 0.05) × (0.95 ÷ 0.05)] ÷ ln 2.5 = 6.427.');
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/mccabe benzene and toluene', findings);
  await page.getByTestId('mct-example-2').click();
  await expect(page.getByTestId('mct-answer')).toHaveText('11 ideal stages, counting the reboiler, with the feed on stage 6. The smallest possible reflux ratio is 2.1.');
  await page.getByTestId('mct-example-3').click();
  await expect(page.getByTestId('mct-share')).toHaveText('Products: of every 100 moles fed, 37.5 leave at the top and 62.5 at the bottom.');
  // Mistakes keep the last answer.
  await page.getByTestId('mct-reflux').fill('3');
  await expect(page.getByTestId('mct-error')).toHaveText('The reflux ratio must be more than the smallest possible one, 4. Showing the last answer that worked.');
  await expect(page.getByTestId('mct-answer')).toContainText('23 ideal stages');
  await page.getByTestId('mct-reflux').fill('8');
  await expect(page.getByTestId('mct-error')).toHaveCount(0);
  await expect(page.getByTestId('mct-answer')).toContainText('16 ideal stages');
  await both(page, '/lab/mccabe hard to separate', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mccabe&seed=7');
  const set = practiceSet(7, 5, ['mccabe']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Distillation stages (McCabe–Thiele)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
