/**
 * AI answer language (Profile → AI answer language): English by default, Hindi in Devanagari, or
 * Hinglish (Hindi in Roman script mixed with English terms). The app sends `answerLanguage` only for
 * Hindi or Hinglish. The field is named answerLanguage, not language, because the code route already
 * uses `language` for the programming language.
 *
 * Request schemas live in @learnivo/shared; each AI route here accepts the extra field by
 * intersecting its schema with AnswerLanguagePart, so an unknown value is a 400 like any other field.
 * Structured (JSON) answers keep their keys and fixed enum values in English; only text is translated.
 */
import { z, type ZodType } from 'zod';
import type { LlmMessage } from '../ai/client';

export const ANSWER_LANGUAGES = ['en', 'hi', 'hinglish'] as const;
export type AnswerLanguage = (typeof ANSWER_LANGUAGES)[number];

export const AnswerLanguagePart = z.object({ answerLanguage: z.enum(ANSWER_LANGUAGES).optional() });

/** The route's request schema plus the optional answer language. */
export function withAnswerLanguage<T>(schema: ZodType<T>): ZodType<T & { answerLanguage?: AnswerLanguage }> {
  return z.intersection(schema, AnswerLanguagePart) as unknown as ZodType<T & { answerLanguage?: AnswerLanguage }>;
}

const HINDI = `Answer language: Hindi. Write the whole answer in simple, everyday Hindi in Devanagari script (this replaces "Write in clear English"). Keep technical terms in English where students normally use them (for example "time complexity", "photosynthesis", "electric field"), optionally with a short Hindi gloss the first time. Keep formulas, units, symbols, chemical equations, numbers and code exactly in standard notation; code and code comments stay in English.`;

const HINGLISH = `Answer language: Hinglish. Write the answer in Hindi using Roman (English) letters, mixed naturally with English technical terms, the way Indian students talk (for example "Yeh algorithm har step mein array ko half kar deta hai, isliye time complexity O(log n) hai."). Do not use Devanagari script (this replaces "Write in clear English"). Keep formulas, units, symbols, chemical equations, numbers and code exactly in standard notation; code and code comments stay in English.`;

/** Extra rules for answers that are JSON for the app to read. */
const JSON_RULES = `This applies only to the text a student reads. The JSON must keep exactly the same keys and structure, with every key in English; values that are fixed choices (such as "easy", "medium", "hard", "high", "low", "steps", "chart", "bar", "line") stay exactly as specified in English.`;

export interface LanguageOptions {
  /** The answer is JSON parsed by the app. */
  json?: boolean;
  /** Extra fields that must stay in English, with a reason (e.g. search words). */
  keepEnglish?: string;
}

export function answerLanguageInstruction(lang: AnswerLanguage | undefined, opts: LanguageOptions = {}): string | null {
  if (!lang || lang === 'en') return null;
  return [lang === 'hi' ? HINDI : HINGLISH, opts.json ? JSON_RULES : '', opts.keepEnglish ?? ''].filter(Boolean).join('\n');
}

/** Appends the language rules to the system message (the prompts always start with one). */
export function applyAnswerLanguage(messages: LlmMessage[], lang: AnswerLanguage | undefined, opts: LanguageOptions = {}): LlmMessage[] {
  const rule = answerLanguageInstruction(lang, opts);
  if (!rule) return messages;
  const i = messages.findIndex((m) => m.role === 'system' && typeof m.content === 'string');
  if (i < 0) return [{ role: 'system', content: rule }, ...messages];
  return messages.map((m, j) => (j === i ? { ...m, content: `${m.content as string}\n${rule}` } : m));
}

/**
 * Devanagari text takes several times more tokens than English, so Hindi answers get more room
 * (half again as many output tokens), within the caller's cap.
 */
export function tokensForLanguage(maxTokens: number, lang: AnswerLanguage | undefined, cap = 16_000): number {
  return lang === 'hi' ? Math.min(cap, Math.round(maxTokens * 1.5)) : maxTokens;
}
