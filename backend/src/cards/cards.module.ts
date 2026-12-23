import {
  Body, Controller, Delete, Get, HttpCode, Module, Param, ParseUUIDPipe,
  Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthModule } from '../auth/auth.module';
import { JwtGuard, type UserRequest } from '../auth/auth.guards';
import type { Environment } from '../common/environment';
import { apiError } from '../common/http';
import { ApiErrors } from '../common/openapi';
import { MusicLibraryModule } from '../music/music-library.module';
import { CardListDto, CreateCardDto, PresignMediaDto, UpdateCardDto } from './cards.dto';
import { CardsService, type MediaUpload } from './cards.service';
import { christmasKey, christmasVersion, limits, serverImageBytes } from './christmas';
import { MediaCleanupService } from './media-cleanup.service';
import { StorageModule } from './storage.module';

const uuid = new ParseUUIDPipe({ version: '4', exceptionFactory: () =>
  apiError(400, 'VALIDATION_ERROR', 'Định danh không hợp lệ.') });

@ApiTags('Templates')
@Controller('templates')
class TemplatesController {
  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly cards: CardsService,
  ) {}

  @Get()
  async list() {
    return [await this.metadata()];
  }

  @Get(':key')
  @ApiErrors(404)
  get(@Param('key') key: string) {
    if (key !== christmasKey) throw apiError(404, 'NOT_FOUND', 'Không tìm thấy mẫu thiệp.');
    return this.metadata();
  }

  private async metadata() {
    return {
      key: christmasKey, version: christmasVersion, name: 'Christmas Special',
      description: 'Thiệp Giáng sinh với lời chúc và ảnh kỷ niệm.',
      limits: { ...limits, serverImageBytes: serverImageBytes(this.config.get('vercel', { infer: true })) },
      musicOptions: await this.cards.musicOptions(),
    };
  }
}

@ApiTags('Cards')
@ApiBearerAuth()
@ApiErrors(400, 401, 404, 409, 422, 503)
@UseGuards(JwtGuard)
@Controller('cards')
class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Post()
  create(@Req() request: UserRequest, @Body() input: CreateCardDto) {
    return this.cards.create(request.user.id, input);
  }

  @Get()
  list(@Req() request: UserRequest, @Query() query: CardListDto) {
    return this.cards.list(request.user.id, query);
  }

  @Get(':id')
  find(@Req() request: UserRequest, @Param('id', uuid) id: string) {
    return this.cards.find(request.user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Lưu nội dung. Nếu thiệp đã xuất bản, nội dung công khai được cập nhật ngay.' })
  update(@Req() request: UserRequest, @Param('id', uuid) id: string, @Body() input: UpdateCardDto) {
    return this.cards.update(request.user.id, id, input);
  }

  @Delete(':id')
  delete(@Req() request: UserRequest, @Param('id', uuid) id: string) {
    return this.cards.deleteCard(request.user.id, id);
  }

  @Post(':id/publish')
  @HttpCode(200)
  publish(@Req() request: UserRequest, @Param('id', uuid) id: string) {
    return this.cards.setPublication(request.user.id, id, true);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  unpublish(@Req() request: UserRequest, @Param('id', uuid) id: string) {
    return this.cards.setPublication(request.user.id, id, false);
  }

  @Post(':id/media')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: limits.imageBytes + 1, files: 1, fields: 1, fieldSize: 1024, parts: 3 },
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: {
    type: 'object', required: ['file'],
    properties: { file: { type: 'string', format: 'binary' }, originalFilename: { type: 'string' } },
  } })
  @ApiErrors(413)
  upload(
    @Req() request: UserRequest, @Param('id', uuid) id: string,
    @UploadedFile() file?: MediaUpload, @Body('originalFilename') originalFilename?: unknown,
  ) {
    return this.cards.upload(request.user.id, id, file, originalFilename);
  }

  @Post(':id/media/presign')
  @HttpCode(200)
  presign(@Req() request: UserRequest, @Param('id', uuid) id: string, @Body() input: PresignMediaDto) {
    return this.cards.presign(request.user.id, id, input);
  }

  @Post(':id/media/:mediaId/complete')
  @HttpCode(200)
  complete(@Req() request: UserRequest, @Param('id', uuid) id: string, @Param('mediaId', uuid) mediaId: string) {
    return this.cards.complete(request.user.id, id, mediaId);
  }

  @Delete(':id/media/:mediaId')
  deleteMedia(@Req() request: UserRequest, @Param('id', uuid) id: string, @Param('mediaId', uuid) mediaId: string) {
    return this.cards.deleteMedia(request.user.id, id, mediaId);
  }
}

@ApiTags('Public')
@Controller('public/cards')
class PublicCardsController {
  constructor(private readonly cards: CardsService) {}

  @Get(':slug')
  @ApiErrors(404, 503)
  get(@Param('slug') slug: string) {
    return this.cards.publicCard(slug);
  }
}

@Module({
  imports: [AuthModule, StorageModule, MusicLibraryModule],
  controllers: [TemplatesController, CardsController, PublicCardsController],
  providers: [CardsService, MediaCleanupService],
})
export class CardsModule {}
