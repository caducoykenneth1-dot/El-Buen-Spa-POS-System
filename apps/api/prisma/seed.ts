import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { assertSeedAllowed } from '../src/config/seed-environment';

assertSeedAllowed();
const prisma = new PrismaClient();

async function main() {
  const branchName = 'Spa POS Main Branch';
  let branch = await prisma.branch.findFirst({ where: { name: branchName } });

  if (!branch) {
    branch = await prisma.branch.create({ data: { name: branchName } });
  }

  const srsServices = [
    { code: 'SVC-HOT-OIL', name: 'Hot Oil Massage', category: 'Wellness', durationMin: 60, basePrice: 55000 },
    { code: 'SVC-SWEDISH', name: 'Swedish Massage', category: 'Wellness', durationMin: 60, basePrice: 50000 },
    { code: 'SVC-BACK-HEAD', name: 'Back/Head Massage', category: 'Wellness', durationMin: 30, basePrice: 30000 },
    { code: 'SVC-FOOT-MASSAGE', name: 'Foot Massage', category: 'Wellness', durationMin: 30, basePrice: 30000 },
    { code: 'SVC-HEAD-MASSAGE', name: 'Head Massage', category: 'Wellness', durationMin: 30, basePrice: 30000 },
    { code: 'SVC-STONE', name: 'Stone Massage', category: 'Therapeutic', durationMin: 60, basePrice: 70000 },
    { code: 'SVC-VENTOSA', name: 'Ventosa Massage', category: 'Therapeutic', durationMin: 60, basePrice: 70000 },
    { code: 'SVC-MYOFASCIAL', name: 'Myofascial Massage', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-TRIGGER-POINT', name: 'Trigger Point Massage', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-DEEP-TISSUE', name: 'Deep Tissue Massage', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-BAMBOO', name: 'Bamboo Massage', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-FOOT-REFLEXOLOGY', name: 'Foot Reflexology', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-THAI', name: 'Thai-Massage', category: 'Therapeutic', durationMin: 60, basePrice: 60000 },
    { code: 'SVC-SHIATSU', name: 'Shiatsu Massage', category: 'Therapeutic', durationMin: 60, basePrice: 55000 },
    { code: 'SVC-SPORT', name: 'Sport Massage', category: 'Therapeutic', durationMin: 30, basePrice: 30000 },
    { code: 'SVC-BODY-SCRUB', name: 'Body Scrub', category: 'Scrub', durationMin: 60, basePrice: 65000 },
    { code: 'SVC-FACIAL-SCRUB', name: 'Facial Scrub', category: 'Scrub', durationMin: 30, basePrice: 50000 },
    { code: 'SVC-FOOT-SCRUB', name: 'Foot Scrub', category: 'Scrub', durationMin: 30, basePrice: 50000 },
  ];

  for (const service of srsServices) {
    await prisma.service.upsert({
      where: { branchId_code: { branchId: branch.id, code: service.code } },
      update: {},
      create: { ...service, branchId: branch.id },
    });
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

  const receptionistRole = await prisma.role.upsert({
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

  const receptionistEmail = 'receptionist@spa.com';
  let receptionist = await prisma.user.findUnique({ where: { email: receptionistEmail } });

  if (!receptionist) {
    receptionist = await prisma.user.create({
      data: {
        email: receptionistEmail,
        passwordHash: await bcrypt.hash('receptionist123', 12),
        fullName: 'Spa POS Receptionist',
        branchId: branch.id,
      },
    });
  } else if (receptionist.branchId !== branch.id) {
    throw new Error(`Seed receptionist ${receptionistEmail} exists in a different branch`);
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: receptionist.id, roleId: receptionistRole.id } },
    update: {},
    create: { userId: receptionist.id, roleId: receptionistRole.id },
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
