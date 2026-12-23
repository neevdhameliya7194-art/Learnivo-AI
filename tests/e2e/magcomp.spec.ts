import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The magnitude comparator lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Magnitude comparator lab: terms, signed numbers, a cascade, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('magnitude comparator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 577');
  await page.getByTestId('lab-magnitude').click();
  await expect(page).toHaveURL(/\/lab\/magcomp$/);

  await expect(page.getByTestId('mc-answer')).toHaveText('A > B (11 > 9 unsigned): the first difference from the left is bit 1, where A has 1 and B has 0.');
  await expect(page.getByTestId('mc-g')).toHaveText('1');
  await expect(page.getByTestId('mc-e')).toHaveText('0');
  await expect(page.getByTestId('mc-greater')).toContainText('x₃x₂A₁B₁′');
  await expect(page.getByTestId('mc-equal')).toHaveText('A = B = x₃x₂x₁x₀ = 0.');
  await both(page, '/lab/magcomp unsigned', findings);

  await page.getByTestId('mc-example-2').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('A < B (−5 < 6 signed): the first difference from the left is bit 3, where A has 1 and B has 0, and in the sign bit 1 means negative.');
  await expect(page.getByTestId('mc-l')).toHaveText('1');
  await page.getByTestId('mc-unsigned').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('A > B (11 > 6 unsigned): the first difference from the left is bit 3, where A has 1 and B has 0.');

  await page.getByTestId('mc-example-3').click();
  await expect(page.getByTestId('mc-stage-0')).toHaveText('Chip 1: Bits 3–0 differ (0010 vs 0111): this chip decides A < B and ignores its cascade in (A>B, A=B, A<B) = (0, 1, 0). Out: (0, 0, 1).');
  await expect(page.getByTestId('mc-stage-1')).toHaveText('Chip 2: Bits 7–4 are equal (1011 = 1011), so the chip passes on its cascade in (A>B, A=B, A<B) = (0, 0, 1). Out: (0, 0, 1).');
  await both(page, '/lab/magcomp cascade', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mc-a').fill('101');
  await expect(page.getByTestId('mc-error')).toHaveText('A has 3 bits and B has 8. Give both the same number of bits. Showing the last answer that worked.');
  await expect(page.getByTestId('mc-answer')).toContainText('A < B (178 < 183 unsigned)');
  await page.getByTestId('mc-a').fill('10110111');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);
  await expect(page.getByTestId('mc-answer')).toHaveText('A = B: every bit agrees, so all 8 of x₇…x₀ are 1 (both 183 unsigned).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=magcomp&seed=7');
  const set = practiceSet(7, 5, ['magcomp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Magnitude comparator');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
