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

test('File permissions lab: chmod letters and octal, sticky bit, umask, who decides, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chmod');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 535');
  await page.getByTestId('lab-unix').click();
  await expect(page).toHaveURL(/\/lab\/fileperm$/);

  await expect(page.getByTestId('perm-answer')).toHaveText('chmod u+x,go-w turns 664 (rw-rw-r--) into 744 (rwxr--r--).');
  await expect(page.getByTestId('perm-step').nth(1)).toHaveText('go-w turns off group w → 744');
  await expect(page.getByTestId('perm-access')).toHaveText('Only the bits for the group (r--) count. They can read it.');
  await both(page, '/lab/fileperm script', findings);

  await page.getByTestId('perm-example-2').click();
  await expect(page.getByTestId('perm-answer')).toHaveText('chmod a+w,+t turns 755 (rwxr-xr-x) into 1777 (rwxrwxrwt).');
  await expect(page.getByTestId('perm-line').nth(1)).toHaveText('Sticky bit (1000): only a file’s owner, the directory’s owner or root may delete or rename a file here, as in /tmp.');
  await page.getByTestId('perm-example-3').click();
  await page.getByTestId('perm-user-owner').click();
  await expect(page.getByTestId('perm-access')).toHaveText('Only the bits for the owner (---) count, even though a later class allows more. They can do nothing with it.');
  await both(page, '/lab/fileperm locked out', findings);
  await page.getByTestId('perm-umask').fill('033');
  await expect(page.getByTestId('perm-line').nth(1)).toHaveText(
    'With umask 033, a new file starts as 666 with those bits cleared: 644 (rw-r--r--). A new directory starts from 777: 744 (rwxr--r--).',
  );

  // Mistakes keep the last answer.
  await page.getByTestId('perm-command').fill('z+x');
  await expect(page.getByTestId('perm-error')).toHaveText(
    '"z+x" is not a chmod clause. Use u, g, o or a, then +, − or =, then r, w, x, X, s or t, like go-w. Showing the last answer that worked.',
  );
  await expect(page.getByTestId('perm-answer')).toHaveText('chmod 077 turns 644 (rw-r--r--) into 077 (---rwxrwx).');
  await page.getByTestId('perm-command').fill('g=u');
  await expect(page.getByTestId('perm-error')).toHaveCount(0);
  await expect(page.getByTestId('perm-answer')).toHaveText('chmod g=u turns 644 (rw-r--r--) into 664 (rw-rw-r--).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fileperm&seed=7');
  const set = practiceSet(7, 5, ['fileperm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('File permissions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
