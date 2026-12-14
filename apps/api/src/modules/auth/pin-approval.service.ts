import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthRateLimitService } from './auth-rate-limit.service';

const APPROVAL_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class PinApprovalService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private rateLimit: AuthRateLimitService,
  ) {}

  async setPin(userId: string, branchId: string, pin: string) {
    if (!/^\d{4,8}$/.test(pin)) throw new UnauthorizedException('PIN must contain 4 to 8 digits');
    const key = `admin_pin_hash_${userId}`;
    const hash = await bcrypt.hash(pin, 12);
    return this.prisma.setting.upsert({
      where: { key_branchId: { key, branchId } },
      update: { value: hash },
      create: { key, branchId, value: hash, type: 'STRING', scope: 'BRANCH', description: 'Hashed admin PIN' },
    });
  }

  async approve(
    requesterId: string,
    branchId: string,
    pin: string,
    action: string,
    entityId: string,
    payload: unknown,
    ipAddress: string,
  ) {
    await this.rateLimit.consume([
      { scope: 'pin-approval-user', value: requesterId },
      { scope: 'pin-approval-ip', value: ipAddress },
    ]);
    if (!['PRICE_OVERRIDE', 'COMMISSION_RATE_CHANGE', 'DELETE_COMPLETED_RECORD'].includes(action) || !entityId || payload === undefined || payload === null) {
      throw new UnauthorizedException('Unsupported PIN-protected operation');
    }

    const admins = await this.prisma.user.findMany({
      where: { branchId, isActive: true, roles: { some: { role: { name: { in: ['owner', 'manager', 'admin'] } } } } },
      select: { id: true },
    });
    const settings = await this.prisma.setting.findMany({
      where: { branchId, key: { in: admins.map((admin) => `admin_pin_hash_${admin.id}`) } },
    });
    let approverId: string | undefined;
    for (const setting of settings) {
      if (await bcrypt.compare(pin, setting.value)) {
        approverId = setting.key.replace('admin_pin_hash_', '');
        break;
      }
    }
    if (!approverId) {
      await this.audit.log({
        action: 'PIN_FAILED', entity: 'PIN_ATTEMPT', entityId: requesterId,
        metadata: { requestedAction: action }, userId: requesterId, branchId, ipAddress,
      });
      throw new UnauthorizedException('Invalid Owner/Manager PIN');
    }

    await this.rateLimit.clear([
      { scope: 'pin-approval-user', value: requesterId },
      { scope: 'pin-approval-ip', value: ipAddress },
    ]);

    const approvalId = randomUUID();
    const payloadHash = this.hashPayload(payload);
    await this.audit.log({
      action: 'PIN_APPROVED', entity: action, entityId,
      metadata: { requestedById: requesterId, approvedById: approverId, approvalId, payloadHash },
      userId: requesterId, branchId, ipAddress,
    });
    return { approvalId, approvedById: approverId };
  }

  async validateApproval(approvalId: string, requesterId: string, branchId: string, action: string, entityId: string, payload: unknown) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const logs = await tx.auditLog.findMany({
          where: {
            action: 'PIN_APPROVED',
            entity: action,
            entityId,
            userId: requesterId,
            branchId,
            createdAt: { gte: new Date(Date.now() - APPROVAL_TTL_MS) },
          },
          orderBy: { createdAt: 'desc' },
        });
        const log = logs.find((entry) => (entry.metadata as Record<string, unknown> | null)?.approvalId === approvalId);
        const metadata = log?.metadata as Record<string, unknown> | null;
        if (!metadata || metadata.payloadHash !== this.hashPayload(payload)) {
          throw new UnauthorizedException('A current PIN approval for these exact changes is required');
        }
        const usedLogs = await tx.auditLog.findMany({
          where: { action: 'PIN_APPROVAL_CONSUMED', entity: action, entityId, branchId },
        });
        if (usedLogs.some((entry) => (entry.metadata as Record<string, unknown> | null)?.approvalId === approvalId)) {
          throw new UnauthorizedException('PIN approval has already been used');
        }
        await tx.auditLog.create({
          data: {
            action: 'PIN_APPROVAL_CONSUMED', entity: action, entityId,
            metadata: { approvalId, requestedById: requesterId, approvedById: String(metadata.approvedById) },
            userId: requesterId, branchId,
          },
        });
        return String(metadata.approvedById);
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new UnauthorizedException('PIN approval has already been used');
      throw error;
    }
  }

  async recordApprovedAction(requesterId: string, approverId: string, branchId: string, action: string, entityId: string, details: unknown) {
    return this.audit.log({
      action: 'PIN_PROTECTED_ACTION', entity: action, entityId,
      metadata: { requestedById: requesterId, approvedById: approverId, details, approvalId: (details as any)?.approvalId },
      userId: requesterId, branchId,
    });
  }

  private hashPayload(payload: unknown): string {
    const normalize = (value: any): any => {
      if (Array.isArray(value)) return value.map(normalize);
      if (value && typeof value === 'object') {
        return Object.keys(value).sort().reduce((result, key) => {
          result[key] = normalize(value[key]);
          return result;
        }, {} as Record<string, unknown>);
      }
      return value;
    };
    return createHash('sha256').update(JSON.stringify(normalize(payload))).digest('hex');
  }
}
