import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateRoleDto, UpdateRoleDto } from './dto/role-input.dto';

@ApiTags('roles')
@Controller('roles')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('owner')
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
  async create(@Body() data: CreateRoleDto, @CurrentUser() user: any) {
    this.requireOwner(user);
    return this.rolesService.create(data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update role (owner only)' })
  async update(@Param('id') id: string, @Body() data: UpdateRoleDto, @CurrentUser() user: any) {
    this.requireOwner(user);
    return this.rolesService.update(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete role (owner only)' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    this.requireOwner(user);
    return this.rolesService.delete(id);
  }

  @Post('seed')
  @ApiOperation({ summary: 'Seed default roles (owner only)' })
  async seed(@CurrentUser() user: any) {
    this.requireOwner(user);
    await this.rolesService.seedDefaultRoles();
    return { message: 'Default roles seeded' };
  }

  private requireOwner(user: any) {
    if (!user.roles.some((role: string) => ['owner', 'admin'].includes(role.toLowerCase()))) {
      throw new ForbiddenException('Only an Owner can manage roles');
    }
  }
}
