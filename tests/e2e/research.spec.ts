import { expect, test } from '@playwright/test';
import { fromCrossref, fromOpenAlex, mergeSources } from '../../packages/shared/src/research';
import crossref from '../../packages/shared/test/fixtures/crossref-works.json';
import openalex from '../../packages/shared/test/fixtures/openalex-works.json';
import { audit, onboard, type Finding } from './helpers';

// The research API is answered from recorded Crossref/OpenAlex responses; the AI guide is a
// fixed test reply. Nothing here reaches the internet.
const sources = mergeSources([openalex.results.map(fromOpenAlex).filter((x) => !!x), crossref.message.items.map(fromCrossref).filter((x) => !!x)]);

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.route('**/api/research/search', (r) => r.fulfill({ json: { sources, indexes: { OpenAlex: 'ok', Crossref: 'ok' }, remainingToday: 14 } }));
  await page.route('**/api/ai/research', (r) =>
    r.fulfill({
      json: {
        data: {
          points: [
            { text: 'Virtual memory needs efficient page replacement algorithms.', sources: ['S1'], kind: 'source' },
            { text: 'LRU-K is likely to help database buffers more than plain LRU.', sources: ['S2'], kind: 'inference' },
            { text: 'An unsupported claim.', sources: ['S7'], kind: 'source' },
          ],
          gaps: ['No measurements on modern SSD-backed systems'],
          nextSearches: ['CLOCK-Pro page replacement'],
        },
        meta: { provider: 'Test AI' },
      },
    }),
  );
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
});

test('research: find sources, choose, reading guide with checked citations, references, save to notes', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Research with citations').click();
  await audit(page, '/research (empty)', 'light', findings);

  await page.getByTestId('research-question').fill('Which page replacement algorithm works best in practice?');
  await page.getByTestId('research-start').click();
  await expect(page.getByTestId('research-source')).toHaveCount(3);
  await expect(page.getByTestId('research-query')).toHaveValue('page replacement algorithm works best practice');
  await expect(page.getByTestId('research-indexes')).toHaveText('OpenAlex: searched · Crossref: searched');
  await expect(page.getByText('From OpenAlex + Crossref')).toBeVisible();
  await audit(page, '/research/[id] (sources)', 'light', findings);

  // Choose two sources; the first becomes [1].
  await page.getByRole('checkbox', { name: 'Use: A Comparison of Page Replacement Algorithms' }).click();
  await page.getByRole('checkbox', { name: /Use: The LRU-K page replacement algorithm/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Use: A Comparison of Page Replacement Algorithms' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('[1] A Comparison of Page Replacement Algorithms')).toBeVisible();

  // Reading guide: the invented citation is removed and that point is relabelled as inference.
  await page.getByRole('tab', { name: 'Reading guide' }).click();
  await page.getByTestId('research-summarise').click();
  await expect(page.getByTestId('research-point')).toHaveCount(3);
  await expect(page.getByText('From the sources')).toHaveCount(1);
  await expect(page.getByText('AI inference')).toHaveCount(2);
  await expect(page.getByText(/1 citation to sources you didn’t choose was removed/)).toBeVisible();
  await audit(page, '/research/[id] (guide)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/research/[id] (guide)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // References from metadata, IEEE then APA.
  await page.getByRole('tab', { name: 'References' }).click();
  await expect(page.getByTestId('research-references')).toContainText('[1] A. S. Chavan, K. R. Nayak, K. D. Vora, M. D. Purohit, and P. M. Chawan, “A Comparison of Page Replacement Algorithms,” International Journal of Engineering and Technology, 2011. doi: 10.7763/ijet.2011.v3.218.');
  await page.getByRole('tab', { name: 'APA 7' }).click();
  await expect(page.getByTestId('research-references')).toContainText('Chavan, A. S., Nayak, K. R., Vora, K. D., Purohit, M. D., & Chawan, P. M. (2011).');
  await audit(page, '/research/[id] (references)', 'light', findings);

  await page.getByTestId('research-save-note').click();
  await expect(page).toHaveURL(/\/note\//);
  await expect(page.getByText(/Reading guide \(AI summary of the chosen abstracts by Test AI\)/).first()).toBeVisible();

  // Saved research reopens from the list after a reload.
  await page.waitForTimeout(1200);
  await page.goto('/research');
  await expect(page.getByText(/2 chosen of 3 found · reading guide/)).toBeVisible();

  expect(findings).toEqual([]);
});

test('research: offline search shows an honest message', async ({ page }) => {
  await page.unroute('**/api/research/search');
  await page.route('**/api/research/search', (r) => r.abort());
  await onboard(page);
  await page.goto('/research');
  await page.getByTestId('research-question').fill('Deadlock detection in distributed systems');
  await page.getByTestId('research-start').click();
  await expect(page.getByTestId('research-error')).toHaveText(/needs an internet connection/);
});
