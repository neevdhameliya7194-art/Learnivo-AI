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

test('Kademlia lab: XOR distance, buckets, hops, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('k-buckets');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-kademlia').click();
  await expect(page).toHaveURL(/\/lab\/kademlia$/);

  await expect(page.getByTestId('kd-answer')).toHaveText('Key 29 belongs to node 28, at distance 1. The lookup from node 1 takes 3 hops.');
  await expect(page.getByTestId('lab-note')).toHaveText('Node 1 is 1 XOR 29 = 28 from the key. Its closest contact is node 18, at distance 15. Ask node 18.');
  await expect(page.getByTestId('kd-buckets')).toContainText('16–31');
  await both(page, '/lab/kademlia first hop', findings);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Node 28 is 28 XOR 29 = 1 from the key. No contact is closer, so node 28 keeps the key.');
  await both(page, '/lab/kademlia found', findings);
  await page.getByTestId('kd-example-1').click();
  await expect(page.getByTestId('kd-answer')).toContainText('takes 2 hops.');
  await page.getByTestId('kd-example-2').click();
  await expect(page.getByTestId('kd-answer')).toHaveText('Key 8 belongs to node 9, at distance 1. The lookup from node 3 takes 1 hop.');
  await expect(page.getByTestId('kd-table')).toContainText('1111');
  // Mistakes keep the last answer.
  await page.getByTestId('kd-from').fill('2');
  await expect(page.getByTestId('kd-error')).toHaveText('The lookup must start at one of the nodes. Showing the last answer that worked.');
  await expect(page.getByTestId('kd-answer')).toContainText('Key 8 belongs to node 9');
  await page.getByTestId('kd-from').fill('9');
  await expect(page.getByTestId('kd-error')).toHaveCount(0);
  await expect(page.getByTestId('kd-answer')).toContainText('takes 0 hops.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kademlia&seed=7');
  const set = practiceSet(7, 5, ['kademlia']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Kademlia and XOR distance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
