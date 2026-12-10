import type { AppointmentStatus } from './status-machine';
export type { AppointmentStatus } from './status-machine';

// API Response types (matching backend)
export interface Client {
  id: string;
  code: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  notes?: string;
  tags: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceVariant {
  id: string;
  name: string;
  durationMin: number;
  price: number;
  serviceId: string;
  isDefault?: boolean;
  sortOrder?: number;
}

export interface Service {
  id: string;
  code: string;
  name: string;
  description?: string;
  category: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
  isActive: boolean;
  requiresRoom?: boolean;
  bufferMin?: number;
  variants: ServiceVariant[];
  consumables?: Array<{
    productId: string;
    quantity: number;
    product: { id: string; name: string };
  }>;
}

export interface Staff {
  id: string;
  name: string;
  email: string;
  phone?: string;
  employeeCode: string;
  role: string;
  rotationPosition: number;
  isActive: boolean;
  hireDate: string;
  services?: Array<{ serviceId: string }>;
  avatarUrl?: string;
}

export interface Room {
  id: string;
  name: string;
  description?: string;
  capacity: number;
  isActive: boolean;
  equipment?: string[];
}

export interface AppointmentService {
  id: string;
  appointmentId: string;
  serviceId: string;
  variantId?: string;
  durationMin: number;
  price: number;
  sequence: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';
  service: Service;
  variant?: ServiceVariant;
  staff?: Staff;
}

export interface AppointmentStaff {
  id: string;
  appointmentId: string;
  staffId: string;
  role: 'PRIMARY' | 'ASSISTANT';
  staff: Staff;
}

export interface Appointment {
  id: string;
  code: string;
  branchId: string;
  clientId: string;
  roomId?: string | null;
  startTime: string;
  endTime: string;
  totalDuration: number;
  totalPrice: number;
  notes?: string;
  source: 'walk-in' | 'reservation' | 'manual' | 'online';
  isWalkIn: boolean;
  status: AppointmentStatus;
  checkedInAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  client: Client;
  room?: Room;
  services: AppointmentService[];
  staff: AppointmentStaff[];
  statusHistory?: Array<{
    id: string;
    fromStatus: AppointmentStatus;
    toStatus: AppointmentStatus;
    reason?: string;
    createdAt: string;
    changedBy: { id: string; name: string };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateAppointmentData {
  clientId: string;
  serviceIds: string[];
  variantIds?: string[];
  staffIds?: string[];
  roomId?: string;
  startTime: string; // ISO string
  notes?: string;
  source?: 'walk-in' | 'reservation' | 'manual' | 'online';
  isWalkIn?: boolean;
}

export interface UpdateAppointmentData {
  clientId?: string;
  serviceIds?: string[];
  variantIds?: string[];
  staffIds?: string[];
  roomId?: string | null;
  startTime?: string;
  endTime?: string;
  notes?: string;
}

export interface CalendarViewState {
  view: 'week' | 'day';
  selectedDate: Date;
  selectedStaffId?: string;
  selectedRoomId?: string;
}

export interface TimeSlot {
  start: Date;
  end: Date;
  staffId?: string | null;
  roomId?: string | null;
}

export interface AppointmentStatusConfig {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
}

// Status configuration matching the requirements
export const APPOINTMENT_STATUS_CONFIG: Record<AppointmentStatus, AppointmentStatusConfig> = {
  BOOKED: {
    label: 'Booked',
    color: 'blue',
    bgColor: 'bg-blue-100',
    borderColor: 'border-blue-500',
    textColor: 'text-blue-800',
  },
  CONFIRMED: {
    label: 'Confirmed',
    color: 'green',
    bgColor: 'bg-green-100',
    borderColor: 'border-green-500',
    textColor: 'text-green-800',
  },
  ARRIVED: {
    label: 'Arrived',
    color: 'amber',
    bgColor: 'bg-amber-100',
    borderColor: 'border-amber-500',
    textColor: 'text-amber-800',
  },
  IN_SERVICE: {
    label: 'In Service',
    color: 'amber',
    bgColor: 'bg-amber-100',
    borderColor: 'border-amber-500',
    textColor: 'text-amber-800',
  },
  COMPLETED: {
    label: 'Completed',
    color: 'gray',
    bgColor: 'bg-neutral-100',
    borderColor: 'border-neutral-500',
    textColor: 'text-neutral-800',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'red',
    bgColor: 'bg-red-100',
    borderColor: 'border-red-500',
    textColor: 'text-red-800',
  },
  NO_SHOW: {
    label: 'No Show',
    color: 'red',
    bgColor: 'bg-red-100',
    borderColor: 'border-red-500',
    textColor: 'text-red-800',
  },
};

// Valid status transitions
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  BOOKED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['ARRIVED', 'CANCELLED', 'NO_SHOW'],
  ARRIVED: ['IN_SERVICE', 'CANCELLED', 'NO_SHOW'],
  IN_SERVICE: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function getValidNextStatuses(status: AppointmentStatus): AppointmentStatus[] {
  return STATUS_TRANSITIONS[status] ?? [];
}

export function isTerminalStatus(status: AppointmentStatus): boolean {
  return ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(status);
}

export function isActiveStatus(status: AppointmentStatus): boolean {
  return ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'].includes(status);
}