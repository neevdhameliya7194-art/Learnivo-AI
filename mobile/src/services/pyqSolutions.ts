/**
 * AI-written worked solutions to official JEE Main questions (ADR-279). Written once at build time and
 * kept only when their final answer matched NTA's key; served as one small file per paper from
 * Learnivo's website and kept on the device after the first read, so they work offline too.
 */
import { Platform } from 'react-native';
import { SITE_URL } from './appUpdate';
import { storage } from '@/storage/backend';

const memory = new Map<string, Record<string, string>>();
const pending = new Map<string, Promise<Record<string, string>>>();

const urlOf = (paper: string) => `${Platform.OS === 'web' ? '' : SITE_URL}/pyq/solutions/${encodeURIComponent(paper)}.json`;

/** The checked solutions of one paper, by question id. Empty when none could be loaded. */
export function loadPaperSolutions(paper: string): Promise<Record<string, string>> {
  const hit = memory.get(paper);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(paper);
  if (!p) {
    p = (async () => {
      const key = `pyq-solutions:${paper}`;
      try {
        const res = await fetch(urlOf(paper));
        if (res.ok) {
          const json: unknown = await res.json();
          if (json && typeof json === 'object' && !Array.isArray(json)) {
            const clean: Record<string, string> = {};
            for (const [k, v] of Object.entries(json as Record<string, unknown>)) if (typeof v === 'string' && v.length < 8000) clean[k] = v;
            memory.set(paper, clean);
            void storage.setMeta(key, JSON.stringify(clean)).catch(() => undefined);
            return clean;
          }
        }
      } catch {
        // Offline: fall back to the copy saved on the device below.
      }
      try {
        const saved = await storage.getMeta(key);
        if (saved) {
          const parsed = JSON.parse(saved) as Record<string, string>;
          memory.set(paper, parsed);
          return parsed;
        }
      } catch {
        // Nothing saved yet.
      }
      return {};
    })().finally(() => pending.delete(paper));
    pending.set(paper, p);
  }
  return p;
}
