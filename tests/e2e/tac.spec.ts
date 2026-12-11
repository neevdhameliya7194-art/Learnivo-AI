import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The three-address code lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('three-address code lab: textbook statement, reuse, brackets, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quadruples');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 143');
  await page.getByTestId('lab-three-address').click();
  await expect(page).toHaveURL(/\/lab\/tac$/);

  await expect(page.getByTestId('tac-answer')).toHaveText('6 instructions using 5 temporaries.');
  await expect(page.getByTestId('tac-code')).toHaveText('t1 = minus c t2 = b * t1 t3 = minus c t4 = b * t3 t5 = t2 + t4 a = t5');
  await expect(page.getByTestId('tac-quads')).toContainText('t5');
  await expect(page.getByTestId('tac-triples')).toContainText('(4)');
  await both(page, '/lab/tac plain', findings);

  await page.getByTestId('tac-reuse').click();
  await expect(page.getByTestId('tac-answer')).toHaveText('4 instructions using 3 temporaries. 1 repeated subexpression was reused.');
  await expect(page.getByTestId('tac-code')).toHaveText('t1 = minus c t2 = b * t1 t3 = t2 + t2 a = t3');
  await both(page, '/lab/tac reuse', findings);

  await page.getByTestId('tac-example-2').click();
  await expect(page.getByTestId('tac-answer')).toHaveText('5 instructions using 4 temporaries.');
  await expect(page.getByTestId('tac-code')).toHaveText('t1 = a + b t2 = c - d t3 = t1 * t2 t4 = t3 / 2 x = t4');
  await page.getByTestId('tac-example-3').click();
  await expect(page.getByTestId('tac-code')).toHaveText('t1 = a + b t2 = t1 * c t3 = t1 / d t4 = t2 + t3 y = t4');
  await page.getByTestId('tac-plain').click();
  await expect(page.getByTestId('tac-answer')).toHaveText('6 instructions using 5 temporaries.');

  // Mistakes keep the last answer.
  await page.getByTestId('tac-text').fill('y = (a + b * c');
  await expect(page.getByTestId('tac-error')).toContainText('A bracket is opened but never closed.');
  await expect(page.getByTestId('tac-answer')).toHaveText('6 instructions using 5 temporaries.');
  await page.getByTestId('tac-text').fill('y = (a + b) * c');
  await expect(page.getByTestId('tac-error')).toHaveCount(0);
  await expect(page.getByTestId('tac-code')).toHaveText('t1 = a + b t2 = t1 * c y = t2');
  await page.getByTestId('tac-text').fill('a + b = c');
  await expect(page.getByTestId('tac-error')).toContainText('The left side of = must be a single name, such as x = a + b.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tac&seed=7');
  const set = practiceSet(7, 5, ['tac']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Three-address code');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
