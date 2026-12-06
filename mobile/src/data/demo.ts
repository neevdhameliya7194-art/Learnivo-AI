/**
 * Clearly-labelled SAMPLE content for the local demo (original text written for
 * Learnivo). Every record has demo: true and the UI shows a "Sample" badge.
 * The student can remove all of it in one tap (Profile → Data).
 */
import { addDaysToKey, chunkPages, contentHash, newSrsState } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import { todayKey } from '@/services/learning';
import { invalidateIndex } from '@/services/documents';
import { COLLECTIONS } from '@/types/models';
import { uuid } from '@/utils/ids';
import { adoptUsedDemoSubjects } from './adopt';

export { adoptUsedDemoSubjects };

const OS_PAGES = [
  {
    page: 1,
    text: `Operating Systems — Sample Study Guide (Learnivo demo material)

An operating system is system software that manages hardware resources and provides common services to programs. It acts as an intermediary between users and the computer hardware.

Key responsibilities: process management, memory management, file systems, device management and protection.

Kernel: the core part of the operating system that runs in privileged mode and controls the hardware.
System call: a controlled entry point that lets a user program request a service from the kernel.`,
  },
  {
    page: 2,
    text: `Processes and Scheduling

A process is a program in execution, with its own address space, program counter and resources. A thread is the smallest unit of execution inside a process; threads of one process share its memory.

Context switch: saving the state of the running process and loading the state of the next one. Context switches are pure overhead.

CPU scheduling algorithms decide which ready process runs next. First-Come First-Served is simple but suffers from the convoy effect. Shortest Job First minimises average waiting time but needs burst-time estimates. Round Robin gives each process a fixed time quantum and is fair for interactive systems.

Average waiting time = total waiting time / number of processes.`,
  },
  {
    page: 3,
    text: `Deadlocks

A deadlock is a situation where a set of processes are blocked because each process holds a resource and waits for a resource held by another process in the set.

Four necessary conditions (Coffman conditions) must hold simultaneously: mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one condition prevents deadlock.

Banker's algorithm: a deadlock-avoidance algorithm that grants a request only if the system stays in a safe state.
Safe state: a state where there exists at least one order in which every process can finish.`,
  },
  {
    page: 4,
    text: `Memory Management

Paging divides physical memory into fixed-size frames and logical memory into pages of the same size. The page table maps each page number to a frame number. Paging removes external fragmentation but can cause internal fragmentation.

Physical address = frame number × page size + offset.

TLB: a small, fast cache of recent page-table translations that reduces memory access time.
Thrashing: a state where the system spends more time swapping pages than executing processes.
Virtual memory allows a process to run even when only part of it is loaded in physical memory.`,
  },
];

const CARDS: [string, string][] = [
  ['What is an operating system?', 'System software that manages hardware resources and provides common services to programs.'],
  ['What is a process?', 'A program in execution, with its own address space, program counter and resources.'],
  ['Process vs thread?', 'A thread is the smallest unit of execution inside a process; threads of one process share its memory.'],
  ['What is a context switch?', 'Saving the running process state and loading the next one — pure overhead.'],
  ['Name the four Coffman conditions.', 'Mutual exclusion, hold and wait, no preemption, circular wait.'],
  ['What does the Banker’s algorithm do?', 'Avoids deadlock by granting a request only if the system stays in a safe state.'],
  ['What is a TLB?', 'A small fast cache of recent page-table translations.'],
  ['What is thrashing?', 'When the system spends more time swapping pages than executing processes.'],
  ['Which scheduling algorithm suffers from the convoy effect?', 'First-Come First-Served (FCFS).'],
  ['Physical address under paging?', 'frame number × page size + offset'],
];

export function hasDemoData(): boolean {
  const s = getState();
  return COLLECTIONS.some((c) => Object.values(s.data[c]).some((r) => r.demo && !r.deletedAt));
}

export function loadDemoData() {
  const s = getState();
  if (hasDemoData()) return;
  const demo = { demo: true as const };
  // Reuse the student's own subjects when they exist, so removing samples never deletes them.
  const subject = (name: string, color: string) => live(getState().data.subjects).find((x) => x.name.toLowerCase() === name.toLowerCase()) ?? s.create('subjects', { ...demo, name, color });
  const os = subject('Operating Systems', '#25E8C0');
  const dsa = subject('Data Structures & Algorithms', '#818CF8');
  subject('DBMS', '#F472B6');
  subject('Computer Networks', '#FBBF24');

  const docId = uuid();
  s.create('documents', { ...demo, id: docId, title: 'OS Fundamentals (sample)', fileName: null, kind: 'text', pageCount: OS_PAGES.length, charCount: OS_PAGES.reduce((n, p) => n + p.text.length, 0), hash: contentHash(OS_PAGES.map((p) => p.text).join('\n')), scanned: false, subjectId: os.id });
  s.createMany('chunks', chunkPages(docId, OS_PAGES).map((c) => ({ ...c, ...demo })));
  invalidateIndex(docId);

  s.create('notes', {
    ...demo,
    title: 'Deadlocks — quick notes',
    subjectId: os.id,
    topicName: 'Deadlocks',
    origin: 'demo',
    source: { documentId: docId, pages: [3] },
    body: `# Deadlocks\n\nA **deadlock** happens when each process in a set holds a resource and waits for another held by the set [p.3].\n\n## Coffman conditions\n\n1. Mutual exclusion\n2. Hold and wait\n3. No preemption\n4. Circular wait\n\nBreak **any one** to prevent deadlock.\n\n## Avoidance\n\n- Banker's algorithm keeps the system in a *safe state*.\n\n> Exam tip: draw a resource-allocation graph and look for a cycle.`,
  });
  s.create('notes', {
    ...demo,
    title: 'Binary search in one page',
    subjectId: dsa.id,
    topicName: 'Searching',
    origin: 'demo',
    body: `# Binary search\n\nWorks on a **sorted** array by halving the search range.\n\n\`\`\`python\ndef binary_search(a, target):\n    lo, hi = 0, len(a) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if a[mid] == target:\n            return mid\n        if a[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n\`\`\`\n\n- Time: $O(\\log n)$, Space: $O(1)$\n- Test cases: empty array, single element, target at both ends, target missing.`,
  });

  const deck = s.create('decks', { ...demo, title: 'OS essentials', subjectId: os.id, topicName: 'OS basics', origin: 'demo', sourceDocId: docId });
  s.createMany('cards', CARDS.map(([front, back]) => ({ ...demo, deckId: deck.id, front, back, srs: newSrsState(new Date()) })));

  s.create('quizzes', {
    ...demo,
    title: 'Deadlocks & scheduling check',
    subjectId: os.id,
    topicName: 'Deadlocks',
    origin: 'demo',
    sourceDocId: docId,
    questions: [
      { id: uuid(), prompt: 'Which is NOT one of the Coffman conditions?', options: ['Mutual exclusion', 'Circular wait', 'Preemption', 'Hold and wait'], answerIndex: 2, explanation: 'The condition is “no preemption”. Allowing preemption actually breaks a deadlock condition.', difficulty: 'easy' },
      { id: uuid(), prompt: 'Banker’s algorithm is an example of deadlock…', options: ['Prevention', 'Avoidance', 'Detection', 'Recovery'], answerIndex: 1, explanation: 'It avoids deadlock by only granting requests that keep the system in a safe state.', difficulty: 'medium' },
      { id: uuid(), prompt: 'Which scheduling algorithm can suffer from the convoy effect?', options: ['Round Robin', 'Shortest Job First', 'First-Come First-Served', 'Multilevel feedback queue'], answerIndex: 2, explanation: 'Short jobs wait behind a long job in FCFS — the convoy effect.', difficulty: 'easy' },
      { id: uuid(), prompt: 'Which algorithm minimises average waiting time when burst times are known?', options: ['FCFS', 'Shortest Job First', 'Round Robin', 'Priority with aging'], answerIndex: 1, explanation: 'SJF is optimal for average waiting time given known burst times.', difficulty: 'medium' },
      { id: uuid(), prompt: 'Paging eliminates which type of fragmentation?', options: ['Internal', 'External', 'Both', 'Neither'], answerIndex: 1, explanation: 'Fixed-size frames remove external fragmentation; internal fragmentation can remain in the last page.', difficulty: 'medium' },
    ],
  });

  const today = todayKey();
  s.create('tasks', { ...demo, title: 'Revise CPU scheduling numericals', subjectId: os.id, due: today, dueTime: null, estMinutes: 30, priority: 3, done: false, kind: 'revision' });
  s.create('tasks', { ...demo, title: 'DSA lab: implement a stack', subjectId: dsa.id, due: addDaysToKey(today, 2), dueTime: null, estMinutes: 45, priority: 2, done: false, kind: 'task' });
  s.create('tasks', { ...demo, title: 'Read DBMS normalization chapter', subjectId: null, due: addDaysToKey(today, 5), dueTime: null, estMinutes: 40, priority: 1, done: false, kind: 'task' });
}

/** Remove all sample content (hard delete — it never synced). */
export function clearDemoData() {
  adoptUsedDemoSubjects();
  const s = getState();
  for (const c of COLLECTIONS) {
    const ids = Object.values(s.data[c]).filter((r) => r.demo).map((r) => r.id);
    if (ids.length) s.purge(c, ids);
  }
  invalidateIndex();
}

export function countDemo(): number {
  const s = getState();
  return COLLECTIONS.reduce((n, c) => n + live(s.data[c] as Record<string, { demo?: boolean; deletedAt?: string | null; id: string; createdAt: string; updatedAt: string; version: number }>).filter((r) => r.demo).length, 0);
}
