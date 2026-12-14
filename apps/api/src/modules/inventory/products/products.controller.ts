import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CreateProductDto, UpdateProductDto } from './dto/product-input.dto';

@ApiTags('inventory')
@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Get()
  @RequireRoles('receptionist')
  @ApiOperation({ summary: 'Get all products' })
  async findAll(
    @Query('category') category?: string,
    @Query('active') active?: boolean,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('lowStock') lowStock?: boolean,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.productsService.findAll(
      user.branchId,
      { category, active, status, search, lowStock, page, limit },
      this.canViewCostData(user),
    );
  }

  @Get(':id')
  @RequireRoles('receptionist')
  @ApiOperation({ summary: 'Get product by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.productsService.findById(id, user.branchId, this.canViewCostData(user));
  }

  @Post()
  @ApiOperation({ summary: 'Create product' })
  async create(@Body() data: CreateProductDto, @CurrentUser() user: any) {
    return this.productsService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update product' })
  async update(@Param('id') id: string, @Body() data: UpdateProductDto, @CurrentUser() user: any) {
    return this.productsService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate product' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.productsService.delete(id, user.branchId);
  }

  private canViewCostData(user: any): boolean {
    return user.roles.some((role: string) => ['owner', 'admin', 'manager'].includes(role.toLowerCase()));
  }
}
