/**
 * What a DELETE does when other rows refer to the deleted one: ON DELETE CASCADE, SET NULL or
 * NO ACTION on three foreign keys of a small fixed database. Deterministic, no AI.
 */

export type FkRule = 'CASCADE' | 'SET NULL' | 'NO ACTION';
export type FkKey = 'dept' | 'mentor' | 'loan';

export interface FkInput {
  dept: FkRule;
  mentor: FkRule;
  loan: FkRule;
  /** loan.student is declared NOT NULL. */
  notNull: boolean;
  /** Row to delete, such as "D:CSE" or "S:1". */
  target: string;
}

export interface FkRow {
  id: string;
  table: 'Dept' | 'Student' | 'Loan';
  name: string;
  /** Foreign key → the id of the row it refers to. */
  refs: { key: FkKey; to: string | null }[];
}

export interface FkStep {
  note: string;
  deleted: string[];
  /** "row|key" for each value set to NULL. */
  nulled: string[];
  blocked: string[];
}

export interface FkResult {
  input: FkInput;
  ok: boolean;
  steps: FkStep[];
  deleted: string[];
  nulled: string[];
  /** Rows that stop the delete. */
  blocked: string[];
  after: FkRow[];
  answer: string;
}

export const FK_RULES: FkRule[] = ['CASCADE', 'SET NULL', 'NO ACTION'];
export const FK_LABEL: Record<FkKey, string> = { dept: 'student.dept', mentor: 'student.mentor', loan: 'loan.student' };

export const FK_ROWS: FkRow[] = [
  { id: 'D:CSE', table: 'Dept', name: 'CSE', refs: [] },
  { id: 'D:ECE', table: 'Dept', name: 'ECE', refs: [] },
  { id: 'D:CIVIL', table: 'Dept', name: 'CIVIL', refs: [] },
  { id: 'S:1', table: 'Student', name: 'Asha', refs: [{ key: 'dept', to: 'D:CSE' }, { key: 'mentor', to: null }] },
  { id: 'S:2', table: 'Student', name: 'Ravi', refs: [{ key: 'dept', to: 'D:CSE' }, { key: 'mentor', to: 'S:1' }] },
  { id: 'S:3', table: 'Student', name: 'Meera', refs: [{ key: 'dept', to: 'D:ECE' }, { key: 'mentor', to: 'S:2' }] },
  { id: 'S:4', table: 'Student', name: 'Kabir', refs: [{ key: 'dept', to: 'D:ECE' }, { key: 'mentor', to: null }] },
  { id: 'L:101', table: 'Loan', name: '101', refs: [{ key: 'loan', to: 'S:1' }] },
  { id: 'L:102', table: 'Loan', name: '102', refs: [{ key: 'loan', to: 'S:2' }] },
  { id: 'L:103', table: 'Loan', name: '103', refs: [{ key: 'loan', to: 'S:3' }] },
];

export const FK_EXAMPLES: { label: string; input: FkInput }[] = [
  { label: 'A careful design', input: { dept: 'NO ACTION', mentor: 'SET NULL', loan: 'NO ACTION', notNull: true, target: 'D:CSE' } },
  { label: 'Cascade everywhere', input: { dept: 'CASCADE', mentor: 'CASCADE', loan: 'CASCADE', notNull: true, target: 'D:CSE' } },
  { label: 'NULL not allowed', input: { dept: 'CASCADE', mentor: 'SET NULL', loan: 'SET NULL', notNull: true, target: 'S:3' } },
];

export function fkName(id: string): string {
  const row = FK_ROWS.find((r) => r.id === id)!;
  return row.table === 'Loan' ? `loan ${row.name}` : row.name;
}

const listNames = (ids: string[]) => {
  const n = ids.map(fkName);
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
};

export function solveFkAction(input: FkInput): FkResult {
  const steps: FkStep[] = [];
  const deleted = [input.target];
  const nulled: string[] = [];
  const snap = (note: string, blocked: string[] = []) => steps.push({ note, deleted: [...deleted], nulled: [...nulled], blocked });
  snap(`DELETE marks ${fkName(input.target)}. Now look for rows that refer to it.`);

  // First the cascades, one round after another.
  let wave = [input.target];
  while (wave.length) {
    const found = FK_ROWS.filter((r) => !deleted.includes(r.id) && r.refs.some((f) => f.to !== null && wave.includes(f.to) && input[f.key] === 'CASCADE'));
    if (found.length) {
      const keys = [...new Set(found.flatMap((r) => r.refs.filter((f) => f.to !== null && wave.includes(f.to) && input[f.key] === 'CASCADE').map((f) => FK_LABEL[f.key])))];
      deleted.push(...found.map((r) => r.id));
      snap(`CASCADE on ${keys.join(' and ')}: ${listNames(found.map((r) => r.id))} ${found.length === 1 ? 'goes' : 'go'} too.`);
    }
    wave = found.map((r) => r.id);
  }

  // Then the rows that stay but refer to a deleted row.
  const left = FK_ROWS.filter((r) => !deleted.includes(r.id)).flatMap((r) => r.refs.filter((f) => f.to !== null && deleted.includes(f.to)).map((f) => ({ row: r, ...f })));
  const refuse = left.filter((f) => input[f.key] === 'NO ACTION');
  const cannot = left.filter((f) => input[f.key] === 'SET NULL' && f.key === 'loan' && input.notNull);
  const blocked = [...new Set([...refuse, ...cannot].map((f) => f.row.id))];
  if (blocked.length) {
    const why = refuse.length
      ? `${listNames([...new Set(refuse.map((f) => f.row.id))])} still ${new Set(refuse.map((f) => f.row.id)).size === 1 ? 'refers' : 'refer'} to a deleted row, and ${[...new Set(refuse.map((f) => FK_LABEL[f.key]))].join(' and ')} says NO ACTION`
      : `loan.student should become NULL in ${listNames(blocked)}, but the column is NOT NULL`;
    snap(`${why}. The whole DELETE is undone.`, blocked);
    return { input, ok: false, steps, deleted: [], nulled: [], blocked, after: FK_ROWS, answer: `The delete is refused, and nothing changes: ${why}.` };
  }
  for (const f of left) nulled.push(`${f.row.id}|${f.key}`);
  if (left.length) snap(`SET NULL: ${left.map((f) => `${FK_LABEL[f.key]} of ${fkName(f.row.id)}`).join(', ')} ${left.length === 1 ? 'becomes' : 'become'} NULL.`);
  else snap(deleted.length === 1 ? 'Nobody refers to it. The delete is finished.' : 'No row that stays refers to a deleted one. The delete is finished.');

  const after = FK_ROWS.filter((r) => !deleted.includes(r.id)).map((r) => ({ ...r, refs: r.refs.map((f) => (f.to !== null && deleted.includes(f.to) ? { ...f, to: null } : f)) }));
  const rows = deleted.length === 1 ? '1 row is deleted' : `${deleted.length} rows are deleted`;
  const nulls = nulled.length === 0 ? 'no value becomes NULL' : nulled.length === 1 ? '1 value becomes NULL' : `${nulled.length} values become NULL`;
  return { input, ok: true, steps, deleted, nulled, blocked: [], after, answer: `${rows}, and ${nulls}.` };
}
