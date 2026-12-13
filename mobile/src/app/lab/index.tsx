import { router, type Href } from 'expo-router';
import { ArrowDownUp, BarChart3, Binary, Braces, Brain, Dices, FileCode2, CalendarClock, Cpu, Database, Globe, Grid2x2, Grid3x3, HardDrive, Hash, Layers, Network, Repeat, Percent, Crosshair, ScatterChart, GitBranch, Orbit, FileStack, Spline, Split, CircuitBoard, Milestone, TrendingDown, ListOrdered, Gauge, FolderTree, Lock, TextSearch, Radio, Route, FileArchive, Droplets, Flame, Timer, Waypoints, Table2, GitFork, KeyRound, ListTree, Activity, Scale, Boxes, CircleDot, AudioWaveform, Target, ChevronRight, Ruler, MemoryStick, X, ArrowLeftRight, Sigma, Workflow, TrendingUp, ScanLine, ShieldCheck, Zap } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Chip, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SIMS: { title: string; desc: string; icon: LucideIcon; href: Href; tags: string }[] = [
  { title: 'Sorting', desc: 'Bubble, insertion, selection, merge and quick sort, step by step, with comparison counts', icon: ArrowDownUp, href: '/lab/sorting', tags: 'DSA' },
  { title: 'Binary search', desc: 'Watch the range halve until the value is found or ruled out', icon: Binary, href: '/lab/search', tags: 'DSA' },
  { title: 'Graphs and trees', desc: 'Breadth-first and depth-first traversal, Dijkstra shortest paths on your own graph, and binary search tree insertion', icon: Network, href: '/lab/graphs', tags: 'DSA' },
  { title: 'CPU scheduling', desc: 'FCFS, SJF, SRTF, round robin and priority: Gantt chart, waiting and turnaround times, with each decision explained', icon: CalendarClock, href: '/lab/scheduling', tags: 'Operating systems' },
  { title: 'Page replacement', desc: 'FIFO, LRU, optimal and second chance: frames after every reference, faults and hits, Belady’s anomaly', icon: Layers, href: '/lab/paging', tags: 'Operating systems' },
  { title: 'Deadlock: Banker’s algorithm', desc: 'Need matrix, safe sequence step by step, and whether a request can be granted', icon: ShieldCheck, href: '/lab/bankers', tags: 'Operating systems' },
  { title: 'Inodes and file size', desc: 'Pointers per block, the largest file from direct, single, double and triple indirect pointers, and the index blocks and disk reads a file needs', icon: FileStack, href: '/lab/inode', tags: 'Operating systems' },
  { title: 'Disk scheduling', desc: 'FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK: head movement chart and total, with working', icon: HardDrive, href: '/lab/disk', tags: 'Operating systems' },
  { title: 'RAID levels and parity', desc: 'Usable capacity, storage efficiency, disk failures survived and small-write cost for RAID 0, 1, 5, 6 and 10, and XOR parity rebuilding a lost block', icon: HardDrive, href: '/lab/raid', tags: 'Operating systems' },
  { title: 'Normalisation: keys and normal forms', desc: 'Candidate keys, attribute closure, minimal cover, the highest normal form with the reason, and 3NF and BCNF decomposition', icon: Database, href: '/lab/normalisation', tags: 'DBMS' },
  { title: 'Transaction schedules', desc: 'Is a schedule conflict serializable or view serializable? Precedence graph with the reason for every edge, the equivalent serial order, and recoverable, cascadeless or strict', icon: ArrowLeftRight, href: '/lab/transactions', tags: 'DBMS' },
  { title: 'Two-phase locking', desc: 'Run a schedule under basic, strict or rigorous 2PL: shared and exclusive locks, upgrades, waits, the lock table and the wait-for graph step by step, and deadlocks', icon: Lock, href: '/lab/twopl', tags: 'DBMS' },
  { title: 'Multiple granularity locking', desc: 'Lock a database, area, file or record in IS, IX, S, SIX or X: intention locks taken from the root down, the compatibility matrix, implicit locks below a node, waits and deadlock', icon: Lock, href: '/lab/mgl', tags: 'DBMS' },
  { title: 'Wait-die and wound-wait', desc: 'Deadlock prevention with timestamps: on each lock conflict the older transaction waits or wounds and the younger dies or waits, step by step with the lock table, and both schemes compared', icon: Lock, href: '/lab/deadprev', tags: 'DBMS' },
  { title: 'Timestamp ordering', desc: 'Concurrency control without locks: read and write timestamps of every item, a transaction rolled back when it reads or writes too late, and the Thomas write rule ignoring obsolete writes', icon: Timer, href: '/lab/tso', tags: 'DBMS' },
  { title: 'B-trees', desc: 'Insert keys into a B-tree of order 3 to 6 with every split shown; the order of a B-tree or B+ tree node that fits a disk block', icon: FolderTree, href: '/lab/btree', tags: 'DBMS' },
  { title: 'SQL joins', desc: 'Inner, left, right and full outer joins, the natural join and the cross product of two small tables, with the unmatched rows and NULL padding', icon: Table2, href: '/lab/joins', tags: 'DBMS' },
  { title: 'Extendible hashing', desc: 'A dynamic hash file insert by insert: the directory, global and local depths, bucket splits and directory doubling, using the last bits of each key', icon: FolderTree, href: '/lab/exthash', tags: 'DBMS' },
  { title: 'File organisation and indexing', desc: 'Blocking factor and data blocks of a file, linear and binary search cost, and the block accesses of a sparse or dense single-level and multilevel index', icon: FileStack, href: '/lab/dbindex', tags: 'DBMS' },
  { title: 'Join algorithms: cost', desc: 'Block transfers for nested-loop, block nested-loop, indexed nested-loop, sort-merge and hash join of two relations with M buffer blocks, and which one is cheapest', icon: Table2, href: '/lab/joincost', tags: 'DBMS' },
  { title: 'Log-based recovery', desc: 'Crash recovery from a write-ahead log with a checkpoint: which transactions to redo, undo or ignore under immediate and deferred update, and the value of every item afterwards', icon: FileArchive, href: '/lab/recovery', tags: 'DBMS' },
  { title: 'Lossless join test', desc: 'Is a decomposition lossless? The tableau (chase) test change by change, the two-relation key rule, and which functional dependencies are preserved or lost', icon: Table2, href: '/lab/lossless', tags: 'DBMS' },
  { title: 'Memory management', desc: 'First, best, worst and next fit with fragmentation explained; paging bit fields, page-table size and logical to physical address translation; effective access time with a TLB', icon: Boxes, href: '/lab/memory', tags: 'Operating systems' },
  { title: 'Buddy system allocation', desc: 'Requests rounded up to powers of two, blocks split in halves and freed blocks merged with their buddies step by step, with internal and external fragmentation', icon: Boxes, href: '/lab/buddy', tags: 'Operating systems' },
  { title: 'Lamport and vector clocks', desc: 'Logical time across processes that send messages: Lamport timestamps, vector clocks, a space-time diagram and which events happened before others', icon: Waypoints, href: '/lab/clocks', tags: 'Operating systems' },
  { title: 'Consistent hashing', desc: 'Servers and keys on a hash ring: which keys move when a server leaves or joins, how virtual nodes even out the load, and why hash mod N reshuffles almost everything', icon: Network, href: '/lab/consistent', tags: 'Operating systems' },
  { title: 'Producer–consumer with semaphores', desc: 'The bounded-buffer problem step by step: empty and full counters, processes blocking on a full or empty buffer and being woken, and why the order of waits matters', icon: Layers, href: '/lab/semaphore', tags: 'Operating systems' },
  { title: 'Real-time scheduling: RM and EDF', desc: 'Periodic tasks with deadlines: utilisation, the Liu–Layland bound, response-time analysis for rate-monotonic priorities, and an RM or EDF timeline over the hyperperiod with missed deadlines marked', icon: Timer, href: '/lab/rtsched', tags: 'Operating systems' },
  { title: 'Wait-for graph and deadlock detection', desc: 'Single-instance resources: turn who-holds and who-waits into a wait-for graph, reduce it process by process, and find the cycle and every process stuck behind it', icon: Waypoints, href: '/lab/waitfor', tags: 'Operating systems' },
  { title: 'Working-set model', desc: 'Denning’s working set WS(t, Δ) over a page reference string: the window at any time, working-set size, peak and average, faults with working-set replacement, and when too few frames mean thrashing', icon: Layers, href: '/lab/workingset', tags: 'Operating systems' },
  { title: 'IP subnetting', desc: 'Network, broadcast, host range and mask for any IPv4 address; equal subnets and VLSM by hosts needed, with the working', icon: Globe, href: '/lab/subnet', tags: 'Computer networks' },
  { title: 'Longest prefix match', desc: 'How a router forwards a packet: every route whose prefix matches the destination bit by bit, the most specific one that wins, the default route, and route aggregation (supernetting)', icon: Route, href: '/lab/lpm', tags: 'Computer networks' },
  { title: 'Error detection: CRC and Hamming code', desc: 'CRC by modulo-2 long division for sender and receiver; Hamming code encoding and single-bit error correction', icon: ScanLine, href: '/lab/errors', tags: 'Computer networks' },
  { title: 'Internet checksum', desc: 'The checksum of IPv4, TCP and UDP for sender and receiver: add the 16-bit words, wrap the carry round and take the complement', icon: ShieldCheck, href: '/lab/checksum', tags: 'Computer networks' },
  { title: 'Link delays and sliding window', desc: 'Transmission and propagation delay, efficiency and throughput of stop-and-wait, Go-Back-N and Selective Repeat, sequence-number bits and the CSMA/CD minimum frame', icon: Timer, href: '/lab/netflow', tags: 'Computer networks' },
  { title: 'Go-Back-N and Selective Repeat', desc: 'Lose chosen transmissions, or every k-th one, and follow both sliding-window protocols frame by frame: resends, frames thrown away, the window, total transmissions and sequence-number bits', icon: Timer, href: '/lab/arq', tags: 'Computer networks' },
  { title: 'ALOHA and CSMA/CD', desc: 'Throughput of pure and slotted ALOHA from the offered load, and the collision window, smallest frame and efficiency of an Ethernet cable', icon: Radio, href: '/lab/mac', tags: 'Computer networks' },
  { title: 'Line coding and bit stuffing', desc: 'Signal levels for NRZ-L, NRZ-I, Manchester, differential Manchester and AMI bit by bit, and HDLC framing that stuffs a 0 after five 1s', icon: AudioWaveform, href: '/lab/linecode', tags: 'Computer networks' },
  { title: 'TCP congestion control', desc: 'Slow start, congestion avoidance, and what a timeout or three duplicate ACKs does to the window in TCP Tahoe and Reno, round by round', icon: TrendingDown, href: '/lab/tcp', tags: 'Computer networks' },
  { title: 'Fragmentation of IP datagrams', desc: 'How an IPv4 datagram is cut to fit a smaller MTU, link by link: fragment sizes, offsets in 8-byte units, the more-fragments flag and the header overhead', icon: Split, href: '/lab/ipfrag', tags: 'Computer networks' },
  { title: 'Channel capacity and sampling', desc: 'Shannon capacity of a noisy channel, the Nyquist bit rate for a number of signal levels, and PCM sampling rate and bit rate', icon: Radio, href: '/lab/capacity', tags: 'Computer networks' },
  { title: 'RSA and Diffie–Hellman', desc: 'RSA keys, encryption and decryption from two primes; Diffie–Hellman key exchange; powers mod n by square-and-multiply and inverses by extended Euclid', icon: Lock, href: '/lab/crypto', tags: 'Computer networks' },
  { title: 'Leaky bucket and token bucket', desc: 'Traffic shaping tick by tick: a leaky bucket smooths the output and drops the overflow, a token bucket saves tokens so bursts get through; burst length S = B/(M − r)', icon: Droplets, href: '/lab/shaper', tags: 'Computer networks' },
  { title: 'Matrices', desc: 'Multiplication one cell at a time, transpose and determinant with working', icon: Grid3x3, href: '/lab/matrix', tags: 'Maths' },
  { title: 'Expressions and stacks', desc: 'Infix to postfix and prefix with the stack at every symbol, the expression tree, and evaluation of postfix and prefix', icon: Braces, href: '/lab/expression', tags: 'DSA' },
  { title: 'Recurrence relations', desc: 'The master theorem for T(n) = a·T(n/b) + f(n), with log factors, and subtract-and-conquer recurrences, showing which case applies and why', icon: Repeat, href: '/lab/recurrence', tags: 'DSA' },
  { title: 'Hashing', desc: 'Insert keys with separate chaining, linear probing, quadratic probing or double hashing, with every collision, the final table and the load factor', icon: KeyRound, href: '/lab/hashing', tags: 'DSA' },
  { title: 'Heaps', desc: 'Build a max-heap or min-heap bottom-up, insert a value and remove the root, swap by swap, as a tree and as an array', icon: ListTree, href: '/lab/heap', tags: 'DSA' },
  { title: 'Disjoint sets (union-find)', desc: 'The union-find forest as a parent array: every find and union step by step, with union by rank and path compression switched on or off', icon: Boxes, href: '/lab/unionfind', tags: 'DSA' },
  { title: 'Fenwick tree (binary indexed tree)', desc: 'Prefix sums and point updates in O(log n): what every cell of the tree covers, and each query and update cell by cell as the index moves by its lowest set bit', icon: Binary, href: '/lab/fenwick', tags: 'DSA' },
  { title: 'Trie (prefix tree)', desc: 'Words inserted letter by letter with shared prefixes, the node count, and search and autocomplete lookups walked from the root', icon: ListTree, href: '/lab/trie', tags: 'DSA' },
  { title: 'AVL trees', desc: 'Insert values one at a time with balance factors on every node and each LL, RR, LR and RL rotation shown as its own step', icon: GitFork, href: '/lab/avl', tags: 'DSA' },
  { title: 'Dynamic programming', desc: 'Longest common subsequence, 0/1 knapsack, edit distance and matrix-chain multiplication, with the filled table and the traceback', icon: Table2, href: '/lab/dp', tags: 'DSA' },
  { title: 'Minimum spanning tree', desc: 'Kruskal and Prim on your own weighted graph, one edge at a time, with cycles skipped and the total weight', icon: Waypoints, href: '/lab/mst', tags: 'DSA' },
  { title: 'Floyd–Warshall shortest paths', desc: 'All-pairs shortest paths on a directed graph: the distance matrix after each intermediate node, the path between any two nodes, and negative cycles', icon: Route, href: '/lab/floyd', tags: 'DSA' },
  { title: 'Bellman–Ford and distance vector', desc: 'Single-source shortest paths with negative edges pass by pass, negative-cycle detection, and distance-vector routing tables exchanged round by round', icon: Milestone, href: '/lab/bellman', tags: 'DSA' },
  { title: 'Huffman coding', desc: 'The greedy merges, the code for every symbol, total bits against a fixed-length code, and the entropy, from frequencies or a typed message', icon: FileArchive, href: '/lab/huffman', tags: 'DSA' },
  { title: 'String matching: KMP', desc: 'The prefix (failure) table built step by step, the search with no backing up in the text, and comparisons against the naive method', icon: TextSearch, href: '/lab/strmatch', tags: 'DSA' },
  { title: 'Bloom filter', desc: 'Words set k bits in a bit array; lookups answer definitely not or possibly, with the false-positive chance and the best number of hash functions', icon: Hash, href: '/lab/bloom', tags: 'DSA' },
  { title: 'Topological sort and SCC', desc: 'Kahn’s algorithm with in-degrees, depth-first search with finishing times, cycle detection, and strongly connected components by Kosaraju', icon: ListOrdered, href: '/lab/toposort', tags: 'DSA' },
  { title: 'Segment tree range queries', desc: 'Range sum, minimum or maximum in O(log n): watch a query use, split or skip each node, then see which nodes a point update changes', icon: ListTree, href: '/lab/segtree', tags: 'DSA' },
  { title: 'Finite automata', desc: 'Trace a string through a DFA, NFA or ε-NFA; convert to a DFA by subset construction; minimise a DFA by partition refinement, step by step', icon: Workflow, href: '/lab/automata', tags: 'Automata and compilers' },
  { title: 'Regular expression to NFA', desc: 'Thompson construction of an ε-NFA from a regular expression, its moves, which test strings are accepted and the shortest strings of the language', icon: Braces, href: '/lab/regex', tags: 'Automata and compilers' },
  { title: 'Pumping lemma', desc: 'Prove a language is not regular: try every split w = xyz with |xy| ≤ p and |y| ≥ 1, and find the i that pumps xyⁱz out of aⁿbⁿ, palindromes, ww, prime or square lengths', icon: Repeat, href: '/lab/pumping', tags: 'Automata and compilers' },
  { title: 'Grammars and LL(1)', desc: 'FIRST and FOLLOW sets, the predictive parsing table with its conflicts, left-recursion removal, left factoring, and a parse with the stack at every step', icon: FileCode2, href: '/lab/grammar', tags: 'Automata and compilers' },
  { title: 'SLR(1) parsing', desc: 'Bottom-up parsing: the augmented grammar, LR(0) item sets by closure and goto, the ACTION and GOTO table with shift/reduce and reduce/reduce conflicts, and a shift-reduce parse with the stack at every step', icon: FileCode2, href: '/lab/slr', tags: 'Automata and compilers' },
  { title: 'CYK parsing', desc: 'Membership of a string in a grammar in Chomsky normal form: the triangular CYK table cell by cell, the splits behind each variable and a leftmost derivation', icon: Grid3x3, href: '/lab/cyk', tags: 'Automata and compilers' },
  { title: 'Turing machine', desc: 'Run a single-tape Turing machine move by move: the state, the tape and the head at every step, ending in accept, reject or still running at the step limit', icon: Workflow, href: '/lab/turing', tags: 'Automata and compilers' },
  { title: 'Pushdown automata', desc: 'Run a PDA on a string move by move: state, unread input and stack, acceptance by final state or empty stack, and non-deterministic machines such as even palindromes searched breadth-first', icon: Layers, href: '/lab/pda', tags: 'Automata and compilers' },
  { title: 'Moore and Mealy sequence detectors', desc: 'A Mealy and a Moore machine that detect a bit pattern with or without overlap: state diagrams, state tables and both outputs clock by clock', icon: Workflow, href: '/lab/seqdet', tags: 'Automata and compilers' },
  { title: 'Three-address code', desc: 'Intermediate code generation for an expression or assignment: the syntax tree, temporaries, quadruples and triples, and reuse of common subexpressions as in a DAG', icon: FileCode2, href: '/lab/tac', tags: 'Automata and compilers' },
  { title: 'Basic blocks and flow graphs', desc: 'Leaders in three-address code, the basic blocks they start, the control-flow graph, dominators, back edges, natural loops and code that can never run', icon: Workflow, href: '/lab/bblocks', tags: 'Automata and compilers' },
  { title: 'Lexical analysis: counting tokens', desc: 'How a C scanner splits code into lexemes and tokens: keywords, identifiers, constants, string literals, operators and punctuators, comments dropped, longest match in a+++b, and the symbol table', icon: FileCode2, href: '/lab/lexer', tags: 'Automata and compilers' },
  { title: 'Operator-precedence parsing', desc: 'Shift-reduce parsing of arithmetic expressions with ⋖, ≐ and ⋗ relations: the stack and input at every step, each handle reduced, the relation table, and associativity of ^ versus + − * /', icon: Braces, href: '/lab/opprec', tags: 'Automata and compilers' },
  { title: 'Eigenvalues and eigenvectors', desc: 'The characteristic equation of a 2×2 or 3×3 matrix from its trace, minors and determinant, the eigenvalues, and an eigenvector for each', icon: Orbit, href: '/lab/eigen', tags: 'Maths' },
  { title: 'Propositional logic', desc: 'Truth table with a column for every step, tautology or contradiction, equivalence of two formulas, and the converse, inverse and contrapositive', icon: Split, href: '/lab/proplogic', tags: 'Discrete maths' },
  { title: 'Relations and closures', desc: 'Reflexive, symmetric, antisymmetric and transitive checks with a counterexample, equivalence classes, partial orders and the three closures', icon: Waypoints, href: '/lab/relations', tags: 'Discrete maths' },
  { title: 'Sets', desc: 'Union, intersection, difference and complement of two sets, inclusion-exclusion, De Morgan, the power set and the Cartesian product', icon: CircleDot, href: '/lab/sets', tags: 'Discrete maths' },
  { title: 'Counting: permutations and combinations', desc: 'nPr and nCr with and without repetition, circular arrangements, derangements and the arrangements of a word with repeated letters, all exact', icon: ListOrdered, href: '/lab/counting', tags: 'Discrete maths' },
  { title: 'Objects into boxes', desc: 'Different or identical objects into different or identical boxes, with or without empty boxes: kⁿ, stars and bars, Stirling numbers of the second kind and integer partitions, exact, with small cases listed', icon: Boxes, href: '/lab/boxes', tags: 'Discrete maths' },
  { title: 'Primes and GCD', desc: 'The Euclidean algorithm division by division with the lcm and Bézout coefficients, prime factors with the number of divisors and the Euler totient, and the Chinese remainder theorem', icon: Sigma, href: '/lab/numtheory', tags: 'Discrete maths' },
  { title: 'Graph theory: Euler, Hamilton and colouring', desc: 'Degrees and the handshake lemma, components, an Euler trail or circuit, a Hamiltonian cycle, the bipartite check and the chromatic number of a small graph', icon: Waypoints, href: '/lab/graphtheory', tags: 'Discrete maths' },
  { title: 'Homogeneous linear recurrences', desc: 'Solve aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ from its characteristic equation: distinct, repeated or complex roots, constants from the first two terms, the closed form and every term checked', icon: Repeat, href: '/lab/linrec', tags: 'Discrete maths' },
  { title: 'Posets and Hasse diagrams', desc: 'Numbers ordered by divisibility: covering pairs drawn level by level, minimal and maximal elements, a longest chain, join and meet of two elements, and the lattice check', icon: Network, href: '/lab/poset', tags: 'Discrete maths' },
  { title: 'Groups: integers modulo n', desc: 'Zₙ under addition and Zₙ* under multiplication: the order and inverse of every element, generators and primitive roots, cyclic subgroups, Lagrange’s theorem and the Cayley table', icon: Orbit, href: '/lab/zgroup', tags: 'Discrete maths' },
  { title: 'Functions: one-one, onto and inverse', desc: 'An arrow diagram of f: A → B: is it a function, injective, surjective or bijective, its range and inverse, and how many functions, one-one functions and onto functions there are', icon: ArrowLeftRight, href: '/lab/funcmap', tags: 'Discrete maths' },
  { title: 'Nested quantifiers', desc: 'Is ∀x ∃y P(x, y) true? The truth table of a predicate over a small domain, a witness or counterexample for every value, why the order of mixed quantifiers matters, and the negation pushed inside', icon: Grid3x3, href: '/lab/quantifier', tags: 'Discrete maths' },
  { title: 'Prüfer codes', desc: 'Encode a labelled tree by removing the smallest leaf again and again, decode a sequence back into its edges, degrees read off the code, and why there are nⁿ⁻² labelled trees', icon: Network, href: '/lab/prufer', tags: 'Discrete maths' },
  { title: 'Linear equations', desc: 'Gauss–Jordan elimination in exact fractions: one, none or infinitely many solutions, rank, inverse and determinant, with every row operation', icon: Sigma, href: '/lab/linear', tags: 'Maths' },
  { title: 'Optimisation: linear programming', desc: 'The graphical method for two variables: every corner of the feasible region, the value of z at each, and the optimum, with unbounded and impossible problems named', icon: TrendingUp, href: '/lab/lp', tags: 'Maths' },
  { title: 'Transportation problem', desc: 'A starting solution by the north-west corner rule, the least-cost method or Vogel approximation, step by step, with dummy rows or columns, degeneracy and the true minimum cost', icon: Route, href: '/lab/transport', tags: 'Maths' },
  { title: 'Numerical methods', desc: 'Bisection, regula falsi, Newton–Raphson and secant; trapezoidal and Simpson’s rules; Euler, modified Euler and Runge–Kutta, with iteration tables', icon: TrendingUp, href: '/lab/numerical', tags: 'Maths' },
  { title: 'Interpolation', desc: 'The polynomial through given points by the Lagrange formula and Newton divided differences: the difference table, both forms and the value at any x, in exact fractions', icon: Spline, href: '/lab/interpolation', tags: 'Maths' },
  { title: 'LU decomposition', desc: 'Factorise a matrix as A = LU by Doolittle or Crout, every entry of L and U with its formula, the determinant, and Ax = b by forward and back substitution', icon: Grid3x3, href: '/lab/lu', tags: 'Maths' },
  { title: 'Jacobi and Gauss–Seidel', desc: 'Solve two or three linear equations by iteration: the update formulas, every iteration with its largest change until it is below the tolerance, diagonal dominance and how much faster Gauss–Seidel settles', icon: Repeat, href: '/lab/iterative', tags: 'Maths' },
  { title: 'Taylor and Maclaurin series', desc: 'Approximate eˣ, sin x, cos x, ln(1 + x) or 1/(1 − x) by a polynomial about any point: every derivative and term, the error against the true value, the Lagrange remainder bound and the radius of convergence', icon: Spline, href: '/lab/taylor', tags: 'Maths' },
  { title: 'Curve fitting by least squares', desc: 'Fit a straight line, a parabola, y = a·eᵇˣ or y = a·xᵇ to data: the table of sums, the normal equations, the coefficients, every error and R², and an estimate at any x', icon: Spline, href: '/lab/curvefit', tags: 'Maths' },
  { title: 'Complex numbers and De Moivre', desc: 'Modulus, argument and polar form of a + bi on the Argand plane, a power by De Moivre’s theorem, and all n roots of a complex number as a regular polygon', icon: Orbit, href: '/lab/complexnum', tags: 'Maths' },
  { title: 'Maxima and minima of f(x, y)', desc: 'Stationary points of a function of two variables from f_x = f_y = 0, the rt − s² test for maximum, minimum or saddle, and the best point on a line by a Lagrange multiplier, on a contour map', icon: Target, href: '/lab/extrema', tags: 'Maths' },
  { title: 'Divergence and curl', desc: 'A plane vector field P i + Q j drawn as arrows: partial derivatives, divergence (source or sink) and curl (which way it spins) at a point, Green’s theorem on a small square, and a check for a conservative field', icon: Orbit, href: '/lab/vecfield', tags: 'Maths' },
  { title: 'Statistics', desc: 'Mean, median, mode, variance, standard deviation and quartiles of your data; correlation coefficient and both regression lines, with the working', icon: BarChart3, href: '/lab/statistics', tags: 'Probability and statistics' },
  { title: 'Probability', desc: 'Binomial, Poisson and normal probabilities with the working, and Bayes’ theorem in exact fractions', icon: Dices, href: '/lab/probability', tags: 'Probability and statistics' },
  { title: 'Hypothesis test for a mean', desc: 'The one-sample z-test step by step: standard error, test statistic, critical region, p-value and decision, with the matching confidence interval', icon: Scale, href: '/lab/ztest', tags: 'Probability and statistics' },
  { title: "Student's t-test", desc: 'Small samples with σ unknown: one-sample, pooled and Welch two-sample, and paired t-tests with degrees of freedom, critical value, p-value and confidence interval on the t curve', icon: Scale, href: '/lab/ttest', tags: 'Probability and statistics' },
  { title: 'Chi-square test', desc: 'Goodness of fit: expected values from equal shares or a ratio, the chi-square statistic, degrees of freedom, critical value, p-value and the decision', icon: BarChart3, href: '/lab/chisq', tags: 'Probability and statistics' },
  { title: 'One-way ANOVA', desc: 'Do two or more groups share the same mean? Group and grand means, sums of squares between and within groups, the ANOVA table, F against its critical value, p-value and the decision', icon: BarChart3, href: '/lab/anova', tags: 'Probability and statistics' },
  { title: 'Central limit theorem', desc: 'The exact distribution of the sample mean of dice, coins or your own population for n up to 30, the standard error σ/√n, and how close the normal curve gets', icon: Dices, href: '/lab/clt', tags: 'Probability and statistics' },
  { title: 'Markov chains', desc: 'The distribution after each step from a transition matrix and a starting distribution, and the stationary distribution the chain settles to', icon: Dices, href: '/lab/markov', tags: 'Probability and statistics' },
  { title: 'Queueing theory', desc: 'Waiting lines in steady state: M/M/1, M/M/1/K and M/M/c with utilisation, the Erlang C chance of waiting, average numbers and times, and a check by Little’s law', icon: Activity, href: '/lab/queueing', tags: 'Probability and statistics' },
  { title: 'Random variables: PMF, mean and variance', desc: 'A discrete random variable from its probability mass function: the CDF, expected value, E[X²], variance and standard deviation, median, mode and P(a ≤ X ≤ b)', icon: Dices, href: '/lab/randvar', tags: 'Probability and statistics' },
  { title: 'Joint distributions', desc: 'Two discrete random variables from one table: marginal sums, covariance and correlation, the independence check cell by cell and a conditional distribution', icon: Grid3x3, href: '/lab/joint', tags: 'Probability and statistics' },
  { title: 'Fitting binomial and Poisson', desc: 'Fit a binomial or Poisson distribution to a frequency table: p or λ from the mean, expected frequencies, classes pooled to at least 5 and a chi-square goodness-of-fit test', icon: BarChart3, href: '/lab/distfit', tags: 'Probability and statistics' },
  { title: 'Rank correlation (Spearman)', desc: 'Spearman’s rank correlation coefficient for marks, scores or judges’ ranks: both lists ranked with average ranks for ties, d and d² for every pair, the tie correction and a rank-against-rank plot', icon: BarChart3, href: '/lab/spearman', tags: 'Probability and statistics' },
  { title: "Booth's multiplication", desc: "Signed multiplication in two's complement: A, Q and Q₋₁ after every add, subtract and arithmetic shift, with the rule used in each cycle", icon: X, href: '/lab/booth', tags: 'Computer organisation' },
  { title: 'Division in hardware', desc: 'Restoring and non-restoring division of unsigned binary numbers, with the accumulator and quotient registers after every shift, subtraction and restore', icon: Binary, href: '/lab/division', tags: 'Computer organisation' },
  { title: 'Floating-point addition', desc: 'IEEE 754 single-precision addition: align the exponents, add or subtract the significands, normalise, and round ties to even using the guard, round and sticky bits', icon: Binary, href: '/lab/fpadd', tags: 'Computer organisation' },
  { title: 'Cache mapping', desc: 'Tag, index and offset bits for direct, set-associative and fully associative caches, an address split, and a hit and miss run with LRU or FIFO', icon: MemoryStick, href: '/lab/cache', tags: 'Computer organisation' },
  { title: 'Pipelining and speedup', desc: 'Clock cycle, speedup, efficiency and throughput from stage delays; the cost of stalls as CPI; and Amdahl’s law', icon: Gauge, href: '/lab/pipeline', tags: 'Computer organisation' },
  { title: 'Pipeline hazards and forwarding', desc: 'Data hazards in the five-stage pipeline: a cycle-by-cycle diagram with stalls, the load-use hazard, EX/MEM and MEM/WB forwarding paths, and total cycles with and without forwarding', icon: Gauge, href: '/lab/hazards', tags: 'Computer organisation' },
  { title: 'Performance equation: CPI, MIPS and CPU time', desc: 'Average cycles per instruction from an instruction mix, clock cycle time, CPU time and the MIPS rating, and which class takes most of the time', icon: Gauge, href: '/lab/cpuperf', tags: 'Computer organisation' },
  { title: 'Addressing modes', desc: 'Effective address and operand for immediate, direct, indirect, register, register indirect, autoincrement, autodecrement, relative and indexed modes, with R1 afterwards', icon: MemoryStick, href: '/lab/addrmode', tags: 'Computer organisation' },
  { title: 'RAM chips and decoders', desc: 'Build a larger memory from smaller RAM chips: the number of chips, address and data lines, the bank-select decoder and the address range of every bank', icon: MemoryStick, href: '/lab/memchip', tags: 'Computer organisation' },
  { title: 'Average memory access time', desc: 'A memory hierarchy of one to four cache levels and main memory, searched one after another or all at once: where each access is served and what it costs', icon: MemoryStick, href: '/lab/amat', tags: 'Computer organisation' },
  { title: 'Expanding opcodes', desc: 'Instruction formats with three, two, one and zero address fields in a fixed-length instruction: whether the counts fit, the most instructions of the last type and the binary opcode range of each', icon: Binary, href: '/lab/opcodes', tags: 'Computer organisation' },
  { title: 'Programmed I/O, interrupts and DMA', desc: 'Share of the CPU taken by a device that is polled, that interrupts for every transfer, or that uses direct memory access for whole blocks, with the polls, interrupts or blocks per second', icon: HardDrive, href: '/lab/iotransfer', tags: 'Computer organisation' },
  { title: 'Microinstruction formats', desc: 'Width of a control word in a microprogrammed control unit: horizontal, one bit per signal, against vertical with each field encoded, the condition and next-address fields, and the control memory size', icon: Layers, href: '/lab/microinstr', tags: 'Computer organisation' },
  { title: 'Logic circuits', desc: 'Gates and truth tables, a full adder and ripple-carry addition', icon: Cpu, href: '/lab/logic', tags: 'Digital logic' },
  { title: 'Multiplexer implementation', desc: 'Any function of 2 to 4 variables on one multiplexer: the implementation table and each data input as 0, 1, a variable or its complement', icon: Split, href: '/lab/mux', tags: 'Digital logic' },
  { title: 'Boolean simplifier and K-map', desc: 'Simplify an expression or minterms with don’t-cares: Karnaugh map, groups with reasons, simplest SOP and POS', icon: Grid2x2, href: '/lab/kmap', tags: 'Digital logic' },
  { title: 'Counter design', desc: 'A synchronous counter for any count sequence with D, T or JK flip-flops: state and excitation tables, K-map equations, and whether unused states lock out', icon: CircuitBoard, href: '/lab/counter', tags: 'Digital logic' },
  { title: 'Number systems', desc: 'Binary, octal, decimal and hexadecimal conversion with working, two’s complement and IEEE 754 floating point', icon: Hash, href: '/lab/numbers', tags: 'Digital logic' },
  { title: 'Adder flags: carry and overflow', desc: 'Binary addition and subtraction column by column, with the carry, overflow flag, zero and negative flags, read as unsigned and as signed numbers', icon: Binary, href: '/lab/flags', tags: 'Digital logic' },
  { title: 'Shift-register counters', desc: 'Ring, Johnson and linear-feedback shift registers (LFSR) clock by clock: feedback, output bits, the period and whether the sequence has maximal length', icon: Repeat, href: '/lab/shiftreg', tags: 'Digital logic' },
  { title: 'Carry-lookahead adder', desc: 'Propagate and generate signals for every bit, each carry as a two-level expression with the bit that made it, group P* and G*, and gate delays against a ripple-carry adder', icon: Binary, href: '/lab/cla', tags: 'Digital logic' },
  { title: 'Flip-flop conversion', desc: 'Build an SR, JK, D or T flip-flop from another kind: the conversion table from characteristic and excitation tables, a K-map for each input, the logic and a row-by-row check', icon: CircuitBoard, href: '/lab/ffconv', tags: 'Digital logic' },
  { title: 'Sequential circuit analysis', desc: 'From D, T or JK flip-flop input equations to the state table and state diagram: next states, a Mealy or Moore output, states never reached, and an input clocked through', icon: CircuitBoard, href: '/lab/seqana', tags: 'Digital logic' },
  { title: 'Ripple counters', desc: 'Asynchronous mod-N up counters: the number of flip-flops, the NAND reset gate, a timing diagram, the largest clock frequency and the divided output', icon: Timer, href: '/lab/ripple', tags: 'Digital logic' },
  { title: 'BCD and Gray codes', desc: 'A decimal number in binary, Gray code, BCD, excess-3 and 2421 code with the XOR working, Gray code back to binary, and BCD addition digit by digit with the 0110 correction', icon: Binary, href: '/lab/bincodes', tags: 'Digital logic' },
  { title: 'Successive-approximation ADC', desc: 'An analog voltage to a binary code one bit per clock: the DAC trial voltage, the comparator keeping or clearing each bit, LSB, quantisation error, and conversion time against counter and flash ADCs', icon: Gauge, href: '/lab/adc', tags: 'Digital logic' },
  { title: 'DC circuits', desc: 'Resistors in series and parallel: total resistance, then every voltage, current and power with Ohm’s and Kirchhoff’s laws', icon: Zap, href: '/lab/circuits', tags: 'Circuits' },
  { title: 'AC circuits', desc: 'Series and parallel RLC at one frequency: reactances, impedance, phase angle, power factor, P, Q and S, resonance, Q factor and bandwidth, with a phasor diagram', icon: AudioWaveform, href: '/lab/ac', tags: 'Circuits' },
  { title: 'Op-amp circuits', desc: 'Ideal operational amplifiers from the two golden rules: inverting, non-inverting, follower, summing and difference amplifiers, with gain, currents and saturation at the supply', icon: Zap, href: '/lab/opamp', tags: 'Circuits' },
  { title: 'Transistor biasing', desc: 'The Q-point of an npn transistor in fixed, emitter and voltage-divider bias: base and collector currents, node voltages, the load line and whether it is active, saturated or cut off', icon: CircuitBoard, href: '/lab/bjt', tags: 'Circuits' },
  { title: 'Rectifiers: half-wave and full-wave', desc: 'DC and RMS output voltage, ripple factor, efficiency and peak inverse voltage of half-wave, centre-tap and bridge circuits with a resistive load', icon: Zap, href: '/lab/rectifier', tags: 'Circuits' },
  { title: 'Three-phase star and delta loads', desc: 'Phase and line voltages and currents, power factor and real, reactive and apparent power of a balanced three-phase load, with star and delta compared', icon: Zap, href: '/lab/threephase', tags: 'Circuits' },
  { title: 'RC and RL transients', desc: 'A capacitor charging or discharging and an inductor current building up or dying away: time constant, value at any time and the curve to 5τ', icon: Timer, href: '/lab/transient', tags: 'Circuits' },
  { title: 'Thévenin and Norton equivalents', desc: 'Reduce a source and resistor network to one source and one resistor: Vth, Rth, the Norton current, the load current and the maximum power transfer curve', icon: Zap, href: '/lab/thevenin', tags: 'Circuits' },
  { title: 'Star–delta transformation', desc: 'Convert three resistors between delta and star, then find the resistance and every current of an unbalanced Wheatstone bridge', icon: Network, href: '/lab/stardelta', tags: 'Circuits' },
  { title: 'Transformer efficiency and regulation', desc: 'Efficiency at any load and power factor from the iron and copper losses, the load for maximum efficiency where the two losses are equal, and the voltage regulation', icon: Zap, href: '/lab/transformer', tags: 'Circuits' },
  { title: 'Induction motor', desc: 'Three-phase induction motor: synchronous speed, slip, rotor frequency and current, the torque–speed curve with maximum and starting torque, and the rotor power flow', icon: Gauge, href: '/lab/induction', tags: 'Circuits' },
  { title: 'Two-port network parameters', desc: 'Z, Y, h, g and ABCD parameters converted into one another, reciprocity and symmetry tests, the equivalent T, and input resistance and gain with a load', icon: CircuitBoard, href: '/lab/twoport', tags: 'Circuits' },
  { title: 'Power factor correction', desc: 'The kVAR a capacitor bank must supply to raise a lagging power factor, the capacitance for one capacitor or a star or delta bank, power triangles before and after, and how much the line current falls', icon: Zap, href: '/lab/pfc', tags: 'Circuits' },
  { title: 'Superposition theorem', desc: 'Two voltage sources and a current source feeding one node: switch the sources on one at a time (voltage sources shorted, current sources opened), add the currents, and see why powers cannot be added', icon: Zap, href: '/lab/superposition', tags: 'Circuits' },
  { title: 'Routh–Hurwitz stability', desc: 'The Routh array for a characteristic equation, the zero-in-first-column and row-of-zeros cases, the auxiliary equation, and the roots as a check', icon: Scale, href: '/lab/routh', tags: 'Signals and control' },
  { title: 'Root locus', desc: 'Branches, real-axis segments, asymptotes, breakaway points, imaginary-axis crossings and departure angles as the gain K grows, with the locus traced in the s-plane', icon: Spline, href: '/lab/rlocus', tags: 'Signals and control' },
  { title: 'Second-order step response', desc: 'Damping ratio and natural frequency from a transfer function, the poles, and the rise time, peak time, overshoot and settling time of the step response', icon: Activity, href: '/lab/secondorder', tags: 'Signals and control' },
  { title: 'Steady-state error', desc: 'System type and the error constants Kp, Kv and Ka of a unity-feedback system, with the error for step, ramp and parabolic inputs and a closed-loop stability check', icon: TrendingDown, href: '/lab/sserror', tags: 'Signals and control' },
  { title: 'DFT and FFT', desc: 'The N-point DFT and inverse DFT with every term and the twiddle factors, magnitude and phase, and the radix-2 FFT butterfly by butterfly', icon: Spline, href: '/lab/dft', tags: 'Signals and control' },
  { title: 'Discrete convolution', desc: 'y[n] = x[n] * h[n] for sequences that start at any n: every product, the multiplication table and the position of n = 0', icon: Activity, href: '/lab/convolution', tags: 'Signals and control' },
  { title: 'Fourier series', desc: 'Square, triangle and sawtooth waves built from sine terms: the coefficients, the partial sum against the wave, Parseval power and the Gibbs overshoot', icon: Spline, href: '/lab/fourier', tags: 'Signals and control' },
  { title: 'Bode plot', desc: 'Straight-line and exact magnitude and phase of an open-loop transfer function, corner frequencies, gain and phase crossover, and the gain and phase margins', icon: Activity, href: '/lab/bode', tags: 'Signals and control' },
  { title: 'PID controller', desc: 'Tune Kp, Ki and Kd on a second-order plant: the step response with rise time, overshoot, settling time and steady-state error, and stability from the Routh test', icon: Gauge, href: '/lab/pid', tags: 'Signals and control' },
  { title: 'Z-transform: poles, zeros and impulse response', desc: 'A causal discrete-time system from H(z) in powers of z⁻¹: poles and zeros on the z-plane with the unit circle, stability, the difference equation, h[n] and the gain at DC', icon: Orbit, href: '/lab/ztrans', tags: 'Signals and control' },
  { title: 'Inverse Laplace transform', desc: 'Partial fractions of F(s) for real, repeated and complex poles, each inverted from the table to build f(t), with the poles in the s-plane and the initial and final value theorems', icon: Orbit, href: '/lab/laplace', tags: 'Signals and control' },
  { title: 'Sampling and aliasing', desc: 'Sample a sum of cosines: the Nyquist rate, the folding frequency, the alias each component appears at, and the slower signal that passes through the very same samples', icon: AudioWaveform, href: '/lab/aliasing', tags: 'Signals and control' },
  { title: 'State space: controllability and observability', desc: 'From A, B and C: Kalman rank tests, the characteristic polynomial, the transfer function C(sI − A)⁻¹B, poles and zeros in the s-plane, and the pole–zero cancellation a hidden mode leaves', icon: Grid3x3, href: '/lab/statespace', tags: 'Signals and control' },
  { title: 'Beams: shear force and bending moment', desc: 'Simply supported, overhanging and cantilever beams with point, uniform and varying loads and couples: reactions with the working, both diagrams, the largest moment and points of contraflexure', icon: Ruler, href: '/lab/beam', tags: 'Mechanics and structures' },
  { title: 'Bending stress in beams', desc: 'The flexure formula for rectangular, solid round and hollow round sections: second moment of area, section modulus, greatest stress and the moment a section can safely carry', icon: Ruler, href: '/lab/flexure', tags: 'Mechanics and structures' },
  { title: 'Moment of inertia of composite sections', desc: 'T, I, L, channel and box sections built from rectangles: centroid, second moment of area by the parallel axis theorem, radius of gyration, section modulus and principal axes', icon: Ruler, href: '/lab/inertia', tags: 'Mechanics and structures' },
  { title: 'Thermodynamics', desc: 'Isothermal, isobaric, isochoric, adiabatic and polytropic processes of an ideal gas with work, heat and entropy change, and Carnot, Otto and Diesel cycle efficiency', icon: Flame, href: '/lab/thermo', tags: 'Thermodynamics and fluids' },
  { title: 'Brayton gas-turbine cycle', desc: 'Compressor and turbine temperatures and work, heat in, thermal efficiency and back-work ratio, with real efficiencies and the pressure ratio for the most net work', icon: Flame, href: '/lab/brayton', tags: 'Thermodynamics and fluids' },
  { title: 'Refrigerators and heat pumps', desc: 'Power needed, heat rejected and second-law efficiency of a refrigerator from its COP and cooling load, the Carnot limits, tonnes of refrigeration and the same machine as a heat pump', icon: Gauge, href: '/lab/refrig', tags: 'Thermodynamics and fluids' },
  { title: 'Psychrometry of moist air', desc: 'Humidity ratio, dew point, wet bulb, enthalpy and specific volume of air from the dry bulb and the relative humidity or wet bulb, plotted on a psychrometric chart', icon: Droplets, href: '/lab/psychro', tags: 'Thermodynamics and fluids' },
  { title: 'Reciprocating air compressor', desc: 'Work and power of a one- to four-stage compressor with perfect intercooling: stage pressures, delivery temperature, isothermal and volumetric efficiency, and the saving over one stage', icon: Gauge, href: '/lab/aircomp', tags: 'Thermodynamics and fluids' },
  { title: 'Heat conduction through a wall', desc: 'Steady heat flow through a wall of several layers with optional convection: each thermal resistance, the heat flow rate and flux, the overall coefficient U and the temperature at every interface', icon: Layers, href: '/lab/heat', tags: 'Thermodynamics and fluids' },
  { title: 'LMTD for heat exchangers', desc: 'Log mean temperature difference for parallel and counter flow, the area needed for a heat duty, and how the two arrangements compare', icon: Flame, href: '/lab/hx', tags: 'Thermodynamics and fluids' },
  { title: 'Fins: heat transfer from extended surfaces', desc: 'Pin and plate fins with an insulated, convective or corrected-length tip, or infinitely long: m, heat flow, fin efficiency, effectiveness and the temperature along the fin', icon: Flame, href: '/lab/fin', tags: 'Thermodynamics and fluids' },
  { title: 'Fluid mechanics', desc: 'Reynolds number and flow regime, Darcy–Weisbach head loss and pressure drop in a pipe, and Bernoulli with continuity between two sections', icon: Droplets, href: '/lab/fluid', tags: 'Thermodynamics and fluids' },
  { title: 'Venturi and orifice meters', desc: 'Discharge through a venturi or orifice meter from a differential manometer reading: head difference, pressure drop, theoretical and actual flow, and the velocities', icon: Droplets, href: '/lab/venturi', tags: 'Thermodynamics and fluids' },
  { title: 'Impact of jets', desc: 'Force of a water jet on a flat plate or curved vane, held still, moving away or as a series on a wheel: work done, efficiency, and the plate speed for the most, up to a Pelton-like bucket', icon: Droplets, href: '/lab/jet', tags: 'Thermodynamics and fluids' },
  { title: 'Notches and weirs', desc: 'Discharge over a rectangular, triangular (V) or trapezoidal notch from the head over its crest, the Francis formula with end contractions, and how an error in the head grows in the discharge', icon: Droplets, href: '/lab/notch', tags: 'Thermodynamics and fluids' },
  { title: 'Hydrostatic force on a submerged plane', desc: 'Total pressure force on a vertical, inclined or horizontal rectangle, triangle or circle under a liquid, the depth of its centroid and centre of pressure, and the pressure at its edges', icon: Droplets, href: '/lab/hydrostatic', tags: 'Thermodynamics and fluids' },
  { title: "Mohr's circle", desc: 'Plane stress: principal stresses and their planes, maximum shear, and the stresses on any inclined plane, with the circle drawn and every step', icon: CircleDot, href: '/lab/mohr', tags: 'Mechanics and structures' },
  { title: 'Torsion of shafts', desc: 'Solid and hollow round shafts under torque: polar moment of area, largest shear stress and angle of twist from T/J = τ/r = Gθ/L, with torque from power and speed', icon: Gauge, href: '/lab/torsion', tags: 'Mechanics and structures' },
  { title: 'Axial stress and strain', desc: 'Stress, strain and elongation of a plain or stepped round bar under an axial force, with the factor of safety against yielding', icon: Ruler, href: '/lab/axial', tags: 'Mechanics and structures' },
  { title: 'Projectile motion', desc: 'Time of flight, greatest height, range and landing velocity of a projectile thrown at any angle from the ground or from a height, with the path', icon: TrendingUp, href: '/lab/projectile', tags: 'Mechanics and structures' },
  { title: 'Gear trains', desc: 'Simple and compound spur gear trains: train value, the speed, direction and torque of every shaft, idlers, and power with a loss at each mesh', icon: Orbit, href: '/lab/gears', tags: 'Mechanics and structures' },
  { title: 'Belt drives', desc: 'Open and crossed flat belts: driven speed with slip, exact and approximate belt length, angle of contact, tight and slack side tensions, centrifugal tension and power', icon: Repeat, href: '/lab/belt', tags: 'Mechanics and structures' },
  { title: 'Buckling of columns', desc: 'Euler’s crippling load for pinned, fixed and free ends, the slenderness ratio and its limit, and the Rankine–Gordon safe load of a solid, hollow or rectangular strut', icon: Ruler, href: '/lab/buckling', tags: 'Mechanics and structures' },
  { title: 'Thin cylinders and spheres', desc: 'Pressure vessels: hoop and longitudinal stress with joint efficiency, the largest shear, changes in diameter, length and volume, and the least wall thickness', icon: CircleDot, href: '/lab/thincyl', tags: 'Mechanics and structures' },
  { title: 'Free vibration: spring, mass and damper', desc: 'Natural frequency, critical damping, damping ratio and damped frequency, the logarithmic decrement between peaks, and x(t) for undamped, underdamped, critically damped and overdamped systems', icon: Activity, href: '/lab/vibration', tags: 'Mechanics and structures' },
  { title: 'Trusses: method of joints', desc: 'Member forces in a plane pin-jointed truss: ΣFx = 0 and ΣFy = 0 at every joint, tension or compression, support reactions, zero-force members and the m + r = 2j check for a determinate truss', icon: Network, href: '/lab/truss', tags: 'Mechanics and structures' },
  { title: 'A single neuron', desc: 'Weighted sum and activation, and a perceptron learning AND, OR and failing on XOR', icon: Brain, href: '/lab/neuron', tags: 'AI / ML' },
  { title: 'k-means clustering', desc: 'Distances from every point to every centroid, the assignment and the new centroids, pass by pass until nothing moves, in one or two dimensions', icon: ScatterChart, href: '/lab/kmeans', tags: 'AI / ML' },
  { title: 'Decision tree root', desc: 'Entropy of the class column, then the information gain, gain ratio and Gini index of every attribute in a small table, with the working', icon: GitBranch, href: '/lab/dtree', tags: 'AI / ML' },
  { title: 'Naive Bayes classifier', desc: 'Priors and conditional probabilities from a small table, their product for every class and the winner, with optional Laplace smoothing', icon: Percent, href: '/lab/bayes', tags: 'AI / ML' },
  { title: 'Nearest neighbours (kNN)', desc: 'Distance from a new point to every training example, the k closest and their vote, with Euclidean or Manhattan distance', icon: Crosshair, href: '/lab/knn', tags: 'AI / ML' },
  { title: 'Classification metrics', desc: 'Accuracy, precision, recall, specificity and F1 from a confusion matrix typed as four counts or built from actual and predicted labels', icon: Target, href: '/lab/metrics', tags: 'AI / ML' },
  { title: 'Gradient descent', desc: 'Fitting a straight line step by step: errors, both gradients, the update and the cost, with a warning when the learning rate is too large', icon: TrendingDown, href: '/lab/gradient', tags: 'AI / ML' },
  { title: 'A* search', desc: 'Shortest paths on a grid with walls: A* with the Manhattan heuristic step by step, f = g + h for each cell, compared with uniform-cost search', icon: Route, href: '/lab/astar', tags: 'AI / ML' },
  { title: 'Logistic regression', desc: 'Fit a yes-or-no classifier to one feature with gradient descent: the S-shaped probability curve, the falling loss, the decision boundary and the odds ratio', icon: Spline, href: '/lab/logistic', tags: 'AI / ML' },
  { title: 'Minimax and alpha-beta', desc: 'The best move in a game tree by minimax, and the branches alpha-beta pruning skips, with every cut-off explained', icon: GitBranch, href: '/lab/alphabeta', tags: 'AI / ML' },
  { title: 'Principal component analysis', desc: 'PCA on 2-D points: centring, the covariance or correlation matrix, eigenvalues and eigenvectors, variance explained, and each point projected onto the first principal component', icon: ScatterChart, href: '/lab/pca', tags: 'AI / ML' },
  { title: 'Backpropagation: one training step', desc: 'A 2-2-1 sigmoid network trained on one example: the forward pass, output and hidden deltas, every weight update and the error before and after, checked by finite differences', icon: Brain, href: '/lab/backprop', tags: 'AI / ML' },
  { title: 'Value iteration: grid world', desc: 'A Markov decision process on a grid with walls, good and bad exits, a step reward, discount and slip noise: the Bellman update sweep by sweep, the values settling and the best move from every cell', icon: Route, href: '/lab/mdp', tags: 'AI / ML' },
  { title: 'Critical path: CPM and PERT', desc: 'Earliest and latest times, total and free float and the critical path of a project network, with three-estimate expected times and the chance of meeting a deadline', icon: Milestone, href: '/lab/cpm', tags: 'Software engineering' },
  { title: 'Software metrics: COCOMO and cyclomatic complexity', desc: 'Basic COCOMO effort, schedule and staffing from the size in KLOC, and the cyclomatic complexity of a control-flow graph three ways', icon: Gauge, href: '/lab/swmetrics', tags: 'Software engineering' },
  { title: 'Function point analysis', desc: 'Unadjusted function points from inputs, outputs, inquiries and files weighted by complexity, then the value adjustment factor from the 14 ratings', icon: ListOrdered, href: '/lab/fpoints', tags: 'Software engineering' },
  { title: 'Reliability and availability', desc: 'Availability from MTBF and MTTR, downtime in a year, failure rate, reliability over a mission time, and identical units in series or in parallel', icon: Gauge, href: '/lab/reliability', tags: 'Software engineering' },
  { title: 'Earned value analysis', desc: 'Planned value, earned value and actual cost give the schedule and cost variances, SPI, CPI and the forecast at completion', icon: Milestone, href: '/lab/evm', tags: 'Software engineering' },
  { title: 'Boundary value analysis', desc: 'Black-box test cases at the edges of each input range (min, min+1, nominal, max−1, max) in normal, robust and worst-case forms, with equivalence classes', icon: Target, href: '/lab/bva', tags: 'Software engineering' },
  { title: 'Halstead metrics', desc: 'Software science from operator and operand counts: vocabulary, length and its estimate, volume, difficulty, effort, programming time and delivered bugs', icon: Gauge, href: '/lab/halstead', tags: 'Software engineering' },
  { title: 'Information flow metrics', desc: 'Fan-in and fan-out of every module in a call graph, the Henry–Kafura complexity length × (fan-in × fan-out)², and the depth and width of the structure chart', icon: Network, href: '/lab/infoflow', tags: 'Software engineering' },
  { title: 'Musa reliability growth models', desc: 'Failure intensity falling as bugs are fixed: the present intensity, the extra failures and CPU hours to reach a target, and expected failures over execution time, in the basic and logarithmic Poisson models', icon: TrendingDown, href: '/lab/musa', tags: 'Software engineering' },
  { title: 'Intermediate COCOMO', desc: 'Effort from size and 15 cost drivers: nominal effort, the effort adjustment factor from the driver ratings, development time, average staff and productivity', icon: Gauge, href: '/lab/icocomo', tags: 'Software engineering' },
  { title: 'Use case points', desc: 'Karner’s estimate from requirements: actor and use case weights, 13 technical and 8 environmental factors, UCP and the effort in person-hours', icon: ListOrdered, href: '/lab/ucp', tags: 'Software engineering' },
  { title: 'Putnam resource allocation model', desc: 'The software equation and the Rayleigh staffing curve: total effort in person-years, effort to delivery, peak staff, and how a shorter or longer schedule changes effort by the fourth power', icon: TrendingUp, href: '/lab/putnam', tags: 'Software engineering' },
  { title: 'Defect removal efficiency', desc: 'Reviews and tests as defect filters: overall DRE from defects found before and after release, the DRE of each step from what the next step catches, the weakest filter, and defect density per KLOC escaped to users', icon: Percent, href: '/lab/dre', tags: 'Software engineering' },
];

// Subjects in the order they first appear; simulations of one subject are shown together.
const SUBJECTS = [...new Set(SIMS.map((s) => s.tags))];
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function matches(s: (typeof SIMS)[number], q: string) {
  const text = `${s.title} ${s.desc} ${s.tags}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => text.includes(w));
}

export default function LabScreen() {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState<string | null>(null);
  const shown = SIMS.filter((s) => (!subject || s.tags === subject) && matches(s, q));
  const groups = SUBJECTS.map((tag) => ({ tag, sims: shown.filter((s) => s.tags === tag) })).filter((g) => g.sims.length);

  return (
    <Screen title="Engineering visual lab" subtitle="Interactive simulations that run on your device. No AI, no internet needed." back>
      <Stack gap={space.md}>
        <Card accent onPress={() => router.push('/lab/practice')} label="Practice mode: random questions on these topics, checked at once with the working" testID="lab-practice-entry">
          <Row>
            <Target size={22} color={c.accent} />
            <View style={{ flex: 1 }}>
              <T variant="h3">Practice mode</T>
              <T variant="small" tone="muted">
                Random exam-style questions on these topics. Type your answer and see the full working.
              </T>
            </View>
            <ChevronRight size={20} color={c.textFaint} />
          </Row>
        </Card>
        <Input value={q} onChangeText={setQ} placeholder="Search the lab, e.g. K-map, subnet, FIRST" accessibilityLabel="Search the lab" autoCapitalize="none" autoCorrect={false} testID="labs-search" />
        <Row wrap gap={space.xs}>
          <Chip label={`All (${SIMS.length})`} selected={!subject} onPress={() => setSubject(null)} testID="labs-tag-all" />
          {SUBJECTS.map((tag) => (
            <Chip key={tag} label={tag} selected={subject === tag} onPress={() => setSubject(subject === tag ? null : tag)} testID={`labs-tag-${slug(tag)}`} />
          ))}
        </Row>
        <T variant="caption" tone="muted" accessibilityLiveRegion="polite" testID="labs-count">
          {shown.length === SIMS.length ? `${SIMS.length} simulations in ${SUBJECTS.length} subjects` : `Showing ${shown.length} of ${SIMS.length}`}
        </T>
        {groups.map((g) => (
          <Stack key={g.tag} gap={space.sm}>
            <SectionHeader title={g.tag} />
            {g.sims.map((s) => (
              <Card key={s.title} onPress={() => router.push(s.href)} testID={`lab-${s.title.toLowerCase().split(/[ :']/)[0]}`}>
                <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <s.icon size={22} color={c.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T variant="h3">{s.title}</T>
                    <T variant="small" tone="muted">
                      {s.desc}
                    </T>
                  </View>
                </Row>
              </Card>
            ))}
          </Stack>
        ))}
        {shown.length ? null : (
          <Card>
            <Stack gap={space.xs}>
              <T variant="bodyStrong" testID="labs-empty">
                Nothing in the lab matches “{q.trim()}”.
              </T>
              <T variant="small" tone="muted">
                Try a shorter word, or choose All. For topics the lab does not cover, ask the AI tutor.
              </T>
            </Stack>
          </Card>
        )}
        <T variant="small" tone="muted">
          Every step is calculated by tested code in the app, not generated by AI, so what you see is exactly what the algorithm does.
        </T>
      </Stack>
    </Screen>
  );
}
