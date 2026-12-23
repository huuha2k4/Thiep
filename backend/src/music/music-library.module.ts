import { Controller, Get, Module, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StorageModule } from '../cards/storage.module';
import { ApiErrors } from '../common/openapi';
import { MusicLibraryService } from './music-library.service';

@ApiTags('Music')
@Controller('music')
class MusicLibraryController {
  constructor(private readonly music: MusicLibraryService) {}

  @Get()
  list() {
    return this.music.uploadedOptions();
  }

  @Get(':key')
  @ApiErrors(404)
  get(@Param('key') key: string) {
    return this.music.uploadedOption(key);
  }
}

@Module({
  imports: [StorageModule],
  controllers: [MusicLibraryController],
  providers: [MusicLibraryService],
  exports: [MusicLibraryService],
})
export class MusicLibraryModule {}
