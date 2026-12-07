import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The networks lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('networks lab: subnetting one address, equal subnets and VLSM', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-ip').click();
  await expect(page).toHaveURL(/\/lab\/subnet$/);

  await expect(page.getByTestId('sub-network')).toHaveText('Network 192.168.10.64/26');
  await expect(page.getByTestId('sub-mask')).toHaveText('255.255.255.192');
  await expect(page.getByTestId('sub-broadcast')).toHaveText('192.168.10.127');
  await expect(page.getByTestId('sub-first')).toHaveText('192.168.10.65');
  await expect(page.getByTestId('sub-last')).toHaveText('192.168.10.126');
  await expect(page.getByTestId('sub-usable')).toHaveText('62 of 64');
  await expect(page.getByTestId('sub-role')).toContainText('192.168.10.70 is a host address in this subnet. Private');
  await expect(page.getByTestId('sub-step').nth(1)).toContainText('70 = 01000110, mask 192 = 11000000, AND gives 01000000 = 64');
  await expect(page.getByTestId('sub-binary')).toHaveText('11000000.10101000.00001010.01000110');
  await both(page, '/lab/subnet', findings);

  // A mask instead of a prefix; a mistake keeps the last valid answer.
  await page.getByTestId('sub-address').fill('172.16.45.14 255.255.240.0');
  await expect(page.getByTestId('sub-network')).toHaveText('Network 172.16.32.0/20');
  await expect(page.getByTestId('sub-usable')).toHaveText('4,094 of 4,096');
  await page.getByTestId('sub-address').fill('172.16.45.300/20');
  await expect(page.getByText(/four numbers from 0 to 255/)).toBeVisible();
  await expect(page.getByTestId('sub-network')).toHaveText('Network 172.16.32.0/20');

  // Equal subnets.
  await page.getByTestId('sub-address').fill('192.168.1.0/24');
  await page.getByTestId('sub-mode-equal').click();
  await expect(page.getByTestId('sub-equal-summary')).toHaveText('4 subnets of /26 from 192.168.1.0/24');
  await expect(page.getByTestId('sub-row')).toHaveCount(4);
  await expect(page.getByTestId('sub-row').nth(1)).toContainText('Subnet 2: 192.168.1.64/26');
  await expect(page.getByTestId('sub-row').nth(1)).toContainText('Hosts 192.168.1.65 to 192.168.1.126 · broadcast 192.168.1.127');
  await page.getByTestId('sub-count').fill('5');
  await expect(page.getByTestId('sub-equal-summary')).toHaveText('8 subnets of /27 from 192.168.1.0/24');
  await expect(page.getByTestId('sub-step').first()).toContainText('2^3 = 8 ≥ 5 (2^2 = 4 is too few)');
  await page.getByTestId('sub-count').fill('200');
  await expect(page.getByText(/That leaves no usable hosts/)).toBeVisible();

  // VLSM.
  await page.getByTestId('sub-mode-vlsm').click();
  await expect(page.getByTestId('sub-vlsm-summary')).toHaveText('4 subnets inside 192.168.1.0/24');
  await expect(page.getByTestId('sub-row').first()).toContainText('Hostel: 192.168.1.0/25');
  await expect(page.getByTestId('sub-row').first()).toContainText('126 usable · 100 needed, 26 spare');
  await expect(page.getByTestId('sub-row').last()).toContainText('Office: 192.168.1.224/28');
  await expect(page.getByTestId('sub-step').last()).toHaveText('16 addresses are left over, starting at 192.168.1.240.');
  await both(page, '/lab/subnet vlsm', findings);
  await page.getByTestId('sub-needs').fill('200, 60');
  await expect(page.getByText(/Subnet 2 needs 60 hosts \(a block of 64\), but only 0/)).toBeVisible();
  expect(findings).toEqual([]);
});

test('networks lab: CRC long division and Hamming codes', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-error').click();
  await expect(page).toHaveURL(/\/lab\/errors$/);

  // Tanenbaum: 1101011011 with x^4 + x + 1 → CRC 1110.
  await expect(page.getByTestId('crc-gen-bits')).toContainText('Generator bits: 10011 (degree 4');
  await expect(page.getByTestId('crc-remainder')).toHaveText('CRC (remainder): 1110');
  await expect(page.getByTestId('crc-codeword')).toHaveText('Transmitted frame: 11010110111110');
  await expect(page.getByTestId('crc-division')).toContainText('10011 ) 11010110110000');
  await expect(page.getByTestId('crc-division')).toContainText('1110   remainder');
  await both(page, '/lab/errors crc', findings);
  await page.getByTestId('crc-data').fill('1001');
  await page.getByTestId('crc-gen').fill('1011');
  await expect(page.getByTestId('crc-codeword')).toHaveText('Transmitted frame: 1001110');
  await page.getByTestId('crc-gen').fill('x^3 + y');
  await expect(page.getByText('"y" is not a term like x^3, x or 1.')).toBeVisible();
  await page.getByTestId('crc-gen').fill('10011');

  // Receiver: the right frame is accepted, a flipped bit is rejected.
  await page.getByTestId('err-mode-crc-check').click();
  await expect(page.getByTestId('crc-verdict-title')).toHaveText('No error detected');
  await page.getByTestId('crc-received').fill('11010110101110');
  await expect(page.getByTestId('crc-verdict-title')).toHaveText('Error detected');
  await expect(page.getByTestId('crc-verdict')).toContainText('not zero, so the frame has an error');

  // Hamming: encode 1011 → 0110011.
  await page.getByTestId('err-mode-ham-send').click();
  await expect(page.getByTestId('ham-codeword')).toHaveText('Codeword: 0110011');
  await expect(page.getByTestId('ham-step').nth(2)).toHaveText('P1 checks positions 1, 3, 5, 7. The data bits there are 1, 0, 1 (2 ones), so P1 = 0 to make the count even.');
  await page.getByRole('tab', { name: 'Odd parity' }).click();
  await expect(page.getByTestId('ham-codeword')).toHaveText('Codeword: 1011011');
  await page.getByRole('tab', { name: 'Even parity' }).click();
  await page.getByRole('tab', { name: 'Position 1 on the right' }).click();
  await page.getByTestId('ham-data').fill('1001');
  await expect(page.getByTestId('ham-codeword')).toHaveText('Codeword: 1001100');
  await page.getByRole('tab', { name: 'Position 1 on the left' }).click();
  await both(page, '/lab/errors hamming', findings);

  // Find and fix a flipped bit.
  await page.getByTestId('err-mode-ham-check').click();
  await expect(page.getByTestId('ham-result')).toHaveText('Error in position 5');
  await expect(page.getByTestId('ham-corrected')).toHaveText('Corrected codeword: 0110011 · data: 1011');
  await expect(page.getByTestId('ham-step').last()).toContainText('101 = 5, so the bit in position 5 is wrong');
  await page.getByTestId('ham-received').fill('0110011');
  await expect(page.getByTestId('ham-result')).toHaveText('No error detected');
  await page.getByTestId('ham-received').fill('01');
  await expect(page.getByText('A Hamming codeword has at least 3 bits.')).toBeVisible();
  expect(findings).toEqual([]);
});
