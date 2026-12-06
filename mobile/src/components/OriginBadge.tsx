import { Badge } from './ui/core';
import type { Origin } from '@/types/models';

/** Always shows where content came from, so AI output is never ambiguous. */
export function OriginBadge({ origin, provider, demo }: { origin: Origin; provider?: string | null; demo?: boolean }) {
  if (demo || origin === 'demo') return <Badge label="Sample" tone="warning" />;
  switch (origin) {
    case 'ai':
      return <Badge label={provider ? `AI · ${provider}` : 'AI-generated'} tone="secondary" />;
    case 'tutor':
      return <Badge label={provider ? `Tutor · ${provider}` : 'From tutor'} tone="secondary" />;
    case 'offline':
      return <Badge label="Offline extract (not AI)" tone="muted" />;
    case 'import':
      return <Badge label="Imported" tone="muted" />;
    default:
      return <Badge label="Yours" tone="accent" />;
  }
}
