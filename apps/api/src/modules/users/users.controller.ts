import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UpdateUserDto } from './dto/update-user.dto';

@ApiTags('users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('owner')
@ApiBearerAuth()
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all users' })
  @ApiQuery({ name: 'branchId', required: false })
  async findAll(@Query('branchId') branchId?: string, @CurrentUser() user?: any) {
    return this.usersService.findAll(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.findById(id, user.branchId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user' })
  async update(@Param('id') id: string, @Body() data: UpdateUserDto, @CurrentUser() user: any) {
    return this.usersService.update(id, user.branchId, data);
  }

  @Post(':id/roles/:roleId')
  @ApiOperation({ summary: 'Assign role to user' })
  async assignRole(@Param('id') userId: string, @Param('roleId') roleId: string, @CurrentUser() user: any) {
    return this.usersService.assignRole(userId, roleId, user.branchId, user.sub, user.roles);
  }

  @Delete(':id/roles/:roleId')
  @ApiOperation({ summary: 'Remove role from user' })
  async removeRole(@Param('id') userId: string, @Param('roleId') roleId: string, @CurrentUser() user: any) {
    return this.usersService.removeRole(userId, roleId, user.branchId, user.sub, user.roles);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.delete(id, user.branchId);
  }
}
