import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/**
 * One-step email sign-in (2026-12-10): type your email, get a 6-digit code, type it, signed in.
 * The Supabase calls are intercepted, so no email is sent and no account is created.
 */
const cloud = fs.existsSync('mobile/.env') && /^EXPO_PUBLIC_SUPABASE_URL=\S+/m.test(fs.readFileSync('mobile/.env', 'utf8'));

test('email sign-in: one step with a code, no separate sign-up', async ({ page }) => {
  test.skip(!cloud, 'needs a build with Supabase configured');
  const findings: Finding[] = [];
  const sent: string[] = [];
  const now = Math.floor(Date.now() / 1000);
  const user = { id: '00000000-0000-4000-8000-0000000000e2', aud: 'authenticated', role: 'authenticated', email: 'asha@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() };
  await page.route('**/auth/v1/otp*', async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? '{}').email);
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.route('**/auth/v1/verify*', async (route) => {
    const body = JSON.parse(route.request().postData() ?? '{}');
    if (body.token !== '123456') return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }) });
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'e2e-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'e2e-refresh', user }) });
  });
  await page.route('**/auth/v1/user*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) }));
  await page.route('**/rest/v1/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));

  await onboard(page);
  await page.goto('/account');
  await expect(page.getByText('Or with your email')).toBeVisible();
  await expect(page.getByText('Create account')).toHaveCount(0);
  await expect(page.getByTestId('password')).toHaveCount(0);
  await audit(page, '/account (signed out)', 'light', findings);

  await page.getByTestId('email').fill('asha@example.test');
  await page.getByTestId('email-send-code').click();
  await expect(page.getByText('We sent a 6-digit code to')).toBeVisible();
  expect(sent).toEqual(['asha@example.test']);
  await audit(page, '/account (code step)', 'light', findings);

  await page.getByTestId('email-code').fill('999999');
  await expect(page.getByText('That code is wrong or has expired')).toBeVisible();
  await page.getByTestId('email-code').fill('123456');
  await expect(page.getByText('Signed in', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('asha@example.test')).toBeVisible();
  // No "add this device's work?" sheet: it is added automatically by default.
  await expect(page.getByText('Add this device’s work to your account?')).toHaveCount(0);
  await expect(page.getByText('Ask before adding this device’s work')).toBeVisible();
  expect(findings).toEqual([]);
});
