import { expect, test, type Page } from '@playwright/test';
import { audit, auditBoth, type Finding } from './helpers';

/** Sign-up as a school / JEE / NEET student (ADR-273): stage and class shape Home, Profile and practice. */
async function onboardAs(page: Page, stage: 'school' | 'jee' | 'neet', grade: string) {
  await page.goto('/');
  await page.getByTestId('get-started').click();
  for (let i = 0; i < 4 && !(await page.getByTestId(`stage-${stage}`).isVisible()); i++) await page.getByTestId('onboarding-next').click();
  await page.getByTestId(`stage-${stage}`).click();
  await page.getByTestId(`grade-${grade}`).click();
  await expect(page.getByText('Your branch')).toHaveCount(0);
  for (let i = 0; i < 10 && !(await page.getByTestId('finish-onboarding').isVisible()); i++) await page.getByTestId('onboarding-next').click();
  await page.getByTestId('finish-onboarding').click();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
}

test('NEET student: practice shortcuts on Home, NEET chapters, a practice set and a timed mock', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'neet', '12');
  await expect(page.getByRole('button', { name: 'PYQ practice: JEE and NEET questions by chapter' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mock test: timed JEE or NEET paper' })).toBeVisible();

  await page.getByRole('button', { name: 'PYQ practice: JEE and NEET questions by chapter' }).click();
  await expect(page).toHaveURL(/\/practice/);
  await expect(page.locator('[aria-selected="true"]', { hasText: 'NEET UG' })).toBeVisible();
  await page.locator('[aria-selected]', { hasText: /^Biology$/ }).click();
  await expect(page.getByTestId('chapter-bio-genetics')).toContainText('🔥');
  await audit(page, '/practice', 'light', findings);
  await page.getByTestId('chapter-bio-genetics').click();
  await page.getByTestId('practice-start').click();
  await expect(page).toHaveURL(/\/quiz\//);
  await expect(page.getByRole('heading', { name: 'NEET UG · Genetics and inheritance' })).toBeVisible();

  await page.goto('/practice');
  await page.getByTestId('practice-mock-start').click();
  await expect(page).toHaveURL(/\/mock\//);
  await expect(page.getByRole('heading', { name: 'Question 1 of 30' })).toBeVisible();

  // Chapter-wise PYQs for NEET: a Home tile, and the big card on Study → Explore.
  await page.goto('/');
  // (PYQ practice, used twice above, may now come first: most-used tools lead.)
  await expect(page.getByTestId('home-tools').getByRole('button', { name: /^Chapter PYQs/ })).toBeVisible();
  // The Visualizer card is always on Home, for every kind of student.
  await expect(page.getByTestId('home-visualize')).toBeVisible();
  await page.goto('/study');
  await expect(page.getByTestId('explore-lead')).toContainText('Chapter-wise PYQs and notes');
  await auditBoth(page, '/study (explore)', findings);
  await page.getByTestId('explore-lead').click();
  await expect(page).toHaveURL(/\/pyq/);

  await page.goto('/profile');
  await expect(page.getByText('NEET prep · Class 12')).toBeVisible();
  expect(findings).toEqual([]);
});

test('school student in Class 9: school subjects and school shortcuts, no entrance practice on Home', async ({ page }) => {
  await onboardAs(page, 'school', '9');
  // Visualizer is a card under the ask field for everyone, not one of the three shortcuts.
  await expect(page.getByTestId('home-visualize')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Visualize: see a topic explained' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'PYQ practice: JEE and NEET questions by chapter' })).toHaveCount(0);
  // Study opens on Explore with the stage's main feature; their own subjects are under My library.
  await page.goto('/study');
  await expect(page.getByTestId('explore-lead')).toContainText('Board exam prep');
  await page.getByRole('tab', { name: 'My library' }).click();
  for (const s of ['Mathematics', 'Science', 'English', 'Social Science']) await expect(page.getByText(s, { exact: true }).first()).toBeVisible();
});

test('Home learns favourite tools: a tool opened twice from All tools becomes a shortcut', async ({ page }) => {
  await onboardAs(page, 'jee', '11');
  await expect(page.getByRole('button', { name: 'Formulas: formula sheet', exact: true })).toHaveCount(0);
  for (let i = 0; i < 2; i++) {
    await page.goto('/tools');
    await page.getByRole('button', { name: /^Formula sheet Every formula/ }).click();
    await expect(page).toHaveURL(/\/formulas/);
  }
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Formulas: formula sheet', exact: true })).toBeVisible();
});
