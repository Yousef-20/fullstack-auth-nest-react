import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

/**
 * One document per signed-in device. Only a SHA-256 hash of the refresh
 * token is stored, so a database leak does not yield usable tokens.
 */
@Schema({ timestamps: true, collection: 'sessions' })
export class Session {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash: string;

  /** Hash of the token this one replaced — lets us detect reuse of a rotated token. */
  @Prop({ index: true, sparse: true })
  previousTokenHash?: string;

  /** When the token was last rotated; used for the concurrent-refresh grace window. */
  @Prop()
  rotatedAt?: Date;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop()
  userAgent?: string;

  @Prop()
  ip?: string;
}

export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);
// MongoDB removes expired sessions on its own.
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
