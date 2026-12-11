/**
 * Zod schemas shared by the app and the backend:
 *  - API request/response contracts
 *  - AI output validators (quiz, flashcards, notes, mind map). Model output is
 *    untrusted: anything that fails validation is rejected, never shown as valid.
 */
import { z } from 'zod';

export const LIMITS = {
  messageChars: 8_000,
  historyMessages: 20,
  passageChars: 1_200,
  passages: 8,
  memoryItems: 10,
  memoryChars: 300,
  sourceTextChars: 24_000,
  /** Whole documents, only for a student who allowed Google Gemini to read them (long-document reader). ~75k tokens. */
  longSourceChars: 300_000,
  codeChars: 12_000,
  pdfBytes: 10 * 1024 * 1024,
} as const;

export const TUTOR_MODES = ['quick', 'deep', 'guided', 'exam', 'coding', 'viva', 'feynman', 'revision'] as const;
export type TutorMode = (typeof TUTOR_MODES)[number];

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(LIMITS.messageChars),
});

export const PassageSchema = z.object({
  id: z.string().max(200),
  docTitle: z.string().max(200),
  page: z.number().int().min(1).max(100_000),
  text: z.string().min(1).max(LIMITS.passageChars),
});
export type Passage = z.infer<typeof PassageSchema>;

export const ChatRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  mode: z.enum(TUTOR_MODES).default('quick'),
  messages: z.array(ChatMessageSchema).min(1).max(LIMITS.historyMessages),
  passages: z.array(PassageSchema).max(LIMITS.passages).optional(),
  memory: z.array(z.string().min(1).max(LIMITS.memoryChars)).max(LIMITS.memoryItems).optional(),
  academic: z
    .object({ branch: z.string().max(80).optional(), year: z.string().max(20).optional(), subject: z.string().max(80).optional() })
    .optional(),
  /** true when passages come from a private user document (privacy routing) */
  privateSource: z.boolean().optional(),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const GenerateRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  kind: z.enum(['notes', 'quiz', 'flashcards', 'mindmap']),
  topic: z.string().min(2).max(200),
  /** Over LIMITS.sourceTextChars needs allowGemini (the only free provider that can read that much at once). */
  sourceText: z.string().max(LIMITS.longSourceChars).optional(),
  count: z.number().int().min(3).max(40).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  privateSource: z.boolean().optional(),
  /** The student allowed Google Gemini (free tier; Google may use the content) to read their material. Default off. */
  allowGemini: z.boolean().optional(),
});
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

export const CodeRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  action: z.enum(['explain', 'debug', 'complexity', 'tests', 'hint']),
  language: z.string().min(1).max(30),
  code: z.string().min(1).max(LIMITS.codeChars),
  question: z.string().max(1000).optional(),
});
export type CodeRequest = z.infer<typeof CodeRequestSchema>;

// ---------- Assignment guide and written answers ----------

export const ASSIGNMENT_LIMITS = { briefChars: 6_000, draftChars: 24_000, answerChars: 12_000, questionChars: 2_000 } as const;

export const RubricCriterionSchema = z.object({
  id: z.string().min(1).max(20),
  name: z.string().min(1).max(120),
  maxMarks: z.number().positive().max(100),
  description: z.string().max(300).optional(),
});

const AssignmentBase = {
  requestId: z.string().min(8).max(64),
  title: z.string().min(2).max(200),
  brief: z.string().min(10).max(ASSIGNMENT_LIMITS.briefChars),
  wordTarget: z.number().int().min(100).max(20_000).optional(),
  academic: z.object({ branch: z.string().max(80).optional(), year: z.string().max(20).optional() }).optional(),
};

export const AssignmentRequestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('plan'), ...AssignmentBase, rubric: z.array(RubricCriterionSchema).max(12).optional() }),
  z.object({
    action: z.literal('feedback'),
    ...AssignmentBase,
    rubric: z.array(RubricCriterionSchema).min(1).max(12),
    draft: z.string().min(50).max(ASSIGNMENT_LIMITS.draftChars),
  }),
]);
export type AssignmentRequest = z.infer<typeof AssignmentRequestSchema>;

export const WrittenMarkRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  question: z.string().min(5).max(ASSIGNMENT_LIMITS.questionChars),
  maxMarks: z.number().positive().max(50),
  keyPoints: z.array(z.string().min(2).max(300)).max(15).optional(),
  answer: z.string().min(1).max(ASSIGNMENT_LIMITS.answerChars),
});
export type WrittenMarkRequest = z.infer<typeof WrittenMarkRequestSchema>;

// ---------- AI output validators ----------

const distinct = (arr: string[]) => new Set(arr.map((s) => s.trim().toLowerCase())).size === arr.length;

export const AiQuizQuestionSchema = z
  .object({
    prompt: z.string().min(5).max(600),
    options: z.array(z.string().min(1).max(300)).length(4),
    answerIndex: z.number().int().min(0).max(3),
    explanation: z.string().min(5).max(1200),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  })
  .refine((q) => distinct(q.options), { message: 'Options must be distinct' });

export const AiQuizSchema = z
  .object({
    title: z.string().min(2).max(200),
    questions: z.array(AiQuizQuestionSchema).min(1).max(25),
  })
  .refine((q) => distinct(q.questions.map((x) => x.prompt)), { message: 'Duplicate questions' });
export type AiQuiz = z.infer<typeof AiQuizSchema>;

export const AiFlashcardsSchema = z
  .object({
    cards: z
      .array(z.object({ front: z.string().min(2).max(300), back: z.string().min(1).max(800) }))
      .min(1)
      .max(40),
  })
  .refine((d) => distinct(d.cards.map((c) => c.front)), { message: 'Duplicate card fronts' })
  .refine((d) => d.cards.every((c) => c.front.trim().toLowerCase() !== c.back.trim().toLowerCase()), { message: 'Front and back must differ' });
export type AiFlashcards = z.infer<typeof AiFlashcardsSchema>;

export const AiNotesSchema = z.object({
  title: z.string().min(2).max(200),
  summary: z.string().min(10).max(6000),
  keyConcepts: z.array(z.object({ term: z.string().min(1).max(120), explanation: z.string().min(3).max(800) })).max(40),
  formulas: z.array(z.object({ name: z.string().max(120), expression: z.string().min(1).max(300), meaning: z.string().max(600) })).max(30).default([]),
  examples: z.array(z.string().min(3).max(1200)).max(12).default([]),
  commonMistakes: z.array(z.string().min(3).max(400)).max(12).default([]),
});
export type AiNotes = z.infer<typeof AiNotesSchema>;

export const AiMindMapSchema = z
  .object({
    title: z.string().min(1).max(200),
    nodes: z.array(z.object({ id: z.string().min(1).max(40), label: z.string().min(1).max(120), note: z.string().max(300).optional() })).min(2).max(60),
    edges: z.array(z.object({ from: z.string(), to: z.string() })).max(120),
  })
  .refine((m) => new Set(m.nodes.map((n) => n.id)).size === m.nodes.length, { message: 'Duplicate node ids' })
  .refine((m) => {
    const ids = new Set(m.nodes.map((n) => n.id));
    return m.edges.every((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
  }, { message: 'Edges reference unknown nodes' });
export type AiMindMap = z.infer<typeof AiMindMapSchema>;

/** URLs, DOIs and "www." are refused in AI plans: the student must find real sources. */
const NO_LINKS = /https?:\/\/|www\.|doi\.org|\b10\.\d{4,9}\//i;
const noLinks = (arr: string[]) => arr.every((s) => !NO_LINKS.test(s));

export const AiAssignmentPlanSchema = z
  .object({
    outline: z
      .array(
        z.object({
          heading: z.string().min(2).max(120),
          purpose: z.string().min(3).max(400),
          points: z.array(z.string().min(2).max(300)).min(1).max(6),
          words: z.number().int().min(0).max(20_000).optional(),
        }),
      )
      .min(2)
      .max(12),
    researchQuestions: z.array(z.string().min(5).max(300)).min(1).max(8),
    searchTerms: z.array(z.string().min(2).max(80)).max(10).default([]),
    sourceTypes: z.array(z.string().min(2).max(160)).max(8).default([]),
    pitfalls: z.array(z.string().min(3).max(300)).max(6).default([]),
  })
  .refine((p) => noLinks([...p.outline.flatMap((o) => [o.heading, o.purpose, ...o.points]), ...p.researchQuestions, ...p.searchTerms, ...p.sourceTypes, ...p.pitfalls]), {
    message: 'Plans must not contain links or DOIs',
  });
export type AiAssignmentPlan = z.infer<typeof AiAssignmentPlanSchema>;

export const AiRubricFeedbackSchema = z.object({
  criteria: z
    .array(
      z.object({
        id: z.string().min(1).max(20),
        marks: z.number().min(0).max(100),
        evidence: z.string().max(400).optional(),
        comment: z.string().min(3).max(800),
        nextStep: z.string().min(3).max(500),
      }),
    )
    .min(1)
    .max(12),
  strengths: z.array(z.string().min(3).max(400)).max(5).default([]),
  improvements: z.array(z.string().min(3).max(400)).max(6).default([]),
});
export type AiRubricFeedback = z.infer<typeof AiRubricFeedbackSchema>;

export const AiWrittenMarkSchema = z.object({
  points: z
    .array(
      z.object({
        point: z.string().min(2).max(300),
        maxMarks: z.number().positive().max(50),
        marks: z.number().min(0).max(50),
        status: z.enum(['full', 'partial', 'missing']),
        comment: z.string().max(500).optional(),
      }),
    )
    .min(1)
    .max(15),
  feedback: z.string().min(3).max(1500),
});
export type AiWrittenMark = z.infer<typeof AiWrittenMarkSchema>;

/**
 * Extract the first JSON object from model text (handles ```json fences and
 * leading prose). Returns null instead of throwing.
 */
export function extractJson(text: string): unknown | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]! : text;
  const start = candidate.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < candidate.length; i++) {
    const c = candidate[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(candidate.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function notesToMarkdown(n: AiNotes): string {
  const parts = [`# ${n.title}`, '', n.summary, ''];
  if (n.keyConcepts.length) parts.push('## Key concepts', '', ...n.keyConcepts.map((k) => `- **${k.term}**: ${k.explanation}`), '');
  if (n.formulas.length) parts.push('## Formulas', '', ...n.formulas.map((f) => `- **${f.name}**: $${f.expression}$ — ${f.meaning}`), '');
  if (n.examples.length) parts.push('## Worked examples', '', ...n.examples.map((e, i) => `${i + 1}. ${e}`), '');
  if (n.commonMistakes.length) parts.push('## Common mistakes', '', ...n.commonMistakes.map((m) => `- ${m}`), '');
  return parts.join('\n');
}

// ---------- API responses ----------

export interface UsageStatus {
  aiConfigured: boolean;
  providers: { id: string; name: string; configured: boolean; enabled: boolean; note?: string }[];
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  resetsAt: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; requestId?: string; retryAfterSeconds?: number };
}

export interface AiMeta {
  provider: string;
  model: string;
  latencyMs: number;
  requestId: string;
  remainingToday?: number;
}
