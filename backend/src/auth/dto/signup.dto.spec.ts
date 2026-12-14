import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PASSWORD_MESSAGES, passwordIssues } from '../../common/validation/auth.rules.js';
import { SignUpDto } from './signup.dto.js';

async function errorsFor(input: Record<string, unknown>) {
  const dto = plainToInstance(SignUpDto, input);
  const errors = await validate(dto);
  return {
    dto,
    messages: errors.flatMap((e) => Object.values(e.constraints ?? {})),
  };
}

const valid = {
  email: 'jane@example.com',
  name: 'Jane',
  password: 'S3cure!pass',
};

describe('password rules', () => {
  it.each([
    ['S3cure!pass', []],
    ['abc def1', []], // a space counts as a special character
    ['pässwörd1', []], // non-ASCII letters count as special; ASCII letters still present
    ['abcdefg1', [PASSWORD_MESSAGES.special]],
    ['abcdefg!', [PASSWORD_MESSAGES.number]],
    ['12345678!', [PASSWORD_MESSAGES.letter]],
    ['a1!', [PASSWORD_MESSAGES.minLength]],
    [`a1!${'x'.repeat(126)}`, [PASSWORD_MESSAGES.maxLength]], // 129 chars
  ])('%j -> %j', (password, expected) => {
    expect(passwordIssues(password)).toEqual(expected);
  });

  it('accepts exactly 8 and exactly 128 characters', () => {
    expect(passwordIssues('abcdef1!')).toEqual([]);
    expect(passwordIssues(`a1!${'x'.repeat(125)}`)).toEqual([]);
  });
});

describe('SignUpDto', () => {
  it('accepts a valid payload and normalises email and name', async () => {
    const { dto, messages } = await errorsFor({
      ...valid,
      email: '  Jane@Example.COM ',
      name: '  Jane  ',
    });
    expect(messages).toEqual([]);
    expect(dto.email).toBe('jane@example.com');
    expect(dto.name).toBe('Jane');
  });

  it('rejects an invalid email', async () => {
    const { messages } = await errorsFor({ ...valid, email: 'not-an-email' });
    expect(messages).toContain('Email must be a valid email address');
  });

  it('rejects a name shorter than 3 characters after trimming', async () => {
    const { messages } = await errorsFor({ ...valid, name: '  Jo ' });
    expect(messages).toContain('Name must be at least 3 characters long');
  });

  it('reports every unmet password rule', async () => {
    const { messages } = await errorsFor({ ...valid, password: 'abc' });
    expect(messages).toEqual(
      expect.arrayContaining([
        PASSWORD_MESSAGES.minLength,
        PASSWORD_MESSAGES.number,
        PASSWORD_MESSAGES.special,
      ]),
    );
  });
});
