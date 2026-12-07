export function prettyTopic(key: string): string {
  return key
    .split('/')
    // Only the first letter of a word is capitalised, so "booth's" does not become "Booth'S".
    .map((p) => p.replace(/(^|[\s(-])([a-z])/g, (_m, pre: string, ch: string) => pre + ch.toUpperCase()))
    .join(' › ');
}

export function shortDate(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function minutesLabel(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}
