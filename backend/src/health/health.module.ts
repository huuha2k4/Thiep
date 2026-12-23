import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { ApiData, ApiErrors } from '../common/openapi';
import { DatabaseService } from '../database/database.module';

class HealthResult {
  @ApiProperty({ example: 'ok' }) status!: string;
  @ApiProperty({ example: 'up' }) database!: string;
}

@ApiTags('Health')
@Controller('health')
class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  @ApiData(HealthResult)
  @ApiErrors(503)
  async check() {
    try {
      await this.database.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
