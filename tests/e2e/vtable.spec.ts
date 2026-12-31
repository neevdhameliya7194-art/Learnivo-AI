import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Virtual tables lab: slots, overrides, plain methods, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('c++ overrides');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 800');
  await page.getByTestId('lab-virtual').click();
  await expect(page).toHaveURL(/\/lab\/vtable$/);

  await expect(page.getByTestId('vt-answer')).toHaveText('p->area() runs Circle::area, found at run time in slot 0 of Disc’s table.');
  await expect(page.getByTestId('vt-work-1')).toContainText('read the entry 0 × 8 = 0 bytes into the table');
  await expect(page.getByTestId('vt-table')).toContainText('Disc::name');
  await both(page, '/lab/vtable override', findings);
  await page.getByTestId('vt-example-1').click();
  await expect(page.getByTestId('vt-answer')).toHaveText('p->id() runs Shape::id. It is not virtual, so the pointer’s type Shape decides, not the object.');
  await both(page, '/lab/vtable not virtual', findings);
  await page.getByTestId('vt-example-2').click();
  await expect(page.getByTestId('vt-answer')).toHaveText('p->fetch() does not compile: Animal has no method fetch.');
  await both(page, '/lab/vtable missing', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('vt-object').fill('Cat');
  await expect(page.getByTestId('vt-error')).toHaveText('There is no class called "Cat". Showing the last answer that worked.');
  await expect(page.getByTestId('vt-answer')).toContainText('does not compile');
  await page.getByTestId('vt-object').fill('Dog');
  await page.getByTestId('vt-pointer').fill('Dog');
  await expect(page.getByTestId('vt-error')).toHaveCount(0);
  await expect(page.getByTestId('vt-answer')).toHaveText('p->fetch() runs Dog::fetch, found at run time in slot 1 of Dog’s table.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vtable&seed=7');
  const set = practiceSet(7, 5, ['vtable']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Virtual tables and method calls');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
