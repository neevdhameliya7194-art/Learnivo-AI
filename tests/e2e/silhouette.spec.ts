import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('silhouette lab: choosing k, a point in the wrong group, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('silhouette');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 786');
  await page.getByTestId('lab-silhouette').click();
  await expect(page).toHaveURL(/\/lab\/silhouette$/);

  await expect(page.getByTestId('sl-answer')).toHaveText('Mean silhouette 0.8409: clear groups. No point is closer to another group.');
  await expect(page.getByTestId('sl-point')).toContainText('(1, 1): a = 1 is the mean distance to its own group (full lines)');
  await both(page, '/lab/silhouette three groups', findings);
  await page.getByTestId('sl-example-1').click();
  await expect(page.getByTestId('sl-answer')).toContainText('Mean silhouette 0.5456');
  await page.getByTestId('sl-example-2').click();
  await expect(page.getByTestId('sl-answer')).toContainText('Mean silhouette 0.4919');
  await page.getByTestId('sl-point-5').click();
  await expect(page.getByTestId('sl-point')).toHaveText('(8, 2) is alone in group C, so its score is 0 by definition.');
  await both(page, '/lab/silhouette four groups', findings);
  await page.getByTestId('sl-example-3').click();
  await expect(page.getByTestId('sl-answer')).toContainText('One point, (7, 2), is closer to group B than to its own.');
  await page.getByTestId('sl-point-3').click();
  await expect(page.getByTestId('sl-point')).toContainText('to group B (dashed)');
  await both(page, '/lab/silhouette wrong group', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('sl-text').fill('1,1 2,2');
  await expect(page.getByTestId('sl-error')).toHaveText('Write 2 to 4 groups, one on each line. Showing the last answer that worked.');
  await expect(page.getByTestId('sl-answer')).toContainText('One point, (7, 2)');
  await page.getByTestId('sl-text').fill('0,0 2,0\n10,0 12,0');
  await expect(page.getByTestId('sl-error')).toHaveCount(0);
  await expect(page.getByTestId('sl-answer')).toHaveText('Mean silhouette 0.798: clear groups. No point is closer to another group.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=silhouette&seed=7');
  const set = practiceSet(7, 5, ['silhouette']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Silhouette score');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
