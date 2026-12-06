/** Parse "front :: back", "front<TAB>back" or "Term: meaning" lines. */
export function parseCardLines(text: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let parts: string[] | null = null;
    if (line.includes('::')) parts = line.split('::');
    else if (line.includes('\t')) parts = line.split('\t');
    else if (/^[^:]{2,80}:\s+\S/.test(line)) parts = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)];
    if (!parts || parts.length < 2) continue;
    const front = parts[0]!.trim().slice(0, 500);
    const back = parts.slice(1).join(' ').trim().slice(0, 2000);
    const key = front.toLowerCase();
    if (front && back && !seen.has(key)) {
      seen.add(key);
      out.push({ front, back });
    }
  }
  return out;
}
