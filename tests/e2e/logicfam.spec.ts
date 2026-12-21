import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The logic families lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Logic families lab: noise margins, mismatched levels, fan-out, power-delay product, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('vih');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 474');
  await page.getByTestId('lab-ttl').click();
  await expect(page).toHaveURL(/\/lab\/logicfam$/);

  await expect(page.getByTestId('lf-answer')).toHaveText('Noise margins: high 2.7 − 2 = 0.7 V, low 0.8 − 0.5 = 0.3 V, so up to 0.3 V of noise is tolerated. Fan-out: high 0.4 / 0.02 = 20, low 8 / 0.4 = 20, so one output drives 20 inputs. Each gate takes 2 mW on average with a 9.5 ns delay, a power-delay product of 19 pJ.');
  await expect(page.getByTestId('lf-working')).toContainText('19 pJ');
  await both(page, '/lab/logicfam 74LS', findings);

  await page.getByTestId('lf-example-1').click();
  await expect(page.getByTestId('lf-answer')).toHaveText('Noise margins: high 2.4 − 2 = 0.4 V, low 0.8 − 0.4 = 0.4 V, so up to 0.4 V of noise is tolerated. Fan-out: high 0.4 / 0.04 = 10, low 16 / 1.6 = 10, so one output drives 10 inputs. Each gate takes 10 mW on average with a 9 ns delay, a power-delay product of 90 pJ.');
  await page.getByTestId('lf-example-3').click();
  await expect(page.getByTestId('lf-answer')).toHaveText('Not compatible: the high margin 2.7 − 3.5 = −0.8 V is negative, so the input may misread the output; an interface such as a pull-up resistor or level shifter is needed. Fan-out: high 0.4 / 0.001 = 400, low 8 / 0.001 = 8000, so one output drives 400 inputs. Each gate takes 2 mW on average with a 9.5 ns delay, a power-delay product of 19 pJ.');
  await both(page, '/lab/logicfam mismatch', findings);
  await page.getByTestId('lf-example-4').click();
  await expect(page.getByTestId('lf-answer')).toContainText('Noise margins: high 2.7 − 2 = 0.7 V, low 0.8 − 0.5 = 0.3 V');
  await page.getByTestId('lf-example-5').click();
  await expect(page.getByTestId('lf-answer')).toHaveText('Noise margins: high 3.84 − 2 = 1.84 V, low 0.8 − 0.33 = 0.47 V, so up to 0.47 V of noise is tolerated. Fan-out: high 4 / 0.02 = 200, low 4 / 0.4 = 10, so one output drives 10 inputs. Each gate takes 0.0025 mW on average with a 9 ns delay, a power-delay product of 0.0225 pJ.');

  // Mistakes keep the last answer.
  await page.getByTestId('lf-vol').fill('4');
  await expect(page.getByTestId('lf-error')).toHaveText('VOL must be lower than VOH: a low output sits below a high one. Showing the last answer that worked.');
  await expect(page.getByTestId('lf-answer')).toContainText('high 3.84 − 2 = 1.84 V');
  await page.getByTestId('lf-example-0').click();
  await page.getByTestId('lf-iih').fill('0.03');
  await expect(page.getByTestId('lf-error')).toHaveCount(0);
  await expect(page.getByTestId('lf-answer')).toContainText('Fan-out: high ⌊0.4 / 0.03⌋ = 13, low 8 / 0.4 = 20, so one output drives 13 inputs.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=logicfam&seed=7');
  const set = practiceSet(7, 5, ['logicfam']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Noise margin and fan-out');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
