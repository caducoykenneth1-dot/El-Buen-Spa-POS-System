// Staff types matching backend Prisma models

export type StaffRole = 'THERAPIST' | 'RECEPTIONIST' | 'MANAGER';
export type StaffStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
export type CommissionStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'VOIDED';

export interface Staff {
  id: string;
  employeeCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: StaffRole;
  hireDate: string;
  status: StaffStatus;
  branchId: string;
  userId?: string;
  rotationPosition: number;
  commissionOverride?: number; // Per-therapist commission override (e.g., 0.25 for 25%)
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    name: string;
  };
  branch?: {
    id: string;
    name: string;
  };
  _count?: {
    appointments: number;
    attendance: number;
    commissionEntries: number;
  };
}

export interface StaffFormData {
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  role: StaffRole;
  hireDate: string;
  status: StaffStatus;
  branchId: string;
  userId?: string;
  rotationPosition: number;
  commissionOverride?: number;
}

export interface Attendance {
  id: string;
  staffId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  timeIn?: string;
  timeOut?: string;
  breakMin: number;
  notes?: string;
  synced: boolean;
  createdAt: string;
  updatedAt: string;
  staff?: Staff;
}

export interface AttendanceFormData {
  staffId: string;
  date: string;
  status: AttendanceStatus;
  timeIn?: string;
  timeOut?: string;
  breakMin: number;
  notes?: string;
}

export interface CommissionRule {
  id: string;
  name: string;
  description?: string;
  type: 'SERVICE' | 'PRODUCT' | 'PACKAGE' | 'GLOBAL';
  rate: number; // Decimal, e.g., 0.20 for 20%
  appliesToAll: boolean;
  serviceIds?: string[];
  productIds?: string[];
  packageDefIds?: string[];
  staffIds?: string[];
  minAmount?: number;
  maxAmount?: number;
  isActive: boolean;
  priority: number;
  validFrom: string;
  validTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionEntry {
  id: string;
  staffId: string;
  appointmentId?: string;
  orderItemId?: string;
  serviceId?: string;
  productId?: string;
  packageDefId?: string;
  commissionRuleId?: string;
  date: string; // YYYY-MM-DD
  baseAmount: number;
  rate: number;
  commissionAmount: number;
  status: CommissionStatus;
  notes?: string;
  approvedAt?: string;
  approvedById?: string;
  paidAt?: string;
  payrollCutoffId?: string;
  createdAt: string;
  updatedAt: string;
  staff?: Staff;
  service?: {
    id: string;
    name: string;
  };
  product?: {
    id: string;
    name: string;
  };
}

export interface PayrollCutoff {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  status: 'OPEN' | 'CLOSED' | 'PAID';
  totalCommission: number;
  totalApproved: number;
  totalPaid: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    commissionEntries: number;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StaffQueryParams {
  search?: string;
  role?: StaffRole;
  status?: StaffStatus;
  branchId?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface AttendanceQueryParams {
  staffId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: AttendanceStatus;
  page?: number;
  limit?: number;
}

export interface CommissionQueryParams {
  staffId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: CommissionStatus;
  page?: number;
  limit?: number;
}

export interface CommissionSummary {
  totalPending: number;
  totalApproved: number;
  totalPaid: number;
  countPending: number;
  countApproved: number;
  countPaid: number;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  onLeave: number;
  totalDays: number;
}

export interface WorkplaceIncident {
  id: string;
  staffId: string;
  type: 'MISHAP' | 'COMPLAINT' | 'COMMENDATION';
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  date: string;
  reportedById?: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedById?: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyAssignment {
  id: string;
  staffId: string;
  date: string;
  appointmentId?: string;
  serviceId?: string;
  serviceName: string;
  startTime: string;
  endTime: string;
  durationMin: number;
  grossSales: number;
  commissionRate: number;
  commissionEarned: number;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}

export interface RotationQueueItem {
  id: string;
  staffId: string;
  position: number;
  staff: Staff;
}
