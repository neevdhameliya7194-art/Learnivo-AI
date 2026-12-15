import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The longest prefix match lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Longest prefix match lab: forwarding, default route, aggregation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('supernetting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 286');
  await page.getByTestId('lab-longest').click();
  await expect(page).toHaveURL(/\/lab\/lpm$/);

  await expect(page.getByTestId('lpm-answer')).toHaveText('3 destinations: 200.23.18.5 → R2 (/23), 200.23.20.1 → R1 (/20), 10.0.0.1 → ISP (/0).');
  await expect(page.getByTestId('lpm-note')).toHaveText('200.23.18.5 matches 3 routes (200.23.16.0/20, 200.23.18.0/23, 0.0.0.0/0); the longest is /23, so it goes to R2.');
  await expect(page.getByTestId('lpm-aggregate')).toHaveText('The 2 non-default routes fill 200.23.16.0/20 exactly, so if they share a next hop one route can replace them all.');
  await page.getByTestId('lpm-addr-1').click();
  await expect(page.getByTestId('lpm-note')).toHaveText('200.23.20.1 matches 2 routes (200.23.16.0/20, 0.0.0.0/0); the longest is /20, so it goes to R1.');
  await both(page, '/lab/lpm ISP', findings);

  await page.getByTestId('lpm-example-1').click();
  await expect(page.getByTestId('lpm-answer')).toHaveText('2 destinations: 192.168.1.1 dropped, 172.31.255.255 → B (/12).');
  await expect(page.getByTestId('lpm-note')).toHaveText('192.168.1.1 matches no route and there is no default route, so the router drops it (ICMP destination unreachable).');
  await page.getByTestId('lpm-example-2').click();
  await expect(page.getByTestId('lpm-aggregate')).toHaveText('The 4 non-default routes fill 198.51.100.0/22 exactly, so if they share a next hop one route can replace them all.');
  await page.getByTestId('lpm-example-3').click();
  await expect(page.getByTestId('lpm-answer')).toHaveText('4 destinations: 10.20.30.200 → wifi (/25), 10.20.30.7 → lab (/24), 10.20.99.1 → east (/16), 10.99.0.1 → core (/8).');
  await both(page, '/lab/lpm nested', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lpm-routes').fill('10.0.0.0/8 core; 10.20.30.1/24 lab');
  await expect(page.getByTestId('lpm-error')).toContainText('10.20.30.1/24 has host bits set: its network address is 10.20.30.0/24.');
  await expect(page.getByTestId('lpm-answer')).toContainText('10.20.30.200 → wifi (/25)');
  await page.getByTestId('lpm-routes').fill('10.0.0.0/8 core; 10.20.30.0/24 lab');
  await expect(page.getByTestId('lpm-error')).toHaveCount(0);
  await expect(page.getByTestId('lpm-answer')).toHaveText('4 destinations: 10.20.30.200 → lab (/24), 10.20.30.7 → lab (/24), 10.20.99.1 → core (/8), 10.99.0.1 → core (/8).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lpm&seed=7');
  const set = practiceSet(7, 5, ['lpm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Longest prefix match');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
