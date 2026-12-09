/**
 * Test cases for the DSA practice problems, and the script that runs a student's JavaScript
 * solution against them ON THE STUDENT'S OWN DEVICE, inside a locked-down worker (no network, no
 * storage, no timers, stopped after a few seconds). Nothing is ever run on Learnivo's servers.
 *
 * The expected answers come from the reference solutions below, which are trusted code that ships
 * with the app. The student's code never sees them: only the inputs go into the worker, and the
 * comparison happens outside it.
 */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** How an argument or the result crosses into the student's function. */
export type JudgeShape = 'plain' | 'list' | 'lists' | 'cyclicList' | 'tree';

export interface JudgeSpec {
  /** Name of the function the student must define. */
  fn: string;
  params: string[];
  /** One entry per parameter; 'plain' when omitted. A cyclicList uses two JSON values: values and the index the tail points back to (−1 for none). */
  shapes?: JudgeShape[];
  /** Shape of the return value; 'plain' when omitted. */
  returns?: JudgeShape;
  /** Shown above the editor when the input is not a plain value. */
  note?: string;
  starter: string;
  cases: Json[][];
  reference: (...args: never[]) => Json;
  /** For problems with more than one right answer. */
  check?: (args: Json[], out: Json) => boolean;
  /** Compare ignoring the order of the outer array and of each inner array. */
  unordered?: boolean;
}

const LIST_NOTE = 'A list node is an object { val, next }; the end of the list is null.';
const TREE_NOTE = 'A tree node is an object { val, left, right }; a missing child is null.';

// ---------- Reference solutions (work on plain arrays; the worker converts shapes) ----------

function treeFrom(level: (number | null)[]): { val: number; left: unknown; right: unknown } | null {
  if (!level.length || level[0] === null) return null;
  type N = { val: number; left: N | null; right: N | null };
  const root: N = { val: level[0]!, left: null, right: null };
  const queue: N[] = [root];
  let i = 1;
  while (queue.length && i < level.length) {
    const node = queue.shift()!;
    const l = level[i++];
    if (l !== null && l !== undefined) queue.push((node.left = { val: l, left: null, right: null }));
    const r = level[i++];
    if (r !== null && r !== undefined) queue.push((node.right = { val: r, left: null, right: null }));
  }
  return root;
}
type TreeNode = { val: number; left: TreeNode | null; right: TreeNode | null };
const height = (n: TreeNode | null): number => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0);
const bst = (n: TreeNode | null, lo: number, hi: number): boolean => !n || (n.val > lo && n.val < hi && bst(n.left, lo, n.val) && bst(n.right, n.val, hi));

function queens(n: number): number {
  let count = 0;
  const cols = new Set<number>();
  const d1 = new Set<number>();
  const d2 = new Set<number>();
  const place = (r: number) => {
    if (r === n) return void count++;
    for (let c = 0; c < n; c++) {
      if (cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
      cols.add(c), d1.add(r - c), d2.add(r + c);
      place(r + 1);
      cols.delete(c), d1.delete(r - c), d2.delete(r + c);
    }
  };
  place(0);
  return count;
}

const S = (s: JudgeSpec) => s;
const ref = <A extends unknown[]>(f: (...a: A) => Json) => f as unknown as (...args: never[]) => Json;

export const DSA_JUDGE: Record<string, JudgeSpec> = {
  'pair-sum': S({
    fn: 'pairSum',
    params: ['nums', 'target'],
    starter: 'function pairSum(nums, target) {\n  // return [i, j]\n}',
    cases: [[[3, 8, 11, 5], 13], [[4, 4], 8], [[-3, 7, 1, 10], 7], [[1, 2, 3, 4, 5, 6, 7, 8, 9, 20], 29], [[0, 5, -5, 9], 0], [[2, 9], 11]],
    reference: ref((nums: number[], target: number) => {
      const seen = new Map<number, number>();
      for (let i = 0; i < nums.length; i++) {
        const j = seen.get(target - nums[i]!);
        if (j !== undefined) return [j, i];
        seen.set(nums[i]!, i);
      }
      return [];
    }),
    check: (args, out) => {
      const [nums, target] = args as [number[], number];
      if (!Array.isArray(out) || out.length !== 2) return false;
      const [i, j] = out as number[];
      return Number.isInteger(i) && Number.isInteger(j) && i !== j && i! >= 0 && j! >= 0 && i! < nums.length && j! < nums.length && nums[i!]! + nums[j!]! === target;
    },
  }),
  'first-unique': S({
    fn: 'firstUnique',
    params: ['s'],
    starter: 'function firstUnique(s) {\n  // return an index, or -1\n}',
    cases: [['engineering'], ['aabb'], [''], ['z'], ['abcabcd'], ['xxyyzzq'], ['level']],
    reference: ref((s: string) => {
      const count = new Map<string, number>();
      for (const ch of s) count.set(ch, (count.get(ch) ?? 0) + 1);
      for (let i = 0; i < s.length; i++) if (count.get(s[i]!) === 1) return i;
      return -1;
    }),
  }),
  'reverse-vowels': S({
    fn: 'reverseVowels',
    params: ['s'],
    starter: 'function reverseVowels(s) {\n  // return the new string\n}',
    cases: [['compiler'], ['rhythm'], ['a'], ['AeIoU'], ['Operating System'], [''], ['queue']],
    reference: ref((s: string) => {
      const a = [...s];
      const v = (c: string) => 'aeiouAEIOU'.includes(c);
      let l = 0;
      let r = a.length - 1;
      while (l < r) {
        if (!v(a[l]!)) l++;
        else if (!v(a[r]!)) r--;
        else [a[l], a[r]] = [a[r]!, a[l]!], l++, r--;
      }
      return a.join('');
    }),
  }),
  'sorted-squares': S({
    fn: 'sortedSquares',
    params: ['nums'],
    starter: 'function sortedSquares(nums) {\n  // return a new sorted array\n}',
    cases: [[[-5, -2, 0, 3, 4]], [[]], [[-3, -2, -1]], [[1, 2, 3]], [[0]], [[-7, -3, 2, 3, 11]], [[-1, 1]]],
    reference: ref((nums: number[]) => nums.map((x) => x * x).sort((a, b) => a - b)),
  }),
  'max-window-sum': S({
    fn: 'maxWindowSum',
    params: ['nums', 'k'],
    starter: 'function maxWindowSum(nums, k) {\n  // return the largest sum of k consecutive elements\n}',
    cases: [[[2, 1, 5, 1, 3, 2], 3], [[4], 1], [[-2, -5, -1, -8], 2], [[1, 2, 3, 4, 5], 5], [[5, -10, 6, 7], 2], [[0, 0, 0], 2]],
    reference: ref((nums: number[], k: number) => {
      let sum = 0;
      for (let i = 0; i < k; i++) sum += nums[i]!;
      let best = sum;
      for (let i = k; i < nums.length; i++) best = Math.max(best, (sum += nums[i]! - nums[i - k]!));
      return best;
    }),
  }),
  'longest-distinct': S({
    fn: 'longestDistinct',
    params: ['s'],
    starter: 'function longestDistinct(s) {\n  // return a length\n}',
    cases: [['abcabcbb'], ['pwwkew'], [''], ['bbbb'], ['abcdef'], ['abba'], ['dvdf'], ['a b c a']],
    reference: ref((s: string) => {
      const last = new Map<string, number>();
      let best = 0;
      let left = 0;
      for (let i = 0; i < s.length; i++) {
        const p = last.get(s[i]!);
        if (p !== undefined && p >= left) left = p + 1;
        last.set(s[i]!, i);
        best = Math.max(best, i - left + 1);
      }
      return best;
    }),
  }),
  'balanced-brackets': S({
    fn: 'isBalanced',
    params: ['s'],
    starter: 'function isBalanced(s) {\n  // return true or false\n}',
    cases: [['{[()]}'], ['([)]'], [''], ['('], [')('], ['()[]{}'], ['((()))]'], ['[{}]('], ['}']],
    reference: ref((s: string) => {
      const pair: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
      const stack: string[] = [];
      for (const ch of s) {
        if (ch in pair) {
          if (stack.pop() !== pair[ch]) return false;
        } else stack.push(ch);
      }
      return stack.length === 0;
    }),
  }),
  'next-warmer': S({
    fn: 'daysUntilWarmer',
    params: ['temps'],
    starter: 'function daysUntilWarmer(temps) {\n  // return an array of waits\n}',
    cases: [[[30, 32, 31, 29, 35]], [[]], [[40, 39, 38]], [[20, 21, 22, 23]], [[25, 25, 25, 26]], [[31]], [[30, 28, 27, 29, 31, 26]]],
    reference: ref((t: number[]) => {
      const out = t.map(() => 0);
      const stack: number[] = [];
      for (let i = 0; i < t.length; i++) {
        while (stack.length && t[stack[stack.length - 1]!]! < t[i]!) {
          const j = stack.pop()!;
          out[j] = i - j;
        }
        stack.push(i);
      }
      return out;
    }),
  }),
  'insert-position': S({
    fn: 'insertPosition',
    params: ['nums', 'target'],
    starter: 'function insertPosition(nums, target) {\n  // return an index\n}',
    cases: [[[1, 4, 6, 9], 5], [[1, 4, 6, 9], 6], [[1, 4, 6, 9], 0], [[1, 4, 6, 9], 10], [[], 3], [[7], 7], [[2, 3], 1]],
    reference: ref((nums: number[], target: number) => {
      let lo = 0;
      let hi = nums.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (nums[mid]! < target) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }),
  }),
  'rotated-min': S({
    fn: 'rotatedMin',
    params: ['nums'],
    starter: 'function rotatedMin(nums) {\n  // return the smallest value\n}',
    cases: [[[5, 6, 7, 1, 2, 3, 4]], [[1, 2, 3]], [[2, 1]], [[9]], [[3, 4, 5, 6, 7, 8, 2]], [[10, -3, 0, 4]]],
    reference: ref((nums: number[]) => Math.min(...nums)),
  }),
  'reverse-list': S({
    fn: 'reverseList',
    params: ['head'],
    shapes: ['list'],
    returns: 'list',
    note: LIST_NOTE,
    starter: 'function reverseList(head) {\n  // return the new head\n}',
    cases: [[[1, 2, 3]], [[]], [[7]], [[1, 2]], [[5, 4, 3, 2, 1, 0]]],
    reference: ref((values: number[]) => [...values].reverse()),
  }),
  'list-cycle': S({
    fn: 'hasCycle',
    params: ['head'],
    shapes: ['cyclicList'],
    note: LIST_NOTE,
    starter: 'function hasCycle(head) {\n  // return true or false\n}',
    cases: [[[1, 2, 3], 1], [[1, 2, 3], -1], [[], -1], [[1], 0], [[1], -1], [[1, 2, 3, 4, 5, 6], 0], [[1, 2, 3, 4, 5, 6], 5]],
    reference: ref((_values: number[], pos: number) => pos >= 0),
  }),
  'tree-depth': S({
    fn: 'treeHeight',
    params: ['root'],
    shapes: ['tree'],
    note: TREE_NOTE,
    starter: 'function treeHeight(root) {\n  // return the number of nodes on the longest path down\n}',
    cases: [[[1, 2, 3, 4]], [[]], [[1]], [[1, null, 2, null, 3, null, 4]], [[1, 2, 3, 4, 5, 6, 7]], [[1, 2, null, 3, null, 4]]],
    reference: ref((level: (number | null)[]) => height(treeFrom(level) as TreeNode | null)),
  }),
  'valid-bst': S({
    fn: 'isValidBst',
    params: ['root'],
    shapes: ['tree'],
    note: TREE_NOTE,
    starter: 'function isValidBst(root) {\n  // return true or false\n}',
    cases: [[[5, 3, 8, null, null, 4]], [[5, 3, 8]], [[]], [[1]], [[2, 2]], [[10, 5, 15, 1, 7, 12, 20]], [[10, 5, 15, 1, 11]], [[3, 1, 5, 0, 2, 4, 6]]],
    reference: ref((level: (number | null)[]) => bst(treeFrom(level) as TreeNode | null, -Infinity, Infinity)),
  }),
  'count-islands': S({
    fn: 'countIslands',
    params: ['grid'],
    starter: 'function countIslands(grid) {\n  // grid[r][c] is 1 for land, 0 for water\n}',
    cases: [[[[1, 1, 0], [0, 1, 0], [1, 0, 1]]], [[]], [[[0, 0], [0, 0]]], [[[1]]], [[[1, 0, 1, 0, 1]]], [[[1, 1], [1, 1]]], [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]]],
    reference: ref((grid: number[][]) => {
      const g = grid.map((r) => [...r]);
      let count = 0;
      const sink = (r: number, c: number) => {
        if (r < 0 || c < 0 || r >= g.length || c >= g[r]!.length || g[r]![c] !== 1) return;
        g[r]![c] = 0;
        sink(r + 1, c), sink(r - 1, c), sink(r, c + 1), sink(r, c - 1);
      };
      for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r]!.length; c++) if (g[r]![c] === 1) (count++, sink(r, c));
      return count;
    }),
  }),
  'course-order': S({
    fn: 'canFinish',
    params: ['n', 'pairs'],
    starter: 'function canFinish(n, pairs) {\n  // pairs[i] = [a, b]: b must be taken before a\n}',
    cases: [[3, [[1, 0], [2, 1]]], [2, [[0, 1], [1, 0]]], [1, []], [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [3, [[0, 1], [1, 2], [2, 0]]], [5, [[1, 0], [3, 4], [4, 3]]], [2, [[0, 0]]]],
    reference: ref((n: number, pairs: number[][]) => {
      const indeg = Array.from({ length: n }, () => 0);
      const next: number[][] = Array.from({ length: n }, () => []);
      for (const [a, b] of pairs) (next[b!]!.push(a!), indeg[a!]!++);
      const queue = indeg.flatMap((d, i) => (d === 0 ? [i] : []));
      let done = 0;
      while (queue.length) {
        const x = queue.shift()!;
        done++;
        for (const y of next[x]!) if (--indeg[y]! === 0) queue.push(y);
      }
      return done === n;
    }),
  }),
  'kth-largest': S({
    fn: 'kthLargest',
    params: ['nums', 'k'],
    starter: 'function kthLargest(nums, k) {\n  // return the k-th largest value\n}',
    cases: [[[7, 2, 9, 4, 5], 2], [[1], 1], [[3, 3, 3], 2], [[-1, -5, -3], 1], [[10, 9, 8, 7, 6, 5], 6], [[2, 1, 2, 5, 5], 3]],
    reference: ref((nums: number[], k: number) => [...nums].sort((a, b) => b - a)[k - 1]!),
  }),
  'merge-k-lists': S({
    fn: 'mergeLists',
    params: ['lists'],
    shapes: ['lists'],
    returns: 'list',
    note: `${LIST_NOTE} "lists" is an array of list heads (some may be null).`,
    starter: 'function mergeLists(lists) {\n  // return the head of the merged list\n}',
    cases: [[[[1, 4, 5], [1, 3, 4], [2, 6]]], [[]], [[[]]], [[[1], [], [0]]], [[[5, 6, 7]]], [[[-2, 9], [-5, -1, 10], [0]]]],
    reference: ref((lists: number[][]) => lists.flat().sort((a, b) => a - b)),
  }),
  'meeting-rooms': S({
    fn: 'minRooms',
    params: ['intervals'],
    starter: 'function minRooms(intervals) {\n  // intervals[i] = [start, end); return the number of rooms\n}',
    cases: [[[[0, 30], [5, 10], [15, 20]]], [[]], [[[1, 2]]], [[[1, 5], [5, 9]]], [[[1, 10], [2, 9], [3, 8], [4, 7]]], [[[9, 12], [1, 3], [2, 4], [11, 13]]]],
    reference: ref((intervals: number[][]) => {
      const starts = intervals.map((x) => x[0]!).sort((a, b) => a - b);
      const ends = intervals.map((x) => x[1]!).sort((a, b) => a - b);
      let rooms = 0;
      let best = 0;
      let e = 0;
      for (const s of starts) {
        while (e < ends.length && ends[e]! <= s) (e++, rooms--);
        best = Math.max(best, ++rooms);
      }
      return best;
    }),
  }),
  'jump-reach': S({
    fn: 'canReach',
    params: ['nums'],
    starter: 'function canReach(nums) {\n  // return true or false\n}',
    cases: [[[2, 3, 1, 1, 4]], [[3, 2, 1, 0, 4]], [[0]], [[0, 1]], [[1, 0]], [[2, 0, 0]], [[1, 1, 0, 1]], [[5, 0, 0, 0, 0, 0]]],
    reference: ref((nums: number[]) => {
      let far = 0;
      for (let i = 0; i < nums.length; i++) {
        if (i > far) return false;
        far = Math.max(far, i + nums[i]!);
      }
      return true;
    }),
  }),
  'climb-stairs': S({
    fn: 'climbStairs',
    params: ['n'],
    starter: 'function climbStairs(n) {\n  // return the number of ways\n}',
    cases: [[4], [1], [2], [3], [10], [30], [45]],
    reference: ref((n: number) => {
      let a = 1;
      let b = 1;
      for (let i = 2; i <= n; i++) [a, b] = [b, a + b];
      return b;
    }),
  }),
  'coin-change': S({
    fn: 'fewestCoins',
    params: ['coins', 'amount'],
    starter: 'function fewestCoins(coins, amount) {\n  // return the fewest coins, or -1\n}',
    cases: [[[1, 5, 6, 9], 11], [[2], 3], [[1], 0], [[5, 10], 25], [[3, 7], 5], [[1, 2, 5], 100], [[4, 9, 25], 43]],
    reference: ref((coins: number[], amount: number) => {
      const dp = Array.from({ length: amount + 1 }, () => Infinity);
      dp[0] = 0;
      for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a]!, dp[a - c]! + 1);
      return Number.isFinite(dp[amount]!) ? dp[amount]! : -1;
    }),
  }),
  subsets: S({
    fn: 'subsets',
    params: ['nums'],
    note: 'The subsets, and the numbers inside each one, can be in any order.',
    starter: 'function subsets(nums) {\n  // return an array of arrays\n}',
    cases: [[[1, 2, 3]], [[]], [[7]], [[4, 9]], [[1, 2, 3, 4]], [[-1, 0, 5, 8, 2]]],
    unordered: true,
    reference: ref((nums: number[]) => {
      const out: number[][] = [];
      for (let mask = 0; mask < 1 << nums.length; mask++) out.push(nums.filter((_, i) => mask & (1 << i)));
      return out;
    }),
  }),
  'n-queens-count': S({
    fn: 'countQueens',
    params: ['n'],
    starter: 'function countQueens(n) {\n  // return the number of arrangements\n}',
    cases: [[4], [1], [2], [3], [5], [6], [8]],
    reference: ref((n: number) => queens(n)),
  }),
};

export const JUDGE_LIMITS = { codeChars: 20_000, timeoutMs: 4_000, outputChars: 4_000, logLines: 20 } as const;

// ---------- The script that runs inside the worker ----------

/** Globals removed before the student's code runs. The worker also inherits the page's CSP, which blocks eval and other hosts. */
const LOCKED = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'MessageChannel', 'Worker', 'SharedWorker', 'navigator', 'location', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'postMessage', 'close', 'open', 'localStorage', 'sessionStorage', 'document', 'window', 'parent', 'top', 'ReactNativeWebView'];

const PRELUDE = `
var __post = self.postMessage.bind(self);
var __now = (self.performance && self.performance.now) ? self.performance.now.bind(self.performance) : Date.now;
(function () {
  var names = ${JSON.stringify(LOCKED)};
  for (var i = 0; i < names.length; i++) {
    for (var o = self; o; o = Object.getPrototypeOf(o)) {
      try { if (Object.prototype.hasOwnProperty.call(o, names[i])) Object.defineProperty(o, names[i], { value: undefined, writable: false, configurable: false }); } catch (e) {}
    }
  }
})();
var __logs = 0;
var console = { log: function () { if (__logs++ < ${JUDGE_LIMITS.logLines}) { var a = []; for (var i = 0; i < arguments.length; i++) { try { a.push(typeof arguments[i] === 'string' ? arguments[i] : JSON.stringify(arguments[i])); } catch (e) { a.push(String(arguments[i])); } } __post({ t: 'log', text: a.join(' ').slice(0, 300) }); } } };
console.error = console.warn = console.info = console.debug = console.log;
function __list(values) { var head = null; for (var i = values.length - 1; i >= 0; i--) head = { val: values[i], next: head }; return head; }
function __cyclic(values, pos) { var head = __list(values); if (pos >= 0) { var tail = head, target = null, i = 0; for (var n = head; n; n = n.next) { if (i === pos) target = n; tail = n; i++; } if (tail) tail.next = target; } return head; }
function __tree(level) { if (!level.length || level[0] === null) return null; var root = { val: level[0], left: null, right: null }, q = [root], i = 1; while (q.length && i < level.length) { var n = q.shift(); var l = level[i++]; if (l !== null && l !== undefined) q.push(n.left = { val: l, left: null, right: null }); var r = level[i++]; if (r !== null && r !== undefined) q.push(n.right = { val: r, left: null, right: null }); } return root; }
function __unlist(head) { var out = [], seen = 0; for (var n = head; n; n = n.next) { if (typeof n !== 'object' || !('val' in n)) return { __bad: 'not a list node' }; out.push(n.val); if (++seen > 100000) return { __bad: 'the returned list never ends (it has a cycle)' }; } return out; }
function __in(shape, a, b) { return shape === 'list' ? __list(a) : shape === 'lists' ? a.map(__list) : shape === 'cyclicList' ? __cyclic(a, b) : shape === 'tree' ? __tree(a) : a; }
function __out(v) { try { var s = JSON.stringify(v === undefined ? { __undefined: true } : v, function (k, x) { return typeof x === 'number' && !isFinite(x) ? { __number: String(x) } : typeof x === 'function' ? { __function: true } : typeof x === 'bigint' ? { __number: String(x) } : x; }); return s === undefined ? '{"__undefined":true}' : s.length > ${JUDGE_LIMITS.outputChars} ? JSON.stringify({ __long: s.length }) : s; } catch (e) { return JSON.stringify({ __bad: 'the result cannot be shown (it may refer to itself)' }); } }
`;

/**
 * The whole worker script: lock-down, the student's code, then one call per test case. The
 * student's code is placed as source text, because the page's CSP forbids eval.
 */
export function buildJudgeSource(problemId: string, code: string): string | null {
  const spec = DSA_JUDGE[problemId];
  if (!spec) return null;
  const shapes = spec.params.map((_, i) => spec.shapes?.[i] ?? 'plain');
  return `"use strict";
${PRELUDE}
var __fn;
try {
  __fn = (function () {
    "use strict";
${code}
    ;return typeof ${spec.fn} === 'function' ? ${spec.fn} : undefined;
  })();
} catch (e) { __post({ t: 'fatal', error: String(e && e.message || e) }); }
(function () {
  if (typeof __fn !== 'function') { __post({ t: 'fatal', error: 'Define a function named ${spec.fn}(${spec.params.join(', ')}).' }); __post({ t: 'done' }); return; }
  var cases = ${JSON.stringify(spec.cases)};
  var shapes = ${JSON.stringify(shapes)};
  var returns = ${JSON.stringify(spec.returns ?? 'plain')};
  for (var i = 0; i < cases.length; i++) {
    var raw = JSON.parse(JSON.stringify(cases[i])), args = [], k = 0;
    for (var s = 0; s < shapes.length; s++) { if (shapes[s] === 'cyclicList') { args.push(__in(shapes[s], raw[k], raw[k + 1])); k += 2; } else { args.push(__in(shapes[s], raw[k])); k += 1; } }
    var t0 = __now();
    try {
      var out = __fn.apply(undefined, args);
      if (out && typeof out.then === 'function') { __post({ t: 'case', i: i, error: 'Return the answer directly: async functions and promises are not supported.' }); continue; }
      if (returns === 'list') out = __unlist(out);
      __post({ t: 'case', i: i, out: __out(out), ms: Math.round(__now() - t0) });
    } catch (e) {
      __post({ t: 'case', i: i, error: String(e && e.message || e).slice(0, 300) });
    }
  }
  __post({ t: 'done' });
})();
`;
}

/** A page for a WebView (native): runs the same script in a worker and relays its messages. */
export function buildJudgeHtml(source: string): string {
  const embedded = JSON.stringify(source).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:"></head><body><script>
(function () {
  var send = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  try {
    var url = URL.createObjectURL(new Blob([${embedded}], { type: 'text/javascript' }));
    var w = new Worker(url);
    w.onmessage = function (e) { send(e.data); };
    w.onerror = function (e) { send({ t: 'fatal', error: String(e.message || 'The code could not be read'), line: e.lineno || 0 }); send({ t: 'done' }); if (e.preventDefault) e.preventDefault(); };
    setTimeout(function () { w.terminate(); send({ t: 'timeout' }); }, ${JUDGE_LIMITS.timeoutMs});
  } catch (e) { send({ t: 'unsupported', error: String(e && e.message || e) }); }
})();
</script></body></html>`;
}

/** Line of the student's own code for a line number reported by the worker (0 when outside it). */
export function judgeUserLine(problemId: string, workerLine: number): number {
  const before = buildJudgeSource(problemId, '\u0000');
  if (!before) return 0;
  const offset = before.slice(0, before.indexOf('\u0000')).split('\n').length - 1;
  return workerLine - offset > 0 ? workerLine - offset : 0;
}

// ---------- Marking (outside the worker) ----------

export type JudgeMessage = { t: 'log'; text: string } | { t: 'case'; i: number; out?: string; error?: string; ms?: number } | { t: 'fatal'; error: string; line?: number } | { t: 'done' } | { t: 'timeout' } | { t: 'unsupported'; error?: string };

export interface JudgeCaseResult {
  index: number;
  pass: boolean;
  /** How the function was called, e.g. pairSum([3, 8, 11, 5], 13). */
  call: string;
  expected: string;
  got: string;
  ms?: number;
}

export interface JudgeReport {
  status: 'passed' | 'failed' | 'error' | 'timeout' | 'unsupported';
  passed: number;
  total: number;
  cases: JudgeCaseResult[];
  /** For error, timeout and unsupported. */
  message?: string;
  logs: string[];
}

const show = (v: Json | undefined): string => {
  const s = JSON.stringify(v);
  return s === undefined ? 'undefined' : s.length > 300 ? `${s.slice(0, 300)}…` : s.replace(/,/g, ', ').replace(/, {2}/g, ', ');
};

function showOut(text: string | undefined): { value?: Json; shown: string; usable: boolean } {
  if (text === undefined) return { shown: 'nothing', usable: false };
  let v: Json;
  try {
    v = JSON.parse(text) as Json;
  } catch {
    return { shown: 'a value that cannot be read', usable: false };
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if ('__undefined' in v) return { shown: 'undefined (did the function return a value?)', usable: false };
    if ('__bad' in v) return { shown: String(v.__bad), usable: false };
    if ('__long' in v) return { shown: `a result too long to show (${String(v.__long)} characters)`, usable: false };
    if ('__number' in v) return { shown: String(v.__number), usable: false };
    if ('__function' in v) return { shown: 'a function', usable: false };
  }
  return { value: v, shown: show(v), usable: true };
}

const canon = (v: Json): string => {
  if (!Array.isArray(v)) return JSON.stringify(v);
  return JSON.stringify(v.map((x) => (Array.isArray(x) ? JSON.stringify([...x].map((y) => JSON.stringify(y)).sort()) : JSON.stringify(x))).sort());
};

export function judgeCall(spec: JudgeSpec, args: Json[]): string {
  const parts: string[] = [];
  let k = 0;
  for (let i = 0; i < spec.params.length; i++) {
    const shape = spec.shapes?.[i] ?? 'plain';
    if (shape === 'cyclicList') {
      const pos = args[k + 1] as number;
      parts.push(`list ${show(args[k])}${pos >= 0 ? `, tail linked back to index ${pos}` : ', no cycle'}`);
      k += 2;
    } else {
      parts.push(shape === 'list' ? `list ${show(args[k])}` : shape === 'lists' ? `lists ${show(args[k])}` : shape === 'tree' ? `tree (level order) ${show(args[k])}` : show(args[k]));
      k += 1;
    }
  }
  return `${spec.fn}(${parts.join(', ')})`;
}

/** Turns the worker's messages into a report. Everything the worker says is treated as untrusted text. */
export function judgeReport(problemId: string, messages: readonly JudgeMessage[]): JudgeReport {
  const spec = DSA_JUDGE[problemId];
  const logs = messages.flatMap((m) => (m.t === 'log' && typeof m.text === 'string' ? [m.text.slice(0, 300)] : [])).slice(0, JUDGE_LIMITS.logLines);
  if (!spec) return { status: 'error', passed: 0, total: 0, cases: [], message: 'This problem has no tests.', logs };
  const total = spec.cases.length;
  const unsupported = messages.find((m) => m.t === 'unsupported');
  if (unsupported) return { status: 'unsupported', passed: 0, total, cases: [], message: 'This device cannot run code checks. Try the website in a current browser.', logs };
  const fatal = messages.find((m) => m.t === 'fatal') as Extract<JudgeMessage, { t: 'fatal' }> | undefined;
  if (fatal) {
    const line = fatal.line ? judgeUserLine(problemId, fatal.line) : 0;
    return { status: 'error', passed: 0, total, cases: [], message: `${String(fatal.error).slice(0, 300)}${line ? ` (line ${line} of your code)` : ''}`, logs };
  }
  const byIndex = new Map<number, Extract<JudgeMessage, { t: 'case' }>>();
  for (const m of messages) if (m.t === 'case' && Number.isInteger(m.i) && m.i >= 0 && m.i < total && !byIndex.has(m.i)) byIndex.set(m.i, m);
  const cases: JudgeCaseResult[] = [];
  for (let i = 0; i < total; i++) {
    const args = spec.cases[i]!;
    const call = judgeCall(spec, args);
    const want = (spec.reference as (...a: Json[]) => Json)(...(JSON.parse(JSON.stringify(args)) as Json[]));
    const expected = spec.check ? 'any correct answer' : show(want);
    const m = byIndex.get(i);
    if (!m) break; // not reached: the run stopped (time limit) before this case
    if (m.error !== undefined) {
      cases.push({ index: i, pass: false, call, expected, got: `an error: ${String(m.error).slice(0, 300)}` });
      continue;
    }
    const got = showOut(m.out);
    const pass = got.usable && (spec.check ? spec.check(args, got.value!) : spec.unordered ? canon(got.value!) === canon(want) : JSON.stringify(got.value) === JSON.stringify(want));
    cases.push({ index: i, pass, call, expected, got: got.shown, ms: typeof m.ms === 'number' ? m.ms : undefined });
  }
  const passed = cases.filter((c) => c.pass).length;
  const finished = messages.some((m) => m.t === 'done') && cases.length === total;
  if (!finished) {
    return { status: 'timeout', passed, total, cases, message: `Stopped after ${JUDGE_LIMITS.timeoutMs / 1000} seconds on test ${cases.length + 1} of ${total}. Look for a loop that never ends, or a solution that is too slow.`, logs };
  }
  return { status: passed === total ? 'passed' : 'failed', passed, total, cases, logs };
}
