/**
 * Single source of truth for the credential rules required by the task.
 * The frontend mirrors these in `frontend/src/auth/schemas.ts`; both sides
 * run the same edge-case tests so they cannot drift silently.
 */
export const EMAIL_MAX_LENGTH = 254;

export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 50;

export const PASSWORD_MIN_LENGTH = 8;
/** Upper bound keeps argon2 hashing cost predictable (prevents hash-DoS). */
export const PASSWORD_MAX_LENGTH = 128;

export const HAS_LETTER = /[A-Za-z]/;
export const HAS_NUMBER = /\d/;
/** "Special character" = anything that is not an ASCII letter or digit. */
export const HAS_SPECIAL = /[^A-Za-z0-9]/;

export const PASSWORD_MESSAGES = {
  minLength: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long`,
  maxLength: `Password must be at most ${PASSWORD_MAX_LENGTH} characters long`,
  letter: 'Password must contain at least one letter',
  number: 'Password must contain at least one number',
  special: 'Password must contain at least one special character',
} as const;

/** Returns the list of unmet password requirements (empty = valid). */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) issues.push(PASSWORD_MESSAGES.minLength);
  if (password.length > PASSWORD_MAX_LENGTH) issues.push(PASSWORD_MESSAGES.maxLength);
  if (!HAS_LETTER.test(password)) issues.push(PASSWORD_MESSAGES.letter);
  if (!HAS_NUMBER.test(password)) issues.push(PASSWORD_MESSAGES.number);
  if (!HAS_SPECIAL.test(password)) issues.push(PASSWORD_MESSAGES.special);
  return issues;
}
