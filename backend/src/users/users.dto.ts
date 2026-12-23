import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength, MinLength, ValidateIf } from 'class-validator';

const provided = (_object: unknown, value: unknown) => value !== undefined;

export class UpdateProfileDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @ValidateIf(provided)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 100)
  fullName?: string;

  @ApiPropertyOptional({ format: 'email', maxLength: 254 })
  @ValidateIf(provided)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ format: 'password', writeOnly: true, description: 'Cần khi thay đổi email đăng nhập', maxLength: 1024 })
  @ValidateIf(provided)
  @IsString()
  @Length(1, 1024)
  currentPassword?: string;
}

export class ChangePasswordDto {
  @ApiProperty({ format: 'password', writeOnly: true, maxLength: 1024 })
  @IsString()
  @Length(1, 1024)
  currentPassword!: string;

  @ApiProperty({ format: 'password', writeOnly: true, minLength: 8, maxLength: 1024 })
  @IsString()
  @MinLength(8)
  @MaxLength(1024)
  newPassword!: string;
}

export class PasswordChanged {
  @ApiProperty({ example: true }) reauthenticate!: boolean;
}
