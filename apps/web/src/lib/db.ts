import Dexie, { Table } from 'dexie';

// Type definitions matching the Prisma schema
export interface Appointment {
  id: string;
  code: string;
  clientName: string;
  service: string;
  therapistId: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  status: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  code: string;
  clientId: string;
  items: OrderItem[];
  total: number;
  status: string;
  payments: Payment[];
  cashSessionId?: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderItem {
  id: string;
  type: string;
  name: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
  notes?: string;
  serviceId?: string;
  productId?: string;
  packageDefId?: string;
}

export interface Payment {
  id: string;
  method: string;
  amount: number;
  reference?: string;
  status: string;
  metadata?: Record<string, unknown>;
  processedAt: string;
}

export interface CashSession {
  id: string;
  code: string;
  openingFloat: number;
  expectedCash: number;
  actualCash?: number;
  status: string;
  openedAt: string;
  closedAt?: string;
  synced: boolean;
  branchId: string;
  openedById: string;
}

export interface Attendance {
  id: string;
  staffId: string;
  date: string; // ISO date string (YYYY-MM-DD)
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  timeIn?: string;
  timeOut?: string;
  breakMin: number;
  notes?: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Therapist {
  id: string;
  name: string;
  employeeCode: string;
  rotationPosition: number;
  isPresent: boolean;
  synced: boolean;
  role: string;
  isActive: boolean;
}

export interface SyncQueueItem {
  id?: number;
  operation: 'create' | 'update' | 'delete';
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'therapists';
  entityId: string;
  data: Record<string, unknown>;
  timestamp: number;
  retries: number;
  lastError?: string;
}

class SpaPosDatabase extends Dexie {
  appointments!: Table<Appointment, string>;
  orders!: Table<Order, string>;
  cashSessions!: Table<CashSession, string>;
  attendance!: Table<Attendance, string>;
  therapists!: Table<Therapist, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('SpaPosDB');
    this.version(1).stores({
      appointments: 'id, code, therapistId, startTime, status, synced',
      orders: 'id, code, clientId, status, cashSessionId, synced',
      cashSessions: 'id, code, branchId, status, synced',
      attendance: 'id, staffId, date, status, synced',
      therapists: 'id, employeeCode, rotationPosition, isPresent, synced',
      syncQueue: '++id, operation, entity, entityId, timestamp, retries',
    });
  }
}

export const db = new SpaPosDatabase();

// Helper functions - use filter instead of equals for boolean fields
export async function getUnsyncedAppointments(): Promise<Appointment[]> {
  return db.appointments.filter(a => !a.synced).toArray();
}

export async function getUnsyncedOrders(): Promise<Order[]> {
  return db.orders.filter(o => !o.synced).toArray();
}

export async function getUnsyncedCashSessions(): Promise<CashSession[]> {
  return db.cashSessions.filter(c => !c.synced).toArray();
}

export async function getUnsyncedAttendance(): Promise<Attendance[]> {
  return db.attendance.filter(a => !a.synced).toArray();
}

export async function getTodayAttendance(): Promise<Attendance[]> {
  const today = new Date().toISOString().split('T')[0];
  return db.attendance.where('date').equals(today).toArray();
}

export async function getTherapists(): Promise<Therapist[]> {
  return db.therapists.filter(t => t.isActive).sortBy('rotationPosition');
}

export async function markAsSynced(entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'therapists', id: string): Promise<void> {
  await (db as any)[entity].update(id, { synced: true });
}

export async function clearSyncedData(): Promise<void> {
  // Optional: clear old synced data to save space
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 days

  const oldAppointments = await db.appointments
    .filter(a => a.synced === true && !!a.createdAt && new Date(a.createdAt).getTime() < cutoff)
    .primaryKeys();
  await db.appointments.bulkDelete(oldAppointments);

  const oldOrders = await db.orders
    .filter(o => o.synced === true && !!o.createdAt && new Date(o.createdAt).getTime() < cutoff)
    .primaryKeys();
  await db.orders.bulkDelete(oldOrders);
}