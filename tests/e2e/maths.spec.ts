import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Formulas are typeset on the device: block the API to prove nothing is fetched.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

const NOTE = String.raw`# Formula sheet

The roots of $ax^2 + bx + c = 0$ are

$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$

$$\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$$

$$A = \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}, \quad \det A = \left| \begin{matrix} 1 & 2 \\ 3 & 4 \end{matrix} \right| = -2$$

- **Ohm's law**: $V = IR$ — voltage across a resistor
- **Average**: $\bar{x} = \frac{1}{n}\sum_{i} x_i$ — the mean of $n$ readings

$$f(x) = \begin{cases} x^2 & \text{if } x \ge 0 \\ -x & \text{otherwise} \end{cases}$$

$$\weird{q} + 1$$
`;

test('maths: notes show typeset formulas that screen readers can read', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/note/new');
  await page.getByTestId('note-title').fill('Formula sheet');
  await page.getByTestId('note-body').fill(NOTE);
  await page.getByTestId('save-note').click();
  await expect(page.getByRole('heading', { name: 'Formula sheet' }).first()).toBeVisible();

  // Display formulas are images with a spoken description, not raw LaTeX.
  await expect(
    page.getByRole('img', {
      name: 'x equals the fraction minus b plus or minus the square root of b squared minus 4 a c, end root, over 2 a, end fraction',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('img', {
      name: /^the sum from i equals 1 to n, of i equals/,
    }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('img', {
        name: /2 by 2 matrix: row 1: 1, 2; row 2: 3, 4; end matrix/,
      })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('img', {
      name: /^f open bracket x close bracket equals cases:/,
    }),
  ).toBeVisible();
  // A tall formula inside a bullet is typeset too; short ones stay as text in the sentence.
  await expect(page.getByRole('img', { name: /^x bar equals 1 over n/ })).toBeVisible();
  await expect(page.getByText('ax² + bx + c = 0')).toBeVisible();
  // Unknown commands stay visible rather than vanishing.
  await expect(page.getByText('\\weird')).toBeVisible();
  await expect(page.getByText('\\frac')).toHaveCount(0);

  // The fraction really is stacked: numerator above denominator.
  const quad = page.getByRole('img', { name: /^x equals the fraction/ });
  const num = await quad.getByText('b', { exact: true }).first().boundingBox();
  const den = await quad.getByText('2', { exact: true }).last().boundingBox();
  expect(num && den && den.y > num.y + 8).toBe(true);

  await audit(page, '/note (maths)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/note (maths)', 'dark', findings);
  expect(findings).toEqual([]);
});
