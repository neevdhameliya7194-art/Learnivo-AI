import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The segmentation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Segmentation lab: translation, traps, holes, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('segmentation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 507');
  await page.getByTestId('lab-segmentation').click();
  await expect(page).toHaveURL(/\/lab\/segmentation$/);

  await expect(page.getByTestId('sg-answer')).toHaveText('3 of 5 addresses map to memory: (2, 53) → 4353, (3, 852) → 4052, (0, 1222) → trap, (1, 399) → 6699, (4, 1000) → trap.');
  await expect(page.getByTestId('lab-note')).toHaveText('(2, 53): segment 2 has base 4300 and limit 400; 53 < 400, so the physical address is 4300 + 53 = 4353.');
  await expect(page.getByTestId('sg-seg-2')).toHaveText('▶ Segment 2: base 4300, limit 400 (bytes 4300–4699)');
  await expect(page.getByTestId('sg-step-6')).toHaveText('7. Free memory: 0–1399 (1400), 2400–3199 (800), 5700–6299 (600), 6700–7999 (1300), 4100 bytes in 4 holes. The largest hole is 1400, so a new segment longer than 1400 cannot be placed even though 4100 bytes are free: external fragmentation.');
  await both(page, '/lab/segmentation valid', findings);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('(0, 1222): segment 0 has limit 1000, and 1222 ≥ 1000, so the offset is outside the segment: trap (addressing error).');
  await both(page, '/lab/segmentation trap', findings);

  await page.getByTestId('sg-example-1').click();
  await expect(page.getByTestId('sg-answer')).toHaveText('3 of 5 addresses map to memory: (0, 1999) → 1999, (1, 0) → 2500, (1, 1500) → trap, (2, 512) → 7512, (3, 4) → trap.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('(3, 4): there is no segment 3 (the table has 0 to 2), so the hardware traps to the operating system.');

  // Mistakes keep the last answer.
  await page.getByTestId('sg-table').fill('0 100, 50 100');
  await expect(page.getByTestId('sg-error')).toHaveText('Segments 0 and 1 overlap in memory (0–99 and 50–149). Give each segment its own range. Showing the last answer that worked.');
  await expect(page.getByTestId('sg-answer')).toContainText('(2, 512) → 7512');
  await page.getByTestId('sg-table').fill('100 300, 900 200, 1500 600, 2600 100');
  await page.getByTestId('sg-memory').fill('3000');
  await page.getByTestId('sg-addresses').fill('(0, 299), (2, 600), (3, 99), (1, 150)');
  await expect(page.getByTestId('sg-error')).toHaveCount(0);
  await expect(page.getByTestId('sg-answer')).toHaveText('3 of 4 addresses map to memory: (0, 299) → 399, (2, 600) → trap, (3, 99) → 2699, (1, 150) → 1050.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=segmem&seed=7');
  const set = practiceSet(7, 5, ['segmem']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Segmentation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
