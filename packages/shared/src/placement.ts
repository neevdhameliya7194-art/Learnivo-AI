/**
 * Placement prep content written for Learnivo (original wording): interview and viva questions
 * with the points a good answer covers, DSA practice problems with graduated hints, and a
 * deterministic week-by-week preparation roadmap.
 */
import { addDaysToKey } from './dates';

// ---------- Interview and viva questions ----------

export type InterviewTopicId = 'oop' | 'dbms' | 'os' | 'cn' | 'dsa' | 'hr';

export interface InterviewQuestion {
  id: string;
  topic: InterviewTopicId;
  question: string;
  marks: number;
  /** What a strong answer mentions (used for AI marking, or the offline key-point check). */
  points: string[];
}

export const INTERVIEW_TOPICS: { id: InterviewTopicId; name: string; kind: 'technical' | 'hr' }[] = [
  { id: 'oop', name: 'Object-oriented programming', kind: 'technical' },
  { id: 'dbms', name: 'Databases (DBMS)', kind: 'technical' },
  { id: 'os', name: 'Operating systems', kind: 'technical' },
  { id: 'cn', name: 'Computer networks', kind: 'technical' },
  { id: 'dsa', name: 'Data structures and algorithms', kind: 'technical' },
  { id: 'hr', name: 'HR and behavioural', kind: 'hr' },
];

const Q = (topic: InterviewTopicId, n: number, question: string, points: string[]): InterviewQuestion => ({ id: `${topic}-${n}`, topic, question, marks: points.length, points });

export const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  Q('oop', 1, 'What are the four pillars of object-oriented programming? Explain each briefly.', ['Encapsulation: data and the methods that use it are kept together, with access controlled', 'Abstraction: only the essential interface is shown and details are hidden', 'Inheritance: a class reuses and extends another class', 'Polymorphism: one interface, many forms (overloading or overriding)']),
  Q('oop', 2, 'What is the difference between method overloading and method overriding?', ['Overloading: same method name, different parameter lists, in the same class', 'Overloading is resolved at compile time', 'Overriding: a subclass gives its own version of a parent method with the same signature', 'Overriding is resolved at run time (dynamic dispatch)']),
  Q('oop', 3, 'What is the difference between an abstract class and an interface?', ['An abstract class can have state (fields) and implemented methods', 'An interface defines a contract that classes implement', 'A class can implement many interfaces but usually extend only one class', 'Use an abstract class for shared code, an interface for a capability']),
  Q('oop', 4, 'Explain composition versus inheritance. When would you prefer composition?', ['Inheritance is an "is-a" relationship', 'Composition is a "has-a" relationship: an object contains other objects', 'Composition is more flexible and avoids fragile deep hierarchies', 'Example of choosing composition (e.g. a Car has an Engine)']),
  Q('oop', 5, 'What is a constructor? What happens if you do not write one?', ['A special method that runs when an object is created to initialise it', 'It has the class name (or __init__ in Python) and no return type', 'Constructors can be overloaded with different parameters', 'If none is written, the language provides a default constructor']),
  Q('oop', 6, 'What do the SOLID principles stand for? Explain one in detail.', ['Single responsibility, Open/closed, Liskov substitution, Interface segregation, Dependency inversion', 'Correct explanation of the chosen principle', 'A concrete example of the chosen principle', 'Why it makes code easier to change or test']),

  Q('dbms', 1, 'What is normalisation? Explain 1NF, 2NF and 3NF.', ['Normalisation organises tables to reduce redundancy and update anomalies', '1NF: atomic values, no repeating groups', '2NF: 1NF and no partial dependency on part of a composite key', '3NF: 2NF and no transitive dependency on non-key attributes']),
  Q('dbms', 2, 'What are the ACID properties of a transaction?', ['Atomicity: all or nothing', 'Consistency: the database moves from one valid state to another', 'Isolation: concurrent transactions do not interfere', 'Durability: committed changes survive crashes']),
  Q('dbms', 3, 'What is the difference between a primary key, a unique key and a foreign key?', ['Primary key uniquely identifies each row and cannot be NULL', 'A table has one primary key', 'Unique key also prevents duplicates but may allow NULL, and there can be several', 'Foreign key refers to a key in another table to keep referential integrity']),
  Q('dbms', 4, 'Explain the different types of SQL joins.', ['Inner join returns only matching rows from both tables', 'Left (outer) join returns all rows from the left table plus matches', 'Right join is the mirror of left join; full outer join returns all rows from both', 'Cross join gives every combination (Cartesian product)']),
  Q('dbms', 5, 'What is an index? What are its costs?', ['An index is a data structure (often a B-tree) that speeds up lookups', 'It avoids scanning the whole table for searches, joins and sorting', 'Indexes take extra storage', 'They slow down inserts, updates and deletes because the index must be updated']),
  Q('dbms', 6, 'What is the difference between DELETE, TRUNCATE and DROP?', ['DELETE removes chosen rows and can use a WHERE clause', 'DELETE is logged row by row and can be rolled back in a transaction', 'TRUNCATE removes all rows quickly but keeps the table structure', 'DROP removes the whole table including its structure']),

  Q('os', 1, 'What is the difference between a process and a thread?', ['A process is a program in execution with its own address space', 'Threads are units of execution inside a process', 'Threads of a process share memory and resources; processes do not', 'Thread switching is cheaper than process switching']),
  Q('os', 2, 'What is a deadlock? What are the necessary conditions for it?', ['Deadlock: processes wait forever for resources held by each other', 'Mutual exclusion', 'Hold and wait, and no preemption', 'Circular wait']),
  Q('os', 3, 'Explain paging. How does it differ from segmentation?', ['Paging splits memory into fixed-size pages and frames', 'A page table maps logical pages to physical frames', 'Segmentation uses variable-size logical segments (code, stack, data)', 'Paging avoids external fragmentation but can cause internal fragmentation']),
  Q('os', 4, 'What is virtual memory and why is it useful?', ['Virtual memory gives each process the illusion of a large private address space', 'Pages not in use can live on disk and are loaded on demand (page faults)', 'Lets programs larger than RAM run and more programs run at once', 'Provides isolation between processes']),
  Q('os', 5, 'Compare common CPU scheduling algorithms.', ['FCFS: first come first served, simple but long waits (convoy effect)', 'SJF/SRTF: shortest job first gives minimum average waiting time but can starve long jobs', 'Round robin: time slices, good response time for interactive systems', 'Priority scheduling, with ageing to prevent starvation']),
  Q('os', 6, 'What is a semaphore? How is it different from a mutex?', ['A semaphore is a counter with wait (P) and signal (V) operations', 'Counting semaphores allow several holders; binary semaphores allow one', 'A mutex is a lock owned by the thread that locked it', 'Mutex is for mutual exclusion; semaphores can also signal between threads']),

  Q('cn', 1, 'Explain the OSI model layers.', ['Seven layers: physical, data link, network, transport, session, presentation, application', 'Network layer handles routing and IP addressing', 'Transport layer gives end-to-end delivery (TCP/UDP)', 'Each layer serves the one above and uses the one below']),
  Q('cn', 2, 'What is the difference between TCP and UDP?', ['TCP is connection-oriented (three-way handshake)', 'TCP is reliable: ordering, acknowledgements, retransmission, flow and congestion control', 'UDP is connectionless with no delivery guarantee and less overhead', 'Examples: TCP for web and email, UDP for video calls, games, DNS']),
  Q('cn', 3, 'What happens when you type a URL into a browser and press Enter?', ['DNS resolves the domain name to an IP address', 'A TCP connection (and TLS handshake for HTTPS) is made to the server', 'The browser sends an HTTP request and receives a response', 'The browser parses HTML, loads CSS/JS/images and renders the page']),
  Q('cn', 4, 'What is the three-way handshake in TCP?', ['Client sends SYN with its initial sequence number', 'Server replies SYN-ACK', 'Client replies ACK and the connection is established', 'Purpose: both sides agree on sequence numbers and are ready']),
  Q('cn', 5, 'What is the difference between HTTP and HTTPS?', ['HTTPS is HTTP over TLS', 'TLS encrypts the data so others on the network cannot read it', 'Certificates let the browser verify the server identity', 'HTTPS also protects integrity (data cannot be changed in transit)']),
  Q('cn', 6, 'What is subnetting? Why is it used?', ['Splitting one IP network into smaller networks', 'Uses a subnet mask (or CIDR prefix such as /24) to separate network and host bits', 'Reduces broadcast traffic and improves organisation and security', 'Example of calculating hosts: 2^(host bits) − 2']),

  Q('dsa', 1, 'What is the difference between an array and a linked list?', ['Arrays store elements contiguously with O(1) access by index', 'Linked lists store nodes with pointers; access by index is O(n)', 'Insertion/deletion in the middle is O(1) in a linked list once you have the node, O(n) in an array', 'Arrays are more cache-friendly; linked lists grow without resizing']),
  Q('dsa', 2, 'Explain how a hash table works and how collisions are handled.', ['A hash function maps keys to bucket indexes', 'Average O(1) insert, search and delete', 'Collisions handled by chaining (lists in buckets) or open addressing (probing)', 'Load factor and resizing keep operations fast']),
  Q('dsa', 3, 'Compare quicksort and merge sort.', ['Both are divide and conquer with O(n log n) average time', 'Quicksort worst case is O(n²) with bad pivots; merge sort is always O(n log n)', 'Quicksort sorts in place; merge sort needs O(n) extra space', 'Merge sort is stable; typical quicksort is not']),
  Q('dsa', 4, 'What is the difference between BFS and DFS? When would you use each?', ['BFS explores level by level using a queue', 'DFS goes deep first using a stack or recursion', 'BFS finds shortest paths in unweighted graphs', 'DFS is useful for cycle detection, topological sort and connected components']),
  Q('dsa', 5, 'What is dynamic programming? How is it different from recursion?', ['DP solves problems with overlapping subproblems and optimal substructure', 'Stores results of subproblems to avoid recomputing (memoisation or tabulation)', 'Plain recursion may recompute the same subproblem many times', 'Example such as Fibonacci, knapsack or longest common subsequence']),
  Q('dsa', 6, 'What is a binary search tree? What are the time complexities of its operations?', ['Left subtree has smaller keys, right subtree has larger keys', 'Search, insert and delete are O(h) where h is the height', 'Balanced trees give O(log n); a skewed tree degrades to O(n)', 'Self-balancing trees (AVL, red-black) keep the height logarithmic']),

  Q('hr', 1, 'Tell me about yourself.', ['Brief background: branch, year and college context', 'Two or three relevant strengths or skills with evidence (projects, internships)', 'What you are looking for and why this role fits', 'Kept to about one to two minutes, structured and confident']),
  Q('hr', 2, 'Describe a time you faced a difficult problem in a project. What did you do?', ['Situation: the context and the problem', 'Task: what you were responsible for', 'Action: the specific steps you took', 'Result: the outcome, ideally with a number, and what you learned']),
  Q('hr', 3, 'Why do you want to join our company?', ['Shows research about the company (products, values, recent work)', 'Connects the role to your skills and interests', 'Says what you can contribute, not only what you will gain', 'Honest and specific rather than generic praise']),
  Q('hr', 4, 'What is your greatest weakness?', ['Names a real, relevant weakness (not a disguised strength)', 'Gives an example of how it showed up', 'Explains concrete steps taken to improve', 'Shows progress or results from those steps']),
  Q('hr', 5, 'Describe a time you worked in a team and there was a disagreement.', ['Describes the disagreement fairly', 'Shows listening and understanding the other view', 'Explains how a decision was reached (data, compromise, escalation)', 'Outcome and what you would do the same or differently']),
  Q('hr', 6, 'Where do you see yourself in five years?', ['Realistic growth in skills and responsibility', 'Connected to the role and company', 'Shows commitment to learning', 'Avoids sounding like you will leave soon']),
];

export function interviewQuestion(id: string): InterviewQuestion | undefined {
  return INTERVIEW_QUESTIONS.find((q) => q.id === id);
}

// ---------- DSA practice problems ----------

export type DsaPattern = 'Arrays and hashing' | 'Two pointers' | 'Sliding window' | 'Stack' | 'Binary search' | 'Linked list' | 'Trees' | 'Graphs' | 'Heaps' | 'Greedy' | 'Dynamic programming' | 'Backtracking';

export interface DsaProblem {
  id: string;
  title: string;
  pattern: DsaPattern;
  difficulty: 'easy' | 'medium' | 'hard';
  statement: string;
  examples: { input: string; output: string; why?: string }[];
  /** From a gentle nudge to the key idea; shown one at a time. */
  hints: string[];
  /** Target complexity for a good solution. */
  target: string;
  /** Extra cases worth testing by hand. */
  edgeCases: string[];
}

const P = (p: DsaProblem) => p;

export const DSA_PATTERNS: DsaPattern[] = ['Arrays and hashing', 'Two pointers', 'Sliding window', 'Stack', 'Binary search', 'Linked list', 'Trees', 'Graphs', 'Heaps', 'Greedy', 'Dynamic programming', 'Backtracking'];

export const DSA_PROBLEMS: DsaProblem[] = [
  P({ id: 'pair-sum', title: 'Pair with a given sum', pattern: 'Arrays and hashing', difficulty: 'easy', statement: 'Given an array of integers and a target, return the indexes of two different elements that add up to the target. Exactly one such pair exists.', examples: [{ input: 'nums = [3, 8, 11, 5], target = 13', output: '[1, 3]', why: '8 + 5 = 13' }], hints: ['A double loop works in O(n²). Can you avoid checking every pair?', 'For each number x, the partner you need is target − x.', 'Keep a hash map from value to index of numbers seen so far; check it before inserting x.'], target: 'O(n) time, O(n) extra space', edgeCases: ['Negative numbers', 'The same value used twice, e.g. [4, 4] with target 8', 'Pair at the very end of the array'] }),
  P({ id: 'first-unique', title: 'First character that appears once', pattern: 'Arrays and hashing', difficulty: 'easy', statement: 'Given a string of lowercase letters, return the index of the first character that appears exactly once, or −1 if there is none.', examples: [{ input: 's = "engineering"', output: '7', why: '"r" (index 7) is the first letter with a count of 1' }, { input: 's = "aabb"', output: '-1' }], hints: ['You need to know how often each character appears.', 'Count all characters in one pass (an array of 26 counters is enough).', 'In a second pass, return the first index whose character count is 1.'], target: 'O(n) time, O(1) extra space (26 counters)', edgeCases: ['Empty string', 'All characters repeated', 'Single character'] }),
  P({ id: 'reverse-vowels', title: 'Reverse only the vowels', pattern: 'Two pointers', difficulty: 'easy', statement: 'Reverse the order of the vowels in a string, leaving every other character in place.', examples: [{ input: 's = "compiler"', output: '"cempilor"' }], hints: ['Think of two markers, one from each end.', 'Move the left marker right until it finds a vowel, and the right marker left until it finds a vowel.', 'Swap them, move both inwards, and stop when they cross.'], target: 'O(n) time, O(1) extra space besides the output', edgeCases: ['No vowels', 'Upper-case vowels', 'Only one vowel'] }),
  P({ id: 'sorted-squares', title: 'Squares of a sorted array', pattern: 'Two pointers', difficulty: 'easy', statement: 'Given an array sorted in non-decreasing order (it may contain negatives), return the squares of each number, also sorted.', examples: [{ input: 'nums = [-5, -2, 0, 3, 4]', output: '[0, 4, 9, 16, 25]' }], hints: ['Squaring then sorting is O(n log n). Where are the largest squares?', 'The largest square is at one of the two ends.', 'Fill the result from the back, comparing the absolute values at both ends.'], target: 'O(n) time', edgeCases: ['All negative', 'All positive', 'Duplicates such as [-3, 3]'] }),
  P({ id: 'max-window-sum', title: 'Largest sum of k consecutive elements', pattern: 'Sliding window', difficulty: 'easy', statement: 'Given an array and a number k, return the largest sum of any k consecutive elements.', examples: [{ input: 'nums = [2, 1, 5, 1, 3, 2], k = 3', output: '9', why: '5 + 1 + 3' }], hints: ['Recomputing every window from scratch costs O(n·k).', 'When the window slides by one, only one element leaves and one enters.', 'Keep a running sum: add the new element, subtract the one that left, track the maximum.'], target: 'O(n) time, O(1) extra space', edgeCases: ['k equal to the array length', 'Negative numbers', 'k = 1'] }),
  P({ id: 'longest-distinct', title: 'Longest substring without repeated characters', pattern: 'Sliding window', difficulty: 'medium', statement: 'Return the length of the longest substring in which no character repeats.', examples: [{ input: 's = "abcabcbb"', output: '3', why: '"abc"' }, { input: 's = "pwwkew"', output: '3', why: '"wke"' }], hints: ['A window [left, right] with no repeats can grow to the right.', 'When the new character is already inside the window, the left edge must move past its previous position.', 'Store the last index of each character; left = max(left, last[c] + 1).'], target: 'O(n) time', edgeCases: ['Empty string', 'All the same character', 'Repeat outside the current window, e.g. "abba"'] }),
  P({ id: 'balanced-brackets', title: 'Balanced brackets', pattern: 'Stack', difficulty: 'easy', statement: 'Given a string containing only ()[]{} characters, decide whether every bracket is closed by the right type in the right order.', examples: [{ input: '"{[()]}"', output: 'true' }, { input: '"([)]"', output: 'false' }], hints: ['The most recent opening bracket must be closed first.', 'Push opening brackets; on a closing bracket, the top must be its partner.', 'At the end the stack must be empty.'], target: 'O(n) time, O(n) space', edgeCases: ['Starts with a closing bracket', 'Only opening brackets', 'Empty string (balanced)'] }),
  P({ id: 'next-warmer', title: 'Days until a warmer day', pattern: 'Stack', difficulty: 'medium', statement: 'Given daily temperatures, return for each day how many days you must wait for a warmer temperature, or 0 if none comes.', examples: [{ input: '[30, 32, 31, 29, 35]', output: '[1, 3, 2, 1, 0]' }], hints: ['A brute force looks ahead from every day: O(n²).', 'Keep the days still waiting for a warmer day; their temperatures are decreasing.', 'Use a monotonic stack of indexes; when today is warmer than the top, pop and record the gap.'], target: 'O(n) time', edgeCases: ['Strictly decreasing temperatures', 'Equal temperatures (not warmer)', 'One day'] }),
  P({ id: 'insert-position', title: 'Search or insert position', pattern: 'Binary search', difficulty: 'easy', statement: 'Given a sorted array of distinct numbers and a target, return its index, or the index where it would be inserted to keep the order.', examples: [{ input: 'nums = [1, 4, 6, 9], target = 5', output: '2' }], hints: ['Sorted input suggests halving the search range.', 'Compare the middle element with the target and discard half.', 'When the loop ends, the low pointer is the insertion position.'], target: 'O(log n) time', edgeCases: ['Target smaller than all', 'Target larger than all', 'Empty array'] }),
  P({ id: 'rotated-min', title: 'Minimum in a rotated sorted array', pattern: 'Binary search', difficulty: 'medium', statement: 'A sorted array of distinct numbers was rotated at an unknown point (e.g. [4,5,6,1,2,3]). Find its minimum.', examples: [{ input: '[5, 6, 7, 1, 2, 3, 4]', output: '1' }], hints: ['One half of the array is always sorted.', 'Compare the middle element with the right end.', 'If nums[mid] > nums[right], the minimum is to the right of mid; otherwise it is at mid or to the left.'], target: 'O(log n) time', edgeCases: ['Not rotated at all', 'Two elements', 'Minimum at the last index'] }),
  P({ id: 'reverse-list', title: 'Reverse a linked list', pattern: 'Linked list', difficulty: 'easy', statement: 'Reverse a singly linked list and return the new head.', examples: [{ input: '1 → 2 → 3 → null', output: '3 → 2 → 1 → null' }], hints: ['Each node needs its next pointer turned around.', 'Keep three pointers: previous, current and next.', 'Save next, point current to previous, then move previous and current one step.'], target: 'O(n) time, O(1) extra space', edgeCases: ['Empty list', 'One node', 'Two nodes'] }),
  P({ id: 'list-cycle', title: 'Does the list have a cycle?', pattern: 'Linked list', difficulty: 'easy', statement: 'Decide whether a linked list loops back on itself.', examples: [{ input: '1 → 2 → 3 → back to 2', output: 'true' }], hints: ['A set of visited nodes works but uses O(n) memory.', 'Two runners at different speeds on a circular track will meet.', 'Move slow by one and fast by two; if they meet there is a cycle, if fast reaches null there is none.'], target: 'O(n) time, O(1) extra space', edgeCases: ['Empty list', 'Cycle at the head', 'One node pointing to itself'] }),
  P({ id: 'tree-depth', title: 'Height of a binary tree', pattern: 'Trees', difficulty: 'easy', statement: 'Return the number of nodes on the longest path from the root down to a leaf.', examples: [{ input: 'root 1 with children 2 and 3; 2 has child 4', output: '3' }], hints: ['The height of a tree relates to the heights of its subtrees.', 'height(node) = 1 + max(height(left), height(right)).', 'An empty tree has height 0 (base case).'], target: 'O(n) time, O(h) stack space', edgeCases: ['Empty tree', 'Completely skewed tree', 'Single node'] }),
  P({ id: 'valid-bst', title: 'Is it a valid binary search tree?', pattern: 'Trees', difficulty: 'medium', statement: 'Decide whether a binary tree is a valid BST: every node is greater than all keys in its left subtree and smaller than all keys in its right subtree.', examples: [{ input: '5 with left 3 and right 8; 8 has left 4', output: 'false', why: '4 is in the right subtree of 5 but smaller than 5' }], hints: ['Checking only a node against its children is not enough (see the example).', 'Each node must lie within a range set by its ancestors.', 'Recurse with (low, high) bounds, or check that an in-order traversal is strictly increasing.'], target: 'O(n) time', edgeCases: ['Duplicate keys', 'Very large or very small values', 'Empty tree (valid)'] }),
  P({ id: 'count-islands', title: 'Count islands in a grid', pattern: 'Graphs', difficulty: 'medium', statement: 'A grid has 1 for land and 0 for water. Count the islands (groups of land joined up, down, left or right).', examples: [{ input: '[[1,1,0],[0,1,0],[1,0,1]]', output: '3' }], hints: ['Each island is a connected component.', 'When you find unvisited land, explore all land connected to it.', 'Use DFS or BFS from each new land cell and mark cells visited; count how many times you start.'], target: 'O(rows × cols) time', edgeCases: ['All water', 'All land', 'Diagonal land cells (not joined)'] }),
  P({ id: 'course-order', title: 'Can all courses be finished?', pattern: 'Graphs', difficulty: 'medium', statement: 'There are n courses and pairs [a, b] meaning b must be taken before a. Decide whether all courses can be completed.', examples: [{ input: 'n = 3, pairs = [[1,0],[2,1]]', output: 'true' }, { input: 'n = 2, pairs = [[0,1],[1,0]]', output: 'false' }], hints: ['Model courses as a directed graph.', 'The courses can be finished only if the graph has no cycle.', "Kahn's algorithm: repeatedly take courses with no remaining prerequisites; if you take all n, it works."], target: 'O(n + number of pairs) time', edgeCases: ['No prerequisites', 'A course depending on itself', 'Disconnected groups of courses'] }),
  P({ id: 'kth-largest', title: 'K-th largest element', pattern: 'Heaps', difficulty: 'medium', statement: 'Return the k-th largest element in an unsorted array.', examples: [{ input: 'nums = [7, 2, 9, 4, 5], k = 2', output: '7' }], hints: ['Sorting works in O(n log n). Do you need the whole order?', 'You only need to remember the k largest seen so far.', 'Keep a min-heap of size k; its top is the answer at the end.'], target: 'O(n log k) time, O(k) space', edgeCases: ['k = 1', 'k = n', 'Duplicates'] }),
  P({ id: 'merge-k-lists', title: 'Merge k sorted lists', pattern: 'Heaps', difficulty: 'hard', statement: 'Merge k sorted linked lists into one sorted list.', examples: [{ input: '[1→4→5, 1→3→4, 2→6]', output: '1→1→2→3→4→4→5→6' }], hints: ['The next output node is the smallest among the current heads.', 'Finding that smallest head quickly is the key.', 'Put the heads in a min-heap; pop the smallest, append it, push its next node.'], target: 'O(N log k) time for N total nodes', edgeCases: ['Some lists empty', 'k = 0', 'One list only'] }),
  P({ id: 'meeting-rooms', title: 'Fewest rooms for meetings', pattern: 'Greedy', difficulty: 'medium', statement: 'Given meeting time intervals [start, end), return the minimum number of rooms needed so no two meetings in the same room overlap.', examples: [{ input: '[[0,30],[5,10],[15,20]]', output: '2' }], hints: ['What matters is how many meetings are running at the same moment.', 'Sort start times and end times separately.', 'Walk through starts; if the earliest end is ≤ this start a room frees up, otherwise you need one more.'], target: 'O(n log n) time', edgeCases: ['Back-to-back meetings [1,2],[2,3]', 'All overlapping', 'One meeting'] }),
  P({ id: 'jump-reach', title: 'Can you reach the last index?', pattern: 'Greedy', difficulty: 'medium', statement: 'Each element is the maximum jump length from that position. Starting at index 0, decide whether you can reach the last index.', examples: [{ input: '[2, 3, 1, 1, 4]', output: 'true' }, { input: '[3, 2, 1, 0, 4]', output: 'false' }], hints: ['Track the furthest index you can reach so far.', 'If you ever stand on an index beyond that furthest reach, you are stuck.', 'furthest = max(furthest, i + nums[i]) for each reachable i.'], target: 'O(n) time, O(1) space', edgeCases: ['Single element', 'Zero at index 0', 'Large jumps'] }),
  P({ id: 'climb-stairs', title: 'Ways to climb stairs', pattern: 'Dynamic programming', difficulty: 'easy', statement: 'You can climb 1 or 2 steps at a time. In how many distinct ways can you reach step n?', examples: [{ input: 'n = 4', output: '5' }], hints: ['To reach step n, your last move came from step n−1 or n−2.', 'ways(n) = ways(n−1) + ways(n−2).', 'Compute from the bottom up with two variables instead of recursion.'], target: 'O(n) time, O(1) space', edgeCases: ['n = 1', 'n = 2', 'Large n (overflow in some languages)'] }),
  P({ id: 'coin-change', title: 'Fewest coins for an amount', pattern: 'Dynamic programming', difficulty: 'medium', statement: 'Given coin values and an amount, return the fewest coins that make the amount, or −1 if impossible. Unlimited coins of each value.', examples: [{ input: 'coins = [1, 5, 6, 9], amount = 11', output: '2', why: '5 + 6 (greedy 9+1+1 uses 3)' }], hints: ['Greedy (largest coin first) fails on the example.', 'best[a] = 1 + min(best[a − c]) over all coins c ≤ a.', 'Build best[0..amount] from 0 upwards, with best[0] = 0 and "infinity" for impossible.'], target: 'O(amount × number of coins) time', edgeCases: ['amount = 0', 'Impossible amounts', 'One coin type'] }),
  P({ id: 'subsets', title: 'All subsets', pattern: 'Backtracking', difficulty: 'medium', statement: 'Return all subsets of an array of distinct integers.', examples: [{ input: '[1, 2, 3]', output: '[], [1], [2], [3], [1,2], [1,3], [2,3], [1,2,3]' }], hints: ['Each element is either in or out of a subset.', 'Decide for each index in turn: include it, recurse, then remove it and recurse.', 'There are 2^n subsets, so the time is at least O(n · 2^n).'], target: 'O(n · 2^n) time', edgeCases: ['Empty array (one subset: [])', 'One element', 'Output order does not matter'] }),
  P({ id: 'n-queens-count', title: 'Count N-Queens arrangements', pattern: 'Backtracking', difficulty: 'hard', statement: 'Count the ways to place n queens on an n×n chessboard so that no two attack each other.', examples: [{ input: 'n = 4', output: '2' }], hints: ['Place one queen per row.', 'For each row, try every column that is not attacked.', 'Track used columns and both diagonals (row − col and row + col) in sets so each check is O(1).'], target: 'Exponential, but pruning keeps n ≤ 12 fast', edgeCases: ['n = 1', 'n = 2 and n = 3 (no solutions)', 'n = 8 (92 solutions)'] }),
];

export function dsaProblem(id: string): DsaProblem | undefined {
  return DSA_PROBLEMS.find((p) => p.id === id);
}

// ---------- Preparation roadmap ----------

export type PlacementTrack = 'product' | 'service';

export interface RoadmapItem {
  area: 'DSA' | 'CS fundamentals' | 'Aptitude' | 'Interview practice' | 'Projects and resume';
  title: string;
  minutes: number;
}

export interface RoadmapWeek {
  week: number;
  start: string; // YYYY-MM-DD
  end: string;
  items: RoadmapItem[];
}

export interface Roadmap {
  weeks: RoadmapWeek[];
  totalMinutes: number;
  warnings: string[];
}

const FUNDAMENTALS = ['OOP concepts', 'DBMS: normalisation, keys and SQL joins', 'DBMS: transactions and indexing', 'Operating systems: processes, threads and scheduling', 'Operating systems: memory, paging and deadlocks', 'Computer networks: OSI, TCP/UDP and HTTP'];
const APTITUDE_ORDER = ['Percentages, profit and loss', 'Ratio, averages and mixtures', 'Time and work, speed and distance', 'Simple and compound interest', 'Number series and reasoning', 'Probability, permutations and combinations'];

/**
 * A week-by-week plan from today to the placement date. Time is split by track (product companies
 * weigh DSA more; service companies weigh aptitude more). Flags plans that are too tight instead of
 * pretending they are enough.
 */
export function placementRoadmap(opts: { today: string; weeks: number; hoursPerWeek: number; track: PlacementTrack }): Roadmap {
  const weeks = Math.max(1, Math.min(26, Math.floor(opts.weeks)));
  const minutes = Math.max(60, Math.round(Math.min(60, Math.max(1, opts.hoursPerWeek)) * 60));
  const share = opts.track === 'product' ? { dsa: 0.5, cs: 0.2, apt: 0.1, interview: 0.15, projects: 0.05 } : { dsa: 0.3, cs: 0.2, apt: 0.3, interview: 0.15, projects: 0.05 };
  const warnings: string[] = [];
  if (opts.hoursPerWeek < 4) warnings.push('Under 4 hours a week is very little for placement preparation. Focus on the first items each week, or add time if you can.');
  if (weeks < 4) warnings.push(`${weeks} week${weeks === 1 ? '' : 's'} is too short to cover everything. This plan covers the most common topics only; revise what you already know first.`);
  if (opts.hoursPerWeek > 40) warnings.push('Over 40 hours a week is hard to sustain alongside college. Plan rest days to avoid burning out.');

  // Spread the DSA patterns, fundamentals and aptitude topics over the weeks (all of them, or the first few on short plans).
  const spread = <T>(list: readonly T[], w: number): T[] => {
    const per = Math.max(1, Math.ceil(list.length / weeks));
    return list.slice(w * per, w * per + per);
  };
  const out: RoadmapWeek[] = [];
  for (let w = 0; w < weeks; w++) {
    const start = addDaysToKey(opts.today, w * 7);
    const end = addDaysToKey(start, 6);
    const last = w === weeks - 1;
    const items: RoadmapItem[] = [];
    const dsa = spread(DSA_PATTERNS, w);
    const add = (area: RoadmapItem['area'], title: string, frac: number) => {
      const m = Math.round((minutes * frac) / 15) * 15;
      if (m >= 15) items.push({ area, title, minutes: m });
    };
    add('DSA', dsa.length ? `DSA: ${dsa.join(', ')} (learn the pattern, solve 3–5 problems)` : 'DSA: mixed revision of weak patterns', share.dsa);
    const cs = spread(FUNDAMENTALS, w);
    add('CS fundamentals', cs.length ? `Revise ${cs.join('; ')}` : 'Revise fundamentals with interview questions', share.cs);
    const apt = spread(APTITUDE_ORDER, w);
    add('Aptitude', apt.length ? `Aptitude: ${apt.join('; ')} (timed practice set)` : 'Aptitude: mixed timed practice set', share.apt);
    add('Interview practice', last ? 'Mock interviews: HR and technical questions, answer aloud' : w < weeks / 2 ? 'Answer 3 technical interview questions aloud and check them' : 'Answer HR questions with the STAR method and 3 technical questions', share.interview);
    add('Projects and resume', w === 0 ? 'Update your resume and list 2 projects you can explain in depth' : last ? 'Final resume check; prepare a 2-minute project walkthrough' : 'Improve one project (README, tests, a demo)', share.projects);
    out.push({ week: w + 1, start, end, items });
  }
  return { weeks: out, totalMinutes: out.reduce((s, w) => s + w.items.reduce((t, i) => t + i.minutes, 0), 0), warnings };
}
