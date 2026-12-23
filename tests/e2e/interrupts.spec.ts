import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The interrupt lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Interrupt lab: nesting, the stack, waits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('daisy interrupts');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 583');
  await page.getByTestId('lab-interrupt').click();
  await expect(page).toHaveURL(/\/lab\/interrupts$/);

  await expect(page.getByTestId('irq-answer')).toHaveText('Nested: all 3 requests are served by t = 9; up to 3 routines are on the stack at once; no request waits.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0. KBD requests (priority 3). The CPU acknowledges KBD; its routine starts.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("t = 1. NET requests (priority 2). NET has higher priority than KBD, so KBD's state is pushed on the stack and NET's routine starts.");
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('irq-stack')).toHaveText('Time 2 to 3: running DISK. Stack (bottom first): KBD, NET, DISK. Waiting: none.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 3. DISK finishes at 4 and returns to NET.');
  await expect(page.getByTestId('irq-table')).toContainText('KBD');
  await both(page, '/lab/interrupts nested', findings);

  await page.getByTestId('irq-mode-nonnested').click();
  await expect(page.getByTestId('irq-answer')).toHaveText("Non-nested: all 3 requests are served by t = 9; no routine is ever interrupted; the longest wait is NET's, 5 time units.");
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("t = 1. NET requests (priority 2). NET waits: interrupts are disabled while KBD's routine runs.");
  await both(page, '/lab/interrupts not nested', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('irq-reqs').fill('KBD@0+4, PRN@1+2');
  await expect(page.getByTestId('irq-error')).toContainText('PRN requests an interrupt but is not on the daisy chain.');
  await expect(page.getByTestId('irq-answer')).toContainText('Non-nested: all 3 requests');
  await page.getByTestId('irq-reqs').fill('KBD@0+2');
  await expect(page.getByTestId('irq-error')).toHaveCount(0);
  await expect(page.getByTestId('irq-answer')).toHaveText('Non-nested: all 1 request is served by t = 2; no routine is ever interrupted; no request waits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=interrupts&seed=7');
  const set = practiceSet(7, 5, ['interrupts']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Interrupt priority and nesting');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
