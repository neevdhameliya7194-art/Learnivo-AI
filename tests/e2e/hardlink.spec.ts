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

test('Links lab: hard and symbolic links, dangling, circles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dangling inodes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 797');
  await page.getByTestId('lab-links').click();
  await expect(page).toHaveURL(/\/lab\/hardlink$/);

  await expect(page.getByTestId('hln-answer')).toHaveText('At the end 2 names lead to 2 inodes. s is a link that leads nowhere.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('hln-command')).toHaveText('$ cat s');
  await expect(page.getByTestId('lab-note')).toHaveText('Error: s: No such file or directory. The link is there, but a is not.');
  await both(page, '/lab/hardlink dangling', findings);
  await page.getByTestId('hln-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Prints “new” from inode 11.');
  await expect(page.getByTestId('hln-table')).toContainText('s -> b');
  await page.getByTestId('hln-example-3').click();
  await expect(page.getByTestId('hln-answer')).toHaveText('At the end 2 names lead to 2 inodes. x and y are links that lead nowhere.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Error: x: Too many levels of symbolic links.');
  // Mistakes keep the last answer.
  await page.getByTestId('hln-commands').fill('touch a');
  await expect(page.getByTestId('hln-error')).toHaveText('Line 1: use echo word > name, ln a b, ln -s a b, mv a b, rm a or cat a. Names have 1 to 6 letters or digits. Showing the last answer that worked.');
  await expect(page.getByTestId('hln-answer')).toContainText('x and y are links');
  await page.getByTestId('hln-commands').fill('echo hi > a\nln a b\nln a c\nrm b');
  await expect(page.getByTestId('hln-error')).toHaveCount(0);
  await expect(page.getByTestId('hln-answer')).toHaveText('At the end 2 names lead to 1 inode.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/hardlink three names', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hardlink&seed=7');
  const set = practiceSet(7, 5, ['hardlink']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hard links and symbolic links');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
