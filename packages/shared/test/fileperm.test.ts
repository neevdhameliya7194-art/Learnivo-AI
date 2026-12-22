import { describe, expect, it } from 'vitest';
import { filePermAccess, filePermOctal, filePermText, parseFilePerm, solveFilePerm } from '../src/fileperm';

const run = (mode: string, command: string, directory = false, umask = '022') => {
  const p = parseFilePerm(mode, directory, command, umask);
  if (!p.values) throw new Error(p.error);
  return solveFilePerm(p.values);
};
const oct = (mode: string, command: string, directory = false, umask = '022') => filePermOctal(run(mode, command, directory, umask).after);

describe('UNIX file permissions', () => {
  it('octal and letters are the same thing, for every mode', () => {
    expect(filePermText(0o754)).toBe('rwxr-xr--');
    expect(filePermText(0o4755)).toBe('rwsr-xr-x');
    expect(filePermText(0o1777)).toBe('rwxrwxrwt');
    expect(filePermText(0o7000)).toBe('--S--S--T');
    for (let m = 0; m < 0o10000; m++) {
      expect(parseFilePerm(filePermText(m), false, '000', '0').values!.mode).toBe(m);
      expect(parseFilePerm(filePermOctal(m), false, '000', '0').values!.mode).toBe(m);
    }
  });

  it('textbook chmod commands', () => {
    expect(oct('664', 'u+x,go-w')).toBe('744');
    expect(oct('rw-r--r--', '750')).toBe('750');
    expect(oct('777', 'o=')).toBe('770');
    expect(oct('640', 'a+x')).toBe('751');
    expect(oct('754', 'g=u')).toBe('774');
    expect(oct('754', 'o=g-x')).toBe('754');
  });

  it('X, special bits, several actions in a clause, and letters left out', () => {
    expect(oct('644', 'a+X')).toBe('644');
    expect(oct('744', 'a+X')).toBe('755');
    expect(oct('644', 'a+X', true)).toBe('755');
    expect(oct('755', 'u+s')).toBe('4755');
    expect(oct('755', 'g+s', true)).toBe('2755');
    expect(oct('777', '+t', true)).toBe('1777');
    expect(oct('4755', 'u-s')).toBe('755');
    expect(oct('4755', 'u=rwx')).toBe('755');
    expect(oct('644', 'u+x-w')).toBe('544');
    // Without u, g, o or a the umask protects its bits.
    expect(oct('444', '+w')).toBe('644');
    expect(oct('444', 'a+w')).toBe('666');
  });

  it('single clauses agree with working bit by bit', () => {
    for (let m = 0; m < 512; m += 7)
      for (const who of ['u', 'g', 'o', 'ug', 'go', 'uo', 'a'])
        for (const op of ['+', '-', '='])
          for (const perms of ['', 'r', 'w', 'x', 'rw', 'rx', 'wx', 'rwx']) {
            let want = 0;
            'ugo'.split('').forEach((c, k) =>
              'rwx'.split('').forEach((p, j) => {
                const bit = 1 << (8 - 3 * k - j);
                const had = (m & bit) !== 0;
                const hit = who === 'a' || who.includes(c);
                const on = !hit ? had : op === '=' ? perms.includes(p) : perms.includes(p) ? op === '+' : had;
                if (on) want |= bit;
              }),
            );
            expect(run(filePermOctal(m), `${who}${op}${perms}`).after).toBe(want);
          }
  });

  it('umask clears bits; it does not subtract', () => {
    const r = run('644', '644', false, '033');
    expect(filePermOctal(r.newFile)).toBe('644');
    expect(filePermOctal(r.newDirectory)).toBe('744');
    expect(run('644', '644', false, '27').lines.at(-1)).toBe('With umask 027, a new file starts as 666 with those bits cleared: 640 (rw-r-----). A new directory starts from 777: 750 (rwxr-x---).');
  });

  it('only the first class that fits is checked', () => {
    expect(filePermAccess(0o077, false, 'owner')).toEqual({ r: false, w: false, x: false, text: 'Only the bits for the owner (---) count, even though a later class allows more. They can do nothing with it.' });
    expect(filePermAccess(0o754, false, 'group').text).toBe('Only the bits for the group (r-x) count. They can read it and run it.');
    expect(filePermAccess(0o644, false, 'root')).toMatchObject({ r: true, w: true, x: false });
    expect(filePermAccess(0o755, true, 'other').text).toBe('Only the bits for others (r-x) count. They can list the names and enter it to reach files inside.');
    expect(filePermAccess(0o772, true, 'other').text).toBe('Only the bits for others (-w-) count. They can do nothing with it. Write without execute is useless on a directory.');
  });

  it('clear mistakes', () => {
    const e = (m: string, c: string, u = '022') => parseFilePerm(m, false, c, u).error;
    expect(e('888', '644')).toBe('Write the starting mode as 3 or 4 octal digits like 644, or as 9 letters like rw-r--r--.');
    expect(e('644', '')).toBe('Type what follows chmod, like u+x,go-w or 750.');
    expect(e('644', '789')).toBe('"789" is not a mode: use 3 or 4 digits from 0 to 7.');
    expect(e('644', 'u+x,z+w')).toBe('"z+w" is not a chmod clause. Use u, g, o or a, then +, − or =, then r, w, x, X, s or t, like go-w.');
    expect(e('644', '644', '9')).toBe('The umask must be up to 3 octal digits, like 022.');
  });
});
