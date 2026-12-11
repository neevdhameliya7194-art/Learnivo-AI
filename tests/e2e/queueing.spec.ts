import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The queueing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('queueing lab: M/M/1, M/M/c, M/M/1/K, an overloaded queue, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('erlang');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 133');
  await page.getByTestId('lab-queueing').click();
  await expect(page).toHaveURL(/\/lab\/queueing$/);

  await expect(page.getByTestId('queue-title')).toHaveText('M/M/1: one server, unlimited queue');
  await expect(page.getByTestId('queue-line-rho')).toHaveText('Utilisation ρ = λ/μ = 4/5 = 0.8');
  await expect(page.getByTestId('queue-line-l')).toHaveText('In the system L = ρ/(1 − ρ) = 0.8/0.2 = 4');
  await expect(page.getByTestId('queue-line-lq')).toHaveText('In the queue Lq = ρ²/(1 − ρ) = 0.64/0.2 = 3.2');
  await expect(page.getByTestId('queue-line-wq')).toHaveText('Wait in the queue Wq = λ/(μ(μ − λ)) = 4/(5 × 1) = 0.8');
  await expect(page.getByTestId('queue-table')).toContainText('1 minute');
  await expect(page.getByTestId('queue-table')).toContainText('0.8 minutes');
  await expect(page.getByTestId('queue-little')).toHaveText("Check with Little's law: L = λ × W = 4 × 1 = 4.");
  await expect(page.getByTestId('queue-pn')).toContainText('0.128');
  await expect(page.getByTestId('queue-note')).toContainText('The server is busy 80% of the time.');
  await expect(page.getByTestId('queue-extra')).toHaveCount(0);
  await both(page, '/lab/queueing M/M/1', findings);

  await page.getByTestId('queue-unit-hour').click();
  await expect(page.getByTestId('queue-table')).toContainText('0.8 hours');

  await page.getByTestId('queue-example-1').click();
  await expect(page.getByTestId('queue-title')).toHaveText('M/M/2: 2 servers, unlimited queue');
  await expect(page.getByTestId('queue-line-pw')).toHaveText('Chance an arrival must wait (Erlang C) = a^c/(c!(1 − ρ)) × P₀ = 4.5 × 0.1429 = 0.6429');
  await expect(page.getByTestId('queue-line-l')).toHaveText('In the system L = Lq + λ/μ = 1.9286 + 1.5 = 3.4286');
  await expect(page.getByTestId('queue-little')).toHaveText("Check with Little's law: L = λ × W = 3 × 1.1429 = 3.4286.");
  await expect(page.getByTestId('queue-note')).toContainText('On average 1.5 of the 2 servers are busy.');
  await both(page, '/lab/queueing M/M/c', findings);

  await page.getByTestId('queue-example-2').click();
  await expect(page.getByTestId('queue-title')).toHaveText('M/M/1/3: one server, room for 3 in the system');
  await expect(page.getByTestId('queue-line-pk')).toHaveText('Full system P3 (an arrival is turned away) = P₀ρ^K = 0.5333 × 0.5^3 = 0.0667');
  await expect(page.getByTestId('queue-line-eff')).toHaveText('Effective arrival rate λₑ = λ(1 − P3) = 2 × 0.9333 = 1.8667');
  await expect(page.getByTestId('queue-table')).toContainText('1.8667 per hour');
  await expect(page.getByTestId('queue-little')).toHaveText("Check with Little's law: L = λₑ × W = 1.8667 × 0.3929 = 0.7333.");
  // A finite queue copes with more arrivals than it can serve.
  await page.getByTestId('queue-lambda').fill('6');
  await expect(page.getByTestId('queue-error')).toHaveCount(0);
  await expect(page.getByTestId('queue-line-rho')).toHaveText('Traffic intensity ρ = λ/μ = 6/4 = 1.5');

  // An overloaded queue and reading mistakes keep the last answer.
  await page.getByTestId('queue-model-mm1').click();
  await expect(page.getByTestId('queue-error')).toContainText('there is no steady state');
  await expect(page.getByTestId('queue-title')).toHaveText('M/M/1/3: one server, room for 3 in the system');
  await page.getByTestId('queue-model-mmc').click();
  await page.getByTestId('queue-extra').fill('1');
  await expect(page.getByTestId('queue-error')).toContainText('At least 2 servers are needed.');
  await page.getByTestId('queue-extra').fill('2');
  await expect(page.getByTestId('queue-error')).toHaveCount(0);
  await expect(page.getByTestId('queue-title')).toHaveText('M/M/2: 2 servers, unlimited queue');
  await page.getByTestId('queue-extra').fill('two');
  await expect(page.getByTestId('queue-error')).toContainText('Type the number of servers c as a whole number, like 2.');
  await page.getByTestId('queue-extra').fill('3');
  await page.getByTestId('queue-mu').fill('0');
  await expect(page.getByTestId('queue-error')).toContainText('Type the service rate μ as a positive number, like 5.');
  await expect(page.getByTestId('queue-title')).toHaveText('M/M/3: 3 servers, unlimited queue');
  await page.getByTestId('queue-example-3').click();
  await expect(page.getByTestId('queue-line-l')).toHaveText('In the system L = ρ/(1 − ρ) = 0.9/0.1 = 9');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=queue&seed=7');
  const set = practiceSet(7, 5, ['queue']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Single-server queue');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
