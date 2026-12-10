import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  Client,
  ClientFormData,
  ClientNote,
  ClientConsent,
  NoteFormData,
  ConsentFormData,
  ClientQueryParams,
  PaginatedResponse,
  ClientPackage,
  Appointment,
  Order,
  PackageDefinition,
} from '../types';

// Query keys
export const clientKeys = {
  all: ['clients'] as const,
  lists: () => [...clientKeys.all, 'list'] as const,
  list: (params: ClientQueryParams) => [...clientKeys.lists(), params] as const,
  details: () => [...clientKeys.all, 'detail'] as const,
  detail: (id: string) => [...clientKeys.details(), id] as const,
  packages: (clientId: string) => [...clientKeys.detail(clientId), 'packages'] as const,
  appointments: (clientId: string) => [...clientKeys.detail(clientId), 'appointments'] as const,
  orders: (clientId: string) => [...clientKeys.detail(clientId), 'orders'] as const,
  notes: (clientId: string) => [...clientKeys.detail(clientId), 'notes'] as const,
  consents: (clientId: string) => [...clientKeys.detail(clientId), 'consents'] as const,
  packageDefinitions: () => ['packages', 'definitions'] as const,
};

function normalizeClient(client: Client & { dateOfBirth?: string }): Client {
  return {
    ...client,
    birthDate: client.dateOfBirth ?? client.birthDate,
  };
}

function toApiClientData(data: Partial<ClientFormData>) {
  const { birthDate, ...fields } = data;
  return {
    ...fields,
    ...(birthDate !== undefined ? { dateOfBirth: birthDate || null } : {}),
  };
}

// Fetch paginated clients with search/filter
export function useClients(params: ClientQueryParams = {}) {
  return useQuery({
    queryKey: clientKeys.list(params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.page) searchParams.set('page', String(params.page));
      if (params.limit) searchParams.set('limit', String(params.limit));
      if (params.packageStatus) searchParams.set('packageStatus', params.packageStatus);
      if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
      if (params.dateTo) searchParams.set('dateTo', params.dateTo);

      const response = await api.get<PaginatedResponse<Client & { dateOfBirth?: string }>>(`/clients?${searchParams.toString()}`);
      return {
        ...response.data,
        data: response.data.data.map(normalizeClient),
      };
    },
    placeholderData: (previousData) => previousData,
  });
}

// Fetch single client with full details
export function useClient(id: string) {
  return useQuery({
    queryKey: clientKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<Client & { dateOfBirth?: string }>(`/clients/${id}`);
      return normalizeClient(response.data);
    },
    enabled: !!id,
  });
}

// Fetch client packages
export function useClientPackages(clientId: string) {
  return useQuery({
    queryKey: clientKeys.packages(clientId),
    queryFn: async () => {
      const response = await api.get<ClientPackage[]>(`/packages/clients/${clientId}`);
      return response.data;
    },
    enabled: !!clientId,
  });
}

// Fetch client appointments
export function useClientAppointments(clientId: string) {
  return useQuery({
    queryKey: clientKeys.appointments(clientId),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Appointment>>(`/appointments?clientId=${encodeURIComponent(clientId)}&limit=50`);
      return response.data.data;
    },
    enabled: !!clientId,
  });
}

// Fetch client orders
export function useClientOrders(clientId: string) {
  return useQuery({
    queryKey: clientKeys.orders(clientId),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Order>>(`/orders?clientId=${encodeURIComponent(clientId)}&limit=50`);
      return response.data.data;
    },
    enabled: !!clientId,
  });
}

export function useVoidOrder(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ orderId, reason, approvalId }: { orderId: string; reason: string; approvalId?: string }) => {
      const response = await api.post(`/orders/${orderId}/void`, {
        reason,
        ...(approvalId ? { approvalId } : {}),
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientKeys.orders(clientId) });
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(clientId) });
    },
  });
}

// Fetch client notes
export function useClientNotes(clientId: string) {
  return useQuery({
    queryKey: clientKeys.notes(clientId),
    queryFn: async () => {
      const response = await api.get<ClientNote[]>(`/clients/${clientId}/notes`);
      return response.data;
    },
    enabled: !!clientId,
  });
}

// Fetch client consents
export function useClientConsents(clientId: string) {
  return useQuery({
    queryKey: clientKeys.consents(clientId),
    queryFn: async () => {
      const response = await api.get<ClientConsent[]>(`/clients/${clientId}/consents`);
      return response.data;
    },
    enabled: !!clientId,
  });
}

// Fetch package definitions for purchase modal
export function usePackageDefinitions() {
  return useQuery({
    queryKey: clientKeys.packageDefinitions(),
    queryFn: async () => {
      const response = await api.get<PackageDefinition[]>(`/packages/definitions`);
      return response.data;
    },
  });
}

// Create client mutation
export function useCreateClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ClientFormData) => {
      const payload = toApiClientData(data);
      return offlineMutation({
        entity: 'clients',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data: payload,
        apiCall: () => api.post('/clients', payload),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
    },
  });
}

// Update client mutation
export function useUpdateClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ClientFormData> }) => {
      const payload = toApiClientData(data);
      return offlineMutation({
        entity: 'clients',
        operation: 'update',
        entityId: id,
        data: payload,
        apiCall: () => api.patch(`/clients/${id}`, payload),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
          queryClient.invalidateQueries({ queryKey: clientKeys.detail(id) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(variables.id) });
    },
  });
}

// Add client note mutation
export function useAddClientNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientId, data }: { clientId: string; data: NoteFormData }) => {
      return offlineMutation({
        entity: 'clientNotes',
        operation: 'create',
        entityId: `note-${Date.now()}`,
        data: { ...data, clientId },
        apiCall: () => api.post(`/clients/${clientId}/notes`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: clientKeys.notes(clientId) });
          queryClient.invalidateQueries({ queryKey: clientKeys.detail(clientId) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.notes(variables.clientId) });
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(variables.clientId) });
    },
  });
}

// Add client consent mutation
export function useAddClientConsent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientId, data }: { clientId: string; data: ConsentFormData }) => {
      return offlineMutation({
        entity: 'clientConsents',
        operation: 'create',
        entityId: `consent-${Date.now()}`,
        data: { ...data, clientId },
        apiCall: () => api.post(`/clients/${clientId}/consents`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: clientKeys.consents(clientId) });
          queryClient.invalidateQueries({ queryKey: clientKeys.detail(clientId) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.consents(variables.clientId) });
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(variables.clientId) });
    },
  });
}

// Delete client mutation
export function useDeleteClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'clients',
        operation: 'delete',
        entityId: id,
        data: {},
        apiCall: () => api.delete(`/clients/${id}`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
    },
  });
}
