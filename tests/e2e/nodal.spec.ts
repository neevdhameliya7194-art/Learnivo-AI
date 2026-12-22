import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The nodal analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Nodal analysis lab: node equations, sources, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nodal');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 536');
  await page.getByTestId('lab-nodal').click();
  await expect(page).toHaveURL(/\/lab\/nodal$/);

  await expect(page.getByTestId('nd-answer')).toHaveText('V1 = 7.2 V, V2 = 4.8 V.');
  await expect(page.getByTestId('nd-line').nth(1)).toHaveText('Node 1: V1/4 + (V1 − V2)/2 = 3');
  await expect(page.getByTestId('nd-line').nth(3)).toHaveText('In matrix form G·V = I with G = [[0.75, −0.5], [−0.5, 0.75]] S and I = [3, 0] A');
  await expect(page.getByTestId('nd-line').nth(9)).toHaveText('Power balance: the sources deliver 21.6 W and the resistors turn 21.6 W into heat');
  await both(page, '/lab/nodal two nodes', findings);

  await page.getByTestId('nd-example-1').click();
  await expect(page.getByTestId('nd-answer')).toHaveText('V1 = 8.571 V, V2 = 7.714 V.');
  await expect(page.getByTestId('nd-line').nth(1)).toHaveText('Node 1: (V1 − 12)/2 + V1/6 + (V1 − V2)/3 = 0');
  await expect(page.getByTestId('nd-line').nth(5)).toHaveText('V1 (12 V with 2 Ω): 1.714 A out of its + terminal, EMF delivers 20.57 W, 5.878 W lost in its 2 Ω');

  await page.getByTestId('nd-example-2').click();
  await expect(page.getByTestId('nd-answer')).toHaveText('V1 = 8.966 V, V2 = 6.897 V, V3 = 8.276 V.');
  await expect(page.getByTestId('nd-line').nth(3)).toHaveText('Node 3: (V3 − V2)/4 + (V3 − 10)/5 = 0');
  await expect(page.getByTestId('nd-line').nth(10)).toHaveText('R4 (4 Ω, 2–3): 0.3448 A from node 3 to node 2, 0.4756 W');
  await both(page, '/lab/nodal three nodes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nd-net').fill('R 1 0 4\nI 0 2 1');
  await expect(page.getByTestId('nd-error')).toContainText('Node 2 has no path of resistors to node 0, so its voltage is not fixed. Add a resistor.');
  await expect(page.getByTestId('nd-answer')).toHaveText('V1 = 8.966 V, V2 = 6.897 V, V3 = 8.276 V.');
  await page.getByTestId('nd-net').fill('R 1 1 4');
  await expect(page.getByTestId('nd-error')).toContainText('Line 1: an element must join two different nodes.');
  await page.getByTestId('nd-net').fill('V 1 0 10 1\nR 1 0 4');
  await expect(page.getByTestId('nd-error')).toHaveCount(0);
  await expect(page.getByTestId('nd-answer')).toHaveText('V1 = 8 V.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nodal&seed=7');
  const set = practiceSet(7, 5, ['nodal']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nodal analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
