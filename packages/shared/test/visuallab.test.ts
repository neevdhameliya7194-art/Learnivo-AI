import { describe, expect, it } from 'vitest';
import {
  binarySearchFrames,
  bstHeight,
  bstInsertFrames,
  bstLayout,
  bstTraversal,
  determinant,
  fullAdder,
  gate,
  matMulFrames,
  neuronForward,
  parseMatrix,
  parseNumberList,
  rippleAdd,
  SAMPLE_GRAPH,
  sortFrames,
  traversalFrames,
  trainPerceptron,
  transpose,
  truthTable,
  type SortAlgorithm,
} from '../src';

const ALGOS: SortAlgorithm[] = ['bubble', 'insertion', 'selection', 'merge', 'quick'];

describe('sorting', () => {
  const cases = [[5, 3, 8, 1, 9, 2], [1, 2, 3, 4], [4, 3, 2, 1], [7, 7, 3, 7, 1], [-5, 0, 12, -5, 3, 99, -999, 42]];
  for (const algo of ALGOS) {
    it(`${algo} sort ends sorted, keeps the same numbers, and describes every step`, () => {
      for (const input of cases) {
        const frames = sortFrames(input, algo);
        const last = frames.at(-1)!;
        expect(last.array).toEqual([...input].sort((a, b) => a - b));
        expect(last.sorted).toHaveLength(input.length);
        // (Insertion and merge sort hold one value aside mid-step, so only the end is compared.)
        for (const f of frames) {
          expect(f.array).toHaveLength(input.length);
          expect(f.note.length).toBeGreaterThan(5);
        }
        // counters never go down
        frames.reduce((prev, f) => {
          expect(f.comparisons).toBeGreaterThanOrEqual(prev.comparisons);
          return f;
        });
      }
    });
  }

  it('bubble sort stops early on sorted input (n − 1 comparisons)', () => {
    expect(sortFrames([1, 2, 3, 4, 5], 'bubble').at(-1)!.comparisons).toBe(4);
  });

  it('selection sort always makes n(n−1)/2 comparisons', () => {
    expect(sortFrames([3, 1, 2, 5, 4], 'selection').at(-1)!.comparisons).toBe(10);
  });

  it('parses number lists with friendly errors', () => {
    expect(parseNumberList('5, 3 8;1')).toEqual({ values: [5, 3, 8, 1] });
    expect(parseNumberList('').error).toBeTruthy();
    expect(parseNumberList('1.5 2').error).toMatch(/whole/);
    expect(parseNumberList('7').error).toMatch(/at least 2/);
    expect(parseNumberList(Array.from({ length: 17 }, (_, i) => i).join(' ')).error).toMatch(/at most 16/);
    expect(parseNumberList('1 5000').error).toMatch(/between/);
  });
});

describe('binary search', () => {
  it('finds a present value within ⌈log2(n+1)⌉ steps', () => {
    const arr = [3, 9, 1, 14, 7, 21, 5, 11];
    for (const t of arr) {
      const frames = binarySearchFrames(arr, t);
      const last = frames.at(-1)!;
      expect(last.array[last.found!]).toBe(t);
      expect(frames.length - 1).toBeLessThanOrEqual(Math.ceil(Math.log2(arr.length + 1)));
    }
  });

  it('reports a missing value', () => {
    const last = binarySearchFrames([1, 3, 5], 4).at(-1)!;
    expect(last.found).toBeNull();
    expect(last.note).toMatch(/not in the list/);
  });
});

describe('graph traversal', () => {
  it('BFS visits level by level from A', () => {
    const frames = traversalFrames(SAMPLE_GRAPH, 'A', 'bfs');
    expect(frames.at(-1)!.visited).toEqual(['A', 'B', 'C', 'D', 'G', 'E', 'F']);
    expect(frames.at(-1)!.treeEdges).toHaveLength(SAMPLE_GRAPH.nodes.length - 1);
  });

  it('DFS goes deep first, alphabetically', () => {
    const frames = traversalFrames(SAMPLE_GRAPH, 'A', 'dfs');
    expect(frames.at(-1)!.visited).toEqual(['A', 'B', 'D', 'F', 'G', 'E', 'C']);
    expect(frames.at(-1)!.treeEdges).toHaveLength(SAMPLE_GRAPH.nodes.length - 1);
  });

  it('handles an unknown start node', () => {
    expect(traversalFrames(SAMPLE_GRAPH, 'Z', 'bfs')[0]!.note).toMatch(/no node Z/);
  });
});

describe('binary search tree', () => {
  it('inserts, ignores duplicates and gives correct traversals', () => {
    const frames = bstInsertFrames([50, 30, 70, 20, 40, 60, 80, 30]);
    const root = frames.at(-1)!.root!;
    expect(bstTraversal(root, 'inorder')).toEqual([20, 30, 40, 50, 60, 70, 80]);
    expect(bstTraversal(root, 'preorder')).toEqual([50, 30, 20, 40, 70, 60, 80]);
    expect(bstTraversal(root, 'postorder')).toEqual([20, 40, 30, 60, 80, 70, 50]);
    expect(bstHeight(root)).toBe(3);
    expect(frames.at(-1)!.note).toMatch(/duplicates/);
    // Earlier frames are snapshots, not changed by later inserts.
    expect(bstTraversal(frames[1]!.root, 'inorder')).toEqual([50]);
  });

  it('lays nodes out by in-order position and depth', () => {
    const root = bstInsertFrames([2, 1, 3]).at(-1)!.root;
    expect(bstLayout(root)).toEqual([
      { value: 2, x: 0.5, depth: 0 },
      { value: 1, x: 0, depth: 1, parent: 2 },
      { value: 3, x: 1, depth: 1, parent: 2 },
    ]);
  });
});

describe('matrices', () => {
  it('multiplies with one frame per cell and shows the dot product', () => {
    const { frames } = matMulFrames(
      [
        [1, 2],
        [3, 4],
      ],
      [
        [5, 6],
        [7, 8],
      ],
    );
    expect(frames.at(-1)!.result).toEqual([
      [19, 22],
      [43, 50],
    ]);
    expect(frames).toHaveLength(5);
    expect(frames[1]!.note).toBe('Row 1 of A · column 1 of B = 1×5 + 2×7 = 19.');
  });

  it('refuses incompatible shapes with a clear reason', () => {
    expect(matMulFrames([[1, 2]], [[1, 2]]).error).toMatch(/A has 2 columns but B has 1 row/);
  });

  it('computes determinants with working, and transposes', () => {
    expect(determinant([[4, 7], [2, 6]]).value).toBe(10);
    const d3 = determinant([
      [6, 1, 1],
      [4, -2, 5],
      [2, 8, 7],
    ]);
    expect(d3.value).toBe(-306);
    expect(d3.steps.at(-1)).toMatch(/= -306$/);
    expect(determinant([[1, 2, 3]]).error).toMatch(/square/);
    expect(transpose([[1, 2, 3]])).toEqual([[1], [2], [3]]);
  });

  it('parses matrices from rows of text', () => {
    expect(parseMatrix('1 2\n3 4').m).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(parseMatrix('1 2; 3 4').m).toHaveLength(2);
    expect(parseMatrix('1 2\n3').error).toMatch(/same number/);
    expect(parseMatrix('1 x').error).toMatch(/numbers only/);
  });
});

describe('logic circuits', () => {
  it('gates match their truth tables', () => {
    expect(truthTable('AND').map((r) => r.out)).toEqual([0, 0, 0, 1]);
    expect(truthTable('XOR').map((r) => r.out)).toEqual([0, 1, 1, 0]);
    expect(truthTable('NAND').map((r) => r.out)).toEqual([1, 1, 1, 0]);
    expect(truthTable('NOT').map((r) => r.out)).toEqual([1, 0]);
    expect(gate('XNOR', 1, 1)).toBe(1);
  });

  it('full adder and ripple-carry addition are correct for all inputs', () => {
    for (const a of [0, 1] as const)
      for (const b of [0, 1] as const)
        for (const c of [0, 1] as const) {
          const r = fullAdder(a, b, c);
          expect(r.sum + 2 * r.carry).toBe(a + b + c);
        }
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) expect(rippleAdd(x, y, 4).value).toBe(x + y);
    expect(rippleAdd(15, 1, 4).carryOut).toBe(1);
  });
});

describe('neuron', () => {
  it('computes a forward pass with working', () => {
    const r = neuronForward([1, 0], [0.5, -0.4], -0.2, 'step');
    expect(r.z).toBeCloseTo(0.3);
    expect(r.out).toBe(1);
    expect(neuronForward([2], [1], 0, 'sigmoid').out).toBeCloseTo(0.8808, 3);
    expect(neuronForward([-2], [1], 0, 'relu').out).toBe(0);
  });

  it('a perceptron learns AND and OR but never XOR', () => {
    expect(trainPerceptron('AND').at(-1)!.errors).toBe(0);
    expect(trainPerceptron('OR').at(-1)!.errors).toBe(0);
    const xor = trainPerceptron('XOR', 0.1, 20);
    expect(xor).toHaveLength(20);
    expect(xor.at(-1)!.errors).toBeGreaterThan(0);
  });
});
