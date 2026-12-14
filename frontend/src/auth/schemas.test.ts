import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from './schemas.ts';

const valid = { email: 'jane@example.com', name: 'Jane', password: 'S3cure!pass' };

// Same edge cases as backend/src/auth/dto/signup.dto.spec.ts — keeps both sides in sync.
describe('signUpSchema password rules', () => {
  it.each([
    ['S3cure!pass', true],
    ['abc def1', true], // space counts as special
    ['abcdef1!', true], // exactly 8
    [`a1!${'x'.repeat(125)}`, true], // exactly 128
    ['abcdefg1', false], // no special
    ['abcdefg!', false], // no number
    ['12345678!', false], // no letter
    ['a1!', false], // too short
    [`a1!${'x'.repeat(126)}`, false], // 129
  ])('%j valid=%s', (password, ok) => {
    expect(signUpSchema.safeParse({ ...valid, password }).success).toBe(ok);
  });

  it('lists every unmet requirement in one message', () => {
    const result = signUpSchema.safeParse({ ...valid, password: 'abc' });
    expect(result.success).toBe(false);
    const message = result.error?.issues[0]?.message ?? '';
    expect(message).toContain('at least 8 characters');
    expect(message).toContain('one number');
    expect(message).toContain('one special character');
    expect(message).not.toContain('one letter');
  });
});

describe('signUpSchema email and name', () => {
  it('normalises the email and trims the name', () => {
    const parsed = signUpSchema.parse({ ...valid, email: '  Jane@Example.COM ', name: '  Jane ' });
    expect(parsed.email).toBe('jane@example.com');
    expect(parsed.name).toBe('Jane');
  });

  it.each(['', 'nope', 'a@', '@b.com', 'a b@c.com'])('rejects email %j', (email) => {
    expect(signUpSchema.safeParse({ ...valid, email }).success).toBe(false);
  });

  it('rejects names shorter than 3 characters after trimming', () => {
    expect(signUpSchema.safeParse({ ...valid, name: ' Jo ' }).success).toBe(false);
  });
});

describe('signInSchema', () => {
  it('only requires a non-empty password (no strength hints on sign-in)', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
