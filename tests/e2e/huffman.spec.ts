import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Huffman lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Huffman coding lab: frequencies, a message, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-huffman').click();
  await expect(page).toHaveURL(/\/lab\/huffman$/);

  // The CLRS table.
  await expect(page.getByTestId('huff-average')).toHaveText('Average = 2.24 bits per symbol');
  await expect(page.getByText('25.33% saved', { exact: true })).toBeVisible();
  await expect(page.getByTestId('huff-cost')).toHaveText('Total = 224 bits for 100 units of frequency. A fixed-length code needs 3 bits each: 300.');
  await expect(page.getByTestId('huff-entropy')).toContainText('Entropy = 2.22 bits per symbol');
  await expect(page.getByTestId('huff-codes')).toContainText('1100');
  await expect(page.getByTestId('huff-step')).toHaveCount(5);
  await expect(page.getByTestId('huff-step').first()).toHaveText('1. Take the two lightest: f (5) and e (9). Join them into (fe) with weight 14; f is the 0 branch and e the 1 branch.');
  await both(page, '/lab/huffman table', findings);

  await page.getByTestId('huff-example-2').click();
  await expect(page.getByTestId('huff-average')).toHaveText('Average = 2.2 bits per symbol');
  await page.getByTestId('huff-example-3').click();
  await expect(page.getByText('0% saved', { exact: true })).toBeVisible();

  // Mistakes keep the last answer on screen.
  await page.getByTestId('huff-table').fill('A 5, A 6');
  await expect(page.getByText('A is listed twice.')).toBeVisible();
  await page.getByTestId('huff-table').fill('A 5, B');
  await expect(page.getByText('"B" is not a symbol and a frequency. Write it like A 5.')).toBeVisible();
  await expect(page.getByTestId('huff-average')).toHaveText('Average = 2 bits per symbol');

  // A typed message is counted and encoded.
  await page.getByRole('tab', { name: 'A message' }).click();
  await expect(page.getByTestId('huff-cost')).toContainText('Total = 23 bits for 11 units of frequency.');
  await expect(page.getByTestId('huff-encoded')).toHaveText('0 110 111 0 100 0 101 0 110 111 0');
  await both(page, '/lab/huffman message', findings);
  await page.getByTestId('huff-message-1').click();
  await expect(page.getByTestId('huff-cost')).toContainText('Total = 21 bits for 11 units of frequency.');
  await page.getByTestId('huff-message').fill('aaaa');
  await expect(page.getByText('The message needs at least two different characters.')).toBeVisible();
  await expect(page.getByTestId('huff-cost')).toContainText('Total = 21 bits');

  // Practise.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=huffman&seed=3');
  const set = practiceSet(3, 5, ['huffman']);
  await page.getByTestId('practice-start').click();
  await expect(page.getByTestId('practice-name')).toHaveText('Huffman coding');
  await page.getByTestId('practice-answer').fill(set[0]!.answer);
  await page.getByTestId('practice-check').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
