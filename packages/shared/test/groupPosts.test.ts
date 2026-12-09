import { describe, expect, it } from 'vitest';
import { GROUP_RULES, POST_LIMITS, checkPostBody, threadPosts } from '../src/groups';

const post = (id: string, author: string, at: string, parent: string | null = null) => ({ id, author_id: author, created_at: at, parent_id: parent });

describe('group discussion', () => {
  it('accepts ordinary messages and refuses empty, oversized and contact-detail ones', () => {
    expect(checkPostBody('How do I prove the pumping lemma for a^n b^n?')).toBeNull();
    expect(checkPostBody('Page 142, question 3(b): the answer is 2048 bytes')).toBeNull();
    expect(checkPostBody('   ')).toBe('Write a message first.');
    expect(checkPostBody('x'.repeat(POST_LIMITS.bodyMax))).toBeNull();
    expect(checkPostBody('x'.repeat(POST_LIMITS.bodyMax + 1))).toBe('Keep it under 2,000 characters (now 2,001).');
    expect(checkPostBody('call me on 98765 43210')).toMatch(/phone number/);
    expect(checkPostBody('+91-9876543210 whatsapp')).toMatch(/phone number/);
    expect(checkPostBody('mail asha@example.com for notes')).toMatch(/email address/);
    // Not contact details: a loop bound, an array reference and a short number.
    expect(checkPostBody('for i in range(1000000): a[i] @ b')).toBeNull();
  });

  it('has rules that cover safety, integrity and reporting', () => {
    expect(GROUP_RULES).toHaveLength(5);
    expect(GROUP_RULES.join(' ')).toMatch(/private details/);
    expect(GROUP_RULES.join(' ')).toMatch(/live exams/);
    expect(GROUP_RULES.join(' ')).toMatch(/Report/);
  });

  it('orders conversations newest first and replies oldest first', () => {
    const posts = [post('a', 'u1', '2026-12-09T10:00:00Z'), post('b', 'u2', '2026-12-09T11:00:00Z'), post('a2', 'u2', '2026-12-09T10:10:00Z', 'a'), post('a1', 'u3', '2026-12-09T10:05:00Z', 'a')];
    const { threads, hidden } = threadPosts(posts);
    expect(threads.map((t) => [t.post.id, t.replies.map((r) => r.id)])).toEqual([
      ['b', []],
      ['a', ['a1', 'a2']],
    ]);
    expect(hidden).toBe(0);
  });

  it('hides blocked authors, and replies under a blocked conversation or a removed one', () => {
    const posts = [
      post('a', 'bad', '2026-12-09T10:00:00Z'),
      post('a1', 'u2', '2026-12-09T10:05:00Z', 'a'),
      post('b', 'u1', '2026-12-09T11:00:00Z'),
      post('b1', 'bad', '2026-12-09T11:05:00Z', 'b'),
      post('b2', 'u2', '2026-12-09T11:06:00Z', 'b'),
      post('orphan', 'u2', '2026-12-09T12:00:00Z', 'gone'),
    ];
    const { threads, hidden } = threadPosts(posts, new Set(['bad']));
    expect(threads.map((t) => [t.post.id, t.replies.map((r) => r.id)])).toEqual([['b', ['b2']]]);
    expect(hidden).toBe(4);
    expect(threadPosts([]).threads).toEqual([]);
  });
});
