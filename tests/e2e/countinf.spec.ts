import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The count-to-infinity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Count to infinity lab: plain and poisoned reverse, a loop of three, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('poisoned');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 381');
  await page.getByTestId('lab-count').click();
  await expect(page).toHaveURL(/\/lab\/countinf$/);

  await expect(page.getByTestId('ci-answer')).toHaveText(
    'With plain distance vector, after the link A–B changes cost to 60 the routes to A settle in 47 rounds: every router still has a route. Bad news travels slowly: B’s distance rose 24 times (4 → 6 → 8 → 10 → 12 → 14 → … → 51), the count-to-infinity problem. A routing loop existed in 45 rounds.',
  );
  await expect(page.getByTestId('ci-compare')).toHaveText('Same change: plain distance vector settles in 47 rounds, poisoned reverse in 3 rounds.');
  await expect(page.getByTestId('lab-note')).toHaveText('Routes to A have settled. Now the link A–B changes cost to 60.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1: B → 6 via C. Routing loop: B, C.');
  await expect(page.getByTestId('ci-table')).toContainText('51 C');
  await both(page, '/lab/countinf plain', findings);

  await page.getByTestId('ci-poison').click();
  await expect(page.getByTestId('ci-answer')).toHaveText('With poisoned reverse, after the link A–B changes cost to 60 the routes to A settle in 3 rounds: every router still has a route. No router’s distance rose more than once.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 3: B → 51 via C.');

  await page.getByTestId('ci-example-2').click();
  await expect(page.getByTestId('ci-answer')).toHaveText(
    'With poisoned reverse, after the link D–A fails the routes to D settle in 15 rounds: A, B, C end with no route (16 = infinity). Bad news travels slowly: B’s distance rose 6 times (2 → 3 → ∞ → 6 → ∞ → 9 → … → ∞), the count-to-infinity problem. A routing loop existed in 1 round.',
  );
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 2: B → 3 via C, C → 3 via B. Routing loop: B, C.');
  await both(page, '/lab/countinf loop of three', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ci-change').fill('A Z fail');
  await expect(page.getByTestId('ci-error')).toHaveText('There is no link A–Z to change. Showing the last answer that worked.');
  await expect(page.getByTestId('ci-answer')).toContainText('settle in 15 rounds');
  await page.getByTestId('ci-change').fill('D A fail');
  await expect(page.getByTestId('ci-error')).toHaveCount(0);
  await page.getByTestId('ci-plain').click();
  await expect(page.getByTestId('ci-answer')).toHaveText(
    'With plain distance vector, after the link D–A fails the routes to D settle in 15 rounds: A, B, C end with no route (16 = infinity). Bad news travels slowly: A’s distance rose 14 times (1 → 3 → 4 → 5 → 6 → 7 → … → ∞), the count-to-infinity problem. A routing loop existed in 14 rounds.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=countinf&seed=7');
  const set = practiceSet(7, 5, ['countinf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Count to infinity');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
