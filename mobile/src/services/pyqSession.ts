/**
 * The question list the PYQ question screen walks through (ADR-279), and the student's question-screen
 * settings (kept on this device).
 */
import type { PyqExamId } from '@learnivo/shared';
import { create } from 'zustand';
import { storage } from '@/storage/backend';

export interface PyqSession {
  exam: PyqExamId;
  /** Breadcrumb, e.g. "JEE Main › Electrostatics". */
  title: string;
  ids: readonly string[];
}

export const usePyqSession = create<{ session: PyqSession | null; set: (s: PyqSession) => void }>((set) => ({ session: null, set: (session) => set({ session }) }));

export type TextSize = 'small' | 'medium' | 'large' | 'xlarge';
export interface PyqSettings {
  /** Start the question timer as soon as a question opens. */
  autoTimer: boolean;
  /** Say only right or wrong after checking; the answer stays hidden until "Show answer". */
  hideAnswer: boolean;
  /** Open a question already attempted straight on its solution. */
  solutionMode: boolean;
  /** Show the student's own note on a question every time it opens. */
  showNote: boolean;
  textSize: TextSize;
}
export const DEFAULT_PYQ_SETTINGS: PyqSettings = { autoTimer: true, hideAnswer: false, solutionMode: false, showNote: true, textSize: 'medium' };
const KEY = 'pyq-settings';

export const usePyqSettings = create<{ settings: PyqSettings; loaded: boolean; update: (p: Partial<PyqSettings>) => void }>((set, get) => ({
  settings: DEFAULT_PYQ_SETTINGS,
  loaded: false,
  update: (p) => {
    const settings = { ...get().settings, ...p };
    set({ settings });
    void storage.setMeta(KEY, JSON.stringify(settings)).catch(() => undefined);
  },
}));

let loading = false;
export function loadPyqSettings(): void {
  if (loading) return;
  loading = true;
  void storage
    .getMeta(KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PyqSettings>;
      usePyqSettings.setState((s) => ({ settings: { ...DEFAULT_PYQ_SETTINGS, ...parsed, ...(s.loaded ? s.settings : {}) }, loaded: true }));
    })
    .catch(() => undefined);
}

export const TEXT_SCALE: Record<TextSize, number> = { small: 0.9, medium: 1, large: 1.15, xlarge: 1.3 };
