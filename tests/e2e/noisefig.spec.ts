import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Noise figure lab: Friis formula, order of stages, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cascaded');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 546');
  await page.getByTestId('lab-noise').click();
  await expect(page).toHaveURL(/\/lab\/noisefig$/);

  await expect(page.getByTestId('nf-answer')).toHaveText('The chain has a noise figure of 1.874 dB and a noise temperature of 156.4 K. Reordered, it could reach 1.645 dB.');
  await expect(page.getByTestId('nf-line').last()).toHaveText('The quietest order is LNA, Amp, Cable, at 1.645 dB.');
  await both(page, '/lab/noisefig amplifier first', findings);

  await page.getByTestId('nf-example-1').click();
  await expect(page.getByTestId('nf-answer')).toHaveText('The chain has a noise figure of 4.645 dB and a noise temperature of 555 K. Reordered, it could reach 1.645 dB.');
  await expect(page.getByTestId('nf-line').last()).toContainText('The quietest order is LNA, Amp, Cable');
  await both(page, '/lab/noisefig cable first', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nf-stages').fill('LNA 15');
  await expect(page.getByTestId('nf-error')).toHaveText('Stage 1 needs a name of one word, a gain and a noise figure, like LNA 15 1.5. Showing the last answer that worked.');
  await expect(page.getByTestId('nf-answer')).toHaveText('The chain has a noise figure of 4.645 dB and a noise temperature of 555 K. Reordered, it could reach 1.645 dB.');
  await page.getByTestId('nf-stages').fill('LNA 15 3');
  await expect(page.getByTestId('nf-error')).toHaveCount(0);
  await expect(page.getByTestId('nf-answer')).toContainText('noise figure of 3 dB');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=noisefig&seed=7');
  const set = practiceSet(7, 5, ['noisefig']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Noise figure of a chain');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
