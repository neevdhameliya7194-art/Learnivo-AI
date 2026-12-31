import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Millman's theorem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Millman lab: common voltage, branch currents, charging, idle and reversed branches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('millman');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 810');
  await page.getByTestId('lab-parallel').click();
  await expect(page).toHaveURL(/\/lab\/millman$/);

  await expect(page.getByTestId('mm-answer')).toHaveText('The common voltage is V = ΣE/R ÷ ΣG = 8 A ÷ 1 S = 8 V. Branch 1 (12 V, 2 Ω) feeds 2 A into the bus; branch 2 (6 V, 3 Ω) takes 0.6667 A from the bus (it is being charged); branch 3 (6 Ω) takes 1.333 A from the bus. Seen from the bus, the whole set equals one 8 V source behind 1 Ω.');
  await expect(page.getByTestId('mm-step-0')).toHaveText('Conductances G = 1/R: 0.5, 0.3333, 0.1667 S; ΣG = 1 S.');
  await expect(page.getByTestId('mm-step-1')).toHaveText('Short-circuit currents E/R: 6, 2, 0 A; ΣE/R = 8 A.');
  await expect(page.getByTestId('mm-step-2')).toHaveText('Millman: V = ΣE/R ÷ ΣG = 8 ÷ 1 = 8 V.');
  await expect(page.getByTestId('mm-step-3')).toHaveText('Equivalent resistance = 1/ΣG = 1 Ω, so the bus behaves as 8 V behind 1 Ω.');
  await expect(page.getByTestId('mm-step-4')).toHaveText('Branch currents I = (E − V)/R: 2, −0.6667, −1.333 A; they add up to 0 (KCL).');
  await expect(page.getByTestId('mm-step-5')).toHaveText('Power check: the EMFs deliver 20 W in total and the resistances turn 20 W into heat.');
  await expect(page.getByTestId('mm-branch-0')).toHaveText('Branch 1 (12 V, 2 Ω): I = (12 − 8)/2 = 2 A, so it feeds 2 A into the bus; EMF power 24 W, heat 8 W.');
  await expect(page.getByTestId('mm-branch-1')).toHaveText('Branch 2 (6 V, 3 Ω): I = (6 − 8)/3 = −0.6667 A, so it takes 0.6667 A from the bus (it is being charged); EMF power −4 W, heat 1.333 W.');
  await expect(page.getByTestId('mm-branch-2')).toHaveText('Branch 3 (6 Ω): I = (0 − 8)/6 = −1.333 A, so it takes 1.333 A from the bus; heat 10.67 W.');
  await both(page, '/lab/millman two batteries', findings);

  await page.getByTestId('mm-example-1').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('The common voltage is V = ΣE/R ÷ ΣG = 24 A ÷ 2.2 S = 10.91 V. Branch 1 (12 V, 1 Ω) feeds 1.091 A into the bus; branch 2 (12 V, 1 Ω) feeds 1.091 A into the bus; branch 3 (5 Ω) takes 2.182 A from the bus. Seen from the bus, the whole set equals one 10.91 V source behind 0.4545 Ω.');

  await page.getByTestId('mm-example-2').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('The common voltage is V = ΣE/R ÷ ΣG = 44 A ÷ 4.05 S = 10.86 V. Branch 1 (12 V, 0.5 Ω) feeds 2.272 A into the bus; branch 2 (10 V, 0.5 Ω) takes 1.728 A from the bus (it is being charged); branch 3 (20 Ω) takes 0.5432 A from the bus. Seen from the bus, the whole set equals one 10.86 V source behind 0.2469 Ω.');
  await expect(page.getByTestId('mm-branch-1')).toHaveText('Branch 2 (10 V, 0.5 Ω): I = (10 − 10.86)/0.5 = −1.728 A, so it takes 1.728 A from the bus (it is being charged); EMF power −17.28 W, heat 1.494 W.');
  await both(page, '/lab/millman charging', findings);

  await page.getByTestId('mm-example-3').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('The common voltage is V = ΣE/R ÷ ΣG = 6.5 A ÷ 0.65 S = 10 V. Branch 1 (10 V, 5 Ω) carries no current; branch 2 (−5 V, 10 Ω) takes 1.5 A from the bus; branch 3 (10 Ω) takes 1 A from the bus; branch 4 (20 V, 4 Ω) feeds 2.5 A into the bus. Seen from the bus, the whole set equals one 10 V source behind 1.538 Ω.');
  await expect(page.getByTestId('mm-branch-0')).toHaveText('Branch 1 (10 V, 5 Ω): I = (10 − 10)/5 = 0 A, so it carries no current; EMF power 0 W, heat 0 W.');
  await expect(page.getByTestId('mm-branch-1')).toHaveText('Branch 2 (−5 V, 10 Ω): I = (−5 − 10)/10 = −1.5 A, so it takes 1.5 A from the bus; EMF power 7.5 W, heat 22.5 W.');
  await expect(page.getByTestId('mm-step-5')).toHaveText('Power check: the EMFs deliver 57.5 W in total and the resistances turn 57.5 W into heat.');
  await both(page, '/lab/millman reversed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mm-example-0').click();
  await page.getByTestId('mm-branches').fill('12/2, x/3');
  await expect(page.getByTestId('mm-error')).toHaveText('"x/3" is not a branch. Write each branch as EMF/resistance, such as 12/2 or −6/3. Showing the last answer that worked.');
  await expect(page.getByTestId('mm-answer')).toContainText('= 8 A ÷ 1 S = 8 V.');
  await page.getByTestId('mm-branches').fill('12/2');
  await expect(page.getByTestId('mm-error')).toHaveText('Type 2 to 6 branches as EMF/resistance separated by commas, such as 12/2, 6/3, 0/6. Use 0 for the EMF of a plain resistor. Showing the last answer that worked.');
  await page.getByTestId('mm-branches').fill('900/2, 6/3');
  await expect(page.getByTestId('mm-error')).toHaveText('Keep every EMF between −500 and 500 V. Showing the last answer that worked.');
  await page.getByTestId('mm-branches').fill('12/0, 6/3');
  await expect(page.getByTestId('mm-error')).toHaveText('Every branch needs a resistance above 0 and up to 10000 Ω. An ideal source with no resistance would fix the bus voltage on its own. Showing the last answer that worked.');
  await page.getByTestId('mm-branches').fill('0/2, 0/3');
  await expect(page.getByTestId('mm-error')).toHaveText('At least one branch needs an EMF, or nothing drives the circuit. Showing the last answer that worked.');
  await expect(page.getByTestId('mm-answer')).toContainText('= 8 A ÷ 1 S = 8 V.');
  await both(page, '/lab/millman with error', findings);
  await page.getByTestId('mm-branches').fill('-12/4; 0/4');
  await expect(page.getByTestId('mm-error')).toHaveCount(0);
  await expect(page.getByTestId('mm-answer')).toHaveText('The common voltage is V = ΣE/R ÷ ΣG = −3 A ÷ 0.5 S = −6 V. Branch 1 (−12 V, 4 Ω) takes 1.5 A from the bus; branch 2 (4 Ω) feeds 1.5 A into the bus. Seen from the bus, the whole set equals one −6 V source behind 2 Ω.');
  await expect(page.getByTestId('mm-branch-0')).toHaveText('Branch 1 (−12 V, 4 Ω): I = (−12 − (−6))/4 = −1.5 A, so it takes 1.5 A from the bus; EMF power 18 W, heat 9 W.');
  // Six branches still fit on a phone.
  await page.getByTestId('mm-branches').fill('12/0.5, 10/0.5, -5/10, 0/20, 24/2, 0/100');
  await expect(page.getByTestId('mm-error')).toHaveCount(0);
  await both(page, '/lab/millman six branches', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=millman&seed=7');
  const set = practiceSet(7, 5, ['millman']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Parallel sources: Millman’s theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
