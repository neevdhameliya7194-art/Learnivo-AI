import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The open channel lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Open channel lab: Manning and Chézy, normal and critical depth, best section, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('manning');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 576');
  await page.getByTestId('lab-open').click();
  await expect(page).toHaveURL(/\/lab\/openchannel$/);

  await expect(page.getByTestId('oc-answer')).toHaveText('Q = 13.17 m³/s at depth 1.5 m (V = 2.195 m/s, R = 0.8571 m). The flow is subcritical: Fr = 0.5722, critical depth 1.034 m.');
  await expect(page.getByTestId('oc-geometry')).toHaveText('A = 6 m², P = 7 m, R = A/P = 0.8571 m, top width T = 4 m.');
  await expect(page.getByTestId('oc-chezy')).toHaveText("Chézy's C = R^(1/6)/n = 74.97 m^½/s, so V = C√(RS) = 2.195 m/s, the same as Manning.");
  await expect(page.getByTestId('oc-best')).toContainText('the best rectangle is twice as wide as it is deep: y = 1.732 m, b = 3.464 m, R = y/2 = 0.866 m, carrying Q = 13.26 m³/s');
  await both(page, '/lab/openchannel rectangle', findings);

  await page.getByTestId('oc-example-1').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('Q = 13.88 m³/s at depth 1.8 m (V = 0.8965 m/s, R = 1.186 m). The flow is subcritical: Fr = 0.2541, critical depth 0.8217 m.');
  await expect(page.getByTestId('oc-best')).toContainText('trapezoid with side slope 2 : 1');

  await page.getByTestId('oc-example-3').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('Normal depth y = 1.783 m carries Q = 20 m³/s (V = 1.293 m/s, R = 1.244 m). The flow is subcritical: Fr = 0.3538, critical depth 0.9581 m.');

  await page.getByTestId('oc-example-4').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('Normal depth y = 0.2404 m carries Q = 3 m³/s (V = 6.24 m/s, R = 0.1938 m). The flow is supercritical: Fr = 4.064, critical depth 0.6121 m.');
  await both(page, '/lab/openchannel steep chute', findings);

  await page.getByTestId('oc-example-2').click();
  await expect(page.getByTestId('oc-answer')).toHaveText('Q = 0.203 m³/s at depth 0.4 m (V = 0.8456 m/s, R = 0.1664 m). The flow is subcritical: Fr = 0.6037, critical depth 0.3269 m.');
  await expect(page.getByTestId('oc-b')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('oc-n').fill('0.5');
  await expect(page.getByTestId('oc-error')).toHaveText("Manning's n must be from 0.008 to 0.2 (finished concrete about 0.013, clean earth about 0.022). Showing the last answer that worked.");
  await expect(page.getByTestId('oc-answer')).toContainText('Q = 0.203 m³/s');
  await page.getByTestId('oc-n').fill('0.016');
  await page.getByTestId('oc-s').fill('1 in 0');
  await expect(page.getByTestId('oc-error')).toHaveText('Bed slope S must be a number such as 0.0005, 1/2000 or 1 in 2000, more than 0 and below 0.5. Showing the last answer that worked.');
  await page.getByTestId('oc-s').fill('0.002');
  await expect(page.getByTestId('oc-error')).toHaveCount(0);
  await page.getByTestId('oc-shape-trap').click();
  await expect(page.getByTestId('oc-error')).toHaveText('Bottom width b must be a number from 0 up to 100 m. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=openchannel&seed=7');
  const set = practiceSet(7, 5, ['openchannel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Open channel flow (Manning)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
