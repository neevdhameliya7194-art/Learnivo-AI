import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * Search by meaning on a document. The embedding service is replaced by a small stand-in that
 * places text by topic (the real model is checked by `npm run test:embed`), so this test covers the
 * app: consent text, what is sent, progress, blended results, falling back to keywords, turning off.
 */
// Each paragraph is long enough to become its own passage.
const pad = (topic: string) => ` ${Array.from({ length: 9 }, (_, i) => `Point ${i + 1} about ${topic} is covered in the lecture slides and the lab manual.`).join(' ')}`;
const TEXT = [
  'A deadlock is a situation where two or more processes wait forever, each holding a resource that another one needs.' + pad('deadlock'),
  'Paging divides physical memory into fixed-size frames, which removes external fragmentation.' + pad('paging'),
  'Round robin scheduling gives every process a fixed time quantum in turn.' + pad('round robin'),
].join('\n\n');

// Topic → direction. Words a passage or a question may use for the same idea.
const TOPICS: [RegExp, number][] = [
  [/deadlock|stuck|wait forever|never finish/i, 0],
  [/paging|frames|equal blocks|split ram/i, 1],
  [/round robin|quantum|take turns/i, 2],
];
function fakeVector(text: string): string {
  const v = new Int8Array(384);
  const topic = TOPICS.find(([re]) => re.test(text))?.[1];
  if (topic === undefined) v[300] = 127; // nothing in common with any passage
  else v[topic] = 127;
  return Buffer.from(v.buffer).toString('base64');
}

const settle = (page: Page) => page.waitForTimeout(900);

test('search by meaning: set up, find a passage with no shared word, fall back when the server is away, turn off', async ({ page }) => {
  test.setTimeout(120_000);
  const findings: Finding[] = [];
  const sent: { kind: string; texts: string[] }[] = [];
  let serverUp = true;
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true, meaningSearch: true } }));
  await page.route('**/api/documents/embed', async (r) => {
    if (!serverUp) return r.fulfill({ status: 429, json: { error: { code: 'embed_limit', message: 'You’ve used today’s allowance for search by meaning.' } } });
    const body = r.request().postDataJSON() as { kind: string; texts: string[] };
    sent.push(body);
    await r.fulfill({ json: { model: 'bge-small-en-v1.5', dims: 384, vectors: body.texts.map(fakeVector), remainingToday: 99 } });
  });

  await onboard(page);
  await settle(page);
  await page.goto('/import');
  await page.getByTestId('paste-title').fill('OS revision sheet');
  await page.getByTestId('paste-text').fill(TEXT);
  await page.getByTestId('import-paste').click();
  await expect(page.getByText('OS revision sheet').first()).toBeVisible();
  if (!/\/document\//.test(page.url())) await page.getByText('OS revision sheet').first().click();
  await expect(page).toHaveURL(/\/document\//);
  const search = page.getByLabel('Search inside this document');

  // Before setting up: keyword search only, and nothing has been sent.
  await expect(page.getByTestId('meaning-hint')).toContainText("this document's text is sent once to Learnivo's server");
  await expect(page.getByTestId('meaning-hint')).toContainText('not used to train AI');
  await search.fill('programs stuck and never finish');
  await search.press('Enter');
  await expect(page.getByText(/No passage matches “programs stuck and never finish”\./)).toBeVisible();
  expect(sent).toEqual([]);
  await audit(page, '/document/[id] (search by meaning, off)', 'light', findings);

  // Set up: the passages go once; the question is not included.
  await page.getByTestId('meaning-setup').click();
  await expect(page.getByText('Search by meaning is ready for this document')).toBeVisible();
  await expect(page.getByTestId('meaning-hint')).toContainText('On for this document on this device (3 passages)');
  await expect(page.getByTestId('meaning-setup')).toHaveCount(0);
  expect(sent).toHaveLength(1);
  expect(sent[0]!.kind).toBe('passage');
  expect(sent[0]!.texts).toHaveLength(3);
  expect(sent[0]!.texts[0]).toContain('A deadlock is a situation');

  // The same question now finds the deadlock passage, labelled as found by meaning.
  await search.fill('programs stuck and never finish');
  await search.press('Enter');
  await expect(page.getByTestId('search-hit-why').first()).toHaveText('similar meaning');
  await expect(page.getByTestId('search-hit').first()).toContainText('A deadlock is a situation');
  expect(sent[1]).toMatchObject({ kind: 'query', texts: ['programs stuck and never finish'] });
  await audit(page, '/document/[id] (search by meaning, on)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/document/[id] (search by meaning, on)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // A keyword match still shows its words; an unrelated question still finds nothing.
  await search.fill('paging frames');
  await search.press('Enter');
  await expect(page.getByTestId('search-hit-why').first()).toContainText('matches: ');
  await search.fill('chocolate cake recipe');
  await search.press('Enter');
  await expect(page.getByText(/No passage matches “chocolate cake recipe”, by words or by meaning\./)).toBeVisible();

  // It survives a reload without sending the document again.
  const before = sent.length;
  await settle(page);
  await page.reload();
  await expect(page.getByTestId('meaning-hint')).toContainText('On for this document on this device (3 passages)');
  expect(sent.filter((s) => s.kind === 'passage')).toHaveLength(1);
  expect(sent.length).toBe(before);

  // Server away or allowance used: plain keyword search, no error in the way.
  serverUp = false;
  await page.getByLabel('Search inside this document').fill('split RAM in equal blocks');
  await page.getByLabel('Search inside this document').press('Enter');
  await expect(page.getByText(/No passage matches “split RAM in equal blocks”\./)).toBeVisible();
  await page.getByLabel('Search inside this document').fill('deadlock');
  await page.getByLabel('Search inside this document').press('Enter');
  await expect(page.getByTestId('search-hit-why').first()).toContainText('matches: deadlock');
  serverUp = true;

  // Turning it off removes the numbers from the device.
  await page.getByTestId('meaning-remove').click();
  await expect(page.getByText('Search by meaning removed from this device')).toBeVisible();
  await expect(page.getByTestId('meaning-setup')).toBeVisible();
  const left = await page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('learnivo');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const store = open.result.transaction('meta').objectStore('meta');
          const keys = store.getAllKeys();
          keys.onsuccess = () => {
            const vec = (keys.result as string[]).filter((k) => String(k).startsWith('vec:'));
            if (!vec.length) return resolve([]);
            const get = store.get(vec[0]!);
            get.onsuccess = () => resolve([String(get.result ?? '')]);
          };
        };
      }),
  );
  expect(left.every((v) => v === '')).toBe(true);

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});

test('search by meaning is not offered when the server does not have it', async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await onboard(page);
  await settle(page);
  await page.goto('/import');
  await page.getByTestId('paste-title').fill('Short note');
  await page.getByTestId('paste-text').fill(TEXT);
  await page.getByTestId('import-paste').click();
  if (!/\/document\//.test(page.url())) await page.getByText('Short note').first().click();
  await expect(page.getByLabel('Search inside this document')).toBeVisible();
  await expect(page.getByTestId('meaning-card')).toHaveCount(0);
});
