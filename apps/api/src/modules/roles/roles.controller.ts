import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('roles')
@Controller('roles')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class RolesController {
  constructor(private rolesService: RolesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all roles' })
  async findAll() {
    return this.rolesService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get role by ID' })
  async findOne(@Param('id') id: string) {
    return this.rolesService.findById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create role (owner only)' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can create roles' };
    }
    return this.rolesService.create(data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update role (owner only)' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can update roles' };
    }
    return this.rolesService.update(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete role (owner only)' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can delete roles' };
    }
    return this.rolesService.delete(id);
  }

  @Post('seed')
  @ApiOperation({ summary: 'Seed default roles (owner only)' })
  async seed(@CurrentUser() user: any) {
    if (!user.roles.includes('owner')) {
      return { message: 'Only owners can seed roles' };
    }
    await this.rolesService.seedDefaultRoles();
    return { message: 'Default roles seeded' };
  }
}