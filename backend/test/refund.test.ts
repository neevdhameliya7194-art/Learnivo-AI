import { describe, expect, it } from 'vitest';
import { refundable } from '../src/app';
import { NoProviderError } from '../src/ai/router';

const attempt = (status: number) => ({ provider: 'groq', model: 'm', status, latencyMs: 10 });

describe('quota refunds (security review 2026-12-10)', () => {
  it('refunds when no provider answered: busy, down, unreachable or key rejected', () => {
    expect(refundable(new NoProviderError('x', [attempt(429), attempt(429)], true), false)).toBe(true);
    expect(refundable(new NoProviderError('x', [attempt(503), attempt(500), attempt(401)], false), false)).toBe(true);
    expect(refundable(new NoProviderError('x', [], false), false)).toBe(true);
  });

  it('does not refund when a model answered but the answer failed our checks', () => {
    expect(refundable(new NoProviderError('x', [attempt(422), attempt(422), attempt(422)], false), false)).toBe(false);
    expect(refundable(new NoProviderError('x', [attempt(429), attempt(422)], false), false)).toBe(false);
  });

  it('does not refund a cancel after the prompt was sent', () => {
    expect(refundable(new NoProviderError('x', [attempt(499)], false), false)).toBe(false);
    expect(refundable(new NoProviderError('x', [attempt(429)], true), true)).toBe(false);
  });
});
