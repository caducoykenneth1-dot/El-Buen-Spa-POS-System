import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  Appointment,
  CreateAppointmentData,
  UpdateAppointmentData,
  PaginatedResponse,
  AppointmentStatus,
  Client,
  Service,
  Staff,
  Room,
} from '../types';

// Query keys
export const appointmentKeys = {
  all: ['appointments'] as const,
  lists: () => [...appointmentKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...appointmentKeys.lists(), params] as const,
  details: () => [...appointmentKeys.all, 'detail'] as const,
  detail: (id: string) => [...appointmentKeys.details(), id] as const,
  availability: (params: Record<string, unknown>) => [...appointmentKeys.all, 'availability', params] as const,
};

export const clientKeys = {
  all: ['clients'] as const,
  lists: () => [...clientKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...clientKeys.lists(), params] as const,
  detail: (id: string) => [...clientKeys.all, 'detail', id] as const,
};

export const serviceKeys = {
  all: ['services'] as const,
  lists: () => [...serviceKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...serviceKeys.lists(), params] as const,
};

export const staffKeys = {
  all: ['staff'] as const,
  lists: () => [...staffKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...staffKeys.lists(), params] as const,
};

export const roomKeys = {
  all: ['rooms'] as const,
  lists: () => [...roomKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...roomKeys.lists(), params] as const,
};

// Fetch appointments for a date range
export function useAppointments(params?: {
  date?: string;
  startDate?: string;
  endDate?: string;
  staffId?: string;
  roomId?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: appointmentKeys.list(params ?? {}),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.date) searchParams.set('date', params.date);
      if (params?.startDate) searchParams.set('startDate', params.startDate);
      if (params?.endDate) searchParams.set('endDate', params.endDate);
      if (params?.staffId) searchParams.set('staffId', params.staffId);
      if (params?.roomId) searchParams.set('roomId', params.roomId);
      if (params?.status) searchParams.set('status', params.status);
      if (params?.page) searchParams.set('page', String(params.page));
      if (params?.limit) searchParams.set('limit', String(params.limit));

      const response = await api.get<PaginatedResponse<Appointment>>(`/appointments?${searchParams.toString()}`);
      return response.data;
    },
    placeholderData: (previousData) => previousData,
  });
}

// Fetch single appointment
export function useAppointment(id: string) {
  return useQuery({
    queryKey: appointmentKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<Appointment>(`/appointments/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// Fetch clients
export function useClients(search?: string) {
  return useQuery({
    queryKey: clientKeys.list({ search }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (search) searchParams.set('search', search);
      searchParams.set('limit', '100');

      const response = await api.get<PaginatedResponse<Client>>(`/clients?${searchParams.toString()}`);
      return {
        ...response.data,
        data: response.data.data.map((client) => ({
          ...client,
          name: `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim(),
        })),
      };
    },
  });
}

// Fetch services
export function useServices(category?: string, active = true) {
  return useQuery({
    queryKey: serviceKeys.list({ category, active }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (category) searchParams.set('category', category);
      searchParams.set('active', String(active));

      const response = await api.get<PaginatedResponse<Service>>(`/services?${searchParams.toString()}`);
      return response.data.data;
    },
  });
}

// Fetch staff
export function useStaff() {
  return useQuery({
    queryKey: staffKeys.list({}),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Staff>>('/staff');
      return response.data.data;
    },
  });
}

// Fetch rooms
export function useRooms() {
  return useQuery({
    queryKey: roomKeys.list({}),
    queryFn: async () => {
      const response = await api.get<Room[]>('/rooms');
      return response.data;
    },
  });
}

// Create appointment mutation
export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateAppointmentData) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/appointments', data),
        onSuccess: () => {
          // Invalidate and refetch
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

// Update appointment mutation (for drag-and-drop time/staff/room changes)
export function useUpdateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAppointmentData }) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/appointments/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

// Status transition mutations
export function useCheckInAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status: 'ARRIVED' },
        apiCall: () => api.post(`/appointments/${id}/check-in`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useStartServiceAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status: 'IN_SERVICE' },
        apiCall: () => api.post(`/appointments/${id}/start-service`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useCompleteAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status: 'COMPLETED' },
        apiCall: () => api.post(`/appointments/${id}/complete`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status: 'CANCELLED', cancelReason: reason },
        apiCall: () => api.post(`/appointments/${id}/cancel`, { reason }),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

export function useNoShowAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status: 'NO_SHOW' },
        apiCall: () => api.post(`/appointments/${id}/no-show`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

// Generic status update (for CONFIRMED transition)
export function useUpdateAppointmentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: AppointmentStatus; reason?: string }) => {
      return offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: id,
        data: { status, cancelReason: reason },
        apiCall: () => api.post(`/appointments/${id}/status`, { status, reason }),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
          queryClient.invalidateQueries({ queryKey: appointmentKeys.detail(id) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

// Availability check
export function useAvailability(date: string, serviceId: string, staffId?: string, roomId?: string) {
  return useQuery({
    queryKey: appointmentKeys.availability({ date, serviceId, staffId, roomId }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('date', date);
      searchParams.set('serviceId', serviceId);
      if (staffId) searchParams.set('staffId', staffId);
      if (roomId) searchParams.set('roomId', roomId);

      const response = await api.get(`/appointments/availability?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!date && !!serviceId,
  });
}
