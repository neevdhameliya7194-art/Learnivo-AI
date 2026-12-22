import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The activation records lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Activation records lab: control and access links, recursion, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nested procedures');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 495');
  await page.getByTestId('lab-activation').click();
  await expect(page).toHaveURL(/\/lab\/actrec$/);

  await expect(page.getByTestId('ar-answer')).toHaveText('4 frames. The top frame, r, has its control link to frame 3 (q) and its access link to frame 1 (main); a variable of main is 1 access link away.');
  await expect(page.getByTestId('ar-reach')).toHaveText('From the top frame: r in frame 4 (0 hops), main in frame 1 (1 hop).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. main starts: frame 1 at depth 1 has no links.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("3. p calls q (depth 3): control link to frame 2; q is declared inside p, so its access link is the caller's own frame 2.");
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. q calls r (depth 2): control link to frame 3; follow 2 access links from q (depth 3 − 2 + 1 = 2) to reach frame 1 (main).');
  await both(page, '/lab/actrec sibling call', findings);

  await page.getByTestId('ar-example-1').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('6 frames. The top frame, q, has its control link to frame 5 (q) and its access link to frame 4 (p); a variable of main is 2 access links away.');
  await expect(page.getByTestId('ar-reach')).toHaveText('From the top frame: q in frame 6 (0 hops), p in frame 4 (1 hop), main in frame 1 (2 hops).');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/actrec recursion', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ar-calls').fill('main q');
  await expect(page.getByTestId('ar-error')).toContainText('main cannot call q: q is declared inside p, which does not enclose main.');
  await expect(page.getByTestId('ar-answer')).toContainText('6 frames.');
  await page.getByTestId('ar-calls').fill('main p');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await expect(page.getByTestId('ar-answer')).toHaveText('2 frames. The top frame, p, has its control link to frame 1 (main) and its access link to frame 1 (main); a variable of main is 1 access link away.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=actrec&seed=7');
  const set = practiceSet(7, 5, ['actrec']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Access and control links');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
