import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const branchName = 'Spa POS Main Branch';
  let branch = await prisma.branch.findFirst({ where: { name: branchName } });

  if (!branch) {
    branch = await prisma.branch.create({ data: { name: branchName } });
  }

  const attendanceTestStaff = [
    { employeeCode: 'TEST-ATT-001', fullName: 'Attendance Test Therapist 1' },
    { employeeCode: 'TEST-ATT-002', fullName: 'Attendance Test Therapist 2' },
  ];

  for (const testStaff of attendanceTestStaff) {
    const existing = await prisma.staff.findUnique({
      where: { employeeCode: testStaff.employeeCode },
      select: { branchId: true },
    });

    if (existing) {
      if (existing.branchId !== branch.id) {
        throw new Error(`Test staff ${testStaff.employeeCode} exists in a different branch`);
      }
      continue;
    }

    await prisma.staff.create({
      data: {
        ...testStaff,
        role: 'THERAPIST',
        branchId: branch.id,
      },
    });
  }

  const ownerRole = await prisma.role.upsert({
    where: { name: 'owner' },
    update: {},
    create: {
      name: 'owner',
      description: 'Full system access',
      permissions: ['*'],
    },
  });

  await prisma.role.upsert({
    where: { name: 'manager' },
    update: {
      description: 'Operational management; no owner-level account, role, branch, audit, refund, or payroll payment access',
      permissions: [
        'dashboard:read',
        'clients:manage',
        'pos:manage',
        'staff:manage',
        'attendance:manage',
        'inventory:manage',
        'services:manage',
        'packages:manage',
        'expenses:manage',
        'reports:read',
        'commissions:manage',
      ],
    },
    create: {
      name: 'manager',
      description: 'Operational management; no owner-level account, role, branch, audit, refund, or payroll payment access',
      permissions: [
        'dashboard:read',
        'clients:manage',
        'pos:manage',
        'staff:manage',
        'attendance:manage',
        'inventory:manage',
        'services:manage',
        'packages:manage',
        'expenses:manage',
        'reports:read',
        'commissions:manage',
      ],
    },
  });

  await prisma.role.upsert({
    where: { name: 'receptionist' },
    update: {},
    create: {
      name: 'receptionist',
      description: 'Front desk operations',
      permissions: ['dashboard:live', 'reservation:read', 'reservation:write', 'walkin:write', 'rotation:assign', 'session:manage', 'checkout:update', 'attendance:check-in'],
    },
  });

  let user = await prisma.user.findUnique({ where: { email: 'admin@spa.com' } });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: 'admin@spa.com',
        passwordHash: await bcrypt.hash('password123', 12),
        fullName: 'Spa POS Admin',
        branchId: branch.id,
      },
    });
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: ownerRole.id } },
    update: {},
    create: { userId: user.id, roleId: ownerRole.id },
  });
}

main()
  .catch((error: unknown) => {
    console.error('Failed to seed the development database:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
