import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Go-Back-N and Selective Repeat lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Go-Back-N and Selective Repeat lab: lost frames, resends, a never-ending case, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('resends thrown');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 479');
  await page.getByTestId('lab-go-back-n').click();
  await expect(page).toHaveURL(/\/lab\/arq$/);

  await expect(page.getByTestId('aq-answer')).toHaveText('10 frames, window 3, every 5th transmission lost: Go-Back-N makes 18 transmissions (8 resent); Selective Repeat makes 12 (2 resent).');
  await expect(page.getByTestId('aq-bits')).toHaveText('Sequence numbers for window 3: Go-Back-N needs 2 bits (W ≤ 2^m − 1), Selective Repeat needs 3 (W ≤ 2^(m−1)).');
  await expect(page.getByTestId('lab-note')).toHaveText('Transmission 1: frame 1 arrives and is acknowledged; the window slides to start at 2.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Transmission 6: frame 6 arrives, but frame 5 is missing, so the receiver throws it away.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Transmission 8: Timeout of frame 5: go back and resend frames 5 to 7. frame 5 arrives and is acknowledged; the window slides to start at 6.');
  await expect(page.getByTestId('aq-total')).toHaveText('Go-Back-N: 18 transmissions for 10 frames, 8 of them resends.');
  await both(page, '/lab/arq go-back-n', findings);

  await page.getByTestId('aq-sr').click();
  await expect(page.getByTestId('aq-total')).toHaveText('Selective Repeat: 12 transmissions for 10 frames, 2 of them resends.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Transmission 6: frame 6 arrives out of order; the receiver keeps it and acknowledges it.');
  await both(page, '/lab/arq selective repeat', findings);

  await page.getByTestId('aq-example-3').click();
  await expect(page.getByTestId('aq-answer')).toHaveText('8 frames, window 3, every 3rd transmission lost: Go-Back-N never finishes: its resends keep landing on lost transmissions (the same state came back after 6); Selective Repeat makes 11 (3 resent).');
  await page.getByTestId('aq-gbn').click();
  await expect(page.getByTestId('aq-total')).toHaveText('Go-Back-N never finishes: the same state came back after 6 transmissions.');

  // Mistakes keep the last answer.
  await page.getByTestId('aq-lost').fill('every 1');
  await expect(page.getByTestId('aq-error')).toContainText('For "every k", k must be 2 to 50');
  await expect(page.getByTestId('aq-answer')).toContainText('Go-Back-N never finishes');
  await page.getByTestId('aq-lost').fill('2, 3');
  await page.getByTestId('aq-frames').fill('6');
  await page.getByTestId('aq-window').fill('4');
  await expect(page.getByTestId('aq-error')).toHaveCount(0);
  await expect(page.getByTestId('aq-answer')).toHaveText('6 frames, window 4, transmissions 2, 3 lost: Go-Back-N makes 10 transmissions (4 resent); Selective Repeat makes 8 (2 resent).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=arqsim&seed=7');
  const set = practiceSet(7, 5, ['arqsim']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Go-Back-N and Selective Repeat transmissions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
