import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/** Isolates the hashing algorithm so it can be swapped (or observed in tests) in one place. */
@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password);
  }
}
