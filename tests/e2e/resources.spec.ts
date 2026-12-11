import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { allResources, STUDY_AREAS } from '../../packages/shared/src/openResources';
import { audit, onboard, type Finding } from './helpers';

// Free resources, study paths and "Why Learnivo?" are all offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Free resources, study paths and why Learnivo', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);

  // Home leads to the study path for the first of the student's subjects (sample: Computer Networks).
  await expect(page.getByTestId('home-study-path')).toContainText('Study path: Computer networks');
  await page.getByTestId('home-study-path').click();
  await expect(page).toHaveURL(/\/path\/cn$/);
  await expect(page.getByTestId('path-progress')).toContainText('Not measured yet');
  await expect(page.getByTestId('path-progress')).toContainText('0 of 12 topics measured');
  // One course and one textbook first, openly licensed.
  await expect(page.getByTestId('path-resource-nptel-106105183')).toContainText('Open licence: CC BY-NC-SA');
  await expect(page.getByTestId('path-resource-systems-approach')).toContainText('Open licence: CC BY 4.0');
  await expect(page.getByTestId('path-step-see')).toContainText('IP subnetting');
  await expect(page.getByTestId('path-due')).toHaveText('No cards due in Computer Networks');
  await both(page, '/path/cn', findings);

  // Practising a topic measures it on the path.
  await page.goto('/lab/practice?topic=subnet&seed=11');
  await page.getByTestId('practice-start').click();
  for (const q of practiceSet(11, 5, ['subnet'])) {
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');
  await page.goto('/path/cn');
  await expect(page.getByTestId('path-progress')).toContainText('Estimated mastery');
  await expect(page.getByTestId('path-progress')).toContainText('1 of 12 topics measured');

  // The full library: count, search, a study path link, and "Add to planner".
  await page.getByTestId('path-all-resources').click();
  await expect(page).toHaveURL(/\/resources\?area=cn$/);
  await expect(page.getByTestId('resources-count')).toHaveText(`${STUDY_AREAS.find((a) => a.id === 'cn')!.resources.length} resources`);
  await page.getByTestId('resources-area-all').click();
  await expect(page.getByTestId('resources-count')).toHaveText(`${allResources().length} resources`);
  await page.getByTestId('resources-search').fill('nptel thermodynamics');
  await expect(page.getByTestId('resources-count')).toHaveText('3 resources');
  await page.getByTestId('resource-nptel-112105123-plan').click();
  await page.getByTestId('resources-search').fill('zzzz');
  await expect(page.getByText('Nothing matches')).toBeVisible();
  await page.getByTestId('resources-search').fill('');
  await page.getByTestId('resources-area-os').click();
  await expect(page.getByTestId('resource-ostep')).toContainText('Free to read online');
  await both(page, '/resources', findings);
  await page.getByTestId('resources-open-path').click();
  await expect(page).toHaveURL(/\/path\/os$/);

  await page.goto('/planner');
  await expect(page.getByText('Study: Basic Thermodynamics (NPTEL (IITs and IISc))').first()).toBeVisible();

  // Study tab shows a path chip per matching subject.
  await page.goto('/study');
  await page.getByTestId('study-path-os').click();
  await expect(page).toHaveURL(/\/path\/os$/);

  // Why Learnivo: every reason opens the feature it describes.
  await page.goto('/');
  await page.getByTestId('home-why').click();
  await expect(page).toHaveURL(/\/why$/);
  await expect(page.getByTestId('why-2')).toContainText('Over 120 interactive labs');
  await both(page, '/why', findings);
  await page.getByTestId('why-7').click();
  await expect(page).toHaveURL(/\/resources$/);

  // Unknown path ids fail gracefully.
  await page.goto('/path/nope');
  await expect(page.getByText('This study path doesn’t exist')).toBeVisible();

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
