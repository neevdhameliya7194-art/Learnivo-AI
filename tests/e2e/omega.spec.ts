import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The omega network lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Omega network lab: destination-tag routing, blocking, passes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('perfect shuffles');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 540');
  await page.getByTestId('lab-omega').click();
  await expect(page).toHaveURL(/\/lab\/omega$/);

  await expect(page.getByTestId('om-answer')).toHaveText('4 of 8 messages get through in the first pass and 4 are blocked by switch conflicts, so the requests need 2 passes.');
  await expect(page.getByTestId('om-size')).toHaveText('8 inputs need log₂ 8 = 3 stages of 4 switches: 12 switches in all, against 64 crosspoints in an 8×8 crossbar.');
  await expect(page.getByTestId('om-share')).toHaveText('12 switches have 2^12 = 4096 settings, each giving a different permutation, against 8! = 40320 permutations: one pass realises 10.16% of them.');
  await expect(page.getByTestId('lab-note')).toHaveText(
    'Pass 1: 0→0, 1→4, 2→2, 3→6 get through. 4→1 is blocked at stage 1, switch 0: its upper output is taken by 0→0; 5→5 is blocked at stage 1, switch 1: its lower output is taken by 1→4; 6→3 is blocked at stage 1, switch 2: its upper output is taken by 2→2; 7→7 is blocked at stage 1, switch 3: its lower output is taken by 3→6.',
  );
  await expect(page.getByTestId('om-routes')).toContainText('2→3 ×');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2: 4→1, 5→5, 6→3, 7→7 get through.');
  await both(page, '/lab/omega bit reversal', findings);

  await page.getByTestId('om-example-1').click();
  await expect(page.getByTestId('om-answer')).toHaveText('All 8 messages get through in one pass: the 8×8 omega network can set its 12 switches to route this permutation without a conflict.');

  await page.getByTestId('om-example-2').click();
  await expect(page.getByTestId('om-answer')).toHaveText('1 of 2 messages gets through in the first pass and 1 is blocked by switch conflicts, so the requests need 2 passes.');
  await expect(page.getByTestId('om-share')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('om-requests').fill('0→1, 4→1');
  await expect(page.getByTestId('om-error')).toHaveText('Output 1 is used twice: each output takes one message. Showing the last answer that worked.');
  await expect(page.getByTestId('om-answer')).toContainText('1 of 2 messages gets through');
  await page.getByTestId('om-requests').fill('0→5, 4→1, 2→3');
  await expect(page.getByTestId('om-error')).toHaveCount(0);
  await expect(page.getByTestId('om-answer')).toHaveText('All 3 messages get through in one pass: the 8×8 omega network can set its 12 switches to route these requests without a conflict.');

  await page.getByTestId('om-example-3').click();
  await expect(page.getByTestId('om-answer')).toHaveText('2 of 3 messages get through in the first pass and 1 is blocked by switch conflicts, so the requests need 2 passes.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: 0→15, 1→3 get through. 8→14 is blocked at stage 1, switch 0: its lower output is taken by 0→15.');
  await both(page, '/lab/omega 16 inputs', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=omega&seed=7');
  const set = practiceSet(7, 5, ['omega']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Omega network routing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
