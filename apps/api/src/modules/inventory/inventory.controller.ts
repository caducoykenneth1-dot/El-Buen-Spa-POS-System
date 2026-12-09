import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('inventory')
@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class InventoryController {
  @Get('dashboard')
  @ApiOperation({ summary: 'Get inventory dashboard' })
  async getDashboard(@CurrentUser() user: any) {
    return { message: 'Inventory dashboard - implement with reports' };
  }
}
