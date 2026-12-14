import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ExpenseCategory } from '@prisma/client';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { ExpensesService } from './expenses.service';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CreateExpenseDto, UpdateExpenseDto } from './dto/expense-input.dto';

@ApiTags('inventory')
@Controller('expenses')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
@ApiBearerAuth()
export class ExpensesController {
  constructor(private expensesService: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'List expenses' })
  findAll(
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
    @Query('category') category: ExpenseCategory,
    @Query('page') page: string,
    @Query('limit') limit: string,
    @CurrentUser() user: any,
  ) {
    return this.expensesService.findAll(user.branchId, {
      dateFrom,
      dateTo,
      category,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('summary')
  @ApiOperation({ summary: 'Summarize expenses' })
  getSummary(
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
    @CurrentUser() user: any,
  ) {
    return this.expensesService.getSummary(user.branchId, { dateFrom, dateTo });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an expense' })
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.expensesService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create an expense' })
  create(@Body() data: CreateExpenseDto, @CurrentUser() user: any) {
    return this.expensesService.create(user.branchId, user.sub, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an expense' })
  update(@Param('id') id: string, @Body() data: UpdateExpenseDto, @CurrentUser() user: any) {
    return this.expensesService.update(id, user.branchId, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an expense' })
  delete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.expensesService.delete(id, user.branchId);
  }
}
