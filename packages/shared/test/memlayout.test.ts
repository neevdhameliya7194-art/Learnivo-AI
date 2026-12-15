import { describe, expect, it } from 'vitest';
import { hex2, hexAddr, parseMemLayout, solveMemLayout, type MemField } from '../src/memlayout';

const run = (f: string, v = '0x12345678', b = '0x1000') => {
  const p = parseMemLayout(f, v, b);
  if (!p.values) throw new Error(p.error);
  return solveMemLayout(p.values);
};

/** Size of a struct with fields in the given order, by walking byte by byte. */
function walk(fields: MemField[]): number {
  let off = 0;
  for (const f of fields) {
    while (off % f.elem) off++;
    off += f.elem * f.count;
  }
  const a = Math.max(...fields.map((f) => f.elem));
  while (off % a) off++;
  return off;
}

function perms<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

describe('Memory layout: struct padding and byte order', () => {
  it('textbook: char, int, short takes 12 bytes; largest first takes 8', () => {
    const r = run('char a; int b; short c');
    expect(r.placed.map((p) => [p.offset, p.padBefore])).toEqual([
      [0, 0],
      [4, 3],
      [8, 0],
    ]);
    expect([r.size, r.data, r.padding, r.tail, r.align, r.bestSize]).toEqual([12, 7, 5, 2, 4, 8]);
    expect(r.answer).toBe('The struct takes 12 bytes (7 of data and 5 of padding), aligned to 4; ordered largest first it would take 8. 0x12345678 at 0x1000 is stored 78 56 34 12 in little endian and 12 34 56 78 in big endian.');
  });

  it('textbook: char, double, int takes 24 bytes; double, int, char is already best at 16', () => {
    expect(run('char c; double d; int i').size).toBe(24);
    const r = run('double d; int i; char c', '0x0102030405060708', '2000');
    expect(r.size).toBe(16);
    expect(r.tail).toBe(3);
    expect(r.little).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    expect(r.answer).toBe('The struct takes 16 bytes (13 of data and 3 of padding), aligned to 8; its fields are already largest first. 0x0102030405060708 at 0x2000 is stored 08 07 06 05 04 03 02 01 in little endian and 01 02 03 04 05 06 07 08 in big endian.');
  });

  it('arrays, pointers, unsigned and long long; equal sizes cannot be improved', () => {
    const r = run('char name[5]; int* p; short s', '0x7F');
    expect(r.input.fields.map((f) => f.type)).toEqual(['char[5]', 'int*', 'short']);
    expect([r.size, r.bestSize]).toEqual([24, 16]);
    expect(run('unsigned int a; long long b; void *q').size).toBe(24);
    const same = run('short a; char b; char c; int d');
    expect([same.size, same.bestSize]).toEqual([8, 8]);
    expect(same.answer).toContain('reordering cannot make it smaller.');
  });

  it('value width rounds up to 1, 2, 4 or 8 bytes', () => {
    expect(run('int a', 'ABC').big).toEqual([0x0a, 0xbc]);
    expect(run('int a', '123456').big).toEqual([0, 0x12, 0x34, 0x56]);
    expect(run('int a', '0x1ff').little).toEqual([0xff, 0x01]);
    expect(hex2(10)).toBe('0A');
    expect(hexAddr(4096)).toBe('0x1000');
  });

  it('random structs: offsets aligned and in order, size matches a byte walk, best order is the minimum over all orders', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const types = ['char', 'short', 'int', 'double', 'char*'];
    for (let t = 0; t < 120; t++) {
      const n = 1 + Math.floor(rnd() * 5);
      const decl = Array.from({ length: n }, (_, i) => {
        const ty = types[Math.floor(rnd() * types.length)]!;
        const arr = rnd() < 0.25 ? `[${1 + Math.floor(rnd() * 4)}]` : '';
        return `${ty} f${i}${arr}`;
      }).join('; ');
      const r = run(decl);
      const fs = r.input.fields;
      let end = 0;
      for (const p of r.placed) {
        expect(p.offset % fs[p.field]!.elem).toBe(0);
        expect(p.offset).toBeGreaterThanOrEqual(end);
        end = p.offset + p.size;
      }
      expect(r.size).toBe(walk(fs));
      expect(r.size % r.align).toBe(0);
      expect(r.bestSize).toBe(Math.min(...perms(fs).map(walk)));
      expect(r.padding).toBe(r.size - r.data);
    }
  });

  it('every error message', () => {
    expect(parseMemLayout(' ; ', '1', '0').error).toBe('Enter the struct fields, such as char a; int b; short c.');
    expect(parseMemLayout(Array.from({ length: 11 }, (_, i) => `int f${i}`).join(';'), '1', '0').error).toBe('Use at most 10 fields.');
    expect(parseMemLayout('int', '1', '0').error).toBe('“int” is not a field: write a type and a name, such as int b or char name[8].');
    expect(parseMemLayout('intb', '1', '0').error).toBe('“intb” is not a field: write a type and a name, such as int b or char name[8].');
    expect(parseMemLayout('long double x', '1', '0').error).toBe('long double differs between compilers; use double.');
    expect(parseMemLayout('byte x', '1', '0').error).toBe('“byte” is not a known type: use char, short, int, long, float, double or a pointer such as int*.');
    expect(parseMemLayout('node *next', '1', '0').error).toBe('“node” is not a known type: use char, short, int, long, float, double or a pointer such as int*.');
    expect(parseMemLayout('char a[0]', '1', '0').error).toBe('An array has 1 to 64 elements; a has 0.');
    expect(parseMemLayout('char a[65]', '1', '0').error).toBe('An array has 1 to 64 elements; a has 65.');
    expect(parseMemLayout('char a; int a', '1', '0').error).toBe('The field a appears twice.');
    expect(parseMemLayout('int a', '0xG1', '0').error).toBe('The value is a hexadecimal number of up to 16 digits, such as 0x12345678.');
    expect(parseMemLayout('int a', '12345678123456781', '0').error).toBe('The value is a hexadecimal number of up to 16 digits, such as 0x12345678.');
    expect(parseMemLayout('int a', '1', 'zz').error).toBe('The start address is a hexadecimal number of up to 8 digits, such as 0x1000.');
  });
});
