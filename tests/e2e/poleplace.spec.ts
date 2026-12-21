import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pole placement lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('pole placement lab: Ackermann gains, the third-order textbook case, uncontrollable pairs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ackermann');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 472');
  await page.getByTestId('lab-pole').click();
  await expect(page).toHaveURL(/\/lab\/poleplace$/);

  await expect(page.getByTestId('pp-answer')).toHaveText('K = [8 4] places the closed-loop poles at −2 + 2j and −2 − 2j: det(sI − (A − BK)) = s² + 4s + 8.');
  await expect(page.getByTestId('pp-open')).toHaveText('Open loop: det(sI − A) = s², poles 0, 0. Wanted: s² + 4s + 8.');
  await expect(page.getByTestId('pp-step-5')).toHaveText('6. Ackermann: K = [0 1]·Co⁻¹·φ(A) = [8 4].');
  await expect(page.getByTestId('pp-k')).toHaveText('u = −Kx with K = [8 4]; A − BK = [0 1; −8 −4].');
  await both(page, '/lab/poleplace double integrator', findings);

  await page.getByTestId('pp-example-2').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('K = [199 55 8] places the closed-loop poles at −2 + 4j, −2 − 4j and −10: det(sI − (A − BK)) = s³ + 14s² + 60s + 200.');
  await expect(page.getByTestId('pp-step-3')).toHaveText('4. Co⁻¹ = [5 6 1; 6 1 0; 1 0 0]; its last row is [1 0 0].');
  await expect(page.getByTestId('pp-step-4')).toHaveText('5. φ(A) = A³ + α1·A² + α2·A + α3·I with α = 14, 60, 200: [199 55 8; −8 159 7; −7 −43 117].');

  await page.getByTestId('pp-example-4').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('Not controllable (rank Co = 1 of 2): no state feedback can place both poles, because an uncontrollable mode keeps its open-loop pole.');
  await expect(page.getByTestId('pp-k')).toHaveCount(0);
  await both(page, '/lab/poleplace not controllable', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pp-example-2').click();
  await page.getByTestId('pp-poles').fill('−1');
  await expect(page.getByTestId('pp-error')).toHaveText('Give exactly 3 desired poles, one for each state (you gave 1). Showing the last answer that worked.');
  await expect(page.getByTestId('pp-answer')).toContainText('K = [199 55 8]');
  await page.getByTestId('pp-poles').fill('−1, −2, −3');
  await expect(page.getByTestId('pp-error')).toHaveCount(0);
  await expect(page.getByTestId('pp-answer')).toHaveText('K = [5 6 0] places the closed-loop poles at −1, −2 and −3: det(sI − (A − BK)) = s³ + 6s² + 11s + 6.');
  await page.getByTestId('pp-poles').fill('−1 + 2j, −1 − 3j, −4');
  await expect(page.getByTestId('pp-error')).toHaveText('Complex poles must come in conjugate pairs, such as −2 + 4j, −2 − 4j (or −2 ± 4j). Showing the last answer that worked.');
  await expect(page.getByTestId('pp-answer')).toContainText('K = [5 6 0]');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=poleplace&seed=7');
  const set = practiceSet(7, 5, ['poleplace']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pole placement by state feedback');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
