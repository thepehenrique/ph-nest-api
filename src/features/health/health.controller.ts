import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { HealthService, HealthStatus } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  @ApiOperation({ summary: 'Verificar se o processo está ativo' })
  @ApiOkResponse()
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Verificar dependências da aplicação' })
  async ready(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthStatus> {
    const status = await this.healthService.checkReadiness();

    if (status.status === 'error') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return status;
  }
}
