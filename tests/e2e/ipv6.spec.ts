import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The IPv6 lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('IPv6 lab: compression, address types, prefixes, EUI-64, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('eui-64');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 337');
  await page.getByTestId('lab-ipv6').click();
  await expect(page).toHaveURL(/\/lab\/ipv6$/);

  await expect(page.getByTestId('v6-answer')).toHaveText('Compressed: 2001:db8::ff00:42:8329. It is a documentation address (2001:db8::/32). The /64 network 2001:db8::/64 holds 2^64 ≈ 1.845 × 10^19 addresses.');
  await expect(page.getByTestId('v6-step-2')).toHaveText('3. Replace the longest run of zero groups (3 groups, from group 3) with :: once: 2001:db8::ff00:42:8329.');
  await expect(page.getByTestId('v6-table')).toContainText('2001:db8::ffff:ffff:ffff:ffff');
  await expect(page.getByTestId('v6-table')).toContainText('ff02::1:ff42:8329');
  await both(page, '/lab/ipv6 documentation', findings);

  await page.getByTestId('v6-example-1').click();
  await expect(page.getByTestId('v6-answer')).toHaveText('Compressed: 2001:db8:acad:1::. It is a documentation address (2001:db8::/32). The /64 network 2001:db8:acad:1::/64 holds 2^64 ≈ 1.845 × 10^19 addresses. With EUI-64 the host gets 2001:db8:acad:1:21a:2bff:fe3c:4d5e.');
  await expect(page.getByTestId('v6-flip')).toHaveText('First byte 00 → 02: bit 7 (universal/local) flipped 0 → 1.');
  await expect(page.getByTestId('v6-eui')).toContainText('021a:2bff:fe3c:4d5e');
  await expect(page.getByTestId('v6-eui')).toContainText('fe80::21a:2bff:fe3c:4d5e');
  await both(page, '/lab/ipv6 eui-64', findings);

  await page.getByTestId('v6-example-2').click();
  await expect(page.getByTestId('v6-answer')).toHaveText('Compressed: 2001:db8::1:0:0:1. It is a documentation address (2001:db8::/32).');
  await expect(page.getByTestId('v6-step-3')).toHaveText('4. Two runs are equally long, so the first one is compressed (RFC 5952).');
  await page.getByTestId('v6-example-5').click();
  await expect(page.getByTestId('v6-answer')).toHaveText('Compressed: ff02::1. It is a multicast address (ff00::/8), link-local scope: all nodes on the link.');

  // Mistakes keep the last answer.
  await page.getByTestId('v6-address').fill('2001:db8::1::2');
  await expect(page.getByTestId('v6-error')).toHaveText('Only one :: is allowed in an address: with two, nobody could tell how many zero groups each stands for. Showing the last answer that worked.');
  await expect(page.getByTestId('v6-answer')).toContainText('Compressed: ff02::1.');
  await page.getByTestId('v6-address').fill('FD12:3456:0:0:0:0:0:1');
  await expect(page.getByTestId('v6-error')).toHaveCount(0);
  await expect(page.getByTestId('v6-answer')).toHaveText('Compressed: fd12:3456::1. It is a unique local address (fc00::/7).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ipv6&seed=7');
  const set = practiceSet(7, 5, ['ipv6']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('IPv6 addresses');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
