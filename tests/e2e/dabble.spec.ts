import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The double dabble lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('double dabble lab: 8, 10 and 16 bits, the add-3 corrections, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dabble');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-shift-and-add-3').click();
  await expect(page).toHaveURL(/\/lab\/dabble$/);

  await expect(page.getByTestId('dd-answer')).toHaveText('11111111 (255) becomes BCD 0010 0101 0101 after 8 shifts and 4 add-3 corrections.');
  await expect(page.getByTestId('dd-steps')).toContainText('Before shift 4: the ones digit was 7 (5 or more), so add 3 → 1010.');
  await both(page, '/lab/dabble 255', findings);

  await page.getByTestId('dd-example-1').click();
  await expect(page.getByTestId('dd-answer')).toHaveText('10110100 (180) becomes BCD 0001 1000 0000 after 8 shifts and 3 add-3 corrections.');
  await page.getByTestId('dd-example-2').click();
  await expect(page.getByTestId('dd-answer')).toHaveText('1011010011 (723) becomes BCD 0000 0111 0010 0011 after 10 shifts and 5 add-3 corrections.');
  await page.getByTestId('dd-example-3').click();
  await expect(page.getByTestId('dd-answer')).toHaveText('1111111111111111 (65535) becomes BCD 0110 0101 0101 0011 0101 after 16 shifts and 17 add-3 corrections.');
  await both(page, '/lab/dabble 16 bits', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dd-bits').fill('1021');
  await expect(page.getByTestId('dd-error')).toHaveText('Use only the digits 0 and 1. Showing the last answer that worked.');
  await expect(page.getByTestId('dd-answer')).toContainText('(65535)');
  await page.getByTestId('dd-bits').fill('1001');
  await expect(page.getByTestId('dd-error')).toHaveCount(0);
  await expect(page.getByTestId('dd-answer')).toHaveText('1001 (9) becomes BCD 0000 1001 after 4 shifts and 0 add-3 corrections.');
  await expect(page.getByTestId('dd-steps')).toHaveText(/No digit ever reached 5 before a shift/);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dabble&seed=7');
  const set = practiceSet(7, 5, ['dabble']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Double dabble (binary to BCD)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
