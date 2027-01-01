import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The highest response ratio next lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('HRRN lab: ratios, timelines, comparison, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hrrn');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-highest').click();
  await expect(page).toHaveURL(/\/lab\/hrrn$/);

  await expect(page.getByTestId('hr-answer')).toHaveText('HRRN runs A, B, C, E, D. Mean waiting time 4, mean turnaround time 8.');
  await expect(page.getByTestId('lab-note')).toHaveText('Time 0: only A is waiting, so it runs until 3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Time 9: C (5 + 4)/4 = 2.25, D (3 + 5)/5 = 1.6, E (1 + 2)/2 = 1.5. C is highest and runs until 13.');
  await expect(page.getByTestId('hr-ready')).toContainText('2.25');
  await both(page, '/lab/hrrn five', findings);
  await page.getByTestId('hr-example-1').click();
  await expect(page.getByTestId('hr-answer')).toHaveText('HRRN runs L, S1, X, S2, S3, S4, S5, S6. Mean waiting time 5, mean turnaround time 7.625.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/hrrn stream', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hr-procs').fill('A:0,3 B:2');
  await expect(page.getByTestId('hr-error')).toContainText('"B:2" should look like A:0,3');
  await expect(page.getByTestId('hr-answer')).toContainText('HRRN runs L, S1, X');
  await page.getByTestId('hr-example-2').click();
  await expect(page.getByTestId('hr-error')).toHaveCount(0);
  await expect(page.getByTestId('hr-answer')).toHaveText('HRRN runs B, A, C. Mean waiting time 0.6667, mean turnaround time 2.667.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hrrn&seed=7');
  const set = practiceSet(7, 5, ['hrrn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Highest response ratio next');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
