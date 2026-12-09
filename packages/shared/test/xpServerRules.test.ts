import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { XP_RULES } from '../src/xp';

// The database writes XP amounts and enforces daily caps itself (ADR-134). Its table must match the app's.
describe('server XP rules', () => {
  const sql = String.fromCharCode(...fs.readFileSync(path.join(__dirname, '..', '..', '..', 'supabase', 'migrations', '20261209110000_xp_server_checks.sql')).filter((b) => b < 128));
  const rows = [...sql.matchAll(/\('([a-z_]+)',\s*(\d+),\s*(\d+)\)/g)].map((m) => [m[1]!, { amount: Number(m[2]), dailyCap: Number(m[3]) }] as const);

  it('lists exactly the kinds the app awards', () => {
    expect(rows.map((r) => r[0]).sort()).toEqual(Object.keys(XP_RULES).sort());
  });

  it('uses the same amount and daily cap for every kind', () => {
    for (const [kind, rule] of rows) {
      const app = XP_RULES[kind as keyof typeof XP_RULES];
      expect({ kind, amount: rule.amount, dailyCap: rule.dailyCap }).toEqual({ kind, amount: app.amount, dailyCap: app.dailyCap });
    }
  });
});
