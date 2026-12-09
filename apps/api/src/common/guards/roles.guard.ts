import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_ROLES, AccessRole } from '../decorators/roles.decorator';

const OWNER_NAMES = new Set(['owner', 'admin']);
const MANAGER_NAMES = new Set(['manager']);
const RECEPTIONIST_NAMES = new Set(['receptionist', 'front_desk']);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AccessRole[]>(REQUIRED_ROLES, [
      context.getHandler(), context.getClass(),
    ]);
    if (!required?.length) return true;

    const user = context.switchToHttp().getRequest().user;
    const roles: string[] = user?.roles ?? [];
    const isOwner = roles.some((role) => OWNER_NAMES.has(role.toLowerCase()));
    const isManager = roles.some((role) => MANAGER_NAMES.has(role.toLowerCase()));
    const isReceptionist = roles.some((role) => RECEPTIONIST_NAMES.has(role.toLowerCase()));
    if ((required.includes('owner') || required.includes('admin')) && isOwner) return true;
    if (required.includes('manager') && (isOwner || isManager)) return true;
    if (required.includes('receptionist') && (isOwner || isManager || isReceptionist)) return true;
    throw new ForbiddenException('You do not have permission to perform this action');
  }
}
