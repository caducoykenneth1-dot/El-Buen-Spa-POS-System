import { Module } from '@nestjs/common';
import { PosService } from './pos.service';
import { PosController } from './pos.controller';
import { OrdersService } from './orders/orders.service';
import { OrdersController } from './orders/orders.controller';
import { PaymentsService } from './payments/payments.service';
import { PaymentsController } from './payments/payments.controller';
import { CashSessionsService } from './cash-sessions/cash-sessions.service';
import { CashSessionsController } from './cash-sessions/cash-sessions.controller';
import { WebsocketModule } from '../websocket/websocket.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [WebsocketModule, AuditModule],
  controllers: [PosController, OrdersController, PaymentsController, CashSessionsController],
  providers: [PosService, OrdersService, PaymentsService, CashSessionsService],
  exports: [PosService, OrdersService, PaymentsService, CashSessionsService],
})
export class PosModule {}