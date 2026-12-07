import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('clients')
@Controller('clients')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ClientsController {
  constructor(private clientsService: ClientsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all clients' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.clientsService.findAll(user.branchId, { search, page, limit });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get client by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.clientsService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create client' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    return this.clientsService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update client' })
  async update(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.clientsService.update(id, user.branchId, data);
  }

  @Post(':id/notes')
  @ApiOperation({ summary: 'Add note to client' })
  async addNote(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.clientsService.addNote(id, user.branchId, { ...data, staffId: user.sub });
  }

  @Post(':id/consents')
  @ApiOperation({ summary: 'Add consent record' })
  async addConsent(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.clientsService.addConsent(id, user.branchId, data);
  }
}