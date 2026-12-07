import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('packages')
@Controller('packages')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PackagesController {
  constructor(private packagesService: PackagesService) {}

  @Get('definitions')
  @ApiOperation({ summary: 'Get all package definitions' })
  async findDefinitions(@CurrentUser() user: any) {
    return this.packagesService.findDefinitions(user.branchId);
  }

  @Get('definitions/:id')
  @ApiOperation({ summary: 'Get package definition by ID' })
  async findDefinitionById(@Param('id') id: string, @CurrentUser() user: any) {
    return this.packagesService.findDefinitionById(id, user.branchId);
  }

  @Post('definitions')
  @ApiOperation({ summary: 'Create package definition' })
  async createDefinition(@Body() data: any, @CurrentUser() user: any) {
    return this.packagesService.createDefinition(user.branchId, data);
  }

  @Patch('definitions/:id')
  @ApiOperation({ summary: 'Update package definition' })
  async updateDefinition(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.packagesService.updateDefinition(id, user.branchId, data);
  }

  @Get('clients/:clientId')
  @ApiOperation({ summary: 'Get client packages' })
  async getClientPackages(@Param('clientId') clientId: string, @CurrentUser() user: any) {
    return this.packagesService.getClientPackages(clientId, user.branchId);
  }

  @Post('purchase')
  @ApiOperation({ summary: 'Purchase package for client' })
  async purchasePackage(@Body() data: any, @CurrentUser() user: any) {
    return this.packagesService.purchasePackage(user.branchId, user.sub, data);
  }

  @Post(':id/use-session')
  @ApiOperation({ summary: 'Use a package session' })
  async useSession(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.packagesService.useSession(id, user.branchId, data);
  }
}