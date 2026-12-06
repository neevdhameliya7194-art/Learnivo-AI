import { describe, expect, it } from 'vitest';
import { checkDisplayName, checkGroupName, formatInviteCode, isInviteCode, normaliseInviteCode, parseGroupItem } from '../src/groups';

const q = (over: Record<string, unknown> = {}) => ({ id: 'q1', prompt: 'What is 2 + 2?', options: ['3', '4', '5', '6'], answerIndex: 1, explanation: '2 + 2 = 4', ...over });

describe('shared group items are validated before use', () => {
  it('accepts well-formed notes, quizzes and decks', () => {
    expect(parseGroupItem('note', { body: '# Deadlocks\nFour conditions.' })).toMatchObject({ ok: true, kind: 'note' });
    expect(parseGroupItem('quiz', { questions: [q()] })).toMatchObject({ ok: true, kind: 'quiz' });
    expect(parseGroupItem('deck', { cards: [{ front: 'TCP', back: 'Reliable transport' }] })).toMatchObject({ ok: true, kind: 'deck' });
  });

  it('refuses malformed or hostile content', () => {
    expect(parseGroupItem('note', { body: '' }).ok).toBe(false);
    expect(parseGroupItem('note', { body: 'x'.repeat(60_001) }).ok).toBe(false);
    expect(parseGroupItem('note', 'just a string').ok).toBe(false);
    expect(parseGroupItem('quiz', { questions: [] }).ok).toBe(false);
    expect(parseGroupItem('quiz', { questions: [q({ answerIndex: 7 })] }).ok).toBe(false);
    expect(parseGroupItem('quiz', { questions: [q({ options: ['4', '4', '5', '6'] })] }).ok).toBe(false);
    expect(parseGroupItem('quiz', { questions: [q({ options: ['a', 'b', 'c'] })] }).ok).toBe(false);
    expect(parseGroupItem('deck', { cards: [{ front: 'x', back: '' }] }).ok).toBe(false);
    expect(parseGroupItem('deck', { cards: Array.from({ length: 501 }, () => ({ front: 'a', back: 'b' })) }).ok).toBe(false);
    expect(parseGroupItem('script', { body: 'x' }).ok).toBe(false);
  });

  it('drops unknown fields instead of passing them on', () => {
    const r = parseGroupItem('note', { body: 'ok', onload: 'alert(1)', __proto__: { evil: true } });
    expect(r.ok && Object.keys(r.payload)).toEqual(['body']);
  });
});

describe('invite codes and names', () => {
  it('normalises what students type', () => {
    expect(normaliseInviteCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(isInviteCode('ABCDEFGH')).toBe(true);
    expect(isInviteCode('ABCDEFG0')).toBe(false); // 0 is never used
    expect(isInviteCode('ABCDEFG')).toBe(false);
    expect(formatInviteCode('ABCDEFGH')).toBe('ABCD-EFGH');
  });

  it('keeps group and display names short and free of contact details', () => {
    expect(checkGroupName(' a ')).toMatch(/at least 2/);
    expect(checkGroupName('OS revision')).toBeNull();
    expect(checkDisplayName('Asha')).toBeNull();
    expect(checkDisplayName('asha@example.com')).toMatch(/email/);
    expect(checkDisplayName('9876543210')).toMatch(/phone/);
    expect(checkDisplayName('')).toMatch(/Choose/);
  });
});
