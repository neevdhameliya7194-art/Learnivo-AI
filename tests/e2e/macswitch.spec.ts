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

test('Learning switch lab: learning, flooding, ageing, moving, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('floods laptop');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 798');
  await page.getByTestId('lab-learning').click();
  await expect(page).toHaveURL(/\/lab\/macswitch$/);

  await expect(page.getByTestId('ms-answer')).toHaveText('6 frames: 3 flooded, 2 forwarded to one port, 1 dropped as local.');
  await expect(page.getByTestId('lab-note')).toHaveText('A sends to B. It learns: A is on port 1. B is not in the table, so the frame goes to every other port in use (2 and 3).');
  await expect(page.getByTestId('ms-copies')).toHaveText('In all, the switch sent 8 copies. A hub, which always repeats to every other port, would have sent 12.');
  await both(page, '/lab/macswitch flood', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('B sends to A. It learns: B is on port 2. A is on port 1, so the frame goes only there.');
  await page.getByTestId('ms-example-1').click();
  await expect(page.getByTestId('ms-answer')).toHaveText('5 frames: 3 flooded, 2 forwarded to one port, 0 dropped as local.');
  await page.getByTestId('ms-example-2').click();
  await expect(page.getByTestId('ms-answer')).toHaveText('5 frames: 2 flooded, 3 forwarded to one port, 0 dropped as local. 1 was lost.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('But B has moved to port 4, so the frame is lost.');
  await both(page, '/lab/macswitch moved', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ms-events').fill('A>Z');
  await expect(page.getByTestId('ms-error')).toHaveText('There is no host Z. Showing the last answer that worked.');
  await expect(page.getByTestId('ms-answer')).toContainText('1 was lost');
  await page.getByTestId('ms-events').fill('a>b');
  await expect(page.getByTestId('ms-error')).toHaveCount(0);
  await expect(page.getByTestId('ms-answer')).toHaveText('1 frame: 1 flooded, 0 forwarded to one port, 0 dropped as local.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=macswitch&seed=7');
  const set = practiceSet(7, 5, ['macswitch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Learning switch');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
