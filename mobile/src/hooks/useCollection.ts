import { useMemo } from 'react';
import { live, useDb } from '@/stores/db';
import type { CollectionName, Models } from '@/types/models';

/** Live records of a collection, optionally filtered and sorted. Re-renders only when that collection changes. */
export function useCollection<K extends CollectionName>(
  col: K,
  opts: { filter?: (r: Models[K]) => boolean; sort?: (a: Models[K], b: Models[K]) => number } = {},
  deps: unknown[] = [],
): Models[K][] {
  const map = useDb((s) => s.data[col]);
  // deps are primitive values (ids); a string key keeps the dependency list static.
  const depKey = JSON.stringify(deps);
  return useMemo(() => {
    let list = live(map as Record<string, Models[K]>);
    if (opts.filter) list = list.filter(opts.filter);
    if (opts.sort) list = [...list].sort(opts.sort);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, depKey]);
}

export function useRecord<K extends CollectionName>(col: K, id: string | undefined | null): Models[K] | undefined {
  return useDb((s) => {
    if (!id) return undefined;
    const r = s.data[col][id];
    return r && !r.deletedAt ? r : undefined;
  });
}

export const byUpdatedDesc = (a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt);
