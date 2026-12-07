import { describe, expect, it } from 'vitest';
import { bankerRequest, bankerSafety, diskSchedule, pageReplacement, parseBanker, parseDisk, parseProcesses, parseReferenceString, schedule, type Proc } from '../src/oslab';

const P = (rows: [number, number, number?][]): Proc[] => rows.map(([arrival, burst, priority = 0], i) => ({ id: `P${i + 1}`, arrival, burst, priority }));
const gantt = (r: { slices: { id: string | null; start: number; end: number }[] }) => r.slices.map((s) => `${s.id ?? 'idle'}:${s.start}-${s.end}`).join(' ');

describe('CPU scheduling (textbook examples)', () => {
  it('FCFS: bursts 24, 3, 3 give an average wait of 17', () => {
    const r = schedule(P([[0, 24], [0, 3], [0, 3]]), 'fcfs');
    expect(gantt(r)).toBe('P1:0-24 P2:24-27 P3:27-30');
    expect(r.avgWaiting).toBe(17);
    expect(r.avgTurnaround).toBe(27);
    expect(r.contextSwitches).toBe(2);
    expect(r.utilisation).toBe(100);
  });
  it('SJF: bursts 6, 8, 7, 3 give an average wait of 7', () => {
    const r = schedule(P([[0, 6], [0, 8], [0, 7], [0, 3]]), 'sjf');
    expect(gantt(r)).toBe('P4:0-3 P1:3-9 P3:9-16 P2:16-24');
    expect(r.avgWaiting).toBe(7);
  });
  it('SRTF: arrivals 0-3 with bursts 8, 4, 9, 5 give an average wait of 6.5', () => {
    const r = schedule(P([[0, 8], [1, 4], [2, 9], [3, 5]]), 'srtf');
    expect(gantt(r)).toBe('P1:0-1 P2:1-5 P4:5-10 P1:10-17 P3:17-26');
    expect(r.avgWaiting).toBe(6.5);
    expect(r.rows.map((x) => x.response)).toEqual([0, 0, 15, 2]);
    expect(r.steps.some((s) => /P2 has the least time left \(4 left\), so it takes the CPU from P1/.test(s))).toBe(true);
  });
  it('round robin, quantum 4: bursts 24, 3, 3 give an average wait of 5.67', () => {
    const r = schedule(P([[0, 24], [0, 3], [0, 3]]), 'rr', 4);
    expect(gantt(r)).toBe('P1:0-4 P2:4-7 P3:7-10 P1:10-30');
    expect(r.avgWaiting).toBe(5.67);
    expect(r.rows.map((x) => x.waiting)).toEqual([6, 4, 7]);
  });
  it('round robin: an arrival at the instant a quantum ends goes ahead of the stopped process', () => {
    const r = schedule(P([[0, 4], [2, 2]]), 'rr', 2);
    expect(gantt(r)).toBe('P1:0-2 P2:2-4 P1:4-6');
  });
  it('priority: bursts 10, 1, 2, 1, 5 with priorities 3, 1, 4, 5, 2 give an average wait of 8.2', () => {
    const r = schedule(P([[0, 10, 3], [0, 1, 1], [0, 2, 4], [0, 1, 5], [0, 5, 2]]), 'priority');
    expect(gantt(r)).toBe('P2:0-1 P5:1-6 P1:6-16 P3:16-18 P4:18-19');
    expect(r.avgWaiting).toBe(8.2);
  });
  it('preemptive priority takes the CPU for a more urgent arrival, and idle time is shown', () => {
    const r = schedule(P([[2, 6, 3], [4, 2, 1], [20, 1, 2]]), 'priority_p');
    expect(gantt(r)).toBe('idle:0-2 P1:2-4 P2:4-6 P1:6-10 idle:10-20 P3:20-21');
    expect(r.utilisation).toBe(42.86);
    expect(r.rows[0]).toMatchObject({ completion: 10, turnaround: 8, waiting: 2, response: 0 });
  });
  it('every algorithm does all the work exactly once', () => {
    const procs = P([[3, 5, 2], [0, 7, 4], [5, 1, 1], [5, 9, 3], [30, 2, 0]]);
    for (const a of ['fcfs', 'sjf', 'srtf', 'rr', 'priority', 'priority_p'] as const) {
      const r = schedule(procs, a, 3);
      for (const p of procs) {
        expect(r.slices.filter((s) => s.id === p.id).reduce((n, s) => n + s.end - s.start, 0)).toBe(p.burst);
        expect(r.slices.filter((s) => s.id === p.id).every((s) => s.start >= p.arrival)).toBe(true);
      }
      expect(r.slices.every((s, i) => i === 0 || s.start === r.slices[i - 1]!.end)).toBe(true);
      expect(r.rows.every((x) => x.waiting >= 0 && x.response >= 0 && x.response <= x.waiting)).toBe(true);
    }
  });
  it('reads processes and explains mistakes', () => {
    expect(parseProcesses('0 5\n1 3 2\nP3: 2 8 1').procs).toEqual([
      { id: 'P1', arrival: 0, burst: 5, priority: 0 },
      { id: 'P2', arrival: 1, burst: 3, priority: 2 },
      { id: 'P3', arrival: 2, burst: 8, priority: 1 },
    ]);
    expect(parseProcesses('0 0').error).toMatch(/burst must be a whole number from 1/);
    expect(parseProcesses('5').error).toMatch(/Line 1: write arrival and burst/);
    expect(parseProcesses('').error).toMatch(/at least one process/);
    expect(parseProcesses(Array.from({ length: 9 }, () => '0 1').join('\n')).error).toMatch(/at most 8/);
  });
});

describe('page replacement (textbook reference string, 3 frames)', () => {
  const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
  it('FIFO 15 faults, LRU 12, optimal 9', () => {
    expect(pageReplacement(refs, 3, 'fifo').faults).toBe(15);
    expect(pageReplacement(refs, 3, 'lru').faults).toBe(12);
    expect(pageReplacement(refs, 3, 'optimal').faults).toBe(9);
    const lru = pageReplacement(refs, 3, 'lru');
    expect(lru.hits).toBe(8);
    expect(lru.steps[3]).toMatchObject({ ref: 2, fault: true, replaced: 7, frames: [2, 0, 1] });
    expect(lru.steps[4]).toMatchObject({ ref: 0, fault: false, slot: 1 });
  });
  it('shows Belady’s anomaly with FIFO: more frames, more faults', () => {
    const b = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
    expect(pageReplacement(b, 3, 'fifo').faults).toBe(9);
    expect(pageReplacement(b, 4, 'fifo').faults).toBe(10);
    expect(pageReplacement(b, 4, 'lru').faults).toBeLessThanOrEqual(pageReplacement(b, 3, 'lru').faults);
  });
  it('second chance skips a page whose bit is set, once', () => {
    const r = pageReplacement([1, 2, 3, 1, 4, 5], 3, 'clock');
    // All three bits are 1 when 4 arrives: all are cleared, the hand comes back to 1 and replaces it.
    expect(r.steps[4]).toMatchObject({ ref: 4, fault: true, replaced: 1, frames: [4, 2, 3], bits: [1, 0, 0] });
    expect(r.steps[4]!.note).toMatch(/1, 2, 3 had reference bit 1/);
    expect(r.steps[5]).toMatchObject({ ref: 5, replaced: 2, frames: [4, 5, 3] });
    expect(r.faults).toBe(5);
  });
  it('optimal is never worse than the others, and input is checked', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const o = pageReplacement(refs, n, 'optimal').faults;
      for (const a of ['fifo', 'lru', 'clock'] as const) expect(pageReplacement(refs, n, a).faults).toBeGreaterThanOrEqual(o);
    }
    expect(parseReferenceString('7, 0 1,2').refs).toEqual([7, 0, 1, 2]);
    expect(parseReferenceString('').error).toBeTruthy();
    expect(parseReferenceString('1 2 -3').error).toMatch(/0 to 99/);
  });
});

describe("Banker's algorithm (textbook example)", () => {
  const { state } = parseBanker('0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2', '7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3', '3 3 2');
  it('finds the safe sequence P1, P3, P4, P0, P2', () => {
    const r = bankerSafety(state!);
    expect(r.need).toEqual([[7, 4, 3], [1, 2, 2], [6, 0, 0], [0, 1, 1], [4, 3, 1]]);
    expect(r.safe).toBe(true);
    expect(r.sequence).toEqual([1, 3, 4, 0, 2]);
    expect(r.steps[1]).toBe('P1: Need (1, 2, 2) ≤ Work (3, 3, 2), so it can finish and release (2, 0, 0). Work = (5, 3, 2).');
    expect(state!.available).toEqual([3, 3, 2]); // the input is not changed
  });
  it('grants P1 (1,0,2), makes P4 (3,3,0) wait and refuses P0 (0,2,0) as unsafe', () => {
    const g = bankerRequest(state!, 1, [1, 0, 2]);
    expect(g.granted).toBe(true);
    expect(g.after!.sequence).toEqual([1, 3, 4, 0, 2]);
    const next = { allocation: state!.allocation.map((r, i) => (i === 1 ? [3, 0, 2] : r)), max: state!.max, available: [2, 3, 0] };
    expect(bankerRequest(next, 4, [3, 3, 0])).toMatchObject({ granted: false, reason: expect.stringMatching(/more than Available/) });
    expect(bankerRequest(next, 0, [0, 2, 0])).toMatchObject({ granted: false, reason: expect.stringMatching(/unsafe/) });
    expect(bankerRequest(state!, 1, [2, 0, 0]).reason).toMatch(/more than P1's Need/);
  });
  it('reports an unsafe state and checks the tables', () => {
    const u = parseBanker('1 0\n0 1', '2 2\n2 2', '0 0').state!;
    const r = bankerSafety(u);
    expect(r.safe).toBe(false);
    expect(r.steps.at(-1)).toMatch(/P0, P1 cannot finish.*unsafe/);
    expect(parseBanker('1 0\n0 1', '2 2', '1 1').error).toMatch(/one line per process/);
    expect(parseBanker('3 0', '2 2', '1 1').error).toMatch(/more than its Max/);
    expect(parseBanker('1 0 0', '2 2 2', '1 1').error).toMatch(/Allocation, line 1: write 2/);
  });
});

describe('disk scheduling (textbook queue, head at 53, cylinders 0-199)', () => {
  const q = [98, 183, 37, 122, 14, 124, 65, 67];
  it('gives the textbook totals', () => {
    expect(diskSchedule(q, 53, 199, 'fcfs').total).toBe(640);
    expect(diskSchedule(q, 53, 199, 'sstf').total).toBe(236);
    expect(diskSchedule(q, 53, 199, 'sstf').path).toEqual([53, 65, 67, 37, 14, 98, 122, 124, 183]);
    expect(diskSchedule(q, 53, 199, 'scan', false).total).toBe(236);
    expect(diskSchedule(q, 53, 199, 'scan', false).path).toEqual([53, 37, 14, 0, 65, 67, 98, 122, 124, 183]);
    expect(diskSchedule(q, 53, 199, 'cscan', true).total).toBe(382);
    expect(diskSchedule(q, 53, 199, 'look', true).total).toBe(299);
    expect(diskSchedule(q, 53, 199, 'clook', true).total).toBe(322);
    expect(diskSchedule(q, 53, 199, 'clook', true).path).toEqual([53, 65, 67, 98, 122, 124, 183, 14, 37]);
  });
  it('serves every request once, whatever the direction, and does not sweep when nothing is behind', () => {
    for (const a of ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'] as const) {
      for (const up of [true, false]) {
        const r = diskSchedule(q, 53, 199, a, up);
        expect(r.moves.filter((m) => m.served).map((m) => m.to).sort((x, y) => x - y)).toEqual([...q].sort((x, y) => x - y));
        expect(r.total).toBe(r.moves.reduce((n, m) => n + m.distance, 0));
      }
    }
    expect(diskSchedule([60, 70], 53, 199, 'scan', true).path).toEqual([53, 60, 70]);
    expect(diskSchedule([60, 70], 53, 199, 'cscan', true).total).toBe(17);
  });
  it('checks the input', () => {
    expect(parseDisk('98, 183 37', '53', '199')).toMatchObject({ requests: [98, 183, 37], head: 53, max: 199 });
    expect(parseDisk('98 250', '53', '199').error).toMatch(/0 to 199/);
    expect(parseDisk('98', '', '199').error).toMatch(/Head position/);
    expect(parseDisk('', '53', '199').error).toMatch(/requested cylinders/);
  });
});
