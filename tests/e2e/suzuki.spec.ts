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

test('Suzuki–Kasami lab: the token, its queue, messages, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('suzuki');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 625');
  await page.getByTestId('lab-suzuki–kasami').click();
  await expect(page).toHaveURL(/\/lab\/suzuki$/);

  await expect(page.getByTestId('sk-answer')).toHaveText('Order: P2, P3, P4. 3 visits with 12 messages, all finished at time 13.');
  await expect(page.getByTestId('lab-note')).toHaveText('Time 0: P2 wants the CS. It raises its own number to 1 and sends REQUEST(P2, 1) to all 3 others.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Time 1: REQUEST(P2, 1) reaches P1, which has the token and does not need it. RN = 1 = LN + 1, so the token goes to P2.');
  await expect(page.getByTestId('sk-token')).toHaveText('Token on its way. Queue in the token: empty.');
  await both(page, '/lab/suzuki one after another', findings);

  await page.getByTestId('sk-example-1').click();
  await expect(page.getByTestId('sk-answer')).toHaveText('Order: P1, P2, P4. 3 visits with 8 messages, all finished at time 32.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Time 10: P1 leaves the CS and sets LN[P1] = 0. Waiting and not yet in the queue: P2, P4. The token goes to P2, the head of the queue; P4 stays in it.');
  await expect(page.getByTestId('sk-token')).toHaveText('Token on its way. Queue in the token: P4.');
  await both(page, '/lab/suzuki queue', findings);

  await page.getByTestId('sk-example-2').click();
  await expect(page.getByTestId('sk-answer')).toHaveText('Order: P2, P3, P2, P2. 4 visits with 9 messages, all finished at time 26.');

  // Mistakes keep the last answer.
  await page.getByTestId('sk-req').fill('P9@0');
  await expect(page.getByTestId('sk-error')).toHaveText('"P9@0": there is no P9. The processes are P1 to P3. Showing the last answer that worked.');
  await expect(page.getByTestId('sk-answer')).toContainText('4 visits with 9 messages');
  await page.getByTestId('sk-req').fill('P1@0');
  await expect(page.getByTestId('sk-error')).toHaveCount(0);
  await expect(page.getByTestId('sk-answer')).toHaveText('Order: P1. 1 visit with 0 messages, all finished at time 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=suzuki&seed=7');
  const set = practiceSet(7, 5, ['suzuki']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Suzuki–Kasami token');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
