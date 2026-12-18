import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The truss lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Truss lab: member forces, reactions, joint balance, zero-force members, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('trusses');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 360');
  await page.getByTestId('lab-trusses').click();
  await expect(page).toHaveURL(/\/lab\/truss$/);

  await expect(page.getByTestId('tr-answer')).toHaveText('Largest force: BC, 6.009 kN compression. Reactions: A (0, 5) kN, B 5 kN.');
  await expect(page.getByTestId('tr-degree')).toHaveText('m + r = 3 + 3 = 6 = 2j = 6: statically determinate.');
  await expect(page.getByTestId('lab-note')).toHaveText('Joint A: AB 3.333 kN pulls towards B; CA 6.009 kN pushes away from C; reaction (0, 5). ΣFx = 0, ΣFy = 0.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Joint C: BC 6.009 kN pushes away from B; CA 6.009 kN pushes away from A; load (0, −10). ΣFx = 0, ΣFy = 0.');
  await expect(page.getByTestId('tr-table')).toContainText('−6.009');
  await both(page, '/lab/truss triangle', findings);

  await page.getByTestId('tr-example-1').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('Largest force: DA, 7.5 kN compression. Reactions: A (0, 6) kN, C 6 kN. Zero-force member: BD.');
  await page.getByTestId('tr-example-2').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('Largest force: DE, 14.14 kN compression. Reactions: A (0, 10) kN, D 10 kN. Zero-force member: BE.');
  await both(page, '/lab/truss pratt', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tr-supports').fill('A pin, D pin');
  await expect(page.getByTestId('tr-error')).toContainText('statically indeterminate');
  await expect(page.getByTestId('tr-answer')).toContainText('DE, 14.14 kN compression');
  await page.getByTestId('tr-example-0').click();
  await page.getByTestId('tr-loads').fill('C 5 0');
  await expect(page.getByTestId('tr-error')).toHaveCount(0);
  await expect(page.getByTestId('tr-answer')).toHaveText('Largest force: BC, 4.507 kN compression. Reactions: A (−5, −3.75) kN, B 3.75 kN.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=truss&seed=7');
  const set = practiceSet(7, 5, ['truss']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Truss member forces');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
