import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lexical analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Lexical analysis lab: token counts, longest match, symbol table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lexemes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 505');
  await page.getByTestId('lab-lexical').click();
  await expect(page).toHaveURL(/\/lab\/lexer$/);

  await expect(page.getByTestId('lx-answer')).toHaveText('10 tokens: 3 identifiers, 1 string literal, 1 operator, 5 punctuators.');
  await expect(page.getByTestId('lab-note')).toHaveText('Token 1 of 10: printf is an identifier (line 1, column 1).');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Token 3 of 10: "i = %d, &i = %x" is a string literal (line 1, column 8). The whole literal, quotes included, is one token.');
  await expect(page.getByTestId('lx-symbols')).toContainText('printf');
  await both(page, '/lab/lexer printf', findings);

  await page.getByTestId('lx-example-2').click();
  await expect(page.getByTestId('lx-answer')).toHaveText('13 tokens: 5 identifiers, 1 constant, 5 operators, 2 punctuators.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Token 4 of 13: ++ is an operator (line 1, column 6). + alone would also match here, but the scanner takes the longest match.');

  await page.getByTestId('lx-example-1').click();
  await expect(page.getByTestId('lx-answer')).toHaveText('27 tokens: 3 keywords, 6 identifiers, 3 constants, 1 string literal, 3 operators, 11 punctuators. 1 comment dropped.');
  await expect(page.getByTestId('lab-note')).toHaveText('Token 1 of 27: int is a keyword (line 1, column 1). It is spelled like a name, but it is a reserved word of C.');
  await both(page, '/lab/lexer small program', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lx-code').fill('a = b @ c;');
  await expect(page.getByTestId('lx-error')).toContainText('"@" on line 1, column 7 is not part of any C token');
  await expect(page.getByTestId('lx-answer')).toContainText('27 tokens');
  await page.getByTestId('lx-code').fill('x = y;');
  await expect(page.getByTestId('lx-error')).toHaveCount(0);
  await expect(page.getByTestId('lx-answer')).toHaveText('4 tokens: 2 identifiers, 1 operator, 1 punctuator.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lexer&seed=7');
  const set = practiceSet(7, 5, ['lexer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Counting tokens');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
