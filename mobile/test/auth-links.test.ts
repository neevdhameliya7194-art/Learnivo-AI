import { isEmailLinkType, isMissingCodeVerifier } from '../src/services/auth';

describe('email link handling', () => {
  it('accepts only the link types our email templates send', () => {
    for (const t of ['signup', 'recovery', 'magiclink', 'email_change', 'invite', 'email']) expect(isEmailLinkType(t)).toBe(true);
    for (const t of [undefined, '', 'sms', 'SIGNUP', ['signup'], 1]) expect(isEmailLinkType(t)).toBe(false);
  });

  it('recognizes a PKCE link opened in another browser', () => {
    expect(isMissingCodeVerifier('PKCE code verifier not found in storage. This can happen if the auth flow was initiated in a different browser or device')).toBe(true);
    expect(isMissingCodeVerifier('Email link is invalid or has expired')).toBe(false);
  });
});
