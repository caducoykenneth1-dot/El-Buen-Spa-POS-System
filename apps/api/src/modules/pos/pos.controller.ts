import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('pos')
@Controller('pos')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PosController {
  @Get('dashboard')
  @ApiOperation({ summary: 'Get POS dashboard data' })
  async getDashboard(@CurrentUser() user: any) {
    return { message: 'POS dashboard - implement with reports module' };
  }
}