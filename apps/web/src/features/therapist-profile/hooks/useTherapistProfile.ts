import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import type {
  ProfileResponse,
  AttendanceRecord,
  AttendanceSummary,
  Incident,
  Session,
  SessionSummary,
  CommissionSummary,
  AppointmentSummary,
  PerformanceMetrics,
  AISummary,
  PayslipData,
  PayslipRow,
  PeriodPreset,
} from '../types';

interface DateRangeParams {
  preset?: PeriodPreset;
  from?: string;
  to?: string;
}

export function useTherapistProfile(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-profile', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<ProfileResponse>(`/therapists/${staffId}/profile?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistAttendance(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-attendance', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<{ records: AttendanceRecord[]; summary: AttendanceSummary }>(`/therapists/${staffId}/attendance?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistIncidents(staffId: string) {
  return useQuery({
    queryKey: ['therapist-incidents', staffId],
    queryFn: async () => {
      const response = await api.get<Incident[]>(`/therapists/${staffId}/incidents`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useCreateIncident(staffId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { type: Incident['type']; description: string; date: string }) => {
      const response = await api.post<Incident>(`/therapists/${staffId}/incidents`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['therapist-incidents', staffId] });
      queryClient.invalidateQueries({ queryKey: ['therapist-profile', staffId] });
    },
  });
}

export function useTherapistSessions(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-sessions', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<{ records: Session[]; summary: SessionSummary }>(`/therapists/${staffId}/sessions?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistCommissions(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-commissions', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<CommissionSummary>(`/therapists/${staffId}/commissions?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistAppointments(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-appointments', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<AppointmentSummary>(`/therapists/${staffId}/appointments?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistPerformance(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-performance', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<PerformanceMetrics>(`/therapists/${staffId}/performance?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistAiSummary(staffId: string, params?: DateRangeParams) {
  return useQuery({
    queryKey: ['therapist-ai-summary', staffId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.preset) searchParams.set('preset', params.preset);
      if (params?.from) searchParams.set('from', params.from);
      if (params?.to) searchParams.set('to', params.to);
      const response = await api.get<AISummary>(`/therapists/${staffId}/ai-summary?${searchParams}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

export function useTherapistPayslip(staffId: string, periodStart: string, periodEnd: string) {
  return useQuery({
    queryKey: ['therapist-payslip', staffId, periodStart, periodEnd],
    queryFn: async () => {
      const response = await api.get<PayslipData>(`/therapists/${staffId}/payslip?periodStart=${periodStart}&periodEnd=${periodEnd}`);
      return response.data;
    },
    enabled: !!staffId && !!periodStart && !!periodEnd,
  });
}

export function useGeneratePayslip(staffId: string) {
  return useMutation({
    mutationFn: async (data: { periodStart: string; periodEnd: string; customRows?: PayslipRow[] }) => {
      const response = await api.post<PayslipData>(`/therapists/${staffId}/payslip`, data);
      return response.data;
    },
  });
}

export function useCommissionRates() {
  return useQuery({
    queryKey: ['commission-rates'],
    queryFn: async () => {
      const response = await api.get('/therapists/commission-rates');
      return response.data;
    },
  });
}

export function useSetCommissionOverride() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { staffId: string; rate: number; effectiveFrom?: string; effectiveTo?: string; approvalId: string }) => {
      const response = await api.post('/therapists/commission-overrides', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-rates'] });
    },
  });
}