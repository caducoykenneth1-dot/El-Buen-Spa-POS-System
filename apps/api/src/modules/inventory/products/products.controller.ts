import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('inventory')
@Controller('products')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all products' })
  async findAll(
    @Query('category') category?: string,
    @Query('active') active?: boolean,
    @Query('lowStock') lowStock?: boolean,
    @CurrentUser() user?: any,
  ) {
    return this.productsService.findAll(user.branchId, { category, active, lowStock });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.productsService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create product' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    return this.productsService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update product' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.productsService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate product' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.productsService.delete(id, user.branchId);
  }
}