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

test('Clock divider lab: odd and even ratios, short pulse, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('half-high odd ratio');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 802');
  await page.getByTestId('lab-dividing').click();
  await expect(page).toHaveURL(/\/lab\/clkdiv$/);

  await expect(page.getByTestId('cdv-answer')).toHaveText('100 MHz ÷ 5 = 20 MHz, high for 2.5 of every 5 cycles: a duty cycle of 50%.');
  await expect(page.getByTestId('cdv-build')).toHaveText('A is high while the count is below 2. B copies A on the falling edge. A OR B is high for 2 + 0.5 = 2.5 cycles.');
  await expect(page.getByTestId('cdv-times')).toHaveText('One input cycle lasts 10 ns, one output period 50 ns.');
  await both(page, '/lab/clkdiv odd', findings);
  await page.getByTestId('cdv-example-1').click();
  await expect(page.getByTestId('cdv-build')).toHaveText('The output is high while the count is below 3. The rising edge alone is enough.');
  await page.getByTestId('cdv-example-2').click();
  await expect(page.getByTestId('cdv-answer')).toHaveText('50 MHz ÷ 4 = 12.5 MHz, high for 0.5 of every 4 cycles: a duty cycle of 12.5%.');
  // Mistakes keep the last answer.
  await page.getByTestId('cdv-n').fill('2.5');
  await expect(page.getByTestId('cdv-error')).toHaveText('Divide by a whole number from 2 to 12. Showing the last answer that worked.');
  await expect(page.getByTestId('cdv-answer')).toContainText('50 MHz ÷ 4');
  await page.getByTestId('cdv-n').fill('12');
  await expect(page.getByTestId('cdv-error')).toHaveCount(0);
  await page.getByTestId('cdv-duty').fill('40');
  await expect(page.getByTestId('cdv-answer')).toHaveText('50 MHz ÷ 12 = 4.167 MHz, high for 5 of every 12 cycles: a duty cycle of 41.67%, the nearest to 40%.');
  await both(page, '/lab/clkdiv twelve', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clkdiv&seed=7');
  const set = practiceSet(7, 5, ['clkdiv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Clock division');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
