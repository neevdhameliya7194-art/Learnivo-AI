import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Sethi–Ullman lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}


test('Sethi–Ullman lab: labels, generated code, spills, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sethi');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 441');
  await page.getByTestId('lab-sethi–ullman').click();
  await expect(page).toHaveURL(/\/lab\/sethiullman$/);

  await expect(page.getByTestId('su-answer')).toHaveText("The root's label is 2, so 2 registers evaluate it with no stores: 7 instructions with 2 available.");
  await expect(page.getByTestId('su-expr-shown')).toHaveText('(a - b) - (e - (c + d))');
  await expect(page.getByTestId('su-code')).toContainText('SUB R0, R1');
  await expect(page.getByTestId('su-summary')).toHaveText('7 instructions, 0 stores to temporaries, 2 of 2 registers used.');
  await expect(page.getByRole('img', { name: 'Expression tree. Labels in preorder: - 2, - 1, a 1, b 0, - 2, e 1, + 1, c 1, d 0.' })).toBeVisible();
  await both(page, '/lab/sethiullman two registers', findings);

  await page.getByTestId('su-example-1').click();
  await expect(page.getByTestId('su-answer')).toHaveText("The root's label is 2, more than the 1 available, so the code spills: 9 instructions including 2 stores to a temporary.");
  await expect(page.getByTestId('su-code')).toContainText('MOV R0, T0');
  await page.getByTestId('su-example-2').click();
  await expect(page.getByTestId('su-summary')).toHaveText('11 instructions, 0 stores to temporaries, 3 of 3 registers used.');
  await both(page, '/lab/sethiullman balanced', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('su-expr').fill('(a + b');
  await expect(page.getByTestId('su-error')).toHaveText('A bracket is not closed. Showing the last answer that worked.');
  await expect(page.getByTestId('su-summary')).toHaveText('11 instructions, 0 stores to temporaries, 3 of 3 registers used.');
  await page.getByTestId('su-expr').fill('a + b * 2');
  await expect(page.getByTestId('su-error')).toHaveCount(0);
  await expect(page.getByTestId('su-expr-shown')).toHaveText('a + (b * #2)');
  await expect(page.getByTestId('su-answer')).toHaveText("The root's label is 2, so 2 registers evaluate it with no stores: 4 instructions with 3 available.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sethi&seed=7');
  const set = practiceSet(7, 5, ['sethi']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sethi–Ullman labels');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
