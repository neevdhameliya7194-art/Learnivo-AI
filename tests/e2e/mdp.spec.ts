import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The value iteration lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Value iteration lab: the classic 4 × 3 world, sweeps, a cliff detour, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bellman update');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 375');
  await page.getByTestId('lab-value').click();
  await expect(page).toHaveURL(/\/lab\/mdp$/);

  await expect(page.getByTestId('mdp-answer')).toHaveText(
    'Values settle after 22 sweeps. V(S) = 0.7053; best first move from S: ↑ up. Following the arrows reaches the 1 exit in 5 moves.',
  );
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 0: exits hold their rewards and every other cell starts at 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1: every ordinary cell becomes step + γ × (best expected next value). Largest change 0.76.');
  await both(page, '/lab/mdp sweep 1', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    'Sweep 22: every ordinary cell becomes step + γ × (best expected next value). Largest change 0.0000838, below 0.0001, so the values have settled.',
  );

  await page.getByTestId('mdp-example-1').click();
  await expect(page.getByTestId('mdp-answer')).toHaveText(
    'Values settle after 6 sweeps. V(S) = 5.905; best first move from S: ↑ up. Following the arrows reaches the 10 exit in 5 moves.',
  );
  await page.getByTestId('mdp-example-2').click();
  await expect(page.getByTestId('mdp-answer')).toHaveText(
    'Values settle after 15 sweeps. V(S) = 0.1547; best first move from S: ↑ up. Following the arrows reaches the 5 exit in 6 moves.',
  );
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/mdp cliff', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mdp-grid').fill('S S 1');
  await expect(page.getByTestId('mdp-error')).toHaveText('Mark only one start cell S. Showing the last answer that worked.');
  await expect(page.getByTestId('mdp-answer')).toContainText('V(S) = 0.1547');
  await page.getByTestId('mdp-grid').fill('S . 10');
  await page.getByTestId('mdp-gamma').fill('1');
  await page.getByTestId('mdp-step').fill('0');
  await expect(page.getByTestId('mdp-error')).toContainText('With γ = 1 the step reward must be negative');
  await page.getByTestId('mdp-gamma').fill('0.9');
  await page.getByTestId('mdp-noise').fill('0');
  await expect(page.getByTestId('mdp-error')).toHaveCount(0);
  await expect(page.getByTestId('mdp-answer')).toHaveText(
    'Values settle after 3 sweeps. V(S) = 8.1; best first move from S: → right. Following the arrows reaches the 10 exit in 2 moves.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mdp&seed=7');
  const set = practiceSet(7, 5, ['mdp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Value iteration (grid world)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
