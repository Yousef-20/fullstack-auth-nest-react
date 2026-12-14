import { ApiProperty } from '@nestjs/swagger';
import type { UserDocument } from '../user.schema.js';

/** Explicit public shape: nothing leaves the API unless it is listed here. */
export class UserResponseDto {
  @ApiProperty({ example: '665f1c2e9b1e8a0012345678' })
  id: string;

  @ApiProperty({ example: 'jane@example.com' })
  email: string;

  @ApiProperty({ example: 'Jane Doe' })
  name: string;

  @ApiProperty()
  createdAt: Date;

  static from(user: UserDocument): UserResponseDto {
    return {
      id: user.id as string,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}
