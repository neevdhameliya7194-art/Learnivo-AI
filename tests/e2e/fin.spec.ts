import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fins lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fins lab: tip conditions, efficiency, effectiveness, profile, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fins');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 148');
  await page.getByTestId('lab-fins').click();
  await expect(page).toHaveURL(/\/lab\/fin$/);

  await expect(page.getByTestId('fin-answer')).toHaveText('The fin gives off 1.257 W, fin efficiency 88.9%, effectiveness 56.9, tip at 87.59 °C.');
  await expect(page.getByTestId('fin-line').nth(1)).toHaveText('m = √(hP ÷ kAc) = 7.746 per m; √(hPkAc)·θb = 2.281 W');
  await expect(page.getByTestId('fin-line').nth(4)).toHaveText('Fin efficiency = q ÷ (h × PL × θb) = tanh(0.6197) ÷ 0.6197 = 88.9%');
  await expect(page.getByTestId('fin-compare')).toHaveText('An infinitely long fin of the same section would give 2.281 W; this one gives 55.09% of that.');
  await both(page, '/lab/fin insulated', findings);

  // A plate fin with a convective tip, then the corrected length gives the same answer.
  await page.getByTestId('fin-example-1').click();
  await expect(page.getByTestId('fin-answer')).toHaveText('The fin gives off 43.47 W, fin efficiency 86.67%, effectiveness 36.23, tip at 126.2 °C.');
  await expect(page.getByTestId('fin-line').nth(0)).toHaveText('P = 2(w + t) = 204 mm, Ac = w·t = 200 mm²; θb = Tb − T∞ = 120 K');
  await page.getByTestId('fin-tip-corrected').click();
  await expect(page.getByTestId('fin-line').nth(2)).toHaveText('Corrected length Lc = L + Ac ÷ P = 40.98 mm, so mLc = 0.6898');
  await expect(page.getByTestId('fin-answer')).toHaveText('The fin gives off 43.47 W, fin efficiency 86.67%, effectiveness 36.23, tip at 126.2 °C.');
  await both(page, '/lab/fin plate', findings);

  // The textbook copper rod: about 8.3 W.
  await page.getByTestId('fin-example-2').click();
  await expect(page.getByTestId('fin-answer')).toHaveText('The fin gives off 8.31 W as an infinitely long fin, effectiveness 56.43.');
  await expect(page.getByTestId('fin-line').nth(3)).toHaveText('A real fin this thick acts as infinitely long when mL ≥ 2.65 (within 1%), that is L ≥ 186.9 mm');
  await expect(page.getByTestId('fin-compare')).toHaveText('Over the first 300 mm the temperature falls to 26.07 °C.');

  // Mistakes keep the last answer.
  await page.getByTestId('fin-tinf').fill('100');
  await expect(page.getByTestId('fin-error')).toContainText('The base and the surroundings are at the same temperature, so no heat flows.');
  await expect(page.getByTestId('fin-answer')).toHaveText('The fin gives off 8.31 W as an infinitely long fin, effectiveness 56.43.');
  await page.getByTestId('fin-tinf').fill('25');
  await expect(page.getByTestId('fin-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fin&seed=7');
  const set = practiceSet(7, 5, ['fin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Heat transfer from fins');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
