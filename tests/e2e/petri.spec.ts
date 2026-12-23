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

test('Petri nets lab: firing, deadlock, growth, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('petri nets');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 570');
  await page.getByTestId('lab-petri').click();
  await expect(page).toHaveURL(/\/lab\/petri$/);

  await expect(page.getByTestId('pn-answer')).toHaveText('At the end: 1 waitA, 1 useB. 3 markings can be reached, and the net never deadlocks.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: 1 waitA, 1 free, 1 waitB. Can fire now: startA and startB.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('startA fires: takes 1 waitA, 1 free; puts 1 useA. Now 1 useA, 1 waitB. Can fire now: endA.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('startB cannot fire: free has 0 of the 1 needed. Nothing changes.');
  await expect(page.getByTestId('pn-line').nth(1)).toHaveText('Safe: no place ever holds more than 1 token.');
  await both(page, '/lab/petri printer', findings);

  await page.getByTestId('pn-example-1').click();
  await expect(page.getByTestId('pn-answer')).toHaveText('At the end: 1 idle, 2 item, 1 eating. 12 markings can be reached, and the net never deadlocks.');
  await page.getByTestId('pn-example-2').click();
  await expect(page.getByTestId('pn-line').nth(2)).toHaveText('Deadlock: 1 reachable marking lets nothing fire. The quickest way there: A1, B1, which leaves 1 a1, 1 b1.');
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/petri two locks', findings);
  await page.getByTestId('pn-example-3').click();
  await expect(page.getByTestId('pn-answer')).toHaveText('At the end: 1 maker, 2 item, 1 user. The net is not bounded.');

  // Mistakes keep the last answer.
  await page.getByTestId('pn-fire').fill('make sleep');
  await expect(page.getByTestId('pn-error')).toHaveText('There is no transition called sleep. Showing the last answer that worked.');
  await expect(page.getByTestId('pn-answer')).toContainText('2 item');
  await page.getByTestId('pn-fire').fill('make');
  await expect(page.getByTestId('pn-error')).toHaveCount(0);
  await expect(page.getByTestId('pn-answer')).toHaveText('At the end: 1 maker, 1 item, 1 user. The net is not bounded.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=petri&seed=7');
  const set = practiceSet(7, 5, ['petri']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Petri nets');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
