import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The priority encoder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Priority encoder lab: highest and lowest wins, toggles, nothing on, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('encoder');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 490');
  await page.getByTestId('lab-priority').click();
  await expect(page).toHaveURL(/\/lab\/prienc$/);

  await expect(page.getByTestId('pe-answer')).toHaveText('D5 has the highest priority among the inputs that are 1, so Y2 Y1 Y0 = 101 and V = 1.');
  await expect(page.getByTestId('pe-row-3')).toHaveText('▶ 001XXXXX → 101, V = 1');
  await expect(page.getByTestId('pe-step-3')).toHaveText('4. Output equations: Y2 = D7 + D6 + D5 + D4; Y1 = D7 + D6 + D5′D4′D3 + D5′D4′D2; Y0 = D7 + D6′D5 + D6′D4′D3 + D6′D4′D2′D1; V = D7 + D6 + D5 + D4 + D3 + D2 + D1 + D0.');
  await both(page, '/lab/prienc 8 inputs', findings);

  // Switch D5 off by tapping it: D3 wins.
  await page.getByTestId('pe-bit-5').click();
  await expect(page.getByTestId('pe-bits')).toHaveValue('00001100');
  await expect(page.getByTestId('pe-answer')).toHaveText('D3 has the highest priority among the inputs that are 1, so Y2 Y1 Y0 = 011 and V = 1.');
  await page.getByTestId('pe-low').click();
  await expect(page.getByTestId('pe-answer')).toHaveText('D2 has the highest priority among the inputs that are 1, so Y2 Y1 Y0 = 010 and V = 1.');
  await page.getByTestId('pe-example-1').click();
  await expect(page.getByTestId('pe-step-3')).toHaveText('4. Output equations: Y1 = D3 + D2; Y0 = D3 + D2′D1; V = D3 + D2 + D1 + D0.');
  await page.getByTestId('pe-example-3').click();
  await expect(page.getByTestId('pe-answer')).toHaveText('No input is 1, so V = 0 and Y1 Y0 = 00 carries no meaning.');
  await expect(page.getByTestId('pe-row-0')).toHaveText('▶ 0000 → XX, V = 0');
  await both(page, '/lab/prienc nothing on', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pe-bits').fill('012');
  await expect(page.getByTestId('pe-error')).toHaveText('Type the inputs as 4 or 8 bits, highest input first, such as 0110 or 00101100. Showing the last answer that worked.');
  await expect(page.getByTestId('pe-answer')).toContainText('No input is 1');
  await page.getByTestId('pe-bits').fill('0110');
  await expect(page.getByTestId('pe-error')).toHaveCount(0);
  await expect(page.getByTestId('pe-answer')).toHaveText('D2 has the highest priority among the inputs that are 1, so Y1 Y0 = 10 and V = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=prienc&seed=7');
  const set = practiceSet(7, 5, ['prienc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Priority encoder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
