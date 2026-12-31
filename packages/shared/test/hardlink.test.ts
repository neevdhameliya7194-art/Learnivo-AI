import { describe, expect, it } from 'vitest';
import { HARDLINK_EXAMPLES, parseHardlink, solveHardlink } from '../src/hardlink';

const run = (text: string) => {
  const p = parseHardlink(text);
  if (!p.values) throw new Error(p.error);
  return solveHardlink(p.values, p.lines!);
};
const notes = (text: string) => run(text).frames.map((f) => f.note);

describe('hard links and symbolic links', () => {
  it('a hard link keeps the data alive, a symbolic link does not', () => {
    const r = run(HARDLINK_EXAMPLES[0]!.commands);
    expect(r.frames[2]!.inodes).toEqual([{ id: 11, kind: 'file', links: 2, body: 'hello' }]);
    expect(r.frames[4]!.note).toBe('The name a is removed. Inode 11 still has 1 name, so its data stays.');
    expect(r.frames[5]!.note).toBe('Prints “hello” from inode 11.');
    expect(r.frames[6]!.note).toBe('Error: s: No such file or directory. The link is there, but a is not.');
    expect(r.answer).toBe('At the end 2 names lead to 2 inodes. s is a link that leads nowhere.');
  });

  it('a dangling link works again when the name returns', () => {
    const r = run(HARDLINK_EXAMPLES[1]!.commands);
    expect(r.frames.at(-1)!.note).toBe('Prints “two”, read through a from inode 13.');
    expect(r.dangling).toEqual([]);
  });

  it('writing through a link changes the file for every name', () => {
    const n = notes(HARDLINK_EXAMPLES[2]!.commands);
    expect(n[4]).toBe('s leads to b. Inode 11 now holds “new”. All 2 of its names show the change.');
    expect(n[5]).toBe('Prints “new” from inode 11.');
    expect(notes('ln -s a s\necho hi > s')[2]).toBe('s leads to a. a does not exist, so a new inode 12 is made with 1 name.');
  });

  it('links in a circle, and shell errors', () => {
    const r = run(HARDLINK_EXAMPLES[3]!.commands);
    expect(r.frames.at(-1)!.note).toBe('Error: x: Too many levels of symbolic links.');
    expect(r.answer).toBe('At the end 2 names lead to 2 inodes. x and y are links that lead nowhere.');
    expect(notes('rm a')[1]).toBe('Error: a: No such file or directory.');
    expect(notes('echo x > a\nln a a')[2]).toBe('Error: a: File exists.');
    expect(notes('echo x > a\nmv a a')[2]).toBe('Error: a and a are the same file.');
    expect(run('echo x > a\nrm a').answer).toBe('At the end the directory is empty and every inode is free.');
    expect(run('echo x > a').answer).toBe('At the end 1 name leads to 1 inode.');
  });

  it('mv replaces a name and may free its inode', () => {
    const n = notes('echo x > a\necho y > b\nmv a b\ncat b');
    expect(n[3]).toBe('Inode 11 is now called b. Only the name moves. The old b is replaced. That was the last name of inode 12, so it is freed.');
    expect(n[4]).toBe('Prints “x” from inode 11.');
  });

  it('agrees with shared objects on 500 random scripts', () => {
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const names = ['a', 'b', 'c', 's'];
    type Obj = { file: boolean; text: string };
    for (let k = 0; k < 500; k++) {
      const script: string[] = [];
      const dir: Record<string, Obj | undefined> = {};
      const want: string[] = [];
      // At most five links in a chain, since only four names exist.
      const end = (n: string): string | null => {
        for (let i = 0; i < 9; i++) {
          const o = dir[n];
          if (!o || o.file) return n;
          n = o.text;
        }
        return null;
      };
      for (let i = 0; i < 12; i++) {
        const [x, y, w] = [names[rnd(4)]!, names[rnd(4)]!, `w${i}`];
        const what = rnd(6);
        script.push([`echo ${w} > ${x}`, `ln ${x} ${y}`, `ln -s ${x} ${y}`, `mv ${x} ${y}`, `rm ${x}`, `cat ${x}`][what]!);
        let ok = true;
        if (what === 0) {
          const e = end(x);
          if (e === null) ok = false;
          else if (dir[e]) dir[e]!.text = w;
          else dir[e] = { file: true, text: w };
        } else if (what === 1) (ok = !!dir[x] && !dir[y]) && (dir[y] = dir[x]);
        else if (what === 2) (ok = !dir[y]) && (dir[y] = { file: false, text: x });
        else if (what === 3) {
          ok = !!dir[x] && x !== y;
          if (ok) [dir[y], dir[x]] = [dir[x], undefined];
        } else if (what === 4) (ok = !!dir[x]) && (dir[x] = undefined);
        else ok = end(x) !== null && !!dir[end(x)!];
        want.push(ok ? 'ok' : 'error');
      }
      const r = run(script.join('\n'));
      expect(r.frames.slice(1).map((f) => (f.failed ? 'error' : 'ok'))).toEqual(want);
      const last = r.frames.at(-1)!;
      expect(last.names.map((n) => n.name)).toEqual(names.filter((n) => dir[n]));
      expect(last.inodes.length).toBe(new Set(names.map((n) => dir[n]).filter(Boolean)).size);
      for (const { name, inode } of last.names) {
        const node = last.inodes.find((v) => v.id === inode)!;
        expect([node.kind === 'file', node.body, node.links]).toEqual([dir[name]!.file, dir[name]!.text, names.filter((n) => dir[n] === dir[name]).length]);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseHardlink('').error).toBe('Write 1 to 12 commands, one on each line.');
    expect(parseHardlink('touch a').error).toBe('Line 1: use echo word > name, ln a b, ln -s a b, mv a b, rm a or cat a. Names have 1 to 6 letters or digits.');
    expect(parseHardlink('rm ..').error).toBe('Line 1: . and .. are directories. This lab has only files.');
    expect(parseHardlink('ln a b\nln c d\nln e f\nrm g').error).toBe('Use at most 6 different names, so that the picture stays readable.');
  });
});
