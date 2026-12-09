/**
 * Private study groups: limits and validation for what students share. Everything that comes from
 * a group was written by another student, so it is checked against these schemas before it is shown
 * or copied into anyone's library (never trusted as-is).
 */
import { z } from 'zod';
import { isValidQuestion } from './quiz';

export const GROUP_LIMITS = {
  nameMin: 2,
  nameMax: 60,
  descriptionMax: 300,
  displayNameMax: 40,
  titleMax: 200,
  noteChars: 60_000,
  quizQuestions: 60,
  deckCards: 500,
  cardChars: 2_000,
  reasonMin: 3,
  reasonMax: 500,
  membersMax: 50,
  itemsMax: 200,
} as const;

export type GroupItemKind = 'note' | 'quiz' | 'deck';

const text = (max: number) => z.string().trim().min(1).max(max);

export const GroupNotePayloadSchema = z.object({ body: text(GROUP_LIMITS.noteChars), topicName: z.string().trim().max(120).nullish() });
export const GroupQuizPayloadSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        prompt: text(600),
        options: z.array(text(300)).length(4),
        answerIndex: z.number().int().min(0).max(3),
        explanation: z.string().max(1200).default(''),
        difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
      }),
    )
    .min(1)
    .max(GROUP_LIMITS.quizQuestions)
    .refine((qs) => qs.every((q) => isValidQuestion(q)), { message: 'Every question needs four different options and one right answer' }),
  topicName: z.string().trim().max(120).nullish(),
});
export const GroupDeckPayloadSchema = z.object({
  cards: z.array(z.object({ front: text(GROUP_LIMITS.cardChars), back: text(GROUP_LIMITS.cardChars) })).min(1).max(GROUP_LIMITS.deckCards),
  topicName: z.string().trim().max(120).nullish(),
});

export type GroupNotePayload = z.infer<typeof GroupNotePayloadSchema>;
export type GroupQuizPayload = z.infer<typeof GroupQuizPayloadSchema>;
export type GroupDeckPayload = z.infer<typeof GroupDeckPayloadSchema>;

export type ParsedGroupItem =
  | { ok: true; kind: 'note'; payload: GroupNotePayload }
  | { ok: true; kind: 'quiz'; payload: GroupQuizPayload }
  | { ok: true; kind: 'deck'; payload: GroupDeckPayload }
  | { ok: false; error: string };

/** Validates a shared item from the server. Unknown kinds and malformed content are refused. */
export function parseGroupItem(kind: string, payload: unknown): ParsedGroupItem {
  const fail = (error: string): ParsedGroupItem => ({ ok: false, error });
  if (kind === 'note') {
    const r = GroupNotePayloadSchema.safeParse(payload);
    return r.success ? { ok: true, kind, payload: r.data } : fail('This note could not be read.');
  }
  if (kind === 'quiz') {
    const r = GroupQuizPayloadSchema.safeParse(payload);
    return r.success ? { ok: true, kind, payload: r.data } : fail('This quiz has invalid questions.');
  }
  if (kind === 'deck') {
    const r = GroupDeckPayloadSchema.safeParse(payload);
    return r.success ? { ok: true, kind, payload: r.data } : fail('This deck has invalid cards.');
  }
  return fail('Unknown kind of item.');
}

/** Invite codes are 8 characters without look-alikes (no 0, O, 1 or I); spaces, dashes and case are ignored. */
export function normaliseInviteCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isInviteCode(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code);
}

/** Shown as XXXX-XXXX so it is easy to read out or type. */
export function formatInviteCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function checkGroupName(name: string): string | null {
  const n = name.trim();
  if (n.length < GROUP_LIMITS.nameMin) return 'Give the group a name (at least 2 characters).';
  if (n.length > GROUP_LIMITS.nameMax) return `Keep the name under ${GROUP_LIMITS.nameMax} characters.`;
  return null;
}

export function checkDisplayName(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Choose the name other members will see (a first name or nickname).';
  if (n.length > GROUP_LIMITS.displayNameMax) return `Keep it under ${GROUP_LIMITS.displayNameMax} characters.`;
  if (/@|\d{6,}/.test(n)) return 'Please do not use an email address or phone number as your group name.';
  return null;
}

// ---------- Discussion ----------

export const POST_LIMITS = { bodyMax: 2000, reasonMin: 3, reasonMax: 500, perGroup: 2000 } as const;

/** Shown above the message box and in the moderation guide. */
export const GROUP_RULES = [
  'Keep it about studying, and be kind: no insults, bullying or hate.',
  'Do not post phone numbers, addresses, passwords or other private details, yours or anyone else\'s.',
  'No answers to live exams or graded tests, and no copied textbooks or paid material.',
  'No advertising or spam. Links are shown as plain text; open them only if you trust the person.',
  'Report anything that breaks these rules. The group owner and Learnivo moderators can remove posts and suspend accounts.',
] as const;

/** Returns a problem to show the student, or null when the message can be sent. */
export function checkPostBody(body: string): string | null {
  const b = body.trim();
  if (!b) return 'Write a message first.';
  if (b.length > POST_LIMITS.bodyMax) return `Keep it under ${POST_LIMITS.bodyMax.toLocaleString('en-US')} characters (now ${b.length.toLocaleString('en-US')}).`;
  if (/(?:\+?\d[\s-]?){10,}/.test(b)) return 'That looks like a phone number. For everyone\'s safety, do not post contact details in a group.';
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(b)) return 'That looks like an email address. For everyone\'s safety, do not post contact details in a group.';
  return null;
}

export interface PostLike {
  id: string;
  parent_id: string | null;
  author_id: string;
  created_at: string;
}

/**
 * Newest conversations first, each with its replies oldest first. Posts from blocked students are
 * left out (with their replies when they started the conversation); orphaned replies are dropped.
 */
export function threadPosts<P extends PostLike>(posts: readonly P[], blocked: ReadonlySet<string> = new Set()): { threads: { post: P; replies: P[] }[]; hidden: number } {
  const visible = posts.filter((p) => !blocked.has(p.author_id));
  const tops = visible.filter((p) => !p.parent_id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  const byParent = new Map<string, P[]>();
  for (const p of visible) if (p.parent_id) (byParent.get(p.parent_id) ?? byParent.set(p.parent_id, []).get(p.parent_id)!).push(p);
  const threads = tops.map((post) => ({ post, replies: (byParent.get(post.id) ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)) }));
  const shown = threads.reduce((n, t) => n + 1 + t.replies.length, 0);
  return { threads, hidden: posts.length - shown };
}
