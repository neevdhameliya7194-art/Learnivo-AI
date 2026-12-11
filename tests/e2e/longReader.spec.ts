import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Long-document reader: off by default, offered when a source is cut off, and only on after the student agrees.
test('long pasted text shows what fits and offers the opt-in reader', async ({ page }) => {
  await onboard(page);
  await page.goto('/create');
  await page.getByRole('radio', { name: 'Paste text' }).or(page.getByText('Paste text', { exact: true })).first().click();
  const long = 'Paging divides physical memory into fixed-size frames. '.repeat(600); // ~33k characters
  await page.getByLabel('Source text').fill(long);
  await expect(page.getByTestId('create-coverage')).toContainText('Only the first 24,000 of');
  await expect(page.getByTestId('long-reader-offer')).toBeVisible();

  const findings: Finding[] = [];
  await audit(page, '/create (long text)', 'light', findings);
  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);

  // Saying no keeps it off.
  page.once('dialog', (d) => void d.dismiss());
  await page.getByTestId('long-reader-enable').click();
  await expect(page.getByTestId('long-reader-offer')).toBeVisible();

  // Agreeing turns it on: the whole text now fits and the offer goes away.
  page.once('dialog', (d) => {
    expect(d.message()).toContain('Google may use what you send');
    void d.accept();
  });
  await page.getByTestId('long-reader-enable').click();
  await expect(page.getByTestId('long-reader-offer')).toBeHidden();
  await expect(page.getByTestId('create-coverage')).toBeHidden();

  // Privacy shows it on, and it can be turned off again.
  await page.goto('/privacy');
  await expect(page.getByTestId('long-reader-state')).toContainText('On.');
  await page.getByTestId('long-reader-toggle').click();
  await expect(page.getByTestId('long-reader-state')).toContainText('Off.');
});
