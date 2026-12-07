import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BranchesService } from './branches.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('branches')
@Controller('branches')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BranchesController {
  constructor(private branchesService: BranchesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all branches' })
  async findAll(@CurrentUser() user: any) {
    if (user.roles.includes('owner')) {
      return this.branchesService.findAll();
    }
    return this.branchesService.findById(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get branch by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    if (!user.roles.includes('owner') && id !== user.branchId) {
      return { message: 'Access denied' };
    }
    return this.branchesService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create branch (owner only)' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can create branches' };
    }
    return this.branchesService.create(data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update branch' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    if (!user.roles.includes('owner') && id !== user.branchId) {
      return { message: 'Access denied' };
    }
    return this.branchesService.update(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate branch (owner only)' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can deactivate branches' };
    }
    return this.branchesService.delete(id);
  }
}