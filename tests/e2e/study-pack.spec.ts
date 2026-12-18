import { expect, test } from '@playwright/test';
import { auditBoth, onboard, type Finding } from './helpers';

// Chapter study packs (ADR-280): Study tab tiles → notes, formulas, flip-card flashcards, mind map and traps,
// and the print page the PDFs are made from. The pack is served from this fixture, not the built files.
const PACK = {
  overview: 'Gases as many tiny molecules in random motion; temperature measures their kinetic energy.',
  sections: [
    {
      title: 'Ideal gas',
      points: ['$PV = nRT$ for an ideal gas.', 'Molecules have negligible size.'],
      // Boyle's law: drawn by the app from the equation itself.
      diagram: { kind: 'plot', title: 'Boyle isotherm', caption: 'P falls as 1/V at fixed T.', xLabel: 'V', yLabel: 'P', xMin: 1, xMax: 10, curves: [{ label: 'P', expr: '10/x' }], marks: [] },
    },
    { title: 'Bad diagram', points: ['Dropped picture.'], diagram: { kind: 'plot', title: 'Code', xMin: 0, xMax: 1, curves: [{ label: 'x', expr: 'alert(1)' }] } },
    {
      title: 'Speeds',
      points: ['$v_{rms} = \\sqrt{3RT/M}$'],
      figure: { src: '/study/img/test/ktg-1.png', w: 400, h: 300, alt: 'Molecules moving in a box.', caption: 'Gas molecules in random motion.', author: 'Test Author', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: 'https://commons.wikimedia.org/wiki/File:Test.png' },
    },
  ],
  formulas: [{ name: 'Ideal gas law', tex: 'PV = nRT', note: '$R = 8.314$ J/mol K' }],
  flashcards: [
    { front: 'Does $v_{rms}$ depend on pressure?', back: 'No, only on temperature and molar mass.' },
    { front: 'Average KE of a molecule?', back: '$\\frac{3}{2}kT$' },
  ],
  traps: ['Using grams instead of kg for $M$.'],
  tips: ['Ratios of the three speeds are asked often.'],
  mindmap: [
    { id: 'n0', label: 'KTG', parentId: null },
    { id: 'n1', label: 'Ideal gas', parentId: 'n0' },
    { id: 'n2', label: 'PV = nRT', parentId: 'n1' },
    { id: 'n3', label: 'Molecular speeds', note: 'rms, average, most probable', parentId: 'n0' },
  ],
};

test('chapter study pack: tiles, notes, formulas, flashcards, mind map, traps and print page', async ({ page }) => {
  const findings: Finding[] = [];
  await page.route('**/study/jee-main/p-ktg.json', (r) => r.fulfill({ json: PACK }));
  // A 1×1 PNG stands in for the Commons picture.
  await page.route('**/study/img/test/ktg-1.png', (r) => r.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
  await onboard(page);
  await page.goto('/pyq/jee-main/p-ktg');
  await page.getByRole('tab', { name: 'Study' }).click();
  await expect(page.getByTestId('pyq-study-pack')).toBeVisible();
  await expect(page.getByTestId('pyq-pack-notes')).toContainText('4 key points');
  await expect(page.getByTestId('pyq-pack-cards')).toContainText('2 cards');
  await auditBoth(page, '/pyq/[exam]/[chapter] study pack', findings);

  await page.getByTestId('pyq-pack-notes').click();
  await expect(page.getByTestId('study-hero')).toContainText('random motion');
  await expect(page.getByTestId('study-notes')).toContainText('Molecules have negligible size');
  // Only the checked diagram is drawn; the one with code in its equation is left out.
  await expect(page.getByTestId('study-diagram')).toHaveCount(1);
  await expect(page.getByTestId('study-diagram')).toContainText('Boyle isotherm');
  // The Commons picture shows with its credit.
  await expect(page.getByTestId('study-figure')).toContainText('Image: Test Author · CC BY-SA 4.0 · Wikimedia Commons');
  await auditBoth(page, '/pyq/study notes', findings);

  await page.getByRole('tab', { name: /Formula/ }).click();
  await expect(page.getByTestId('study-formulas')).toContainText('Ideal gas law');

  await page.getByRole('tab', { name: /Cards/ }).click();
  await expect(page.getByTestId('study-card-count')).toHaveText('1 / 2');
  await page.getByTestId('study-card').click();
  await expect(page.getByTestId('study-card')).toHaveAccessibleName(/Answer: No, only on temperature/);
  await page.getByTestId('study-card-known').click();
  await expect(page.getByTestId('study-card-count')).toHaveText('2 / 2');
  await page.getByTestId('study-card').click();
  await page.getByTestId('study-card-learning').click();
  await expect(page.getByTestId('study-card-summary')).toBeVisible();
  await expect(page.getByTestId('study-card-again')).toContainText('Review 1 again');
  await page.getByTestId('study-card-save').click();
  await expect(page.getByTestId('study-card-save')).toContainText('Saved to your decks');
  await auditBoth(page, '/pyq/study cards', findings);

  await page.getByRole('tab', { name: /Map/ }).click();
  await expect(page.getByTestId('study-map')).toContainText('Molecular speeds');
  await expect(page.getByTestId('study-map')).toContainText('rms, average, most probable');
  await auditBoth(page, '/pyq/study map', findings);
  await page.getByTestId('study-map-open').click();
  await expect(page).toHaveURL(/\/mindmap\//);
  await page.goBack();

  await page.getByRole('tab', { name: /Traps/ }).click();
  await expect(page.getByTestId('study-traps')).toContainText('grams instead of kg');

  await expect(page.getByTestId('study-pdf-notes')).toBeVisible();
  await page.goto('/study-print?chapter=p-ktg&exam=jee-main&kind=notes');
  await expect(page.getByTestId('study-print-notes')).toContainText('Molecules have negligible size');
  await expect(page.getByTestId('study-figure')).toContainText('https://commons.wikimedia.org/wiki/File:Test.png');
  await expect(page.getByTestId('study-diagram')).toHaveCount(1);
  await page.goto('/study-print?chapter=p-ktg&exam=jee-main&kind=cards');
  await expect(page.getByTestId('study-print-cards')).toContainText('Average KE of a molecule?');
  await page.goto('/study-print?chapter=p-ktg&exam=jee-main&kind=map');
  await expect(page.getByTestId('study-print-map')).toContainText('Molecular speeds');

  expect(findings, JSON.stringify(findings, null, 1)).toEqual([]);
});
