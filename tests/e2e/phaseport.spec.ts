import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Phase portrait lab: saddle, spiral, node, centre, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('phase portrait');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 571');
  await page.getByTestId('lab-phase').click();
  await expect(page).toHaveURL(/\/lab\/phaseport$/);

  await expect(page.getByTestId('pp-answer')).toHaveText('The origin is a saddle. Almost every path runs away.');
  await expect(page.getByTestId('pp-line').nth(1)).toHaveText('λ² − 2λ − 3 = 0, with discriminant trace² − 4 × determinant = 16.');
  await expect(page.getByTestId('pp-line').nth(4)).toHaveText('Straight-line paths: along (0.5, 1) for λ = 3, and along (−0.5, 1) for λ = −1.');
  await both(page, '/lab/phaseport saddle', findings);

  await page.getByTestId('pp-example-1').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('The origin is a stable spiral. Every path ends there.');
  await expect(page.getByTestId('pp-line').nth(4)).toHaveText('One turn round the origin takes 2π ÷ 2 = 3.142, anticlockwise. In that time the distance is multiplied by 0.2846.');
  await both(page, '/lab/phaseport spiral', findings);
  await page.getByTestId('pp-example-2').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('The origin is a stable node. Every path ends there.');
  await page.getByTestId('pp-example-3').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('The origin is a centre. Paths stay near, but do not end there.');

  // Mistakes keep the last answer.
  await page.getByTestId('pp-a').fill('20');
  await expect(page.getByTestId('pp-error')).toHaveText('The four numbers a, b, c and d must be from −10 to 10. Showing the last answer that worked.');
  await expect(page.getByTestId('pp-answer')).toContainText('a centre');
  await page.getByTestId('pp-a').fill('0.5');
  await expect(page.getByTestId('pp-error')).toHaveCount(0);
  await expect(page.getByTestId('pp-answer')).toHaveText('The origin is an unstable spiral. Paths run away.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=phaseport&seed=7');
  const set = practiceSet(7, 5, ['phaseport']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Phase portraits');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
