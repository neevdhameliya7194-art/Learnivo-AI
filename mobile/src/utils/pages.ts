/** Parse a page selection like "3-7, 10, 12-13" into a sorted unique list (max 200 pages). */
export function parsePageRange(input: string, maxPage: number): number[] {
  const out = new Set<number>();
  for (const part of input.split(',')) {
    const p = part.trim();
    if (!p) continue;
    const m = /^(\d{1,4})\s*(?:-|–|to)\s*(\d{1,4})$/i.exec(p);
    if (m) {
      let a = Number(m[1]);
      let b = Number(m[2]);
      if (a > b) [a, b] = [b, a];
      for (let i = Math.max(1, a); i <= Math.min(maxPage, b) && out.size < 200; i++) out.add(i);
    } else if (/^\d{1,4}$/.test(p)) {
      const n = Number(p);
      if (n >= 1 && n <= maxPage) out.add(n);
    }
  }
  return [...out].sort((x, y) => x - y);
}
