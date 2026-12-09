import { describe, expect, it } from 'vitest';
import { DSA_JUDGE, JUDGE_LIMITS, buildJudgeHtml, buildJudgeSource, judgeCall, judgeReport, judgeUserLine, type JudgeMessage } from '../src/dsaJudge';
import { DSA_PROBLEMS } from '../src/placement';

/** Runs the worker script in this process with a stand-in for the worker's global object. */
function run(problemId: string, code: string, extra: Record<string, unknown> = {}): { messages: JudgeMessage[]; self: Record<string, unknown> } {
  const messages: JudgeMessage[] = [];
  // Assign onto the given object so its prototype chain (where real workers keep fetch) is kept.
  const self: Record<string, unknown> = Object.assign(extra, { postMessage: (m: JudgeMessage) => messages.push(m), performance: { now: () => 0 } });
  const source = buildJudgeSource(problemId, code)!;
  new Function('self', source)(self);
  return { messages, self };
}

/** Correct solutions written the way a student would, as source text. */
const SOLUTIONS: Record<string, string> = {
  'pair-sum': 'function pairSum(nums, target) { const seen = new Map(); for (let i = 0; i < nums.length; i++) { if (seen.has(target - nums[i])) return [i, seen.get(target - nums[i])]; seen.set(nums[i], i); } }',
  'first-unique': 'const firstUnique = (s) => { const c = {}; for (const ch of s) c[ch] = (c[ch] || 0) + 1; for (let i = 0; i < s.length; i++) if (c[s[i]] === 1) return i; return -1; };',
  'reverse-vowels': 'function reverseVowels(s) { const a = s.split(""); const v = "aeiouAEIOU"; let l = 0, r = a.length - 1; while (l < r) { if (!v.includes(a[l])) l++; else if (!v.includes(a[r])) r--; else { [a[l], a[r]] = [a[r], a[l]]; l++; r--; } } return a.join(""); }',
  'sorted-squares': 'function sortedSquares(nums) { const out = new Array(nums.length); let l = 0, r = nums.length - 1; for (let k = nums.length - 1; k >= 0; k--) { if (Math.abs(nums[l]) > Math.abs(nums[r])) out[k] = nums[l] * nums[l++]; else out[k] = nums[r] * nums[r--]; } return out; }',
  'max-window-sum': 'function maxWindowSum(nums, k) { let s = 0; for (let i = 0; i < k; i++) s += nums[i]; let best = s; for (let i = k; i < nums.length; i++) { s += nums[i] - nums[i - k]; best = Math.max(best, s); } return best; }',
  'longest-distinct': 'function longestDistinct(s) { const seen = new Set(); let l = 0, best = 0; for (let r = 0; r < s.length; r++) { while (seen.has(s[r])) seen.delete(s[l++]); seen.add(s[r]); best = Math.max(best, r - l + 1); } return best; }',
  'balanced-brackets': 'function isBalanced(s) { const st = []; const m = { ")": "(", "]": "[", "}": "{" }; for (const c of s) { if (m[c]) { if (st.pop() !== m[c]) return false; } else st.push(c); } return st.length === 0; }',
  'next-warmer': 'function daysUntilWarmer(t) { const out = t.map(() => 0); const st = []; t.forEach((x, i) => { while (st.length && t[st[st.length - 1]] < x) { const j = st.pop(); out[j] = i - j; } st.push(i); }); return out; }',
  'insert-position': 'function insertPosition(nums, target) { let lo = 0, hi = nums.length; while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (nums[mid] < target) lo = mid + 1; else hi = mid; } return lo; }',
  'rotated-min': 'function rotatedMin(nums) { let lo = 0, hi = nums.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (nums[mid] > nums[hi]) lo = mid + 1; else hi = mid; } return nums[lo]; }',
  'reverse-list': 'function reverseList(head) { let prev = null; while (head) { const next = head.next; head.next = prev; prev = head; head = next; } return prev; }',
  'list-cycle': 'function hasCycle(head) { let slow = head, fast = head; while (fast && fast.next) { slow = slow.next; fast = fast.next.next; if (slow === fast) return true; } return false; }',
  'tree-depth': 'function treeHeight(root) { return root ? 1 + Math.max(treeHeight(root.left), treeHeight(root.right)) : 0; }',
  'valid-bst': 'function isValidBst(root, lo = -Infinity, hi = Infinity) { return !root || (root.val > lo && root.val < hi && isValidBst(root.left, lo, root.val) && isValidBst(root.right, root.val, hi)); }',
  'count-islands': 'function countIslands(grid) { let n = 0; const go = (r, c) => { if (r < 0 || c < 0 || r >= grid.length || c >= grid[r].length || grid[r][c] !== 1) return; grid[r][c] = 0; go(r + 1, c); go(r - 1, c); go(r, c + 1); go(r, c - 1); }; for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[r].length; c++) if (grid[r][c] === 1) { n++; go(r, c); } return n; }',
  'course-order': 'function canFinish(n, pairs) { const adj = Array.from({ length: n }, () => []); for (const [a, b] of pairs) adj[b].push(a); const state = new Array(n).fill(0); const dfs = (x) => { if (state[x] === 1) return false; if (state[x] === 2) return true; state[x] = 1; for (const y of adj[x]) if (!dfs(y)) return false; state[x] = 2; return true; }; for (let i = 0; i < n; i++) if (!dfs(i)) return false; return true; }',
  'kth-largest': 'function kthLargest(nums, k) { return nums.slice().sort((a, b) => b - a)[k - 1]; }',
  'merge-k-lists': 'function mergeLists(lists) { const vals = []; for (let h of lists) for (; h; h = h.next) vals.push(h.val); vals.sort((a, b) => a - b); let head = null; for (let i = vals.length - 1; i >= 0; i--) head = { val: vals[i], next: head }; return head; }',
  'meeting-rooms': 'function minRooms(iv) { const ev = []; for (const [s, e] of iv) { ev.push([s, 1]); ev.push([e, -1]); } ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let cur = 0, best = 0; for (const [, d] of ev) { cur += d; best = Math.max(best, cur); } return best; }',
  'jump-reach': 'function canReach(nums) { let far = 0; for (let i = 0; i < nums.length; i++) { if (i > far) return false; far = Math.max(far, i + nums[i]); } return true; }',
  'climb-stairs': 'function climbStairs(n) { let a = 1, b = 1; for (let i = 2; i <= n; i++) { const c = a + b; a = b; b = c; } return b; }',
  'coin-change': 'function fewestCoins(coins, amount) { const dp = new Array(amount + 1).fill(Infinity); dp[0] = 0; for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a && dp[a - c] + 1 < dp[a]) dp[a] = dp[a - c] + 1; return dp[amount] === Infinity ? -1 : dp[amount]; }',
  subsets: 'function subsets(nums) { const out = [[]]; for (const x of nums) { const more = out.map((s) => [x, ...s]); out.push(...more); } return out.reverse(); }',
  'n-queens-count': 'function countQueens(n) { let count = 0; const cols = [], d1 = [], d2 = []; const go = (r) => { if (r === n) { count++; return; } for (let c = 0; c < n; c++) { if (cols[c] || d1[r - c + n] || d2[r + c]) continue; cols[c] = d1[r - c + n] = d2[r + c] = true; go(r + 1); cols[c] = d1[r - c + n] = d2[r + c] = false; } }; go(0); return count; }',
};

describe('DSA judge', () => {
  it('has tests for every practice problem, and every problem with tests exists', () => {
    expect(Object.keys(DSA_JUDGE).sort()).toEqual(DSA_PROBLEMS.map((p) => p.id).sort());
    for (const [id, spec] of Object.entries(DSA_JUDGE)) {
      expect(spec.cases.length, id).toBeGreaterThanOrEqual(5);
      expect(spec.starter, id).toContain(`function ${spec.fn}(${spec.params.join(', ')})`);
    }
  });

  it('passes a correct solution for every problem', () => {
    for (const id of Object.keys(DSA_JUDGE)) {
      const { messages } = run(id, SOLUTIONS[id]!);
      const report = judgeReport(id, messages);
      expect([id, report.status, report.passed, report.cases.filter((c) => !c.pass)]).toEqual([id, 'passed', DSA_JUDGE[id]!.cases.length, []]);
    }
  });

  it('fails a wrong answer and shows the call, what was expected and what came back', () => {
    const { messages } = run('insert-position', 'function insertPosition(nums, target) { return nums.indexOf(target); }');
    const r = judgeReport('insert-position', messages);
    expect([r.status, r.passed, r.total]).toEqual(['failed', 2, 7]);
    expect(r.cases[0]).toMatchObject({ pass: false, call: 'insertPosition([1, 4, 6, 9], 5)', expected: '2', got: '-1' });
    expect(r.cases[1]).toMatchObject({ pass: true });
  });

  it('accepts any correct pair, in any order, but not a wrong or repeated index', () => {
    const ok = judgeReport('pair-sum', run('pair-sum', 'function pairSum(nums, target) { for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === target) return [j, i]; }').messages);
    expect(ok.status).toBe('passed');
    const same = judgeReport('pair-sum', run('pair-sum', 'function pairSum(nums, target) { return [0, 0]; }').messages);
    expect(same.status).toBe('failed');
    expect(same.cases[1]).toMatchObject({ pass: false, expected: 'any correct answer', got: '[0, 0]' }); // [4, 4] with target 8
  });

  it('compares subsets without caring about order, but notices a missing one', () => {
    expect(judgeReport('subsets', run('subsets', SOLUTIONS.subsets!).messages).status).toBe('passed');
    const missing = judgeReport('subsets', run('subsets', 'function subsets(nums) { return nums.map((x) => [x]); }').messages);
    expect(missing.status).toBe('failed');
    expect(missing.cases.find((c) => c.call === 'subsets([])')).toMatchObject({ pass: false, expected: '[[]]', got: '[]' });
  });

  it('builds real linked lists (with cycles) and trees for the student', () => {
    const spec = DSA_JUDGE['list-cycle']!;
    expect(judgeCall(spec, [[1, 2, 3], 1])).toBe('hasCycle(list [1, 2, 3], tail linked back to index 1)');
    expect(judgeCall(DSA_JUDGE['tree-depth']!, [[1, 2, 3, 4]])).toBe('treeHeight(tree (level order) [1, 2, 3, 4])');
    const visited = judgeReport('list-cycle', run('list-cycle', 'function hasCycle(head) { const seen = new Set(); for (let n = head; n; n = n.next) { if (seen.has(n)) return true; seen.add(n); } return false; }').messages);
    expect(visited.status).toBe('passed');
    const loop = judgeReport('reverse-list', run('reverse-list', 'function reverseList(head) { if (head) head.next = head; return head; }').messages);
    expect(loop.cases.find((c) => !c.pass)?.got).toBe('the returned list never ends (it has a cycle)');
  });

  it('reports a missing function, a thrown error, a missing return and a promise', () => {
    expect(judgeReport('climb-stairs', run('climb-stairs', 'function stairs(n) { return 1; }').messages)).toMatchObject({ status: 'error', message: 'Define a function named climbStairs(n).' });
    expect(judgeReport('climb-stairs', run('climb-stairs', 'throw new Error("boom at load");').messages)).toMatchObject({ status: 'error', message: 'boom at load' });
    const thrown = judgeReport('climb-stairs', run('climb-stairs', 'function climbStairs(n) { return n.missing.value; }').messages);
    expect(thrown.status).toBe('failed');
    expect(thrown.cases[0]!.got).toMatch(/^an error: /);
    expect(judgeReport('climb-stairs', run('climb-stairs', 'function climbStairs(n) { n + 1; }').messages).cases[0]!.got).toBe('undefined (did the function return a value?)');
    expect(judgeReport('climb-stairs', run('climb-stairs', 'async function climbStairs(n) { return 5; }').messages).cases[0]!.got).toMatch(/promises are not supported/);
  });

  it('each test gets a fresh copy of the input, so changing it cannot affect the next test', () => {
    const r = judgeReport('sorted-squares', run('sorted-squares', 'function sortedSquares(nums) { for (let i = 0; i < nums.length; i++) nums[i] *= nums[i]; return nums.sort((a, b) => a - b); }').messages);
    expect(r.status).toBe('passed');
  });

  it('removes network, storage, timers and messaging before the code runs, and relays console.log', () => {
    const proto = { fetch: () => 1, importScripts: () => 1 };
    const self = Object.assign(Object.create(proto) as Record<string, unknown>, { indexedDB: {}, setTimeout: () => 1, XMLHttpRequest: function () {}, WebSocket: function () {} });
    const { messages, self: after } = run('climb-stairs', 'console.log("n is", { a: 1 }); function climbStairs(n) { return [typeof self.fetch, typeof self.indexedDB, typeof self.setTimeout, typeof self.postMessage, typeof self.importScripts, typeof self.XMLHttpRequest, typeof self.WebSocket].join(","); }', self);
    expect(after.fetch).toBeUndefined();
    expect(proto.fetch).toBeUndefined();
    const r = judgeReport('climb-stairs', messages);
    expect(r.logs).toEqual(['n is {"a":1}']);
    expect(r.cases[0]!.got).toBe('"undefined, undefined, undefined, undefined, undefined, undefined, undefined"');
    // Even after the lock-down the harness can still report, through the reference it kept.
    expect(messages.at(-1)).toEqual({ t: 'done' });
  });

  it('a student cannot forge results by claiming cases that were never run', () => {
    const forged: JudgeMessage[] = [{ t: 'case', i: 0, out: '5' }, { t: 'case', i: 0, out: '999' }, { t: 'case', i: 99, out: '1' }, { t: 'done' }];
    const r = judgeReport('climb-stairs', forged);
    expect([r.status, r.passed, r.cases.length]).toEqual(['timeout', 1, 1]);
  });

  it('a run that stops early is a time-out with the tests that did finish', () => {
    const { messages } = run('climb-stairs', SOLUTIONS['climb-stairs']!);
    const cut = messages.filter((m) => m.t === 'case').slice(0, 3);
    const r = judgeReport('climb-stairs', [...cut, { t: 'timeout' }]);
    expect(r).toMatchObject({ status: 'timeout', passed: 3, total: 7 });
    expect(r.message).toBe('Stopped after 4 seconds on test 4 of 7. Look for a loop that never ends, or a solution that is too slow.');
    expect(judgeReport('climb-stairs', [{ t: 'unsupported' }]).status).toBe('unsupported');
  });

  it('maps a syntax error line back to the student code, and embeds safely in a page', () => {
    const code = 'function climbStairs(n) {\n  return n +;\n}';
    const source = buildJudgeSource('climb-stairs', code)!;
    const workerLine = source.split('\n').findIndex((l) => l.includes('return n +;')) + 1;
    expect(judgeUserLine('climb-stairs', workerLine)).toBe(2);
    expect(judgeReport('climb-stairs', [{ t: 'fatal', error: 'Unexpected token ;', line: workerLine }, { t: 'done' }]).message).toBe('Unexpected token ; (line 2 of your code)');
    expect(() => new Function('self', source)).toThrow(SyntaxError);
    const html = buildJudgeHtml(buildJudgeSource('climb-stairs', 'const s = "</script><script>alert(1)</script>"; function climbStairs(n) { return 1; }')!);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain("default-src 'none'");
    expect(buildJudgeSource('no-such-problem', '')).toBeNull();
    expect(JUDGE_LIMITS.timeoutMs).toBe(4000);
  });
});
