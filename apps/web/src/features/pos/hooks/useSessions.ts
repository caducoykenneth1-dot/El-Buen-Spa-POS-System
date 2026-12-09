import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';

export interface Session {
  id: string;
  code: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'OVERTIME';
  startTime: string;
  endTime: string | null;
  durationMin: number;
  elapsedSeconds: number;
  overtimeSeconds: number;
  appointmentId: string | null;
  staffId: string;
  branchId: string;
  createdAt: string;
  updatedAt: string;
  syncedAt: string | null;
  staff?: {
    id: string;
    employeeCode: string;
    fullName: string;
  };
  appointment?: {
    id: string;
    code: string;
    client: {
      id: string;
      firstName: string;
      lastName: string;
    };
    services: Array<{
      id: string;
      serviceId: string;
      service: {
        id: string;
        name: string;
        durationMin: number;
        basePrice: number;
      };
      durationMin: number;
      price: number;
    }>;
  };
}

export interface StartSessionData {
  appointmentId: string;
  staffId: string;
  durationMin: number;
}

export interface TickSessionData {
  elapsedSeconds: number;
  overtimeSeconds?: number;
}

export interface CompleteSessionData {
  elapsedSeconds?: number;
  overtimeSeconds?: number;
}

export interface WalkInData {
  clientId: string;
  serviceId: string;
  roomId?: string;
  notes?: string;
}

export interface CheckInAppointmentData {
  staffId?: string;
  roomId?: string;
}

export interface WalkInResponse {
  appointment: any;
  order: any;
  session: Session;
  therapist: any;
}

function getHeaders() {
  const token = useAuthStore.getState().accessToken;
  return { Authorization: `Bearer ${token}` };
}

export function useActiveSessions() {
  return useQuery({
    queryKey: ['sessions', 'active'],
    queryFn: async () => {
      const res = await api.get('/sessions', { headers: getHeaders() });
      return res.data as Session[];
    },
    refetchInterval: 10000,
    staleTime: 5000,
  });
}

export function useSession(sessionId: string) {
  return useQuery({
    queryKey: ['sessions', sessionId],
    queryFn: async () => {
      const res = await api.get(`/sessions/${sessionId}`, { headers: getHeaders() });
      return res.data as Session;
    },
    enabled: !!sessionId,
    refetchInterval: 5000,
    staleTime: 2000,
  });
}

export function useSessionsByStaff(staffId: string, date?: Date) {
  return useQuery({
    queryKey: ['sessions', 'staff', staffId, date?.toISOString()],
    queryFn: async () => {
      const params = date ? { date: date.toISOString() } : {};
      const res = await api.get(`/sessions/staff/${staffId}`, { params, headers: getHeaders() });
      return res.data as Session[];
    },
    enabled: !!staffId,
    staleTime: 30000,
  });
}

export function useStartSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: StartSessionData) => {
      const res = await api.post('/sessions/start', data, { headers: getHeaders() });
      return res.data as Session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions', 'active'] });
    },
  });
}

export function useTickSession() {
  return useMutation({
    mutationFn: async ({ sessionId, data }: { sessionId: string; data: TickSessionData }) => {
      const res = await api.patch(`/sessions/${sessionId}/tick`, data, { headers: getHeaders() });
      return res.data as Session;
    },
  });
}

export function useCompleteSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sessionId, data }: { sessionId: string; data: CompleteSessionData }) => {
      const res = await api.post(`/sessions/${sessionId}/complete`, data, { headers: getHeaders() });
      return res.data as Session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useCreateWalkIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: WalkInData) => {
      const res = await api.post('/sessions/walk-in', data, { headers: getHeaders() });
      return res.data as WalkInResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}

export function useCheckInAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ appointmentId, data }: { appointmentId: string; data: CheckInAppointmentData }) => {
      const res = await api.post(`/sessions/appointments/${appointmentId}/check-in`, data, { headers: getHeaders() });
      return res.data as { appointment: any; session: Session; therapist: any };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions', 'active'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}