import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The register allocation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Register allocation lab: simplify, spills, optimistic colouring, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('interference');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 540');
  await page.getByTestId('lab-register').click();
  await expect(page).toHaveURL(/\/lab\/regalloc$/);

  await expect(page.getByTestId('ra-answer')).toHaveText('All 5 variables fit in 3 registers: a → R2, b → R3, c → R1, d → R2, e → R1; the fewest registers possible is 3.');
  await expect(page.getByTestId('ra-stack')).toHaveText('Stack (bottom first): a');
  await expect(page.getByTestId('ra-steps')).toContainText('simplify');
  await both(page, '/lab/regalloc five variables', findings);

  await page.getByTestId('ra-example-1').click();
  await expect(page.getByTestId('ra-answer')).toHaveText('With 3 registers, a is spilled to memory and b → R3, c → R2, d → R1; at least 4 registers are needed to avoid spilling.');
  await expect(page.getByTestId('ra-steps')).toContainText('possible spill');
  await expect(page.getByTestId('ra-final')).toContainText('memory');
  await page.getByTestId('ra-example-2').click();
  await expect(page.getByTestId('ra-answer')).toHaveText('All 4 variables fit in 2 registers: a → R2, b → R1, c → R2, d → R1 (a was pushed as a possible spill but still got a register); the fewest registers possible is 2.');
  await both(page, '/lab/regalloc optimistic', findings);
  await page.getByTestId('ra-example-3').click();
  await expect(page.getByTestId('ra-answer')).toHaveText('With 2 registers, a is spilled to memory and b → R2, c → R1, d → R2, e → R1; at least 3 registers are needed to avoid spilling.');

  // Mistakes keep the last answer.
  await page.getByTestId('ra-edges').fill('a-b, a-a');
  await expect(page.getByTestId('ra-error')).toContainText('a-a joins a variable to itself; a variable never interferes with itself.');
  await expect(page.getByTestId('ra-answer')).toContainText('With 2 registers, a is spilled');
  await page.getByTestId('ra-edges').fill('x, y, z');
  await page.getByTestId('ra-k').fill('1');
  await expect(page.getByTestId('ra-error')).toHaveCount(0);
  await expect(page.getByTestId('ra-answer')).toHaveText('All 3 variables fit in 1 register: x → R1, y → R1, z → R1; the fewest registers possible is 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=regalloc&seed=7');
  const set = practiceSet(7, 5, ['regalloc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Register allocation by graph colouring');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
