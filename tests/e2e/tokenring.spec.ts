import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Token ring lab: latency, one round, three release rules, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('token release');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 805');
  await page.getByTestId('lab-token').click();
  await expect(page).toHaveURL(/\/lab\/tokenring$/);

  await expect(page.getByTestId('tkr-answer')).toHaveText('Letting the token go early keeps the ring busy with frames 98.81% of the time. Waiting for the whole frame to come back gives 94.34%.');
  await expect(page.getByTestId('tkr-latency')).toHaveText('Ring latency Tp = 10 µs in the cable + 2 µs in the stations = 12 µs, or 48 bits. Sending one frame takes Tt = 250 µs, so a = Tp ÷ Tt = 0.048.');
  await expect(page.getByTestId('lab-note')).toHaveText('Station 1 gets the token at 0 µs and sends until 250 µs. It lets the token go at once.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Station 3 gets the token at 253 µs and sends until 503 µs. It lets the token go at once.');
  await auditBoth(page, '/lab/tokenring office', findings);

  await page.getByTestId('tkr-example-2').click();
  await page.getByTestId('tkr-rule-delayed').click();
  await expect(page.getByTestId('tkr-fits')).toHaveText('A whole frame fits on the ring, so a sender finishes before the front comes back.');
  await expect(page.getByTestId('lab-note')).toHaveText('Station 1 gets the token at 0 µs and sends until 100 µs. It keeps the token 500.6 µs longer, until 600.6 µs.');
  await expect(page.getByTestId('tkr-table')).toContainText('14.62');
  await auditBoth(page, '/lab/tokenring long ring', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tkr-busy').fill('1 9');
  await expect(page.getByTestId('tkr-error')).toHaveText('"9" is not a station. They are numbered 1 to 6. Showing the last answer that worked.');
  await expect(page.getByTestId('tkr-latency')).toContainText('500.6 µs');
  await page.getByTestId('tkr-example-3').click();
  await expect(page.getByTestId('tkr-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tokenring&seed=7');
  const set = practiceSet(7, 5, ['tokenring']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Token ring efficiency');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
