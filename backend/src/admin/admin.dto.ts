import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { CardListDto } from '../cards/cards.dto';
import { UserStatus } from '../generated/prisma/client';

const provided = (_object: unknown, value: unknown) => value !== undefined;
const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class AdminUserQuery extends CardListDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @ValidateIf(provided)
  @IsEnum(UserStatus)
  status?: UserStatus;
}

export class UserStatusDto {
  @ApiProperty({ enum: UserStatus })
  @IsEnum(UserStatus)
  status!: UserStatus;
}

export class MusicUploadDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  @Matches(/^[^\p{Cc}]+$/u)
  label!: string;
}

export class MusicUpdateDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  @Matches(/^[^\p{Cc}]+$/u)
  label?: string;

  @ApiPropertyOptional()
  @ValidateIf(provided)
  @IsBoolean()
  enabled?: boolean;
}
