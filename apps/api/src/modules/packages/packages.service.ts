import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PackageStatus, OrderItemType } from '@prisma/client';

@Injectable()
export class PackagesService {
  constructor(private prisma: PrismaService) {}

  async findDefinitions(branchId: string) {
    return this.prisma.packageDefinition.findMany({
      where: { branchId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findDefinitionById(id: string, branchId: string) {
    const pkg = await this.prisma.packageDefinition.findFirst({ where: { id, branchId } });
    if (!pkg) throw new NotFoundException('Package definition not found');
    return pkg;
  }

  async createDefinition(branchId: string, data: any) {
    const lastPkg = await this.prisma.packageDefinition.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastPkg?.code) {
      const match = lastPkg.code.match(/PKG-(\d+)/);
      if (match) nextNumber = parseInt(match[1]) + 1;
    }
    const code = `PKG-${String(nextNumber).padStart(4, '0')}`;

    return this.prisma.packageDefinition.create({
      data: { ...data, branchId, code },
    });
  }

  async updateDefinition(id: string, branchId: string, data: any) {
    await this.findDefinitionById(id, branchId);
    return this.prisma.packageDefinition.update({ where: { id }, data });
  }

  async getClientPackages(clientId: string, branchId: string) {
    return this.prisma.clientPackage.findMany({
      where: { clientId, client: { branchId } },
      include: { packageDef: true, usages: { include: { service: true, staff: true } } },
      orderBy: { purchasedAt: 'desc' },
    });
  }

  async purchasePackage(branchId: string, userId: string, data: {
    clientId: string;
    packageDefId: string;
    pricePaid: number;
    paymentMethod?: string;
    notes?: string;
  }) {
    const client = await this.prisma.client.findFirst({ where: { id: data.clientId, branchId } });
    if (!client) throw new NotFoundException('Client not found');

    const pkgDef = await this.findDefinitionById(data.packageDefId, branchId);
    if (!pkgDef.isActive) throw new BadRequestException('Package not available');

    const existingPackage = await this.prisma.clientPackage.findFirst({
      where: { clientId: data.clientId, packageDefId: data.packageDefId, status: { in: ['ACTIVE', 'FROZEN'] } },
      select: { id: true },
    });
    if (existingPackage) throw new ConflictException('Client already has this package');

    if (pkgDef.maxPerClient) {
      const existing = await this.prisma.clientPackage.count({
        where: { clientId: data.clientId, packageDefId: data.packageDefId, status: { in: ['ACTIVE', 'FROZEN'] } },
      });
      if (existing >= pkgDef.maxPerClient) {
        throw new BadRequestException('Client has reached maximum allowed packages of this type');
      }
    }

    const purchasedAt = new Date();
    const expiresAt = new Date(purchasedAt.getTime() + pkgDef.validityDays * 24 * 60 * 60 * 1000);

    const lastClientPkg = await this.prisma.clientPackage.findFirst({
      where: { client: { branchId } },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastClientPkg?.code) {
      const match = lastClientPkg.code.match(/PKG-CLI\d+-(\d+)/);
      if (match) nextNumber = parseInt(match[1]) + 1;
    }
    const code = `PKG-${client.code}-${String(nextNumber).padStart(3, '0')}`;

    const clientPackage = await this.prisma.clientPackage.create({
      data: {
        code,
        clientId: data.clientId,
        packageDefId: data.packageDefId,
        sessionsTotal: pkgDef.sessionCount,
        sessionsUsed: 0,
        sessionsRemaining: pkgDef.sessionCount,
        purchasedAt,
        expiresAt,
        pricePaid: data.pricePaid,
        notes: data.notes,
      },
      include: { packageDef: true },
    });

    const lastOrder = await this.prisma.order.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextOrderNumber = 1;
    if (lastOrder?.code) {
      const match = lastOrder.code.match(/ORD-(\d+)-(\d+)/);
      if (match) nextOrderNumber = parseInt(match[2]) + 1;
    }
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const orderCode = `ORD-${dateStr}-${String(nextOrderNumber).padStart(4, '0')}`;

    const order = await this.prisma.order.create({
      data: {
        code: orderCode,
        branchId,
        clientId: data.clientId,
        type: 'PACKAGE_PURCHASE',
        subtotal: data.pricePaid,
        discountTotal: 0,
        taxTotal: 0,
        total: data.pricePaid,
        balance: 0,
        status: 'PAID',
        paidTotal: data.pricePaid,
        paidAt: new Date(),
        items: {
          create: [{
            type: OrderItemType.PACKAGE,
            name: pkgDef.name,
            quantity: 1,
            unitPrice: data.pricePaid,
            taxRate: 0,
            taxAmount: 0,
            lineTotal: data.pricePaid,
            packageDefId: pkgDef.id,
          }],
        },
        payments: {
          create: [{
            method: data.paymentMethod as any || 'CASH',
            amount: data.pricePaid,
            reference: `Package ${code}`,
            status: 'COMPLETED',
          }],
        },
      },
    });

    const packageOrderItem = await this.prisma.orderItem.findFirst({
      where: { orderId: order.id, type: OrderItemType.PACKAGE },
    });
    if (!packageOrderItem) throw new NotFoundException('Package order item not found');

    await this.prisma.clientPackage.update({
      where: { id: clientPackage.id },
      data: { orderItem: { connect: { id: packageOrderItem.id } } },
    });

    return { clientPackage, order };
  }

  async useSession(clientPackageId: string, branchId: string, data: {
    appointmentId?: string;
    serviceId?: string;
    staffId?: string;
    notes?: string;
  }) {
    const clientPackage = await this.prisma.clientPackage.findFirst({
      where: { id: clientPackageId, client: { branchId } },
      include: { packageDef: true },
    });
    if (!clientPackage) throw new NotFoundException('Client package not found');
    if (clientPackage.status !== 'ACTIVE') throw new BadRequestException('Package not active');
    if (clientPackage.sessionsRemaining <= 0) throw new BadRequestException('No sessions remaining');
    if (clientPackage.expiresAt < new Date()) {
      await this.prisma.clientPackage.update({ where: { id: clientPackageId }, data: { status: 'EXPIRED' } });
      throw new BadRequestException('Package expired');
    }

    const sessionNumber = clientPackage.sessionsUsed + 1;

    const usage = await this.prisma.packageSessionUsage.create({
      data: {
        clientPackageId,
        sessionNumber,
        appointmentId: data.appointmentId,
        serviceId: data.serviceId,
        staffId: data.staffId,
        notes: data.notes,
      },
    });

    const newUsed = clientPackage.sessionsUsed + 1;
    const newRemaining = clientPackage.sessionsTotal - newUsed;
    let newStatus: PackageStatus = 'ACTIVE';
    if (newRemaining <= 0) newStatus = 'USED_UP';

    await this.prisma.clientPackage.update({
      where: { id: clientPackageId },
      data: { sessionsUsed: newUsed, sessionsRemaining: newRemaining, status: newStatus },
    });

    return usage;
  }
}
