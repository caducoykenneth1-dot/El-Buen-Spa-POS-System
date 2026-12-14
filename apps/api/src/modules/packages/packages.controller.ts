import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PinApprovalService } from '../auth/pin-approval.service';
import {
  CreatePackageDefinitionDto,
  PurchasePackageDto,
  UpdatePackageDefinitionDto,
  UsePackageSessionDto,
} from './dto/package-input.dto';

@ApiTags('packages')
@Controller('packages')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class PackagesController {
  constructor(private packagesService: PackagesService, private pinApproval: PinApprovalService) {}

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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Create package definition' })
  async createDefinition(@Body() data: CreatePackageDefinitionDto, @CurrentUser() user: any) {
    return this.packagesService.createDefinition(user.branchId, data);
  }

  @Patch('definitions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('manager')
  @ApiOperation({ summary: 'Update package definition' })
  async updateDefinition(@Param('id') id: string, @Body() data: UpdatePackageDefinitionDto, @CurrentUser() user: any) {
    return this.packagesService.updateDefinition(id, user.branchId, data);
  }

  @Get('clients/:clientId')
  @ApiOperation({ summary: 'Get client packages' })
  async getClientPackages(@Param('clientId') clientId: string, @CurrentUser() user: any) {
    return this.packagesService.getClientPackages(clientId, user.branchId);
  }

  @Post('purchase')
  @ApiOperation({ summary: 'Purchase package for client' })
  async purchasePackage(@Body() data: PurchasePackageDto, @CurrentUser() user: any) {
    const definition = await this.packagesService.findDefinitionById(data.packageDefId, user.branchId);
    const overridden = data.pricePaid !== definition.price;
    const isAdmin = user.roles.some((role: string) => ['owner', 'manager', 'admin'].includes(role.toLowerCase()));
    const { approvalId, ...approvalPayload } = data;
    let approverId: string | undefined;
    if (overridden && !isAdmin) {
      if (!approvalId) throw new UnauthorizedException('A current PIN approval is required for a price override');
      approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'PRICE_OVERRIDE', 'new', approvalPayload);
    }
    const result = await this.packagesService.purchasePackage(user.branchId, user.sub, data);
    if (approverId) await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'PRICE_OVERRIDE', 'new', { approvalId, packageId: result.clientPackage.id, orderId: result.order.id, before: definition.price, after: data.pricePaid });
    return result;
  }

  @Post(':id/use-session')
  @ApiOperation({ summary: 'Use a package session' })
  async useSession(@Param('id') id: string, @Body() data: UsePackageSessionDto, @CurrentUser() user: any) {
    return this.packagesService.useSession(id, user.branchId, data);
  }
}
