export interface StaffProfile {
  id: string;
  employeeCode: string;
  fullName: string;
  phone?: string;
  email?: string;
  hireDate?: string;
  role: string;
  rotationPosition: number;
  user?: {
    email: string;
    lastLoginAt?: string;
  };
}

export interface AttendanceRecord {
  id: string;
  date: string;
  timeIn?: string;
  timeOut?: string;
  breakMin: number;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  notes?: string;
}

export interface AttendanceSummary {
  totalDays: number;
  present: number;
  late: number;
  absent: number;
  halfDay: number;
  onLeave: number;
  totalHours: number;
}

export interface Incident {
  id: string;
  type: 'MISHAP' | 'COMPLAINT' | 'COMMENDATION';
  description: string;
  date: string;
  createdBy: { fullName: string };
  createdAt: string;
}

export interface IncidentSummary {
  MISHAP: number;
  COMPLAINT: number;
  COMMENDATION: number;
}

export interface Session {
  id: string;
  code: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'OVERTIME';
  startTime: string;
  endTime?: string;
  durationMin: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  appointment?: {
    id: string;
    code: string;
    client: { firstName: string; lastName: string };
    services: Array<{ service: { name: string } }>;
  };
}

export interface SessionSummary {
  totalSessions: number;
  completed: number;
  totalHours: number;
  overtimeHours: number;
  avgDuration: number;
}

export interface CommissionEntry {
  id: string;
  amount: number;
  rateSnapshot: number;
  ruleType: string;
  baseAmount: number;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'VOIDED';
  calculatedAt: string;
  rule: { name: string; type: string; value: number };
  appointment?: { code: string };
  orderItem?: { name: string; lineTotal: number };
}

export interface CommissionSummary {
  records: CommissionEntry[];
  byStatus: {
    PENDING: number;
    APPROVED: number;
    PAID: number;
    VOIDED: number;
  };
  total: number;
}

export interface Appointment {
  id: string;
  code: string;
  status: string;
  startTime: string;
  endTime: string;
  totalDuration: number;
  totalPrice: number;
  client: { firstName: string; lastName: string };
  services: Array<{ service: { name: string } }>;
}

export interface AppointmentSummary {
  records: Appointment[];
  byStatus: Record<string, number>;
  total: number;
}

export interface PerformanceMetrics {
  sessions: { current: number; previous: number; change: number };
  revenue: { current: number; previous: number; change: number };
  commissions: { current: number; previous: number; change: number };
  period: {
    current: { from: string; to: string };
    previous: { from: string; to: string };
  };
}

export interface AISummary {
  therapist: string;
  period: string;
  overview: string;
  strengths: string[];
  areasForImprovement: string[];
  recommendations: string[];
  keyMetrics: {
    attendanceRate: number;
    completedSessions: number;
    totalHours: number;
    overtimeHours: number;
    commissionEarnings: number;
    incidentsCount: number;
    commendationsCount: number;
  };
  generatedAt: string;
}

export interface PayslipRow {
  label: string;
  amount: number;
  type: 'earning' | 'deduction';
  order: number;
  editable?: boolean;
}

export interface PayslipData {
  staff: { id: string; employeeCode: string; fullName: string };
  period: { start: string; end: string };
  attendance: AttendanceSummary;
  sessions: SessionSummary;
  appointments: number;
  earnings: PayslipRow[];
  deductions: PayslipRow[];
  totals: {
    grossEarnings: number;
    totalDeductions: number;
    netPay: number;
  };
  generatedAt: string;
}

export interface ProfileResponse {
  staff: StaffProfile;
  attendance: { records: AttendanceRecord[]; summary: AttendanceSummary };
  incidents: { records: Incident[]; byType: IncidentSummary };
  sessions: { records: Session[]; summary: SessionSummary };
  commissions: CommissionSummary;
  appointments: AppointmentSummary;
  performance: PerformanceMetrics;
}

export type PeriodPreset = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface DateRange {
  from: string;
  to: string;
}