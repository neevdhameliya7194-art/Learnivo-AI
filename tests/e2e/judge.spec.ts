import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The code check runs entirely in the browser: block the API to prove nothing is sent.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

const settle = (page: Page) => page.waitForTimeout(900);

test('DSA code check: wrong, broken, endless and correct JavaScript, the reward once, and no network', async ({ page }) => {
  test.setTimeout(120_000);
  const findings: Finding[] = [];
  const requests: string[] = [];
  await onboard(page);
  await settle(page);
  await page.goto('/placement/dsa');
  await page.getByText('Search or insert position').click();
  await expect(page.getByTestId('judge-code')).toHaveValue('function insertPosition(nums, target) {\n  // return an index\n}');
  page.on('request', (r) => {
    if (!r.url().startsWith('blob:')) requests.push(r.url());
  });

  // The empty starting function returns nothing.
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('0 of 7 tests passed');
  await expect(page.getByTestId('judge-fail')).toContainText('insertPosition([1, 4, 6, 9], 5)');
  await expect(page.getByTestId('judge-fail')).toContainText('Expected: 2');
  await expect(page.getByTestId('judge-fail')).toContainText('undefined (did the function return a value?)');

  // A plausible but wrong answer, with console.log.
  await page.getByTestId('judge-code').fill('function insertPosition(nums, target) {\n  console.log("looking for", target);\n  return nums.indexOf(target);\n}');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('2 of 7 tests passed');
  await expect(page.getByTestId('judge-fail')).toContainText('Your function returned: -1');
  await expect(page.getByTestId('judge-logs')).toContainText('looking for 5');
  await audit(page, '/placement/dsa/[id] (failed tests)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/dsa/[id] (failed tests)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // A syntax error is reported with the line of the student's own code.
  await page.getByTestId('judge-code').fill('function insertPosition(nums, target) {\n  return nums.length +;\n}');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('The code did not run');
  await expect(page.getByTestId('judge-message')).toContainText('(line 2 of your code)');

  // The wrong function name.
  await page.getByTestId('judge-code').fill('function search(nums, target) { return 0; }');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-message')).toHaveText('Define a function named insertPosition(nums, target).');

  // A loop that never ends is stopped, and the page stays usable.
  await page.getByTestId('judge-code').fill('function insertPosition(nums, target) {\n  while (true) {}\n}');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('Stopped: took too long', { timeout: 10_000 });
  await expect(page.getByTestId('judge-message')).toContainText('Stopped after 4 seconds on test 1 of 7');

  // Code that tries to reach the network or storage finds nothing to use.
  await page.getByTestId('judge-code').fill('function insertPosition(nums, target) {\n  return [typeof fetch, typeof indexedDB, typeof XMLHttpRequest, typeof importScripts, typeof setTimeout, typeof self.postMessage].join(" ");\n}');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-fail')).toContainText('"undefined undefined undefined undefined undefined undefined"');

  // A correct solution passes, counts as solved and earns the verified reward once.
  const good = 'function insertPosition(nums, target) {\n  let lo = 0, hi = nums.length;\n  while (lo < hi) {\n    const mid = (lo + hi) >> 1;\n    if (nums[mid] < target) lo = mid + 1; else hi = mid;\n  }\n  return lo;\n}';
  await page.getByTestId('judge-code').fill(good);
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('All 7 tests passed');
  await expect(page.getByText('+30 XP', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Solved · tests passed')).toBeVisible();
  await expect(page.getByTestId('dsa-reopen')).toBeVisible();
  await audit(page, '/placement/dsa/[id] (passed)', 'light', findings);
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('All 7 tests passed');
  expect(requests, 'running code must not make any request').toEqual([]);

  // The draft and the result survive a reload; XP was given once.
  await settle(page);
  await page.reload();
  await expect(page.getByTestId('judge-code')).toHaveValue(good);
  await expect(page.getByText('Solved · tests passed')).toBeVisible();
  const xp = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('learnivo');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('records').objectStore('records').getAll();
          all.onsuccess = () => resolve((all.result as { collection: string; data?: { kind?: string }; kind?: string }[]).filter((r) => r.collection === 'xp' && JSON.stringify(r).includes('coding_challenge')).length);
          all.onerror = () => reject(all.error);
        };
      }),
  );
  expect(xp, 'one verified-challenge XP event').toBe(1);

  // A linked-list problem gets real nodes.
  await page.goto('/placement/dsa');
  await page.getByText('Reverse a linked list').click();
  await expect(page.getByTestId('judge-note')).toHaveText('A list node is an object { val, next }; the end of the list is null.');
  await page.getByTestId('judge-code').fill('function reverseList(head) {\n  let prev = null;\n  while (head) { const next = head.next; head.next = prev; prev = head; head = next; }\n  return prev;\n}');
  await page.getByTestId('judge-run').click();
  await expect(page.getByTestId('judge-status')).toHaveText('All 5 tests passed');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
