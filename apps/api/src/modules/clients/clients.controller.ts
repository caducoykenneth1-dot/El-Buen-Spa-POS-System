import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateClientConsentDto,
  CreateClientDto,
  CreateClientNoteDto,
  UpdateClientConsentDto,
  UpdateClientDto,
  UpdateClientNoteDto,
} from './dto/client-input.dto';

@ApiTags('clients')
@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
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

  @Get(':id/notes')
  async findNotes(@Param('id') id: string, @CurrentUser() user: any) {
    return this.clientsService.findNotes(id, user.branchId);
  }

  @Get(':id/consents')
  async findConsents(@Param('id') id: string, @CurrentUser() user: any) {
    return this.clientsService.findConsents(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create client' })
  async create(@Body() data: CreateClientDto, @CurrentUser() user: any) {
    return this.clientsService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update client' })
  async update(@Param('id') id: string, @Body() data: UpdateClientDto, @CurrentUser() user: any) {
    return this.clientsService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a client without visit or package history' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.clientsService.delete(id, user.branchId);
  }

  @Post(':id/notes')
  @ApiOperation({ summary: 'Add note to client' })
  async addNote(@Param('id') id: string, @Body() data: CreateClientNoteDto, @CurrentUser() user: any) {
    return this.clientsService.addNote(id, user.branchId, user.sub, data);
  }

  @Patch(':id/notes/:noteId')
  async updateNote(
    @Param('id') id: string,
    @Param('noteId') noteId: string,
    @Body() data: UpdateClientNoteDto,
    @CurrentUser() user: any,
  ) {
    return this.clientsService.updateNote(id, noteId, user.branchId, data);
  }

  @Delete(':id/notes/:noteId')
  async deleteNote(@Param('id') id: string, @Param('noteId') noteId: string, @CurrentUser() user: any) {
    return this.clientsService.deleteNote(id, noteId, user.branchId);
  }

  @Post(':id/consents')
  @ApiOperation({ summary: 'Add consent record' })
  async addConsent(@Param('id') id: string, @Body() data: CreateClientConsentDto, @CurrentUser() user: any) {
    return this.clientsService.addConsent(id, user.branchId, data);
  }

  @Patch(':id/consents/:consentId')
  async updateConsent(
    @Param('id') id: string,
    @Param('consentId') consentId: string,
    @Body() data: UpdateClientConsentDto,
    @CurrentUser() user: any,
  ) {
    return this.clientsService.updateConsent(id, consentId, user.branchId, data);
  }

  @Delete(':id/consents/:consentId')
  async deleteConsent(
    @Param('id') id: string,
    @Param('consentId') consentId: string,
    @CurrentUser() user: any,
  ) {
    return this.clientsService.deleteConsent(id, consentId, user.branchId);
  }
}
