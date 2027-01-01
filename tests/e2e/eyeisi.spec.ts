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

test('eye diagram lab: open and shut eyes, equaliser, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('eye diagram');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-eye').click();
  await expect(page).toHaveURL(/\/lab\/eyeisi$/);

  await expect(page.getByTestId('ey-answer')).toHaveText('Before the equaliser the eye is open (peak distortion 0.5). After 3 taps it is open (peak distortion 0.1161).');
  await expect(page.getByTestId('ey-eye')).toHaveAttribute('aria-label', 'Eye diagram before the equaliser. The eye is open by 1 at the moment of decision.');
  await expect(page.getByTestId('ey-line').nth(4)).toHaveText('Equaliser taps: −0.1786, 0.8929, 0.2679.');
  await expect(page.getByTestId('ey-errors')).toHaveText('Wrong bits: 0 before the equaliser, 0 after it.');
  await both(page, '/lab/eyeisi open', findings);

  await page.getByTestId('ey-example-1').click();
  await expect(page.getByTestId('ey-answer')).toHaveText('Before the equaliser the eye is shut (peak distortion 1.2). After 7 taps it is open (peak distortion 0.4234).');
  await expect(page.getByTestId('ey-errors')).toHaveText('Wrong bits: 3 before the equaliser, 0 after it.');
  await expect(page.getByTestId('ey-eye')).toHaveAttribute('aria-label', 'Eye diagram before the equaliser. The eye is shut.');
  await both(page, '/lab/eyeisi shut', findings);
  await page.getByTestId('ey-after').click();
  await expect(page.getByTestId('ey-eye')).toHaveAttribute('aria-label', 'Eye diagram after the equaliser. The eye is open by 1.153 at the moment of decision.');
  await both(page, '/lab/eyeisi equalised', findings);
  await page.getByTestId('ey-example-3').click();
  await expect(page.getByTestId('ey-answer')).toHaveText('The eye is open (peak distortion 0). Without noise, every bit is read correctly.');

  // Mistakes keep the last answer.
  await page.getByTestId('ey-h').fill('1 1');
  await expect(page.getByTestId('ey-error')).toHaveText('Two channel values are equally large, so it is not clear which symbol to decide. Make one of them the largest. Showing the last answer that worked.');
  await expect(page.getByTestId('ey-answer')).toContainText('peak distortion 0)');
  await page.getByTestId('ey-h').fill('1 0.6 -0.6');
  await expect(page.getByTestId('ey-error')).toHaveCount(0);
  await expect(page.getByTestId('ey-answer')).toHaveText('The eye is shut (peak distortion 1.2). Some patterns of bits are read wrongly, even without noise.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=eyeisi&seed=7');
  const set = practiceSet(7, 5, ['eyeisi']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Eye diagram and ISI');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
