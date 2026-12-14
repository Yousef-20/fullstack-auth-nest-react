import { z } from 'zod';

/**
 * Mirrors `backend/src/common/validation/auth.rules.ts`. The backend is the
 * authority; these give instant feedback. Both sides share the same
 * edge-case tests so the rules cannot drift.
 */
export const EMAIL_MAX_LENGTH = 254;
export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 50;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_RULES = [
  {
    id: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (v: string) => v.length >= PASSWORD_MIN_LENGTH,
  },
  { id: 'letter', label: 'At least one letter', test: (v: string) => /[A-Za-z]/.test(v) },
  { id: 'number', label: 'At least one number', test: (v: string) => /\d/.test(v) },
  {
    id: 'special',
    label: 'At least one special character',
    test: (v: string) => /[^A-Za-z0-9]/.test(v),
  },
] as const;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(EMAIL_MAX_LENGTH, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const signUpSchema = z.object({
  email,
  name: z
    .string()
    .trim()
    .min(NAME_MIN_LENGTH, `Name must be at least ${NAME_MIN_LENGTH} characters`)
    .max(NAME_MAX_LENGTH, `Name must be at most ${NAME_MAX_LENGTH} characters`),
  password: z
    .string()
    .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
    .superRefine((value, ctx) => {
      const unmet = PASSWORD_RULES.filter((rule) => !rule.test(value));
      if (unmet.length > 0) {
        ctx.addIssue({
          code: 'custom',
          message: `Password needs: ${unmet.map((r) => r.label.toLowerCase()).join(', ')}`,
        });
      }
    }),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
