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

test('DNS lab: referrals, the cache, a site that moves, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dns resolver');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-dns').click();
  await expect(page).toHaveURL(/\/lab\/dnscache$/);

  await expect(page.getByTestId('dn-answer')).toHaveText('1 of 6 lookups came straight from the cache. The average time is 110 ms instead of 175 ms.');
  await expect(page.getByTestId('dn-line').nth(1)).toHaveText('The root was asked twice, the top level 3 times and a domain’s own server 5 times.');
  await both(page, '/lab/dnscache first lookup', findings);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('At 100 s: mail.learn.com? The computer asks its resolver. It still knows the server of learn.com and goes straight there. Time: 5 + 80 = 85 ms.');
  await page.getByTestId('dn-example-1').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('At 200 s: www.learn.com? The computer asks its resolver. It has the address in its cache, so it answers at once. Time: 5 ms. The address is out of date: the site has moved to 192.0.2.110.');
  await both(page, '/lab/dnscache old address', findings);
  await page.getByTestId('dn-example-2').click();
  await expect(page.getByTestId('dn-answer')).toHaveText('None of 4 lookups came straight from the cache. The average time is 107.5 ms instead of 175 ms.');
  await page.getByTestId('dn-example-3').click();
  await expect(page.getByTestId('dn-answer')).toHaveText('None of 3 lookups came straight from the cache. The average time is 175 ms, the same as with no cache.');

  // Mistakes keep the last answer.
  await page.getByTestId('dn-queries').fill('60 www.learn.com; 0 www.learn.com');
  await expect(page.getByTestId('dn-error')).toHaveText('Write the lookups in order of time. Showing the last answer that worked.');
  await expect(page.getByTestId('dn-answer')).toHaveText('None of 3 lookups came straight from the cache. The average time is 175 ms, the same as with no cache.');
  await page.getByTestId('dn-queries').fill('0 www.learn.com');
  await expect(page.getByTestId('dn-error')).toHaveCount(0);
  await expect(page.getByTestId('dn-line').nth(0)).toHaveText('Lookups: 0 s: 175 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dnscache&seed=7');
  const set = practiceSet(7, 5, ['dnscache']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DNS lookups and caching');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
