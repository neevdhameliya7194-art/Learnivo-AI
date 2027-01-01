import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Firewall lab: first match, a rule that is never used, default policy, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('firewall');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-firewall').click();
  await expect(page).toHaveURL(/\/lab\/firewall$/);

  await expect(page.getByTestId('fwl-answer')).toHaveText('The packet is allowed by rule 4.');
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 1 does not fit: 10.0.7.9 is not in 10.0.5.0/24. Go on.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 4 fits. The packet is allowed, and the rules below are not read.');
  await expect(page.getByTestId('fwl-all-used')).toBeVisible();
  await auditBoth(page, '/lab/firewall web server', findings);

  await page.getByTestId('fwl-example-1').click();
  await expect(page.getByTestId('fwl-answer')).toHaveText('The packet is allowed by rule 1. Rule 2 can never be used.');
  await expect(page.getByTestId('fwl-unused-2')).toHaveText('Rule 2 is never used: rule 1 catches all of its packets first, and the result is not what this rule says.');
  await page.getByTestId('fwl-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('No rule fits, so the default decides: deny.');
  await auditBoth(page, '/lab/firewall default', findings);
  await page.getByTestId('fwl-default-allow').click();
  await expect(page.getByTestId('fwl-answer')).toHaveText('The packet is allowed by the default.');

  // Mistakes keep the last answer.
  await page.getByTestId('fwl-rules').fill('drop tcp any 80');
  await expect(page.getByTestId('fwl-error')).toHaveText('Rule 1 must start with allow or deny, not "drop". Showing the last answer that worked.');
  await expect(page.getByTestId('fwl-answer')).toHaveText('The packet is allowed by the default.');
  await page.getByTestId('fwl-rules').fill('deny udp any 100-200');
  await expect(page.getByTestId('fwl-error')).toHaveCount(0);
  await expect(page.getByTestId('fwl-answer')).toHaveText('The packet is denied by rule 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=firewall&seed=7');
  const set = practiceSet(7, 5, ['firewall']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Firewall rules');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
