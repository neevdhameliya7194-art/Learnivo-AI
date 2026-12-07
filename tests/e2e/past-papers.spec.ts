import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The AI reply is fixed per paper; nothing here reaches the internet.
const P24 = `B.Tech Semester IV Examination, May 2024. Operating Systems. Max marks: 70.
Q1 (a) Explain the process state diagram with a neat sketch. [7]
(b) Compare FCFS and round robin CPU scheduling with an example. [7]
Q2 (a) What is a deadlock? State the four necessary conditions. [7]
(b) Explain Banker's algorithm for deadlock avoidance. [7]`;
const P23 = `B.Tech Semester IV Examination, May 2023. Operating Systems. Max marks: 70.
Q1 State the four necessary conditions for a deadlock. What is a deadlock? [7]
Q2 Explain SJF scheduling with a Gantt chart for the given processes. [7]
Q3 Explain the different file allocation methods with diagrams. [14]`;

const R24 = {
  session: 'May 2024',
  questions: [
    { text: 'Explain the process state diagram with a neat sketch.', topic: 'Process management', marks: 7 },
    { text: 'Compare FCFS and round robin CPU scheduling with an example.', topic: 'CPU scheduling', marks: 7 },
    { text: 'What is a deadlock? State the four necessary conditions.', topic: 'Deadlocks', marks: 7 },
    { text: "Explain Banker's algorithm for deadlock avoidance.", topic: 'Deadlocks', marks: 7 },
    { text: 'Explain virtual machines and hypervisors in cloud computing.', topic: 'Virtualisation', marks: 7 },
  ],
};
const R23 = {
  session: 'May 2023',
  questions: [
    { text: 'State the four necessary conditions for a deadlock. What is a deadlock?', topic: 'Deadlocks', marks: 7 },
    { text: 'Explain SJF scheduling with a Gantt chart for the given processes.', topic: 'CPU scheduling', marks: 7 },
    { text: 'Explain the different file allocation methods with diagrams.', topic: 'File systems', marks: 14 },
  ],
};

async function paste(page: Page, title: string, text: string) {
  await page.goto('/import');
  await page.getByTestId('paste-title').fill(title);
  await page.getByTestId('paste-text').fill(text);
  await page.getByTestId('import-paste').click();
  await expect(page).toHaveURL(/\/document\/[\w-]+/);
}

test('past papers: choose papers → read each once → topics ranked, repeated question, practise, plan', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: { text: string; subject?: string; knownTopics?: string[] }[] = [];
  let fail = true;
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await page.route('**/api/ai/paper', async (r) => {
    const body = r.request().postDataJSON() as { text: string };
    if (fail) {
      fail = false;
      return r.abort();
    }
    sent.push(body);
    return r.fulfill({ json: { data: body.text.includes('May 2024') ? R24 : R23, meta: { provider: 'Groq' } } });
  });

  await onboard(page);
  await paste(page, 'OS paper 2024', P24);
  await paste(page, 'OS paper 2023', P23);

  await page.goto('/tools');
  await page.getByText('Past-paper analyser').click();
  await expect(page).toHaveURL(/\/papers$/);
  await expect(page.getByTestId('pp-start')).toBeDisabled();
  await page.getByTestId('pp-title').fill('Operating Systems end-sem');
  await page.getByTestId('pp-doc').filter({ hasText: 'OS paper 2024' }).click();
  await page.getByTestId('pp-doc').filter({ hasText: 'OS paper 2023' }).click();
  await expect(page.getByTestId('pp-budget')).toContainText('1 AI request per paper (2 chosen)');
  await audit(page, '/papers', 'light', findings);
  await page.getByTestId('pp-start').click();
  await expect(page).toHaveURL(/\/papers\/[\w-]+$/);

  // Nothing is sent until the student asks; a lost connection keeps the papers waiting.
  await expect(page.getByTestId('pp-paper')).toHaveCount(2);
  await expect(page.getByTestId('pp-paper').first()).toContainText('Waiting to be read');
  expect(sent).toHaveLength(0);
  await page.getByTestId('pp-run').click();
  await expect(page.getByTestId('pp-error')).toHaveText(/needs an internet connection/);
  await page.getByTestId('pp-run').click();

  await expect(page.getByTestId('pp-summary')).toHaveText('7 questions · 4 topics · 2 papers');
  expect(sent).toHaveLength(2);
  expect(sent[0]!.subject).toBe('Operating Systems end-sem');
  expect(sent[1]!.knownTopics?.length).toBeGreaterThan(0);
  await expect(page.getByTestId('pp-caution')).toContainText('Based on 2 papers');
  // The invented "virtual machines" question is not in the paper, so it is left out and reported.
  await expect(page.getByTestId('pp-paper').filter({ hasText: 'May 2024' })).toContainText('4 questions · 1 left out (not found in the text)');
  await expect(page.getByText('Virtualisation')).toHaveCount(0);

  const top = page.getByTestId('pp-topic').first();
  await expect(top).toContainText('Deadlocks');
  await expect(top).toContainText('Asked in most papers');
  await expect(top).toContainText('3 questions (43%) · in 2 of 2 papers · 21 marks in total');
  await expect(page.getByTestId('pp-topic').nth(1)).toContainText('CPU scheduling');
  await expect(page.getByTestId('pp-topic').last()).toContainText('Seen once');
  await expect(page.getByTestId('pp-repeated')).toHaveCount(1);
  await expect(page.getByTestId('pp-repeated')).toContainText('in May 2024, May 2023');
  await top.getByTestId('pp-topic-toggle').click();
  await expect(top.getByTestId('pp-question')).toHaveCount(3);
  await audit(page, '/papers/[id]', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/papers/[id]', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // Practise a past question as a written answer.
  await top.getByTestId('pp-practise').first().click();
  await expect(page).toHaveURL(/\/written\/[\w-]+$/);
  await expect(page.getByTestId('written-answer')).toBeVisible();
  await expect(page.getByText('What is a deadlock? State the four necessary conditions.').last()).toBeVisible();
  await page.goBack();

  // Plan revision: Exam Rescue opens with the topics filled in, most asked first.
  await page.getByTestId('pp-plan').click();
  await expect(page).toHaveURL(/\/exam/);
  await expect(page.getByText('Deadlocks').last()).toBeVisible();
  await expect(page.getByText('File systems').last()).toBeVisible();

  // Kept after a reload, and listed.
  await page.goto('/papers');
  await expect(page.getByTestId('pp-item')).toHaveCount(1);
  await expect(page.getByTestId('pp-item')).toContainText('most asked: Deadlocks');
  await page.reload();
  await page.getByTestId('pp-item').click();
  await expect(page.getByTestId('pp-summary')).toHaveText('7 questions · 4 topics · 2 papers');
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('pp-delete').click();
  await expect(page).toHaveURL(/\/papers$/);
  await expect(page.getByTestId('pp-item')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('past papers: an empty library explains what to add first', async ({ page }) => {
  await onboard(page);
  await page.goto('/papers');
  // The labelled sample document may be present; the screen still offers both ways to add a paper.
  await expect(page.getByTestId('pp-import')).toBeVisible();
  await expect(page.getByText('No analysis yet')).toBeVisible();
  await expect(page.getByTestId('pp-start')).toBeDisabled();
});
