import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Visualizer (ADR-272). The server call is intercepted, so no AI request or outside search is made;
 * Sketchfab's viewer is replaced by a blank page.
 */
const answer = {
  data: {
    title: 'Four-stroke engine',
    oneLiner: 'A piston engine that completes a power cycle in four strokes.',
    summary: 'Each cycle has intake, compression, power and exhaust strokes, and the crankshaft turns twice per cycle.',
    analogy: 'Like breathing in, holding, pushing and breathing out.',
    keyPoints: ['Four strokes per cycle', 'Two crank turns per cycle', 'Valves time the gas flow'],
    sections: [
      { kind: 'steps', title: 'The four strokes', steps: [{ label: 'Intake', detail: 'The piston moves down and draws in air and fuel.' }, { label: 'Compression', detail: 'The piston moves up and squeezes the mixture.' }, { label: 'Power', detail: 'The spark ignites the mixture and pushes the piston down.' }] },
      { kind: 'compare', title: 'Two-stroke vs four-stroke', columns: ['Two-stroke', 'Four-stroke'], rows: [{ label: 'Power strokes', cells: ['Every turn', 'Every second turn'] }, { label: 'Valves', cells: ['Ports', 'Poppet valves'] }] },
      // A deliberately wrong worked example: the number check (ADR-390) must correct it.
      { kind: 'formula', title: 'Power strokes per minute', formula: 'n = N / 2', symbols: [{ symbol: 'N', meaning: 'Crankshaft speed', unit: 'rpm' }], example: 'At 3000 rpm there are 3000 power strokes per minute.' },
    ],
    mindmap: { center: 'Four-stroke engine', branches: [{ label: 'Strokes', children: ['Intake', 'Power'] }, { label: 'Parts', children: ['Piston', 'Crankshaft'] }] },
    modelQuery: 'four stroke engine',
    videoQuery: 'four stroke engine working',
    pitfalls: ['Thinking each stroke is one crank turn'],
  },
  research: {
    sources: [{ title: 'Four-stroke engine', description: 'Internal combustion engine', extract: 'A four-stroke engine completes four separate strokes while turning the crankshaft.', url: 'https://en.wikipedia.org/wiki/Four-stroke_engine', thumbnail: null, site: 'Wikipedia' }],
    models: [{ uid: 'c'.repeat(32), name: 'Four-stroke engine cutaway', author: 'Maker', license: 'CC Attribution', thumbnail: null, pageUrl: `https://sketchfab.com/3d-models/${'c'.repeat(32)}`, embedUrl: `https://sketchfab.com/models/${'c'.repeat(32)}/embed?autostart=1` }],
    videos: [],
    videoSearches: [{ label: 'four stroke engine working explained', url: 'https://www.youtube.com/results?search_query=four%20stroke%20engine%20working%20explained' }],
  },
  meta: { provider: 'Groq', model: 'test', requestId: 'r1' },
};

test('visualizer: built-in sample works without AI, and saves to notes', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/visualize');
  await expect(page.getByText('See any topic explained')).toBeVisible();
  await audit(page, '/visualize', 'light', findings);

  await page.getByTestId('viz-sample-sample-binary-search').click();
  await expect(page.getByTestId('viz-result')).toBeVisible();
  await expect(page.getByText('Sample · not AI')).toBeVisible();
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await page.getByTestId('viz-steps-0-next').click();
  await expect(page.getByText('Step 2 of 5')).toBeVisible();
  await expect(page.getByRole('img', { name: /Bar chart, Worst-case comparisons/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Mind map: Binary search/ })).toBeVisible();
  await expect(page.getByTestId('viz-labs')).toContainText('Binary search');
  await audit(page, '/visualize (sample)', 'light', findings);

  await page.getByTestId('viz-save-note').click();
  await expect(page).toHaveURL(/\/note\//);
  await expect(page.locator('text=Worst-case comparisons >> visible=true').first()).toBeVisible();
  expect(findings).toEqual([]);
});

test('visualizer: AI answer with sources and a 3D model, kept for offline re-reading', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: unknown[] = [];
  // Three steps (ADR-283): Wikipedia first, then the AI explanation (held back here so the overview shows), then videos and 3D.
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/api/visualize/sources', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sources: answer.research.sources }) }));
  await page.route('**/api/ai/visualize', async (r) => {
    sent.push(JSON.parse(r.request().postData() ?? '{}'));
    await held;
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...answer, research: { sources: answer.research.sources, videos: [], models: [], videoSearches: [] } }) });
  });
  await page.route('**/api/visualize/extras', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ videos: [], models: answer.research.models, videoSearches: answer.research.videoSearches }) }));
  const checked: { items: { id: string }[] }[] = [];
  await page.route('**/api/ai/visualize/check', async (r) => {
    checked.push(JSON.parse(r.request().postData() ?? '{}'));
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { checks: [{ id: 's2.ex', verdict: 'wrong', corrected: 'At 3000 rpm there are 1500 power strokes per minute, one every second turn.', reason: 'A four-stroke engine fires once every two turns.' }] }, meta: answer.meta }) });
  });
  await page.route('https://sketchfab.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>viewer</body></html>' }));
  await onboard(page);
  await page.goto('/visualize');
  await page.getByTestId('viz-topic').fill('four stroke engine');
  await page.getByTestId('viz-go').click();
  // While the AI writes: the Wikipedia overview is already readable.
  await expect(page.getByTestId('viz-early-sources')).toContainText('A four-stroke engine completes four separate strokes');
  await audit(page, '/visualize (waiting)', 'light', findings);
  release();
  await expect(page.getByTestId('viz-result')).toBeVisible();
  expect(sent).toEqual([expect.objectContaining({ topic: 'four stroke engine', level: 'exam', extras: false })]);
  await expect(page.getByText('AI · Groq')).toBeVisible();
  await expect(page.getByTestId('viz-section-compare')).toContainText('Every second turn');
  await expect(page.getByRole('link', { name: 'Four-stroke engine on Wikipedia' })).toBeVisible();
  await expect(page.getByRole('button', { name: /YouTube: four stroke engine working explained/ })).toBeVisible();
  await expect(page.getByTestId('viz-model')).toContainText('“Four-stroke engine cutaway” by Maker · CC Attribution');
  await expect(page.locator('iframe')).toHaveCount(0); // nothing loads from Sketchfab until asked
  // The number check: the wrong worked example is replaced and marked.
  await expect(page.getByTestId('viz-check')).toContainText('A second AI corrected 1 item');
  await expect(page.getByTestId('viz-check')).toContainText('fires once every two turns');
  await expect(page.getByTestId('viz-section-formula')).toContainText('1500 power strokes per minute');
  await expect(page.getByTestId('viz-example-mark')).toContainText('Corrected by a second AI');
  expect(checked.map((x) => x.items.map((i) => i.id))).toEqual([['s2.ex']]);
  await audit(page, '/visualize (result)', 'light', findings);
  await page.getByTestId('viz-model-load').click();
  await expect(page.locator(`iframe[src^="https://sketchfab.com/models/${'c'.repeat(32)}/embed"]`)).toBeVisible();

  // Saved on this device: it reopens from Recent without a new request.
  await page.goto('/visualize');
  await audit(page, '/visualize (recent)', 'light', findings);
  await page.getByRole('button', { name: 'Open Four-stroke engine' }).click();
  await expect(page.getByTestId('viz-result')).toBeVisible();
  expect(sent).toHaveLength(1);
  // The correction was saved with it, and no new check was made.
  await expect(page.getByTestId('viz-section-formula')).toContainText('1500 power strokes per minute');
  await expect(page.getByTestId('viz-check')).toContainText('A second AI corrected 1 item');
  expect(checked).toHaveLength(1);
  expect(findings).toEqual([]);
});

test('visualizer: a failed request explains itself and offers a sample', async ({ page }) => {
  await page.route('**/api/ai/visualize', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'providers_unavailable', message: 'AI providers are temporarily unavailable. Your request was not counted. Please try again.' } }) }));
  await onboard(page);
  await page.goto('/visualize');
  await page.getByTestId('viz-topic').fill('ohms law');
  await page.getByTestId('viz-go').click();
  await expect(page.getByTestId('viz-error')).toContainText('temporarily unavailable');
  await page.getByRole('button', { name: 'See a sample' }).click();
  await expect(page.getByText('Sample · not AI')).toBeVisible();
});
