import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Attendance and grades need no AI and no internet: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
  page.on('dialog', (d) => void d.accept());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('attendance: add a subject → mark classes → exact counts → undo → edit → survives reload', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Attendance tracker').click();
  await expect(page).toHaveURL(/\/attendance$/);
  await expect(page.getByText('No subjects yet')).toBeVisible();
  await audit(page, '/attendance (empty)', 'light', findings);

  // Impossible numbers are refused.
  await page.getByTestId('att-new-name').fill('Operating Systems');
  await page.getByTestId('att-new-attended').fill('24');
  await page.getByTestId('att-new-total').fill('20');
  await page.getByTestId('att-new-save').click();
  await expect(page.getByTestId('att-new-error')).toHaveText('Classes attended cannot be more than classes held.');

  await page.getByTestId('att-new-attended').fill('14');
  await page.getByTestId('att-new-remaining').fill('10');
  await page.getByTestId('att-new-save').click();
  await expect(page.getByTestId('att-percent')).toHaveText('70%');
  await expect(page.getByTestId('att-count')).toHaveText('14 of 20 classes · need 75%');
  await expect(page.getByTestId('att-message')).toHaveText('Attend the next 4 classes without a miss to reach 75%.');
  await expect(page.getByTestId('att-forecast')).toHaveText('By the end of term: Of the 10 classes left, attend at least 9; you can miss 1.');
  await expect(page.getByText('Below the limit')).toBeVisible();
  await expect(page.getByTestId('att-summary')).toContainText('1 subject is below the required percentage.');
  await both(page, '/attendance (short)', findings);

  // Four classes attended in a row reach the limit exactly.
  for (let i = 0; i < 4; i++) await page.getByTestId('att-present').click();
  await expect(page.getByTestId('att-percent')).toHaveText('75%');
  await expect(page.getByTestId('att-message')).toHaveText('You are at the limit: missing the next class takes you below 75%.');
  await expect(page.getByTestId('att-overall')).toHaveText('75% overall');

  // A mis-tap can be taken back.
  await page.getByTestId('att-absent').click();
  await expect(page.getByTestId('att-count')).toHaveText('18 of 25 classes · need 75%');
  await expect(page.getByTestId('att-percent')).toHaveText('72%');
  await page.getByTestId('att-undo').click();
  await expect(page.getByTestId('att-count')).toHaveText('18 of 24 classes · need 75%');
  await expect(page.getByTestId('att-undo')).toHaveCount(0);

  // A different college rule.
  await page.getByTestId('att-edit').click();
  await page.getByTestId('att-edit-target').fill('60');
  await page.getByTestId('att-edit-save').click();
  await expect(page.getByTestId('att-message')).toHaveText('You can miss the next 6 classes and still be at 60% or above.');
  await expect(page.getByText('On track')).toBeVisible();

  // The same name twice is refused; a second subject is added.
  await page.getByTestId('att-add').click();
  await page.getByTestId('att-new-name').fill('operating systems');
  await page.getByTestId('att-new-save').click();
  await expect(page.getByTestId('att-new-error')).toHaveText('"operating systems" is already in your list.');
  await page.getByTestId('att-new-name').fill('DBMS');
  await page.getByTestId('att-new-save').click();
  await expect(page.getByTestId('att-card')).toHaveCount(2);
  await expect(page.getByTestId('att-message').first()).toHaveText('No classes held yet.');
  await both(page, '/attendance (two subjects)', findings);

  await page.reload();
  await expect(page.getByTestId('att-card')).toHaveCount(2);
  await expect(page.getByTestId('att-count').nth(1)).toHaveText('18 of 24 classes · need 60%');

  // Removing asks first.
  await page.getByTestId('att-remove').first().click();
  await expect(page.getByTestId('att-card')).toHaveCount(1);
  expect(findings).toEqual([]);
});

test('grades: courses → SGPA with working → CGPA and percentage → target planner → survives reload', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('SGPA and CGPA calculator').click();
  await expect(page).toHaveURL(/\/grades$/);
  await expect(page.getByText('No semesters yet')).toBeVisible();
  await expect(page.getByTestId('sem-name')).toHaveValue('Semester 1');
  await audit(page, '/grades (empty)', 'light', findings);

  // A grade that does not exist is explained.
  await page.getByTestId('sem-course-0').fill('DBMS');
  await page.getByTestId('sem-credits-0').fill('4');
  await page.getByTestId('sem-grade-0').fill('Z');
  await page.getByTestId('sem-save').click();
  await expect(page.getByTestId('sem-error')).toContainText('DBMS: the grade must be O, A+, A, B+, B, C, P, F or grade points from 0 to 10.');

  await page.getByTestId('sem-grade-0').fill('a+');
  await page.getByTestId('sem-course-1').fill('OS');
  await page.getByTestId('sem-credits-1').fill('4');
  await page.getByTestId('sem-grade-1').fill('A');
  await page.getByTestId('sem-credits-2').fill('3');
  await page.getByTestId('sem-grade-2').fill('B+');
  await page.getByTestId('sem-save').click();
  await expect(page.getByTestId('sem-result')).toHaveText('SGPA 8.09');
  await expect(page.getByTestId('sem-credits-line')).toHaveText('11 credits · 3 courses');
  await expect(page.getByTestId('sem-working')).toHaveText(['DBMS: 4 × 9 = 36', 'OS: 4 × 8 = 32', 'Course: 3 × 7 = 21']);
  await expect(page.getByTestId('cgpa')).toHaveText('CGPA 8.09');
  await page.getByTestId('rule-x10').click();
  await expect(page.getByTestId('cgpa-percent')).toHaveText('≈ 80.9% by the rule CGPA × 10');
  await page.getByTestId('rule-minus075').click();
  await expect(page.getByTestId('cgpa-percent')).toHaveText('≈ 73.4% by the rule (CGPA − 0.75) × 10');

  // A second semester typed from the marksheet.
  await page.getByTestId('sem-add').click();
  await expect(page.getByTestId('sem-name')).toHaveValue('Semester 2');
  await page.getByText('I know the SGPA', { exact: true }).click();
  await page.getByTestId('sem-sgpa').fill('9');
  await page.getByTestId('sem-total-credits').fill('24');
  await page.getByTestId('sem-save').click();
  await expect(page.getByTestId('sem-card')).toHaveCount(2);
  await expect(page.getByTestId('cgpa')).toHaveText('CGPA 8.71');
  await both(page, '/grades (two semesters)', findings);

  // What is needed next.
  await page.getByTestId('target-cgpa').fill('9');
  await page.getByTestId('target-credits').fill('22');
  await expect(page.getByTestId('target-message')).toHaveText('You need an SGPA of at least 9.45 over the next 22 credits to reach a CGPA of 9.');
  await page.getByTestId('target-cgpa').fill('10');
  await expect(page.getByTestId('target-message')).toContainText('the highest possible is 9.21');
  await expect(page.getByText('Out of reach', { exact: true })).toBeVisible();
  await page.getByTestId('target-cgpa').fill('12');
  await expect(page.getByTestId('target-error')).toBeVisible();
  await both(page, '/grades (target)', findings);

  // Edit a grade; the CGPA follows. The chosen percentage rule is remembered.
  await page.getByTestId('sem-edit').first().click();
  await page.getByTestId('sem-grade-2').fill('O');
  await page.getByTestId('sem-save').click();
  await expect(page.getByTestId('sem-result').first()).toHaveText('SGPA 8.91');
  await page.reload();
  await expect(page.getByTestId('sem-card')).toHaveCount(2);
  await expect(page.getByTestId('cgpa')).toHaveText('CGPA 8.97');
  await expect(page.getByTestId('cgpa-percent')).toContainText('(CGPA − 0.75) × 10');

  await page.getByTestId('sem-remove').nth(1).click();
  await expect(page.getByTestId('cgpa')).toHaveText('CGPA 8.91');
  expect(findings).toEqual([]);
});

test('home shows attendance only when a subject is at or below the limit', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await expect(page.getByTestId('home-ask')).toBeVisible();
  await expect(page.getByTestId('home-attendance')).toHaveCount(0);

  await page.goto('/attendance');
  await page.getByTestId('att-new-name').fill('Operating Systems');
  await page.getByTestId('att-new-attended').fill('14');
  await page.getByTestId('att-new-total').fill('20');
  await page.getByTestId('att-new-save').click();
  await expect(page.getByTestId('att-percent')).toHaveText('70%');

  await page.goto('/');
  await expect(page.getByTestId('home-attendance')).toContainText('Operating Systems: 70% (needs 75%)');
  await expect(page.getByTestId('home-attendance')).toContainText('Attend the next 4 classes without a miss to reach 75%.');
  await both(page, '/ (attendance card)', findings);

  // The card opens the tracker; once the subject is safe again the card goes away.
  await page.getByTestId('home-attendance').click();
  await expect(page).toHaveURL(/\/attendance$/);
  for (let i = 0; i < 8; i++) await page.getByTestId('att-present').click();
  await expect(page.getByTestId('att-count')).toHaveText('22 of 28 classes · need 75%');
  await page.goto('/');
  await expect(page.getByTestId('home-ask')).toBeVisible();
  await expect(page.getByTestId('home-attendance')).toHaveCount(0);
  expect(findings).toEqual([]);
});
