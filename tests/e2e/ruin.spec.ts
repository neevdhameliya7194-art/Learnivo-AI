import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The gambler's ruin lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Gambler’s ruin lab: fair and unfair games, roulette as a fraction, the even-chance start, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gambler');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-gambler’s').click();
  await expect(page).toHaveURL(/\/lab\/ruin$/);

  await expect(page.getByTestId('gr-answer')).toHaveText('Starting with 3 and betting 1 a round at p = 0.5 (a fair game), you reach 10 with probability 0.3 and are ruined with probability 0.7; the game lasts 21 rounds on average and ends with 3 on average.');
  await expect(page.getByTestId('gr-working')).toHaveText('p = q = 0.5, so P(win) = i/N = 3/10 = 0.3 and the expected length is i·(N − i) = 3·7 = 21 rounds.');
  await expect(page.getByTestId('gr-half')).toHaveText('You need to start with at least 5 to have an even chance of reaching 10.');
  await both(page, '/lab/ruin fair', findings);

  await page.getByTestId('gr-example-1').click();
  await expect(page.getByTestId('gr-answer')).toHaveText('Starting with 10 and betting 1 a round at p = 0.45 (a game that favours the house), you reach 20 with probability 0.1185 and are ruined with probability 0.8815; the game lasts 76.3 rounds on average and ends with 2.37 on average.');
  await expect(page.getByTestId('gr-working')).toHaveText('r = q/p = 0.55/0.45 = 1.222; P(win) = (1 − r^10)/(1 − r^20) = 0.1185; expected rounds = i/(q − p) − (N/(q − p))·P(win) = 76.3.');
  await expect(page.getByTestId('gr-half')).toHaveText('You need to start with at least 17 to have an even chance of reaching 20.');
  await page.getByTestId('gr-example-2').click();
  await expect(page.getByTestId('gr-answer')).toContainText('you reach 100 with probability 0.005127 and are ruined with probability 0.9949; the game lasts 940.3 rounds on average');
  await both(page, '/lab/ruin roulette', findings);
  await page.getByTestId('gr-example-3').click();
  await expect(page.getByTestId('gr-answer')).toContainText('(a game in your favour), you reach 12 with probability 0.5599');

  // Typed values, then mistakes keep the last answer.
  await page.getByTestId('gr-start').fill('5');
  await page.getByTestId('gr-target').fill('40');
  await page.getByTestId('gr-p').fill('0.48');
  await expect(page.getByTestId('gr-answer')).toContainText('you reach 40 with probability 0.02088 and are ruined with probability 0.9791; the game lasts 104.1 rounds on average');
  await page.getByTestId('gr-p').fill('1.2');
  await expect(page.getByTestId('gr-error')).toHaveText('The chance of winning a round is a number between 0 and 1, such as 0.45 or 18/38. Showing the last answer that worked.');
  await expect(page.getByTestId('gr-answer')).toContainText('you reach 40 with probability 0.02088');
  await page.getByTestId('gr-p').fill('0.48');
  await page.getByTestId('gr-start').fill('40');
  await expect(page.getByTestId('gr-error')).toHaveText('The starting money is a whole number from 1 to 39 (between ruin at 0 and the target 40). Showing the last answer that worked.');
  await page.getByTestId('gr-start').fill('5');
  await expect(page.getByTestId('gr-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ruin&seed=7');
  const set = practiceSet(7, 5, ['ruin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gambler’s ruin');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
