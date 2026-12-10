import { ApiProperty } from '@nestjs/swagger';
import type { UserDocument } from './user.schema.js';

export class UserResponse {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
  @ApiProperty() createdAt: Date;
}

export class UserEnvelope {
  @ApiProperty({ type: UserResponse }) user: UserResponse;
}

export function toUserResponse(doc: UserDocument): UserResponse {
  return { id: doc.id as string, email: doc.email, name: doc.name, createdAt: doc.createdAt };
}
