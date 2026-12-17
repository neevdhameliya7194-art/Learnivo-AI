/** Small helpers the board question banks are written with (ids follow the chapter id). */
import type { BoardQuestion, BoardShort } from './board';

export type Diff = 'easy' | 'medium' | 'hard';

export function mcq(
  chapter: string,
  n: number,
  difficulty: Diff,
  prompt: string,
  options: [string, string, string, string],
  answerIndex: 0 | 1 | 2 | 3,
  explanation: string,
): BoardQuestion {
  return { id: `${chapter}-q${String(n).padStart(2, '0')}`, chapter, source: 'original', difficulty, prompt, options, answerIndex, explanation };
}

export function short(chapter: string, n: number, marks: 2 | 3, prompt: string, model: string, points: string[]): BoardShort {
  return { id: `${chapter}-s${n}`, chapter, marks, prompt, model, points };
}
