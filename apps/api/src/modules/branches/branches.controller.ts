import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BranchesService } from './branches.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateBranchDto, UpdateBranchDto } from './dto/branch-input.dto';

@ApiTags('branches')
@Controller('branches')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class BranchesController {
  constructor(private branchesService: BranchesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all branches' })
  async findAll(@CurrentUser() user: any) {
    if (this.isOwner(user)) {
      return this.branchesService.findAll();
    }
    return this.branchesService.findById(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get branch by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    if (!this.isOwner(user) && id !== user.branchId) throw new ForbiddenException('Access denied');
    return this.branchesService.findById(id);
  }

  @Post()
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Create branch (owner only)' })
  async create(@Body() data: CreateBranchDto) {
    return this.branchesService.create(data);
  }

  @Patch(':id')
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Update branch' })
  async update(@Param('id') id: string, @Body() data: UpdateBranchDto) {
    return this.branchesService.update(id, data);
  }

  @Delete(':id')
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Deactivate branch (owner only)' })
  async delete(@Param('id') id: string) {
    return this.branchesService.delete(id);
  }

  private isOwner(user: any): boolean {
    return user.roles.some((role: string) => ['owner', 'admin'].includes(role.toLowerCase()));
  }
}
