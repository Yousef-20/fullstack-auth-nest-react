import { registerDecorator, type ValidationOptions } from 'class-validator';

/**
 * Like class-validator's `@Matches`, but with a distinct constraint name.
 * Stacking several `@Matches` on one property makes them share the
 * `matches` key, so only one failure message survives; named rules
 * let the API report every unmet password requirement at once.
 */
export function MatchesRule(name: string, pattern: RegExp, options: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name,
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && pattern.test(value),
      },
    });
}
