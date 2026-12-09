// Client types matching backend Prisma models

export type NoteType = 'GENERAL' | 'MEDICAL' | 'PREFERENCE' | 'ALLERGY';
export type PackageStatus = 'ACTIVE' | 'EXPIRED' | 'USED_UP' | 'REFUNDED' | 'FROZEN';
export type AppointmentStatus = 'BOOKED' | 'CONFIRMED' | 'ARRIVED' | 'IN_SERVICE' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type OrderStatus = 'OPEN' | 'PAID' | 'PARTIAL' | 'REFUNDED' | 'VOIDED';
export type PaymentMethod = 'CASH' | 'CARD' | 'GCASH' | 'PAYMAYA' | 'BANK_TRANSFER' | 'GIFT_CARD' | 'PACKAGE_SESSION' | 'OTHER';
export type Gender = 'Male' | 'Female' | 'Other' | 'Prefer not to say';

export interface Client {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  gender?: Gender;
  address?: string;
  notes?: string;
  marketingOptIn: boolean;
  source?: string;
  branchId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    appointments: number;
    orders: number;
  };
  packages?: ClientPackage[];
}

export interface ClientFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: Gender;
  address: string;
  notes: string;
  marketingOptIn: boolean;
  source: string;
}

export interface ClientNote {
  id: string;
  content: string;
  type: NoteType;
  isPrivate: boolean;
  createdAt: string;
  clientId: string;
  staffId?: string;
  staff?: {
    id: string;
    fullName: string;
  };
}

export interface ClientConsent {
  id: string;
  type: string;
  version: string;
  signedAt: string;
  ipAddress?: string;
  userAgent?: string;
  clientId: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface ClientPackage {
  id: string;
  code: string;
  status: PackageStatus;
  sessionsTotal: number;
  sessionsUsed: number;
  sessionsRemaining: number;
  purchasedAt: string;
  expiresAt: string;
  pricePaid: number;
  notes?: string;
  clientId: string;
  packageDefId: string;
  packageDef: PackageDefinition;
  orderItemId?: string;
  orderItem?: OrderItem;
  usages?: PackageSessionUsage[];
}

export interface PackageSessionUsage {
  id: string;
  usedAt: string;
  sessionNumber: number;
  notes?: string;
  clientPackageId: string;
  appointmentId?: string;
  appointment?: Appointment;
  serviceId?: string;
  service?: Service;
  staffId?: string;
  staff?: Staff;
}

export interface Appointment {
  id: string;
  code: string;
  status: AppointmentStatus;
  startTime: string;
  endTime: string;
  totalDuration: number;
  totalPrice: number;
  notes?: string;
  source: string;
  isWalkIn: boolean;
  clientId: string;
  client?: Client;
  roomId?: string;
  services?: AppointmentService[];
  staff?: AppointmentStaff[];
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentService {
  id: string;
  appointmentId: string;
  serviceId: string;
  variantId?: string;
  sequence: number;
  price: number;
  durationMin: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';
  service: Service;
  staff?: Staff;
}

export interface AppointmentStaff {
  id: string;
  appointmentId: string;
  staffId: string;
  role: 'PRIMARY' | 'ASSISTANT';
  staff: Staff;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  category: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
  isActive: boolean;
}

export interface Staff {
  id: string;
  fullName: string;
  employeeCode: string;
  email?: string;
  phone?: string;
}

export interface Order {
  id: string;
  code: string;
  type: 'SERVICE' | 'RETAIL' | 'PACKAGE_PURCHASE' | 'MIXED';
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  paidTotal: number;
  balance: number;
  notes?: string;
  clientId?: string;
  branchId: string;
  items: OrderItem[];
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface OrderItem {
  id: string;
  type: 'SERVICE' | 'PRODUCT' | 'PACKAGE' | 'TIP' | 'DISCOUNT';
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
  packageDef?: PackageDefinition;
}

export interface Payment {
  id: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  status: 'COMPLETED' | 'FAILED' | 'REFUNDED';
  metadata?: Record<string, unknown>;
  processedAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ClientQueryParams {
  search?: string;
  page?: number;
  limit?: number;
  packageStatus?: PackageStatus;
  dateFrom?: string;
  dateTo?: string;
}

export interface PackagePurchaseData {
  clientId: string;
  packageDefId: string;
  pricePaid: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
  approvalId?: string;
}

export interface NoteFormData {
  content: string;
  type: NoteType;
  isPrivate: boolean;
}

export interface ConsentFormData {
  type: string;
  version: string;
  ipAddress?: string;
  userAgent?: string;
}
