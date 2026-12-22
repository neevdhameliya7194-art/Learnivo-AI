import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The alternator regulation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('alternator regulation lab: lagging and leading loads, OC and SC tests, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('alternator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 527');
  await page.getByTestId('lab-alternator').click();
  await expect(page).toHaveURL(/\/lab\/syncgen$/);

  await expect(page.getByTestId('sg-answer')).toHaveText('E = 9244 V per phase (16010 V line), so the regulation at full load, 0.8 lagging is 18.6 % with load angle δ = 9.845°.');
  await expect(page.getByTestId('sg-steps')).toContainText('E = √((V cos φ + I·Ra)² + (V sin φ + I·Xs)²) = √(6338² + 6729²) = 9244 V per phase (16010 V line).');
  await expect(page.getByTestId('sg-zero')).toHaveText('Zero regulation at this load needs a power factor of 0.9834 leading.');
  await both(page, '/lab/syncgen lagging', findings);

  await page.getByTestId('sg-kind-lead').click();
  await expect(page.getByTestId('sg-answer')).toHaveText('E = 6860 V per phase (11880 V line), so the regulation at full load, 0.8 leading is −11.99 % with load angle δ = 14.38°.');

  await page.getByTestId('sg-example-2').click();
  await expect(page.getByTestId('sg-answer')).toHaveText('E = 671.6 V per phase, so the regulation at full load, 0.8 lagging is 34.33 % with load angle δ = 14.42°.');
  await expect(page.getByTestId('sg-steps')).toContainText('Zs = 450 ÷ 200 = 2.25 Ω; Xs = √(Zs² − Ra²) = √(2.25² − 0.2²) = 2.241 Ω.');
  await both(page, '/lab/syncgen from tests', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sg-ra').fill('3');
  await expect(page.getByTestId('sg-error')).toHaveText('The synchronous impedance from the tests (2.25 Ω) must be larger than Ra, or no reactance is left. Showing the last answer that worked.');
  await expect(page.getByTestId('sg-answer')).toContainText('34.33 %');
  await page.getByTestId('sg-example-3').click();
  await expect(page.getByTestId('sg-error')).toHaveCount(0);
  await expect(page.getByTestId('sg-answer')).toHaveText('E = 1949 V per phase (3376 V line), so the regulation at 0.5 × full load, unity power factor is 2.309 % with load angle δ = 7.737°.');
  await page.getByTestId('sg-pf').fill('0.9');
  await page.getByTestId('sg-kind-lead').click();
  await expect(page.getByTestId('sg-answer')).toHaveText('E = 1831 V per phase (3172 V line), so the regulation at 0.5 × full load, 0.9 leading is −3.882 % with load angle δ = 7.771°.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=syncgen&seed=7');
  const set = practiceSet(7, 5, ['syncgen']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Alternator regulation (EMF method)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
