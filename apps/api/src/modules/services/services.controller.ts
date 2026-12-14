import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ServicesService } from './services.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateServiceDto,
  CreateServiceConsumableDto,
  CreateServiceVariantDto,
  UpdateServiceDto,
  UpdateServiceVariantDto,
} from './services.dto';

@ApiTags('services')
@Controller('services')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class ServicesController {
  constructor(private servicesService: ServicesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all services' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'active', required: false, type: Boolean })
  async findAll(
    @Query('category') category?: string,
    @Query('active') active?: boolean,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.servicesService.findAll(user.branchId, { category, active, page, limit });
  }

  @Get('categories')
  @ApiOperation({ summary: 'Get service categories' })
  async getCategories(@CurrentUser() user: any) {
    return this.servicesService.getCategories(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get service by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.servicesService.findById(id, user.branchId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Create service' })
  async create(@Body() data: CreateServiceDto, @CurrentUser() user: any) {
    return this.servicesService.create(user.branchId, data);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Update service' })
  async update(@Param('id') id: string, @Body() data: UpdateServiceDto, @CurrentUser() user: any) {
    return this.servicesService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Deactivate service' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.servicesService.delete(id, user.branchId);
  }

  @Post(':id/variants')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Add service variant' })
  async addVariant(@Param('id') id: string, @Body() data: CreateServiceVariantDto, @CurrentUser() user: any) {
    return this.servicesService.addVariant(id, user.branchId, data);
  }

  @Patch('variants/:variantId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Update service variant' })
  async updateVariant(@Param('variantId') variantId: string, @Body() data: UpdateServiceVariantDto, @CurrentUser() user: any) {
    return this.servicesService.updateVariant(variantId, user.branchId, data);
  }

  @Post(':id/consumables')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Add service consumable' })
  async addConsumable(@Param('id') id: string, @Body() data: CreateServiceConsumableDto, @CurrentUser() user: any) {
    return this.servicesService.addConsumable(id, user.branchId, data);
  }
}
