import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RoomsService } from './rooms.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateRoomDto, UpdateRoomDto } from './dto/room-input.dto';

@ApiTags('rooms')
@Controller('rooms')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class RoomsController {
  constructor(private roomsService: RoomsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all rooms' })
  async findAll(@CurrentUser() user: any) {
    return this.roomsService.findAll(user.branchId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get room by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.roomsService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create room' })
  async create(@Body() data: CreateRoomDto, @CurrentUser() user: any) {
    return this.roomsService.create(user.branchId, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update room' })
  async update(@Param('id') id: string, @Body() data: UpdateRoomDto, @CurrentUser() user: any) {
    return this.roomsService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate room' })
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.roomsService.delete(id, user.branchId);
  }
}
