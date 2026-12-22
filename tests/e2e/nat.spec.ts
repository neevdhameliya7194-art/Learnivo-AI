import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The NAT lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('NAT lab: PAT ports, replies, drops, an address pool, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('unsolicited');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 548');
  await page.getByTestId('lab-nat').click();
  await expect(page).toHaveURL(/\/lab\/nat$/);

  await expect(page.getByTestId('nat-answer')).toHaveText('7 packets: 4 sent out, 1 let in, 2 dropped. 3 NAT entries for 2 inside hosts on 1 public address.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Out: source 192.168.1.10:51000 is rewritten to 203.0.113.5:5000 (new entry 1), then sent to 93.184.216.34:80.');
  await expect(page.getByTestId('nat-after')).toHaveText('Leaves: 203.0.113.5:5000 → 93.184.216.34:80');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('nat-before')).toHaveText('Arrives: 93.184.216.34:80 → 203.0.113.5:5001');
  await expect(page.getByTestId('nat-after')).toHaveText('Leaves: 93.184.216.34:80 → 192.168.1.11:51000');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. Out: source 192.168.1.10:51000 is rewritten to 203.0.113.5:5000 (entry 1 reused), then sent to 93.184.216.34:80.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. In from 198.51.100.7:80: entry 1 exists, but 192.168.1.10:51000 never sent to 198.51.100.7:80, so the packet is dropped.');
  await expect(page.getByTestId('nat-after')).toHaveText('Dropped at the router.');
  await expect(page.getByTestId('nat-table')).toContainText('192.168.1.10:51001');
  await expect(page.getByTestId('nat-table')).toContainText('203.0.113.5:5002');
  await both(page, '/lab/nat home router', findings);

  await page.getByTestId('nat-example-1').click();
  await expect(page.getByTestId('nat-answer')).toHaveText('5 packets: 3 sent out, 1 let in, 1 dropped. 2 NAT entries for 2 inside hosts on 2 public addresses.');
  await page.getByTestId('nat-poolsize').fill('3');
  await expect(page.getByTestId('nat-answer')).toHaveText('5 packets: 4 sent out, 1 let in, 0 dropped. 3 NAT entries for 3 inside hosts on 3 public addresses.');
  await both(page, '/lab/nat address pool', findings);

  await page.getByTestId('nat-example-2').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. In to 198.51.100.1:1024: no entry for port 1024, so the packet is dropped (nobody inside asked for it).');
  await expect(page.getByTestId('nat-answer')).toHaveText('3 packets: 1 sent out, 1 let in, 1 dropped. 1 NAT entry for 1 inside host on 1 public address.');

  // Mistakes keep the last answer.
  await page.getByTestId('nat-events').fill('out 8.8.4.4:1000 > 8.8.8.8:53');
  await expect(page.getByTestId('nat-error')).toContainText('In "out 8.8.4.4:1000 > 8.8.8.8:53", an outgoing packet must come from a private address (10.x, 172.16–31.x or 192.168.x).');
  await expect(page.getByTestId('nat-answer')).toContainText('3 packets: 1 sent out');
  await page.getByTestId('nat-events').fill('out 10.0.0.1:1000 > 8.8.8.8:53');
  await expect(page.getByTestId('nat-error')).toHaveCount(0);
  await expect(page.getByTestId('nat-answer')).toHaveText('1 packet: 1 sent out, 0 let in, 0 dropped. 1 NAT entry for 1 inside host on 1 public address.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nat&seed=7');
  const set = practiceSet(7, 5, ['nat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('NAT translation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
