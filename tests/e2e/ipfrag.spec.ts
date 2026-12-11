import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fragmentation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('IP fragmentation lab: one link, two links, no fragmentation, the DF flag, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('more-fragments');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 123');
  await page.getByTestId('lab-fragmentation').click();
  await expect(page).toHaveURL(/\/lab\/ipfrag$/);

  await expect(page.getByTestId('frag-answer')).toHaveText('3 fragments reach the destination');
  await expect(page.getByTestId('frag-data')).toHaveText('Data = total length − header = 4000 − 20 = 3980 bytes.');
  await expect(page.getByTestId('frag-overhead')).toHaveText('3 fragments arrive: 3 × 20 = 60 header bytes in place of 20, so 4040 bytes are sent for 3980 bytes of data (40 extra).');
  await expect(page.getByTestId('frag-check')).toHaveText('Check: 1480 + 1480 + 1020 = 3980 data bytes.');
  await expect(page.getByTestId('frag-max')).toHaveText('MTU 1500 − header 20 = 1480 bytes; the largest multiple of 8 is 1480, so each fragment carries at most 1480 data bytes (offset steps of 185).');
  await expect(page.getByTestId('frag-table-0')).toContainText('185');
  await expect(page.getByTestId('frag-table-0')).toContainText('370');
  await expect(page.getByTestId('frag-table-0')).toContainText('2960-3979');
  await both(page, '/lab/ipfrag one link', findings);

  await page.getByTestId('frag-example-1').click();
  await expect(page.getByTestId('frag-answer')).toHaveText('3 fragments reach the destination');
  await expect(page.getByTestId('frag-max')).toContainText('the largest multiple of 8 is 600');
  await expect(page.getByTestId('frag-table-0')).toContainText('150');

  await page.getByTestId('frag-example-2').click();
  await expect(page.getByTestId('frag-answer')).toHaveText('8 fragments reach the destination');
  await expect(page.getByTestId('frag-max')).toHaveCount(2);
  await expect(page.getByTestId('frag-table-1')).toContainText('445');
  await expect(page.getByTestId('frag-table-1')).toContainText('#3');
  await both(page, '/lab/ipfrag two links', findings);

  await page.getByTestId('frag-example-3').click();
  await expect(page.getByTestId('frag-answer')).toHaveText('No fragmentation needed');
  await expect(page.getByTestId('frag-overhead')).toHaveText('No fragmentation: one datagram of 1200 bytes arrives.');
  await expect(page.getByTestId('frag-unchanged')).toBeVisible();
  await expect(page.getByTestId('frag-check')).toHaveCount(0);

  // The do-not-fragment flag and mistakes keep the last answer.
  await page.getByTestId('frag-example-0').click();
  await page.getByTestId('frag-df-1').click();
  await expect(page.getByTestId('frag-error')).toContainText('The router drops it and sends back an ICMP "fragmentation needed" message.');
  await expect(page.getByTestId('frag-answer')).toHaveText('3 fragments reach the destination');
  await page.getByTestId('frag-df-0').click();
  await expect(page.getByTestId('frag-error')).toHaveCount(0);
  await page.getByTestId('frag-mtu').fill('40');
  await expect(page.getByTestId('frag-error')).toContainText('Each MTU must be between 68 and 65,535 bytes');
  await page.getByTestId('frag-mtu').fill('620, 1500');
  await expect(page.getByTestId('frag-answer')).toHaveText('7 fragments reach the destination');
  await expect(page.getByTestId('frag-unchanged')).toHaveCount(1);
  await page.getByTestId('frag-header').fill('22');
  await expect(page.getByTestId('frag-error')).toContainText('The header length must be 20 to 60 bytes and a multiple of 4.');
  await page.getByTestId('frag-header').fill('24');
  await page.getByTestId('frag-mtu').fill('1500');
  await page.getByTestId('frag-length').fill('3000');
  await expect(page.getByTestId('frag-max')).toContainText('the largest multiple of 8 is 1472');
  await expect(page.getByTestId('frag-table-0')).toContainText('368');
  await page.getByTestId('frag-length').fill('24');
  await expect(page.getByTestId('frag-error')).toContainText('The total length must be more than the 24-byte header');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ipfrag&seed=7');
  const set = practiceSet(7, 5, ['ipfrag']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('IP fragmentation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
