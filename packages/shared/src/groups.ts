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
