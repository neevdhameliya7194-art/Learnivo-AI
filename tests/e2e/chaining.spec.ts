import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The chaining lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Chaining lab: forward chaining pop by pop, backward chaining with loop checks, proof tree, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('backward chaining');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 542');
  await page.getByTestId('lab-forward').click();
  await expect(page).toHaveURL(/\/lab\/chaining$/);

  await expect(page.getByTestId('ch-answer')).toHaveText('KB ⊨ Q: forward chaining knows it at pop 6 of 7, after deriving 4 new symbols; backward chaining proves it with 6 goals in 15 steps.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pop 1: A is now known. rule 4 count 1; rule 5 count 1.');
  await expect(page.getByTestId('ch-agenda')).toHaveText('Agenda: B');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pop 2: B is now known. rule 3 count 1; rule 5 (A ∧ B → L) count 0, add L.');
  await expect(page.getByTestId('ch-known')).toHaveText('Known: A, B');
  await expect(page.getByTestId('ch-bc-4')).toHaveText('P: already a goal on this path, so this branch fails (no loops).');
  await expect(page.getByTestId('ch-bc-14')).toHaveText('Q: proved by rule 1.');
  await both(page, '/lab/chaining Russell–Norvig', findings);

  await page.getByTestId('ch-example-1').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('KB does not entail E: forward chaining derives 1 new symbol but never E; backward chaining fails (no way to get C).');
  await expect(page.getByTestId('ch-noproof')).toHaveText('No proof tree: E cannot be derived; nothing gives C.');
  await both(page, '/lab/chaining not entailed', findings);

  await page.getByTestId('ch-example-2').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('KB ⊨ StayHome: forward chaining knows it at pop 8 of 8, after deriving 5 new symbols; backward chaining proves it with 8 goals in 14 steps.');

  // Mistakes keep the last answer.
  await page.getByTestId('ch-kb').fill('A -> B & C');
  await expect(page.getByTestId('ch-error')).toContainText('Line 1: a Horn rule concludes exactly one symbol, but the right side is "B & C".');
  await expect(page.getByTestId('ch-answer')).toContainText('KB ⊨ StayHome');
  await page.getByTestId('ch-kb').fill('A -> B\nB -> C\nA');
  await page.getByTestId('ch-query').fill('C');
  await expect(page.getByTestId('ch-error')).toHaveCount(0);
  await expect(page.getByTestId('ch-answer')).toHaveText('KB ⊨ C: forward chaining knows it at pop 3 of 3, after deriving 2 new symbols; backward chaining proves it with 3 goals in 5 steps.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chaining&seed=7');
  const set = practiceSet(7, 5, ['chaining']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Forward and backward chaining');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
