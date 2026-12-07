import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The AI review is a fixed test reply; nothing here reaches the internet.
const WEAK = `Rahul Mehta
rahul.mehta@example.com | 9876543210

Objective
I am a hardworking team player looking for my dream job.

Education
B.Tech Information Technology, XYZ College of Engineering, 2023 - 2027

Projects
Library system
- Responsible for the backend of the library project
- Worked on various modules like login and search
- Built a REST API in Java with 12 endpoints for 300 books

Date of Birth: 01/01/2005
`;

const review = {
  scores: [
    { id: 'impact', score: 2, comment: 'Most points describe duties, not results.' },
    { id: 'clarity', score: 3, comment: 'Readable but vague in places.' },
    { id: 'relevance', score: 3, comment: 'Java project fits the role.' },
    { id: 'structure', score: 2, comment: 'Skills section is missing.' },
  ],
  rewrites: [
    { before: 'Responsible for the backend of the library project', after: 'Built the backend of a library system in Java, handling [X] requests a day', why: 'Starts with what you built.' },
    { before: 'Worked on various modules like login and search', after: 'Implemented login and search used by 5,000 students', why: 'Specific.' },
  ],
  topFixes: ['Add a Skills section listing Java and SQL', 'Remove the date of birth'],
  strengths: ['One point already has numbers'],
  summary: 'A workable base. Say what you built in each point and add a Skills section.',
};

test('resume review: checklist offline, job skills, AI review with honest rewrites, use a line, edit, delete', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: { text: string; role?: string; job?: string }[] = [];
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await page.route('**/api/ai/resume', async (r) => {
    sent.push(r.request().postDataJSON() as { text: string });
    return r.fulfill({ json: { data: review, meta: { provider: 'Groq' } } });
  });

  await onboard(page);
  await page.goto('/placement');
  await page.getByTestId('placement-resume').click();
  await expect(page).toHaveURL(/\/placement\/resume$/);
  await expect(page.getByTestId('cv-start')).toBeDisabled();
  await audit(page, '/placement/resume', 'light', findings);
  await page.getByTestId('cv-text').fill('Too short');
  await page.getByTestId('cv-start').click();
  await expect(page.getByText(/at least 300 characters/)).toBeVisible();
  await page.getByTestId('cv-text').fill(WEAK);
  await page.getByTestId('cv-role').fill('Java developer intern');
  await page.getByTestId('cv-start').click();
  await expect(page).toHaveURL(/\/placement\/resume\/[\w-]+$/);

  // The checklist needs no AI: nothing has been sent yet.
  await expect(page.getByTestId('cv-passed')).toHaveText(/^\d+ of 12 checks passed$/);
  await expect(page.getByTestId('cv-finding-sections')).toContainText('Skills');
  await expect(page.getByTestId('cv-finding-length')).toContainText('Too short');
  await expect(page.getByTestId('cv-finding-verbs')).toContainText('Responsible for the backend');
  await expect(page.getByTestId('cv-finding-personal')).toContainText('date of birth');
  await expect(page.getByTestId('cv-finding-contact')).toHaveCount(0);
  await page.getByTestId('cv-toggle-passed').click();
  await expect(page.getByTestId('cv-finding-contact')).toContainText('Email and phone number found');
  expect(sent).toHaveLength(0);

  // Job description: skills compared on the device.
  await page.getByTestId('cv-job').fill('Looking for Java, Spring Boot and SQL. Git is a plus.');
  await page.getByTestId('cv-job-save').click();
  await expect(page.getByTestId('cv-kw-summary')).toHaveText('Your resume names 1 of the 4 skills this job description asks for');
  await expect(page.getByText('Spring Boot', { exact: true })).toBeVisible();
  await audit(page, '/placement/resume/[id] (checklist)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/resume/[id] (checklist)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // AI review: contact details are removed before sending; the rewrite with an invented number is dropped.
  await expect(page.getByTestId('cv-privacy')).toContainText('we remove your name line, 1 email address, 1 phone number');
  await page.getByTestId('cv-review').click();
  await expect(page.getByTestId('cv-score')).toHaveText('2.5 / 5');
  expect(sent[0]!.text).toContain('[name]\n[email] | [phone]');
  expect(sent[0]!.text).not.toMatch(/rahul|9876543210/i);
  expect(sent[0]).toMatchObject({ role: 'Java developer intern', job: 'Looking for Java, Spring Boot and SQL. Git is a plus.' });
  await expect(page.getByTestId('cv-rewrite')).toHaveCount(1);
  await expect(page.getByTestId('cv-rewrite')).toContainText('handling [X] requests a day');
  await expect(page.getByText(/does not predict a shortlist/)).toBeVisible();
  await audit(page, '/placement/resume/[id] (review)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/resume/[id] (review)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // Use the line: the text changes, the review is marked older than the text.
  await page.getByTestId('cv-use').click();
  await expect(page.getByTestId('cv-edit')).toHaveValue(/- Built the backend of a library system in Java, handling \[X\] requests a day/);
  await expect(page.getByTestId('cv-stale')).toBeVisible();
  await expect(page.getByTestId('cv-use')).toBeDisabled();

  // Edit: add a Skills section; the checklist updates after saving and survives a reload.
  const before = await page.getByTestId('cv-passed').innerText();
  const text = await page.getByTestId('cv-edit').inputValue();
  await page.getByTestId('cv-edit').fill(text.replace('Projects\n', 'Skills\nJava, SQL, Git\n\nProjects\n').replace('Date of Birth: 01/01/2005', ''));
  await page.getByTestId('cv-save').click();
  await expect(page.getByTestId('cv-passed')).not.toHaveText(before);
  await expect(page.getByTestId('cv-finding-sections')).toContainText('Standard sections present');
  await page.reload();
  await expect(page.getByTestId('cv-score')).toHaveText('2.5 / 5');
  await expect(page.getByTestId('cv-kw-summary')).toHaveText('Your resume names 3 of the 4 skills this job description asks for');

  await page.goto('/placement/resume');
  await expect(page.getByTestId('cv-item')).toHaveCount(1);
  await expect(page.getByTestId('cv-item')).toContainText('Resume for Java developer intern');
  await expect(page.getByTestId('cv-item')).toContainText('AI 2.5/5');
  await page.getByTestId('cv-item').click();
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('cv-delete').click();
  await expect(page).toHaveURL(/\/placement\/resume$/);
  await expect(page.getByTestId('cv-item')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('resume review: offline keeps the checklist and explains that the AI review needs internet', async ({ page }) => {
  await page.route('**/api/ai/resume', (r) => r.abort());
  await onboard(page);
  await page.goto('/placement/resume');
  await page.getByTestId('cv-text').fill(WEAK);
  await page.getByTestId('cv-start').click();
  await expect(page.getByTestId('cv-passed')).toBeVisible();
  await page.getByTestId('cv-review').click();
  await expect(page.getByTestId('cv-error')).toHaveText(/needs an internet connection\. The checklist above works offline/);
});
