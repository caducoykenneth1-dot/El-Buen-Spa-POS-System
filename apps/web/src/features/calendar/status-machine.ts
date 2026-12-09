// Frontend status machine - mirrors backend
export type AppointmentStatus =
  | 'BOOKED'
  | 'CONFIRMED'
  | 'ARRIVED'
  | 'IN_SERVICE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type ServiceStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';

const validTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  BOOKED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['ARRIVED', 'CANCELLED', 'NO_SHOW'],
  ARRIVED: ['IN_SERVICE', 'CANCELLED', 'NO_SHOW'],
  IN_SERVICE: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return validTransitions[from]?.includes(to) ?? false;
}

export function getValidNextStatuses(status: AppointmentStatus): AppointmentStatus[] {
  return validTransitions[status] ?? [];
}

export function isTerminalStatus(status: AppointmentStatus): boolean {
  return ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(status);
}

export function isActiveStatus(status: AppointmentStatus): boolean {
  return ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'].includes(status);
}

export function getStatusLabel(status: AppointmentStatus): string {
  const labels: Record<AppointmentStatus, string> = {
    BOOKED: 'Booked',
    CONFIRMED: 'Confirmed',
    ARRIVED: 'Arrived',
    IN_SERVICE: 'In Service',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    NO_SHOW: 'No Show',
  };
  return labels[status];
}