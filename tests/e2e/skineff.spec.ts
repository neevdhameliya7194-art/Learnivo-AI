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

test('Skin effect lab: skin depth, AC resistance, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('litz');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 827');
  await page.getByTestId('lab-skin').click();
  await expect(page).toHaveURL(/\/lab\/skineff$/);

  await expect(page.getByTestId('ske-answer')).toHaveText('The skin depth is 0.2087 mm. The AC resistance is 1.451 times the DC resistance.');
  await expect(page.getByTestId('ske-centre')).toHaveText('At the centre the current density is 41.37% of the value at the surface.');
  await expect(page.getByTestId('ske-rac')).toHaveText('AC resistance (exact): 1.451 × 21.9 = 31.78 mΩ for each metre.');
  await expect(page.getByTestId('ske-tube')).toHaveText('Quick estimate: all the current in a tube one skin depth thick gives 1.514 times the DC resistance.');
  await both(page, '/lab/skineff copper', findings);
  await page.getByTestId('ske-example-2').click();
  await expect(page.getByTestId('ske-answer')).toHaveText('The skin depth is 9.335 mm. The wire is thin beside it, so the AC resistance is less than 1% above the DC value.');
  await page.getByTestId('ske-example-3').click();
  await expect(page.getByTestId('ske-answer')).toHaveText('The skin depth is 1.233 mm. The AC resistance is 1.13 times the DC resistance.');
  // Mistakes keep the last answer.
  await page.getByTestId('ske-khz').fill('0');
  await expect(page.getByTestId('ske-error')).toHaveText('The frequency is from 0.001 to 1000000 kHz. Showing the last answer that worked.');
  await expect(page.getByTestId('ske-answer')).toHaveText('The skin depth is 1.233 mm. The AC resistance is 1.13 times the DC resistance.');
  await page.getByTestId('ske-khz').fill('100');
  await expect(page.getByTestId('ske-error')).toHaveCount(0);
  await expect(page.getByTestId('ske-centre')).toHaveText('At the centre the current density is almost 0.');
  await both(page, '/lab/skineff steel at 100 kHz', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=skineff&seed=7');
  const set = practiceSet(7, 5, ['skineff']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Skin effect');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
