import { describe, expect, it } from 'vitest';
import { deceptiveLinkHost, linkHost, parseInline, parseMarkdown } from '../src/markdown';

// Security review 2026-12-10: a crafted 60,000-character note (the shared-group limit) made of
// unclosed marks took ~0.5 s per parse on a desktop; it must stay far below that.
describe('Markdown parsing time', () => {
  it('parses 60,000 characters of unclosed marks quickly', () => {
    const started = Date.now();
    for (const unit of [' *b', 'a _b', '[x', '[a](b', '[[a', ' **b']) parseMarkdown(unit.repeat(Math.ceil(60000 / unit.length)).slice(0, 60000));
    expect(Date.now() - started).toBeLessThan(1500);
  });

  it('still parses ordinary links, emphasis and note links', () => {
    expect(parseInline('**bold** _it_ [site](https://example.com) [[Note]]').map((n) => n.type)).toEqual(['bold', 'text', 'italic', 'text', 'link', 'text', 'wiki']);
  });
});



describe('disguised links', () => {
  it('flags text that names one site while the link opens another', () => {
    expect(deceptiveLinkHost('learnivo-ai.pages.dev/login', 'https://learnivo-login.example/x')).toBe('learnivo-login.example');
    expect(deceptiveLinkHost('Open https://www.google.com now', 'http://evil.example')).toBe('evil.example');
  });

  it('lets honest links through', () => {
    expect(deceptiveLinkHost('the paper', 'https://doi.org/10.1/abc')).toBeNull();
    expect(deceptiveLinkHost('example.com/docs', 'https://www.example.com/docs')).toBeNull();
    expect(deceptiveLinkHost('example.com', 'https://docs.example.com')).toBeNull();
    expect(deceptiveLinkHost('Section 2.1 explains it', 'https://example.com')).toBeNull();
    expect(deceptiveLinkHost('mail me', 'mailto:a@example.com')).toBeNull();
  });

  it('reads the host a link opens', () => {
    expect(linkHost('https://WWW.Example.com:8080/a?b')).toBe('example.com');
    expect(linkHost('https://learnivo-ai.pages.dev@evil.example/')).toBe('evil.example');
    expect(deceptiveLinkHost('https://learnivo-ai.pages.dev', 'https://learnivo-ai.pages.dev@evil.example/')).toBe('evil.example');
  });
});
