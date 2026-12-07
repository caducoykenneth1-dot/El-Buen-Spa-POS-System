import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ServicesService } from './services.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('services')
@Controller('services')
@UseGuards(JwtAuthGuard)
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
    @CurrentUser() user?: any,
  ) {
    return this.servicesService.findAll(user.branchId, { category, active });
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
  @ApiOperation({ summary: 'Create service' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    return this.servicesService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update service' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.servicesService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate service' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.servicesService.delete(id, user.branchId);
  }

  @Post(':id/variants')
  @ApiOperation({ summary: 'Add service variant' })
  async addVariant(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.servicesService.addVariant(id, user.branchId, data);
  }

  @Patch('variants/:variantId')
  @ApiOperation({ summary: 'Update service variant' })
  async updateVariant(@Param('variantId') variantId: string, @Body() data: any, @CurrentUser() user: any) {
    return this.servicesService.updateVariant(variantId, user.branchId, data);
  }

  @Post(':id/consumables')
  @ApiOperation({ summary: 'Add service consumable' })
  async addConsumable(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.servicesService.addConsumable(id, user.branchId, data);
  }
}