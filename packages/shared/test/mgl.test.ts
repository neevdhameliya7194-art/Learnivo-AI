import { describe, expect, it } from 'vitest';
import { MGL_MODES, mglCompatible, mglJoin, parseMgl, solveMgl, type MglMode } from '../src/mgl';

const TREE = 'DB: A1 A2; A1: Fa Fb; A2: Fc; Fa: ra1 ra2; Fb: rb1; Fc: rc1 rc2';
const run = (steps: string, tree = TREE) => {
  const p = parseMgl(tree, steps);
  if (!p.values) throw new Error(p.error);
  return solveMgl(p.values);
};

describe('Multiple granularity locking', () => {
  it('the compatibility matrix and the join of two modes', () => {
    const table = MGL_MODES.map((a) => MGL_MODES.map((b) => (mglCompatible(a, b) ? 'y' : '-')).join('')).join(' ');
    expect(table).toBe('yyyy- yy--- y-y-- y---- -----');
    for (const a of MGL_MODES) for (const b of MGL_MODES) expect(mglCompatible(a, b)).toBe(mglCompatible(b, a));
    expect(mglJoin('IX', 'S')).toBe('SIX');
    expect(mglJoin('IS', 'IX')).toBe('IX');
    expect(mglJoin('SIX', 'IX')).toBe('SIX');
    expect(mglJoin('S', 'X')).toBe('X');
  });

  it('intention locks on the way down, a clash, and a wake-up on release', () => {
    const r = run('T1 X ra2; T2 S Fb; T3 S Fa; T4 X A2; release T1');
    expect(r.rows.map((x) => x.note)).toEqual([
      'Granted: IX on DB, IX on A1, IX on Fa, X on ra2.',
      'Granted: IS on DB, IS on A1, S on Fb.',
      'T3 needs S on Fa, which clashes with T1 (IX), so T3 waits, keeping IS on DB, IS on A1.',
      'Granted: IX on DB, X on A2.',
      'T1 releases its 4 locks. Then T3 S Fa is granted (IS on DB, IS on A1, S on Fa).',
    ]);
    expect(r.rows[2]!.waiting).toEqual(['T3']);
    expect(r.rows[3]!.locks.DB).toEqual({ T1: 'IX', T2: 'IS', T3: 'IS', T4: 'IX' });
    expect(r.answer).toBe('3 of 4 requests granted at once, 1 had to wait. Nobody is waiting at the end.');
  });

  it('S on a file and X on one of its records upgrades the file to SIX', () => {
    const r = run('T1 S Fa; T1 X ra1; T2 IS DB; T2 S ra2');
    expect(r.rows[1]!.note).toBe('Granted: IX on DB, IX on A1, SIX on Fa, X on ra1.');
    expect(r.rows[3]!.note).toBe('Granted: IS on DB, IS on A1, IS on Fa, S on ra2.');
  });

  it('a lock high in the tree blocks everything below it (implicit locks)', () => {
    const r = run('T1 X A1; T2 S rb1; T3 S rc1');
    expect(r.rows[1]!.note).toBe('T2 needs IS on A1, which clashes with T1 (X), so T2 waits, keeping IS on DB.');
    expect(r.rows[2]!.note).toBe('Granted: IS on DB, IS on A2, IS on Fc, S on rc1.');
  });

  it('a waiting transaction cannot act, and a cycle of waits is a deadlock', () => {
    const r = run('T1 S Fa; T2 S Fb; T1 X Fb; T2 X Fa; T1 S rc1');
    expect(r.rows[2]!.note).toBe('T1 needs X on Fb, which clashes with T2 (S), so T1 waits, keeping IX on DB, IX on A1.');
    expect(r.rows[4]!.note).toBe('T1 is waiting, so it cannot do anything else yet. Nothing changes.');
    expect(r.deadlock).toEqual(['T1', 'T2']);
    expect(r.answer).toBe('2 of 4 requests granted at once, 2 had to wait. Still waiting at the end: T1, T2 — a deadlock: T1 → T2 → T1.');
  });

  it('random schedules never break the protocol (independent check)', () => {
    let seed = 11;
    const rnd = (m: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % m;
    };
    const names = ['DB', 'A1', 'A2', 'Fa', 'Fb', 'Fc', 'ra1', 'ra2', 'rb1', 'rc1', 'rc2'];
    const parent: Record<string, string> = { A1: 'DB', A2: 'DB', Fa: 'A1', Fb: 'A1', Fc: 'A2', ra1: 'Fa', ra2: 'Fa', rb1: 'Fb', rc1: 'Fc', rc2: 'Fc' };
    const atLeast = (held: MglMode | undefined, need: MglMode) => !!held && mglJoin(held, need) === held;
    for (let i = 0; i < 400; i++) {
      const steps = Array.from({ length: 4 + rnd(10) }, () => (rnd(5) === 0 ? `release T${1 + rnd(3)}` : `T${1 + rnd(3)} ${MGL_MODES[rnd(5)]} ${names[rnd(names.length)]}`)).join('; ');
      const r = run(steps);
      for (const row of r.rows)
        for (const [node, held] of Object.entries(row.locks)) {
          const entries = Object.entries(held);
          // Different transactions on one node always have compatible modes.
          for (const [ta, ma] of entries) for (const [tb, mb] of entries) if (ta !== tb) expect(mglCompatible(ma, mb)).toBe(true);
          // Every lock below the root is covered by the right intention lock on the parent.
          if (parent[node])
            for (const [tx, m] of entries) expect(atLeast(row.locks[parent[node]!]?.[tx], m === 'S' || m === 'IS' ? 'IS' : 'IX')).toBe(true);
        }
    }
  });

  it('every error message', () => {
    const err = (tree: string, steps = 'T1 S DB') => parseMgl(tree, steps).error;
    expect(err(' ')).toBe('Describe the tree as parent: children, such as DB: A1 A2; A1: Fa Fb.');
    expect(err('DB A1')).toBe('"DB A1" should look like parent: child child, such as A1: Fa Fb (names up to 6 letters or digits).');
    expect(err('DB: A-1')).toBe('"A-1" is not a node name. Use up to 6 letters or digits, starting with a letter.');
    expect(err('DB: A1; DB: A2')).toBe('DB is listed as a parent twice. Put all its children on one line.');
    expect(err('DB: A1; A2: A1')).toBe('A1 has two parents (or is its own parent). Each node sits under exactly one parent.');
    expect(err('DB: A1; X: Y')).toBe('The tree needs one root, but DB and X have no parent.');
    expect(err('A: B; B: A')).toBe('The tree has a cycle: every node has a parent.');
    expect(err('DB: a b c d e f g h i j k l m n o p')).toBe('Use at most 16 nodes.');
    expect(err('DB: A; A: B; B: C; C: D')).toBe('Use at most 4 levels.');
    expect(err(TREE, ' ')).toBe('Type the requests, such as T1 S ra1; T2 X Fb; release T1.');
    expect(err(TREE, Array(25).fill('T1 S DB').join(';'))).toBe('Use at most 24 steps.');
    expect(err(TREE, 'T1 lock DB please')).toBe('"T1 lock DB please" is not understood. Write T1 S ra1 (transaction, mode, node) or release T1.');
    expect(err(TREE, 'T1 Q DB')).toBe('"Q" is not a lock mode. Use IS, IX, S, SIX or X.');
    expect(err(TREE, 'T1 S zz')).toBe('"zz" is not in the tree. The nodes are DB, A1, Fa, ra1, ra2, Fb, rb1, A2, Fc, rc1, rc2.');
    expect(parseMgl(TREE, 't1 six fa; commit t1').values?.steps).toEqual([{ kind: 'lock', tx: 'T1', mode: 'SIX', node: 'Fa' }, { kind: 'release', tx: 'T1' }]);
  });
});
