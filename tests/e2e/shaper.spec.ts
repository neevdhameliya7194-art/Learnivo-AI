import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The leaky and token bucket lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Leaky and token bucket lab: burst, overflow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('shaping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 437');
  await page.getByTestId('lab-leaky').click();
  await expect(page).toHaveURL(/\/lab\/shaper$/);

  // Token bucket: saved tokens let a burst of 6 through.
  await expect(page.getByTestId('tb-answer')).toHaveText('Token bucket: up to 6 sent in one tick; 24 of 24 sent, 0 still waiting; a full bucket allows a burst of S = B/(M − r) = 2.5 ticks.');
  await expect(page.getByTestId('tb-line-3')).toHaveText('Burst formula (fluid model): a full bucket lets the host send at M for S = B / (M − r) = 10 / (6 − 2) = 2.5 ticks, sending M·S = 15 packets.');
  await expect(page.getByTestId('tb-tick')).toHaveText('Tick 0: arrived 8, sent 6, waiting 2, tokens 4.');
  await expect(page.getByTestId('lab-note')).toHaveText('Tick 0: 8 arrive; 10 tokens and 8 waiting, and the link takes at most 6, so 6 sent; 4 tokens and 2 waiting left.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Tick 1: nothing arrives; 6 tokens and 2 waiting, and every waiting packet can go, so 2 sent; 4 tokens and 0 waiting left.');
  await both(page, '/lab/shaper token bucket', findings);

  // Leaky bucket: the same input is smoothed to 2 per tick and the overflow is dropped.
  await page.getByTestId('tb-example-1').click();
  await expect(page.getByTestId('tb-answer')).toHaveText('Leaky bucket: at most 2 out per tick; 14 of 24 sent, 10 dropped when the bucket was full, 0 still in the bucket.');
  await expect(page.getByTestId('tb-peak')).toHaveCount(0);
  await expect(page.getByTestId('lab-note')).toHaveText('Tick 0: 8 arrive, 5 fit in the bucket and 3 overflow and are dropped; 2 leak out, 3 left in the bucket.');
  await expect(page.getByTestId('tb-tick')).toHaveText('Tick 0: arrived 8, sent 2, dropped 3, waiting 3.');
  await both(page, '/lab/shaper leaky bucket', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tb-capacity').fill('0');
  await expect(page.getByTestId('tb-error')).toContainText('The bucket size B must be at least 1.');
  await expect(page.getByTestId('tb-answer')).toHaveText('Leaky bucket: at most 2 out per tick; 14 of 24 sent, 10 dropped when the bucket was full, 0 still in the bucket.');
  await page.getByTestId('tb-capacity').fill('20');
  await expect(page.getByTestId('tb-error')).toHaveCount(0);
  await expect(page.getByTestId('tb-answer')).toHaveText('Leaky bucket: at most 2 out per tick; 20 of 24 sent, none dropped, 4 still in the bucket.');
  await page.getByTestId('tb-mode-token').click();
  const token = 'Token bucket: up to 6 sent in one tick; 24 of 24 sent, 0 still waiting; a full bucket allows a burst of S = B/(M − r) = 5 ticks.';
  await expect(page.getByTestId('tb-answer')).toHaveText(token);
  await page.getByTestId('tb-peak').fill('2');
  await expect(page.getByTestId('tb-error')).toContainText('The link speed M (2) must be faster than the token rate r (2), or there is never a burst.');
  await expect(page.getByTestId('tb-answer')).toHaveText(token);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shaper&seed=7');
  const set = practiceSet(7, 5, ['shaper']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Leaky and token bucket');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
