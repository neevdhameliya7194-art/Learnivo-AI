import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The falling-sphere lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Falling sphere lab: Stokes' law, its Re limit, the drag curve, rising spheres, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stokes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 403');
  await page.getByTestId('lab-falling').click();
  await expect(page).toHaveURL(/\/lab\/settling$/);

  await expect(page.getByTestId('st-answer')).toHaveText(
    "Stokes' law gives v = (ρs − ρf)·g·d²/(18μ) = 0.01011 m/s at Re = 0.01807, inside its range (Re below about 1). With the drag curve Cd = 24/Re·(1 + 0.15·Re^0.687) it falls at 0.01002 m/s (Re = 0.0179, Cd = 1353, Stokes range).",
  );
  await expect(page.getByTestId('st-tau')).toContainText('In the Stokes range the sphere reaches 99% of its terminal speed');
  await both(page, '/lab/settling glycerine', findings);

  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toHaveText(
    "Stokes' law would give 30.24 m/s, but at that speed Re = 2016, far outside its range (Re below about 1), so it overestimates. With the drag curve Cd = 24/Re·(1 + 0.15·Re^0.687) it falls at 3.873 m/s (Re = 258.2, Cd = 0.7259, intermediate range).",
  );
  await expect(page.getByTestId('st-tau')).toHaveText('Outside the Stokes range the simple time constant and the falling-ball viscometer formula do not apply.');
  await page.getByTestId('st-example-4').click();
  await expect(page.getByTestId('st-answer')).toContainText('it rises at 0.0132 m/s (Re = 6.6, Cd = 5.631, intermediate range).');
  await both(page, '/lab/settling rising drop', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('st-rhos').fill('1000');
  await expect(page.getByTestId('st-error')).toContainText('The sphere and the fluid have the same density');
  await expect(page.getByTestId('st-answer')).toContainText('it rises at 0.0132 m/s');
  await page.getByTestId('st-d').fill('10');
  await page.getByTestId('st-rhos').fill('7800');
  await expect(page.getByTestId('st-error')).toHaveCount(0);
  await expect(page.getByTestId('st-answer')).toHaveText(
    "Stokes' law would give 370.6 m/s, but at that speed Re = 3706000, far outside its range (Re below about 1), so it overestimates. In Newton's range Cd ≈ 0.44, so the sphere falls at 1.422 m/s (Re = 14220).",
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=settling&seed=7');
  const set = practiceSet(7, 5, ['settling']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Stokes' law and terminal velocity");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
