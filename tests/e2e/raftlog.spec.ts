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

test('Raft lab: commits, the old-entry trap, votes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('raft consensus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 711');
  await page.getByTestId('lab-raft').click();
  await expect(page).toHaveURL(/\/lab\/raftlog$/);

  await expect(page.getByTestId('rf-answer')).toHaveText('Entries 1 to 4 are committed. If S1 fails, only S1, S2 and S3 can be the next leader.');
  await expect(page.getByTestId('rf-commit')).toContainText('Entry 4 is on 3 of 5 servers and was made in term 3');
  await expect(page.getByTestId('lab-note')).toContainText('5 of 5 votes, 3 needed: S1 can win.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('S5 cannot win.');
  await expect(page.getByTestId('rf-why').first()).toHaveText('✗ S1: last term 2 is older than 3.');
  await both(page, '/lab/raftlog normal', findings);

  await page.getByTestId('rf-example-1').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('S1 can commit nothing yet. If S1 fails, only S1, S2, S3 and S5 can be the next leader.');
  await expect(page.getByTestId('rf-commit')).toContainText('S5 could still win an election and replace it.');
  await both(page, '/lab/raftlog trap', findings);
  await page.getByTestId('rf-example-2').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('Entries 1 and 2 are committed. If B fails, only B and C can be the next leader.');
  await page.getByTestId('rf-example-3').click();
  await expect(page.getByTestId('rf-commit')).toContainText('copies of older entries never count');
  await both(page, '/lab/raftlog new leader', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rf-term').fill('1');
  await expect(page.getByTestId('rf-error')).toHaveText('S1 has an entry of term 2, but the current term is only 1. Showing the last answer that worked.');
  await expect(page.getByTestId('rf-answer')).toContainText('S2 can commit nothing yet.');
  await page.getByTestId('rf-term').fill('2');
  await expect(page.getByTestId('rf-error')).toHaveCount(0);
  await expect(page.getByTestId('rf-answer')).toHaveText('Entries 1 to 4 are committed. If S2 fails, only S1, S2 and S3 can be the next leader.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=raftlog&seed=7');
  const set = practiceSet(7, 5, ['raftlog']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Raft consensus');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
