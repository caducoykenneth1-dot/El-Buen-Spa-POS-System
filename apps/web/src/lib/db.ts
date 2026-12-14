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

// Inventory types for offline support
export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  taxRate: number;
  trackStock: boolean;
  minLevel: number;
  maxLevel: number;
  barcode?: string;
  imageUrl?: string;
  isActive: boolean;
  branchId: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StockLevel {
  id: string;
  productId: string;
  branchId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lastUpdated: string;
  synced: boolean;
}

export interface StockMovement {
  id: string;
  type: string;
  productId: string;
  branchId: string;
  quantity: number;
  unitCost?: number;
  reference?: string;
  notes?: string;
  staffId: string;
  fromBranchId?: string;
  toBranchId?: string;
  synced: boolean;
  createdAt?: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  description: string;
  supplier?: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: string;
  notes?: string;
  branchId: string;
  createdById: string;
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

export interface Staff {
  id: string;
  fullName: string;
  employeeCode: string;
  email?: string;
  phone?: string;
  role: 'THERAPIST' | 'RECEPTIONIST' | 'MANAGER';
  hireDate: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
  branchId: string;
  userId?: string;
  rotationPosition: number;
  commissionOverride?: number;
  isActive: boolean;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Therapists table - alias of staff filtered to therapists (for attendance check-in UI)
export interface Therapist {
  id: string;
  staffId: string;
  fullName: string;
  employeeCode: string;
  phone?: string;
  role: 'THERAPIST' | 'RECEPTIONIST' | 'MANAGER';
  rotationPosition: number;
  isPresent: boolean;
  isActive: boolean;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Client-related types for offline support
export interface Client {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  gender?: string;
  address?: string;
  notes?: string;
  marketingOptIn: boolean;
  source?: string;
  branchId: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientPackage {
  id: string;
  code: string;
  status: string;
  sessionsTotal: number;
  sessionsUsed: number;
  sessionsRemaining: number;
  purchasedAt: string;
  expiresAt: string;
  pricePaid: number;
  notes?: string;
  clientId: string;
  packageDefId: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientNote {
  id: string;
  content: string;
  type: string;
  isPrivate: boolean;
  clientId: string;
  staffId?: string;
  synced: boolean;
  createdAt?: string;
}

export interface ClientConsent {
  id: string;
  type: string;
  version: string;
  signedAt: string;
  ipAddress?: string;
  userAgent?: string;
  clientId: string;
  synced: boolean;
  createdAt?: string;
}

export interface PackageDefinition {
  id: string;
  code: string;
  name: string;
  description?: string;
  sessionCount: number;
  price: number;
  validityDays: number;
  services: string[];
  isActive: boolean;
  allowSharing: boolean;
  maxPerClient?: number;
  branchId: string;
  synced: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SyncQueueItem {
  id?: number;
  operation: 'create' | 'update' | 'delete';
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'staff' | 'therapists' | 'clients' | 'clientPackages' | 'clientNotes' | 'clientConsents' | 'packageDefinitions' | 'products' | 'stockLevels' | 'stockMovements' | 'expenses';
  entityId: string;
  data: Record<string, unknown>;
  timestamp: number;
  retries: number;
  creatorId?: string;
  branchId?: string;
  lastError?: string;
}

class SpaPosDatabase extends Dexie {
  appointments!: Table<Appointment, string>;
  orders!: Table<Order, string>;
  cashSessions!: Table<CashSession, string>;
  attendance!: Table<Attendance, string>;
  staff!: Table<Staff, string>;
  therapists!: Table<Therapist, string>;
  clients!: Table<Client, string>;
  clientPackages!: Table<ClientPackage, string>;
  clientNotes!: Table<ClientNote, string>;
  clientConsents!: Table<ClientConsent, string>;
  packageDefinitions!: Table<PackageDefinition, string>;
  products!: Table<Product, string>;
  stockLevels!: Table<StockLevel, string>;
  stockMovements!: Table<StockMovement, string>;
  expenses!: Table<Expense, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('SpaPosDB');
    const stores = {
      appointments: 'id, code, therapistId, startTime, status, synced',
      orders: 'id, code, clientId, status, cashSessionId, synced',
      cashSessions: 'id, code, branchId, status, synced',
      attendance: 'id, staffId, date, status, synced',
      staff: 'id, employeeCode, rotationPosition, role, isActive, synced',
      therapists: 'id, staffId, rotationPosition, role, isActive, isPresent, synced',
      clients: 'id, code, branchId, email, phone, synced',
      clientPackages: 'id, code, clientId, packageDefId, status, synced',
      clientNotes: 'id, clientId, type, synced',
      clientConsents: 'id, clientId, type, synced',
      packageDefinitions: 'id, code, branchId, isActive, synced',
      products: 'id, sku, branchId, category, isActive, synced',
      stockLevels: 'id, productId, branchId, synced',
      stockMovements: 'id, productId, branchId, type, synced',
      expenses: 'id, branchId, date, category, synced',
      syncQueue: '++id, operation, entity, entityId, timestamp, retries, creatorId, branchId',
    };
    this.version(1).stores({
      ...stores,
      syncQueue: '++id, operation, entity, entityId, timestamp, retries',
    });
    this.version(2).stores(stores).upgrade(async (transaction) => {
      const queue = transaction.table('syncQueue');
      const items = await queue.toArray();
      await queue.bulkPut(items.map((item) => ({
        ...item,
        creatorId: item.creatorId ?? '',
        branchId: item.branchId ?? '',
      })));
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

export async function getUnsyncedClients(): Promise<Client[]> {
  return db.clients.filter(c => !c.synced).toArray();
}

export async function getUnsyncedClientPackages(): Promise<ClientPackage[]> {
  return db.clientPackages.filter(cp => !cp.synced).toArray();
}

export async function getUnsyncedClientNotes(): Promise<ClientNote[]> {
  return db.clientNotes.filter(cn => !cn.synced).toArray();
}

export async function getUnsyncedClientConsents(): Promise<ClientConsent[]> {
  return db.clientConsents.filter(cc => !cc.synced).toArray();
}

export async function getTodayAttendance(): Promise<Attendance[]> {
  const today = new Date().toISOString().split('T')[0];
  return db.attendance.where('date').equals(today).toArray();
}

export async function getStaff(): Promise<Staff[]> {
  return db.staff.filter(s => s.isActive).sortBy('rotationPosition');
}

export async function getTherapists(): Promise<Therapist[]> {
  return db.therapists.filter(t => t.isActive).sortBy('rotationPosition');
}

export async function getTherapist(id: string): Promise<Therapist | undefined> {
  return db.therapists.get(id);
}

export async function markTherapistSynced(id: string): Promise<void> {
  await db.therapists.update(id, { synced: true });
}

export async function getClients(): Promise<Client[]> {
  return db.clients.filter(c => c.synced).sortBy('createdAt');
}

export async function getClientPackages(clientId: string): Promise<ClientPackage[]> {
  return db.clientPackages.where('clientId').equals(clientId).toArray();
}

export async function markAsSynced(
  entity: 'appointments' | 'orders' | 'cashSessions' | 'attendance' | 'staff' | 'clients' | 'clientPackages' | 'clientNotes' | 'clientConsents' | 'packageDefinitions',
  id: string
): Promise<void> {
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

  const oldStaff = await db.staff
    .filter(s => s.synced === true && !!s.createdAt && new Date(s.createdAt).getTime() < cutoff)
    .primaryKeys();
  await db.staff.bulkDelete(oldStaff);

  const oldClients = await db.clients
    .filter(c => c.synced === true && !!c.createdAt && new Date(c.createdAt).getTime() < cutoff)
    .primaryKeys();
  await db.clients.bulkDelete(oldClients);

  const oldClientPackages = await db.clientPackages
    .filter(cp => cp.synced === true && !!cp.createdAt && new Date(cp.createdAt).getTime() < cutoff)
    .primaryKeys();
  await db.clientPackages.bulkDelete(oldClientPackages);
}
