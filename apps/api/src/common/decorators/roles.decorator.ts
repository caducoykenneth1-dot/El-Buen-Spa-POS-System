import { SetMetadata } from '@nestjs/common';

export const REQUIRED_ROLES = 'required_roles';
export type AccessRole = 'owner' | 'manager' | 'admin' | 'receptionist';
export const RequireRoles = (...roles: AccessRole[]) => SetMetadata(REQUIRED_ROLES, roles);
