import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Hopfield network lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hopfield lab: recall, spurious state, complement, overload, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hopfield');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 495');
  await page.getByTestId('lab-hopfield').click();
  await expect(page).toHaveURL(/\/lab\/hopfield$/);

  await expect(page.getByTestId('hf-answer')).toHaveText('Starting from 11100000 (1 bit from pattern 1), 1 neuron flipped in 2 sweeps and the network settled on stored pattern 1 (11110000). Energy fell from −12 to −24. All 2 stored patterns are stable here, although 2 is beyond the rough capacity for random patterns, 0.138n ≈ 1.104.');
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1, neuron 1: net = 6 agrees with +1, no change.');
  for (let k = 0; k < 3; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1, neuron 4: net = 6, so it flips from −1 to +1. Energy is now −24.');
  await expect(page.getByTestId('hf-flips')).toContainText('11110000');
  await both(page, '/lab/hopfield recall', findings);

  await page.getByTestId('hf-example-1').click();
  await expect(page.getByTestId('hf-answer')).toContainText('3 neurons flipped in 2 sweeps and the network settled on 010100101, a spurious state that is not a stored pattern or its complement. Energy fell from 4 to −36.');
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1, neuron 1: net = −10, so it flips from +1 to −1. Energy is now −16.');
  await page.getByTestId('hf-example-2').click();
  await expect(page.getByTestId('hf-answer')).toContainText('settled on the complement of pattern 2 (01010101), which is stored automatically');
  await page.getByTestId('hf-example-3').click();
  await expect(page.getByTestId('hf-answer')).toContainText('4 patterns in 8 neurons is beyond the rough capacity of 0.138n ≈ 1.104: patterns 3, 4 are not even stable.');
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep 1, neuron 1: net = 0, so it keeps +1.');
  await both(page, '/lab/hopfield overloaded', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hf-example-0').click();
  await page.getByTestId('hf-probe').fill('1110000');
  await expect(page.getByTestId('hf-error')).toHaveText('The starting state needs 8 bits, one per neuron; it has 7. Showing the last answer that worked.');
  await expect(page.getByTestId('hf-answer')).toContainText('settled on stored pattern 1 (11110000)');
  await page.getByTestId('hf-probe').fill('11100001');
  await expect(page.getByTestId('hf-error')).toHaveCount(0);
  await expect(page.getByTestId('hf-answer')).toContainText('Starting from 11100001 (2 bits from pattern 1), 2 neurons flipped in 2 sweeps and the network settled on stored pattern 1 (11110000). Energy fell from 0 to −24.');
  await page.getByTestId('hf-patterns').fill('11110000\n1010101');
  await expect(page.getByTestId('hf-error')).toHaveText('Every pattern must have the same number of bits: "1010101" has 7, the first has 8. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hopfield&seed=7');
  const set = practiceSet(7, 5, ['hopfield']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hopfield network');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
