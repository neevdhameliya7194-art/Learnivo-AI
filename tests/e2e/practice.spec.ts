import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// Lab practice is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('lab practice: a mixed set is marked, explained and recorded as evidence', async ({ page }) => {
  const findings: Finding[] = [];
  const set = practiceSet(4242, 5);
  await onboard(page);
  await page.goto('/lab');
  await expect(page.getByTestId('lab-practice-entry')).toBeVisible();
  await page.goto('/lab/practice?seed=4242');
  await expect(page.getByTestId('practice-choice')).toHaveText('All 534 topics, mixed.');
  await expect(page.getByTestId('practice-start-top')).toHaveText('Start a mixed set of 5');
  await both(page, '/lab/practice setup', findings);
  await page.getByTestId('practice-start').click();

  // Question 1: nothing typed, then nonsense, then the right answer.
  await expect(page.getByTestId('practice-name')).toHaveText(set[0]!.name);
  await expect(page.getByTestId('practice-prompt')).toContainText(set[0]!.prompt[0]!);
  await page.getByTestId('practice-check').click();
  await expect(page.getByText('Type your answer first.')).toBeVisible();
  await expect(page.getByTestId('practice-verdict')).toHaveCount(0);
  await both(page, '/lab/practice question', findings);
  await page.getByTestId('practice-answer').fill(set[0]!.answer);
  await page.getByTestId('practice-check').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
  await expect(page.getByTestId('practice-right')).toHaveText(`${set[0]!.ask}: ${set[0]!.answer}`);
  await expect(page.getByTestId('practice-working')).toHaveCount(set[0]!.working.length);
  await both(page, '/lab/practice correct', findings);
  await page.getByTestId('practice-next').click();

  // Question 2: a hint, then a wrong answer.
  await expect(page.getByTestId('practice-name')).toHaveText(set[1]!.name);
  await page.getByTestId('practice-hint-button').click();
  await expect(page.getByTestId('practice-hint')).toHaveText(`Hint: ${set[1]!.hint}`);
  await page.getByTestId('practice-answer').fill(set[1]!.kind === 'number' ? '999999' : '1');
  await page.getByTestId('practice-check').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Not quite');
  await expect(page.getByTestId('practice-right')).toContainText(set[1]!.answer);
  await page.getByTestId('practice-next').click();

  // Question 3: give up. Questions 4 and 5: right.
  await page.getByTestId('practice-giveup').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Here is the answer');
  await page.getByTestId('practice-next').click();
  for (const i of [3, 4]) {
    await expect(page.getByTestId('practice-name')).toHaveText(set[i]!.name);
    await page.getByTestId('practice-answer').fill(set[i]!.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }

  await expect(page.getByTestId('practice-score')).toHaveText('3 of 5 correct');
  await expect(page.getByTestId('practice-xp')).toContainText('+10 XP.');
  await expect(page.getByTestId('practice-outcome')).toHaveCount(5);
  await expect(page.getByTestId('practice-outcome').nth(1)).toContainText(`missed (answer ${set[1]!.answer}), with a hint`);
  await both(page, '/lab/practice results', findings);

  // Back on the setup screen the record shows what was tried, and offers the weakest topics.
  await page.getByTestId('practice-change').click();
  await expect(page.getByTestId('practice-stat').first()).toContainText('not enough answers yet (1)');
  await expect(page.getByTestId('practice-weakest-list')).toContainText('Next: ');
  await both(page, '/lab/practice record', findings);
  await page.getByTestId('practice-weakest').click();
  const weakNames = new Set(set.map((q) => q.name));
  expect(weakNames.has((await page.getByTestId('practice-name').textContent()) ?? '')).toBe(true);

  // Home's missions use the practice: the missed answers produce a recommended weak topic to
  // quiz on (sample data alone gives the generic "Complete one quiz"). Which topic it names
  // depends on the seed, the mastery scores and the prerequisite links; counting practice
  // answers towards the practice mission is covered by the unit tests in learning.test.ts.
  await page.goto('/');
  await page.getByTestId('home-mission-toggle').click();
  await expect(page.getByText(/^Take a quiz on .+/)).toBeVisible();

  // The answers are now evidence in Knowledge DNA.
  await page.goto('/progress');
  await expect(page.getByText(new RegExp(set[0]!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).first()).toBeVisible();
  expect(findings).toEqual([]);
});

test('lab practice: chosen topics only, and the worked answer links to its lab', async ({ page }) => {
  const set = practiceSet(77, 5, ['booth']);
  await onboard(page);
  await page.goto('/lab/practice?seed=77');
  await page.getByTestId('practice-topic-booth').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  // The long topic list pushes the lower button off a phone screen, so the top one must work too.
  await expect(page.getByTestId('practice-start-top')).toHaveText('Start 5 questions (1 topic)');
  await page.getByTestId('practice-start-top').click();
  await expect(page.getByTestId('practice-name')).toHaveText("Booth's multiplication");
  // Spaces in a bit pattern do not matter.
  await page.getByTestId('practice-answer').fill(set[0]!.answer.replace(/ /g, ''));
  await page.getByTestId('practice-check').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
  await page.getByTestId('practice-open-lab').click();
  await expect(page).toHaveURL(/\/lab\/booth$/);
});

test('lab screens open practice with their own topics chosen', async ({ page }) => {
  await onboard(page);
  await page.goto('/lab/cache');
  await page.getByTestId('practise-link').click();
  await expect(page).toHaveURL(/\/lab\/practice\?topic=cache_bits(%2C|,)cache_misses$/);
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  await page.getByTestId('practice-start').click();
  await expect(page.getByTestId('practice-name')).toHaveText(/^Cache (address bits|hits and misses)$/);
  await page.goto('/lab/disk');
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
});
