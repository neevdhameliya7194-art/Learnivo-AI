import { router, type Href } from 'expo-router';
import { ArrowDownUp, Binary, Braces, Brain, FileCode2, CalendarClock, Cpu, Database, Globe, Grid2x2, Grid3x3, HardDrive, Hash, Layers, Network, Repeat, Sigma, TrendingUp, ScanLine, ShieldCheck, Zap } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Badge, Card, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SIMS: { title: string; desc: string; icon: LucideIcon; href: Href; tags: string }[] = [
  { title: 'Sorting', desc: 'Bubble, insertion, selection, merge and quick sort, step by step, with comparison counts', icon: ArrowDownUp, href: '/lab/sorting', tags: 'DSA' },
  { title: 'Binary search', desc: 'Watch the range halve until the value is found or ruled out', icon: Binary, href: '/lab/search', tags: 'DSA' },
  { title: 'Graphs and trees', desc: 'Breadth-first and depth-first traversal, Dijkstra shortest paths on your own graph, and binary search tree insertion', icon: Network, href: '/lab/graphs', tags: 'DSA' },
  { title: 'CPU scheduling', desc: 'FCFS, SJF, SRTF, round robin and priority: Gantt chart, waiting and turnaround times, with each decision explained', icon: CalendarClock, href: '/lab/scheduling', tags: 'Operating systems' },
  { title: 'Page replacement', desc: 'FIFO, LRU, optimal and second chance: frames after every reference, faults and hits, Belady’s anomaly', icon: Layers, href: '/lab/paging', tags: 'Operating systems' },
  { title: 'Deadlock: Banker’s algorithm', desc: 'Need matrix, safe sequence step by step, and whether a request can be granted', icon: ShieldCheck, href: '/lab/bankers', tags: 'Operating systems' },
  { title: 'Disk scheduling', desc: 'FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK: head movement chart and total, with working', icon: HardDrive, href: '/lab/disk', tags: 'Operating systems' },
  { title: 'Normalisation: keys and normal forms', desc: 'Candidate keys, attribute closure, minimal cover, the highest normal form with the reason, and 3NF and BCNF decomposition', icon: Database, href: '/lab/normalisation', tags: 'DBMS' },
  { title: 'IP subnetting', desc: 'Network, broadcast, host range and mask for any IPv4 address; equal subnets and VLSM by hosts needed, with the working', icon: Globe, href: '/lab/subnet', tags: 'Computer networks' },
  { title: 'Error detection: CRC and Hamming code', desc: 'CRC by modulo-2 long division for sender and receiver; Hamming code encoding and single-bit error correction', icon: ScanLine, href: '/lab/errors', tags: 'Computer networks' },
  { title: 'Matrices', desc: 'Multiplication one cell at a time, transpose and determinant with working', icon: Grid3x3, href: '/lab/matrix', tags: 'Maths' },
  { title: 'Expressions and stacks', desc: 'Infix to postfix and prefix with the stack at every symbol, the expression tree, and evaluation of postfix and prefix', icon: Braces, href: '/lab/expression', tags: 'DSA' },
  { title: 'Recurrence relations', desc: 'The master theorem for T(n) = a·T(n/b) + f(n), with log factors, and subtract-and-conquer recurrences, showing which case applies and why', icon: Repeat, href: '/lab/recurrence', tags: 'DSA' },
  { title: 'Grammars and LL(1)', desc: 'FIRST and FOLLOW sets, the predictive parsing table with its conflicts, left-recursion removal, left factoring, and a parse with the stack at every step', icon: FileCode2, href: '/lab/grammar', tags: 'Compilers' },
  { title: 'Linear equations', desc: 'Gauss–Jordan elimination in exact fractions: one, none or infinitely many solutions, rank, inverse and determinant, with every row operation', icon: Sigma, href: '/lab/linear', tags: 'Maths' },
  { title: 'Numerical methods', desc: 'Bisection, regula falsi, Newton–Raphson and secant; trapezoidal and Simpson’s rules; Euler, modified Euler and Runge–Kutta, with iteration tables', icon: TrendingUp, href: '/lab/numerical', tags: 'Maths' },
  { title: 'Logic circuits', desc: 'Gates and truth tables, a full adder and ripple-carry addition', icon: Cpu, href: '/lab/logic', tags: 'Digital logic' },
  { title: 'Boolean simplifier and K-map', desc: 'Simplify an expression or minterms with don’t-cares: Karnaugh map, groups with reasons, simplest SOP and POS', icon: Grid2x2, href: '/lab/kmap', tags: 'Digital logic' },
  { title: 'Number systems', desc: 'Binary, octal, decimal and hexadecimal conversion with working, two’s complement and IEEE 754 floating point', icon: Hash, href: '/lab/numbers', tags: 'Digital logic' },
  { title: 'DC circuits', desc: 'Resistors in series and parallel: total resistance, then every voltage, current and power with Ohm’s and Kirchhoff’s laws', icon: Zap, href: '/lab/circuits', tags: 'Circuits' },
  { title: 'A single neuron', desc: 'Weighted sum and activation, and a perceptron learning AND, OR and failing on XOR', icon: Brain, href: '/lab/neuron', tags: 'AI / ML' },
];

export default function LabScreen() {
  const { c } = useTheme();
  return (
    <Screen title="Engineering visual lab" subtitle="Interactive simulations that run on your device. No AI, no internet needed." back>
      <Stack gap={space.md}>
        {SIMS.map((s) => (
          <Card key={s.title} onPress={() => router.push(s.href)} testID={`lab-${s.title.toLowerCase().split(/[ :]/)[0]}`}>
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <s.icon size={22} color={c.accent} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Row wrap>
                  <T variant="h3">{s.title}</T>
                  <Badge label={s.tags} tone="secondary" />
                </Row>
                <T variant="small" tone="muted">
                  {s.desc}
                </T>
              </View>
            </Row>
          </Card>
        ))}
        <T variant="small" tone="muted">
          Every step is calculated by tested code in the app, not generated by AI, so what you see is exactly what the algorithm does.
        </T>
      </Stack>
    </Screen>
  );
}
