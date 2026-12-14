import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RequireRoles } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

class ProtectedController {
  @RequireRoles('owner')
  ownerOnly() {}

  @RequireRoles('manager')
  managerOperation() {}

  @RequireRoles('receptionist')
  attendanceOperation() {}
}

@RequireRoles('manager')
class ProductControllerRolePolicy {
  @RequireRoles('receptionist')
  list() {}

  @RequireRoles('manager')
  create() {}
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  function contextFor(method: keyof ProtectedController, roles: string[]): ExecutionContext {
    const handler = ProtectedController.prototype[method] as (...args: never[]) => unknown;
    return new ExecutionContextHost(
      [{ user: { roles } }],
      ProtectedController,
      handler,
    );
  }

  it('denies managers owner-only actions', () => {
    expect(() => guard.canActivate(contextFor('ownerOnly', ['manager']))).toThrow(ForbiddenException);
  });

  it('denies receptionists service-management routes', () => {
    expect(() => guard.canActivate(contextFor('managerOperation', ['receptionist']))).toThrow(ForbiddenException);
  });

  it('allows managers operational routes and attendance', () => {
    expect(guard.canActivate(contextFor('managerOperation', ['manager']))).toBe(true);
    expect(guard.canActivate(contextFor('attendanceOperation', ['manager']))).toBe(true);
  });

  it('keeps owner and legacy admin access to owner-only actions', () => {
    expect(guard.canActivate(contextFor('ownerOnly', ['owner']))).toBe(true);
    expect(guard.canActivate(contextFor('ownerOnly', ['admin']))).toBe(true);
  });

  it('allows receptionist product reads without granting product management', () => {
    const listContext = new ExecutionContextHost(
      [{ user: { roles: ['receptionist'] } }],
      ProductControllerRolePolicy,
      ProductControllerRolePolicy.prototype.list,
    );
    const createContext = new ExecutionContextHost(
      [{ user: { roles: ['receptionist'] } }],
      ProductControllerRolePolicy,
      ProductControllerRolePolicy.prototype.create,
    );

    expect(guard.canActivate(listContext)).toBe(true);
    expect(() => guard.canActivate(createContext)).toThrow(ForbiddenException);
  });
});
