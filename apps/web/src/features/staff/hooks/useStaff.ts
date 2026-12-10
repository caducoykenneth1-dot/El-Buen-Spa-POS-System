import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  Staff,
  StaffFormData,
  StaffQueryParams,
  PaginatedResponse,
  Attendance,
  AttendanceFormData,
  AttendanceQueryParams,
  CommissionRule,
  CommissionEntry,
  CommissionQueryParams,
  CommissionSummary,
  PayrollCutoff,
  WorkplaceIncident,
  DailyAssignment,
} from '../types';

// Query keys
export const staffKeys = {
  all: ['staff'] as const,
  lists: () => [...staffKeys.all, 'list'] as const,
  list: (params: StaffQueryParams) => [...staffKeys.lists(), params] as const,
  details: () => [...staffKeys.all, 'detail'] as const,
  detail: (id: string) => [...staffKeys.details(), id] as const,
  attendance: (staffId: string, params?: AttendanceQueryParams) =>
    [...staffKeys.detail(staffId), 'attendance', params] as const,
  attendanceToday: () => [...staffKeys.all, 'attendance', 'today'] as const,
  commissions: (staffId: string, params?: CommissionQueryParams) =>
    [...staffKeys.detail(staffId), 'commissions', params] as const,
  commissionSummary: (staffId: string, params?: CommissionQueryParams) =>
    [...staffKeys.detail(staffId), 'commissionSummary', params] as const,
  commissionRules: () => [...staffKeys.all, 'commissionRules'] as const,
  payrollCutoffs: (params?: { status?: string; page?: number; limit?: number }) =>
    [...staffKeys.all, 'payrollCutoffs', params] as const,
  rotationQueue: () => [...staffKeys.all, 'rotationQueue'] as const,
  workplaceIncidents: (staffId: string) => [...staffKeys.detail(staffId), 'incidents'] as const,
  dailyAssignments: (staffId: string, date: string) =>
    [...staffKeys.detail(staffId), 'assignments', date] as const,
  branches: () => ['branches'] as const,
};

// Branches hook (shared with inventory)
export function useBranches() {
  return useQuery({
    queryKey: staffKeys.branches(),
    queryFn: async () => {
      const response = await api.get<Array<{ id: string; name: string; code: string }>>('/branches');
      return response.data;
    },
  });
}

// Fetch paginated staff with search/filter
export function useStaff(params: StaffQueryParams = {}) {
  return useQuery({
    queryKey: staffKeys.list(params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.role) searchParams.set('role', params.role);
      if (params.status) searchParams.set('status', params.status);
      if (params.branchId) searchParams.set('branchId', params.branchId);
      if (params.page) searchParams.set('page', String(params.page));
      if (params.limit) searchParams.set('limit', String(params.limit));
      if (params.sortBy) searchParams.set('sortBy', params.sortBy);
      if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

      const response = await api.get<PaginatedResponse<Staff>>(`/staff?${searchParams.toString()}`);
      return response.data;
    },
    placeholderData: (previousData) => previousData,
  });
}

// Fetch single staff with full details
export function useStaffDetail(id: string) {
  return useQuery({
    queryKey: staffKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<Staff>(`/staff/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// Fetch today's attendance for all staff
export function useTodayAttendance() {
  return useQuery({
    queryKey: staffKeys.attendanceToday(),
    queryFn: async () => {
      const response = await api.get<Attendance[]>('/attendance/today');
      return response.data;
    },
    refetchInterval: 60000, // Refetch every minute
  });
}

// Fetch staff attendance history
export function useStaffAttendance(staffId: string, params: AttendanceQueryParams = {}) {
  return useQuery({
    queryKey: staffKeys.attendance(staffId, params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('staffId', staffId);
      if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
      if (params.dateTo) searchParams.set('dateTo', params.dateTo);
      if (params.status) searchParams.set('status', params.status);
      if (params.page) searchParams.set('page', String(params.page));
      if (params.limit) searchParams.set('limit', String(params.limit));

      const response = await api.get<Attendance[]>(`/attendance?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

// Fetch staff commissions
export function useStaffCommissions(staffId: string, params: CommissionQueryParams = {}) {
  return useQuery({
    queryKey: staffKeys.commissions(staffId, params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('staffId', staffId);
      if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
      if (params.dateTo) searchParams.set('dateTo', params.dateTo);
      if (params.status) searchParams.set('status', params.status);
      if (params.page) searchParams.set('page', String(params.page));
      if (params.limit) searchParams.set('limit', String(params.limit));

      const response = await api.get<PaginatedResponse<CommissionEntry>>(`/commissions/entries?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

// Fetch commission summary for a staff member
export function useCommissionSummary(staffId: string, params?: CommissionQueryParams) {
  return useQuery({
    queryKey: staffKeys.commissionSummary(staffId, params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('staffId', staffId);
      if (params?.dateFrom) searchParams.set('dateFrom', params.dateFrom);
      if (params?.dateTo) searchParams.set('dateTo', params.dateTo);

      const response = await api.get<CommissionSummary>(`/commissions/summary?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

// Fetch commission rules
export function useCommissionRules() {
  return useQuery({
    queryKey: staffKeys.commissionRules(),
    queryFn: async () => {
      const response = await api.get<CommissionRule[]>('/commissions/rules');
      return response.data;
    },
  });
}

// Fetch payroll cutoffs
export function usePayrollCutoffs(params?: { status?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: staffKeys.payrollCutoffs(params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set('status', params.status);
      if (params?.page) searchParams.set('page', String(params.page));
      if (params?.limit) searchParams.set('limit', String(params.limit));

      const response = await api.get<PaginatedResponse<PayrollCutoff>>(`/commissions/cutoffs?${searchParams.toString()}`);
      return response.data;
    },
  });
}

// Fetch rotation queue (therapists sorted by rotation position)
export function useRotationQueue() {
  return useQuery({
    queryKey: staffKeys.rotationQueue(),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Staff>>(
        '/staff?role=THERAPIST&status=ACTIVE&sortBy=rotationPosition&sortOrder=asc',
      );
      return response.data.data;
    },
  });
}

// Fetch workplace incidents for a staff member
export function useWorkplaceIncidents(staffId: string) {
  return useQuery({
    queryKey: staffKeys.workplaceIncidents(staffId),
    queryFn: async () => {
      const response = await api.get<WorkplaceIncident[]>(`/therapists/${staffId}/incidents`);
      return response.data;
    },
    enabled: !!staffId,
  });
}

// Fetch daily assignments for a staff member
export function useDailyAssignments(staffId: string, date: string) {
  return useQuery({
    queryKey: staffKeys.dailyAssignments(staffId, date),
    queryFn: async () => {
      const response = await api.get<DailyAssignment[]>(`/staff/${staffId}/assignments?date=${date}`);
      return response.data;
    },
    enabled: !!staffId && !!date,
  });
}

// Create staff mutation
export function useCreateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: StaffFormData) => {
      const tempId = `temp-${Date.now()}`;
      return offlineMutation({
        entity: 'staff',
        operation: 'create',
        entityId: tempId,
        data,
        apiCall: () => api.post('/staff', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

// Update staff mutation
export function useUpdateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<StaffFormData> }) => {
      return offlineMutation({
        entity: 'staff',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/staff/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
          queryClient.invalidateQueries({ queryKey: staffKeys.detail(id) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: staffKeys.detail(variables.id) });
    },
  });
}

// Delete staff mutation
export function useDeleteStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'staff',
        operation: 'delete',
        entityId: id,
        data: {},
        apiCall: () => api.delete(`/staff/${id}`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
    },
  });
}

// Attendance check-in mutation
export function useCheckInAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: AttendanceFormData) => {
      const tempId = `att-${Date.now()}`;
      const payload = { attendance: [data] };
      return offlineMutation({
        entity: 'attendance',
        operation: 'create',
        entityId: tempId,
        data,
        queueData: payload,
        apiCall: () => api.post('/attendance/check-in', payload),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: staffKeys.attendanceToday() });
          queryClient.invalidateQueries({ queryKey: staffKeys.attendance(data.staffId) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: staffKeys.attendanceToday() });
      queryClient.invalidateQueries({ queryKey: staffKeys.attendance(variables.staffId) });
    },
  });
}

// Update attendance mutation
export function useUpdateAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AttendanceFormData> }) => {
      return offlineMutation({
        entity: 'attendance',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/attendance/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: staffKeys.attendanceToday() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.attendanceToday() });
    },
  });
}

// Create commission rule mutation (for per-therapist override)
export function useCreateCommissionRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Partial<CommissionRule> & { approvalId?: string }) => {
      const response = await api.post('/commissions/rules', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.commissionRules() });
    },
  });
}

// Update commission rule mutation
export function useUpdateCommissionRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CommissionRule> & { approvalId?: string } }) => {
      const response = await api.patch(`/commissions/rules/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.commissionRules() });
    },
  });
}

// Update rotation positions (bulk)
export function useUpdateRotationPositions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: { id: string; rotationPosition: number }[]) => {
      const response = await api.patch('/staff/rotation-positions', { updates });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: staffKeys.rotationQueue() });
    },
  });
}

// Reset rotation to seniority (by hire date)
export function useResetRotationToSeniority() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await api.post('/staff/reset-rotation');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: staffKeys.rotationQueue() });
    },
  });
}