import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, Equals, IsArray, IsIn, IsInt, IsObject, IsString, IsUUID, Matches,
  Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested,
} from 'class-validator';
import { musicKeyPattern } from '../common/music-catalog';
import { christmasKey, christmasVersion, imageMimeTypes, limits, type ImageMimeType } from './christmas';

const supplied = (_object: unknown, value: unknown) => value !== undefined;
const optionalMusic = (_object: unknown, value: unknown) => value !== undefined && value !== null;
const text = /^[^<>\p{Cc}]*$/u;
const multiline = /^(?:[^<>\p{Cc}]|[\n\r\t])*$/u;
const filename = /^[^<>/\\\p{Cc}]+$/u;

function Trim() {
  return Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value);
}

export class PhotoDto {
  @ApiProperty({ format: 'uuid' })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.toLowerCase() : value)
  @IsUUID('4')
  mediaId!: string;

  @ApiPropertyOptional({ maxLength: limits.captionLength })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MaxLength(limits.captionLength)
  @Matches(text)
  caption?: string;
}

export class ContentDto {
  @ApiPropertyOptional({ maxLength: limits.nameLength })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MaxLength(limits.nameLength)
  @Matches(text)
  senderName?: string;

  @ApiPropertyOptional({ maxLength: limits.nameLength })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MaxLength(limits.nameLength)
  @Matches(text)
  recipientName?: string;

  @ApiPropertyOptional({ maxLength: limits.greetingTitleLength })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MaxLength(limits.greetingTitleLength)
  @Matches(text)
  greetingTitle?: string;

  @ApiPropertyOptional({ maxLength: limits.messageLength })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MaxLength(limits.messageLength)
  @Matches(multiline)
  message?: string;

  @ApiPropertyOptional({ type: [PhotoDto], maxItems: limits.coverPhotos })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(limits.coverPhotos)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PhotoDto)
  coverPhotos?: PhotoDto[];

  @ApiPropertyOptional({ type: [PhotoDto], maxItems: limits.memories })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(limits.memories)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PhotoDto)
  memories?: PhotoDto[];

  @ApiPropertyOptional({ type: [String], maxItems: limits.floatingMessages, items: { type: 'string', maxLength: limits.floatingMessageLength } })
  @ValidateIf(supplied)
  @IsArray()
  @ArrayMaxSize(limits.floatingMessages)
  @IsString({ each: true })
  @MaxLength(limits.floatingMessageLength, { each: true })
  @Matches(text, { each: true })
  floatingMessages?: string[];

  @ApiPropertyOptional({ type: String, maxLength: 64, example: 'christmas-instrumental', nullable: true })
  @ValidateIf(optionalMusic)
  @IsString()
  @MaxLength(64)
  @Matches(musicKeyPattern)
  musicKey?: string | null;
}

export class UpdateCardDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @ValidateIf(supplied)
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  @Matches(text)
  title?: string;

  @ApiPropertyOptional({ type: ContentDto })
  @ValidateIf(supplied)
  @IsObject()
  @ValidateNested()
  @Type(() => ContentDto)
  content?: ContentDto;
}

export class CreateCardDto extends UpdateCardDto {
  @ApiProperty({ enum: [christmasKey] })
  @Equals(christmasKey)
  templateKey!: typeof christmasKey;

  @ApiPropertyOptional({ enum: [christmasVersion], default: christmasVersion })
  @ValidateIf(supplied)
  @Equals(christmasVersion)
  templateVersion?: typeof christmasVersion;
}

export class CardListDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ default: 0, minimum: 0, maximum: 2147483647 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset = 0;
}

export class PresignMediaDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  uploadId!: string;

  @ApiProperty({ maxLength: 255 })
  @Trim()
  @IsString()
  @MaxLength(255)
  @Matches(filename)
  originalFilename!: string;

  @ApiProperty({ enum: imageMimeTypes })
  @IsIn(imageMimeTypes)
  mimeType!: ImageMimeType;

  @ApiProperty({ minimum: 1, maximum: limits.imageBytes })
  @IsInt()
  @Min(1)
  @Max(limits.imageBytes)
  sizeBytes!: number;
}
