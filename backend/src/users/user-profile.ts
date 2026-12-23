import { ApiProperty } from '@nestjs/swagger';
import { Prisma, Role, UserStatus } from '../generated/prisma/client';

export const profileSelect = {
  id: true, email: true, fullName: true, avatarUrl: true,
  role: true, status: true, createdAt: true, updatedAt: true,
} satisfies Prisma.UserSelect;

export class UserProfile implements Prisma.UserGetPayload<{ select: typeof profileSelect }> {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ type: String, nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ enum: Role }) role!: Role;
  @ApiProperty({ enum: UserStatus }) status!: UserStatus;
  @ApiProperty({ type: Date }) createdAt!: Date;
  @ApiProperty({ type: Date }) updatedAt!: Date;
}
