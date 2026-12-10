import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  PackageDefinition,
  ClientPackage,
  PackagePurchaseData,
} from '../types';
import { clientKeys } from './useClients';

// Package definition keys
export const packageDefinitionKeys = {
  all: ['packageDefinitions'] as const,
  lists: () => [...packageDefinitionKeys.all, 'list'] as const,
  list: (params: Record<string, unknown>) => [...packageDefinitionKeys.lists(), params] as const,
  detail: (id: string) => [...packageDefinitionKeys.all, 'detail', id] as const,
};

// Fetch package definitions
export function usePackageDefinitions() {
  return useQuery({
    queryKey: packageDefinitionKeys.lists(),
    queryFn: async () => {
      const response = await api.get<PackageDefinition[]>(`/packages/definitions`);
      return response.data;
    },
  });
}

// Fetch single package definition
export function usePackageDefinition(id: string) {
  return useQuery({
    queryKey: packageDefinitionKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<PackageDefinition>(`/packages/definitions/${id}`);
      return response.data;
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

// Purchase package mutation
export function usePurchasePackage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: PackagePurchaseData) => {
      return offlineMutation({
        entity: 'clientPackages',
        operation: 'create',
        entityId: `pkg-purchase-${Date.now()}`,
        data,
        apiCall: () => api.post('/packages/purchase', data),
        onSuccess: (_serverData) => {
          queryClient.invalidateQueries({ queryKey: clientKeys.packages(data.clientId) });
          queryClient.invalidateQueries({ queryKey: clientKeys.detail(data.clientId) });
          queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: clientKeys.packages(variables.clientId) });
      queryClient.invalidateQueries({ queryKey: clientKeys.detail(variables.clientId) });
      queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
    },
  });
}

// Use package session mutation
export function useUsePackageSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      clientPackageId,
      data,
    }: {
      clientPackageId: string;
      data: { appointmentId?: string; serviceId?: string; staffId?: string; notes?: string };
    }) => {
      return offlineMutation({
        entity: 'clientPackages',
        operation: 'update',
        entityId: clientPackageId,
        data: { ...data, _syncAction: 'use-session' },
        apiCall: () => api.post(`/packages/${clientPackageId}/use-session`, data),
        onSuccess: () => {
          // Invalidate all client packages queries since we don't know the clientId here
          queryClient.invalidateQueries({ queryKey: ['clients', 'detail'] });
          queryClient.invalidateQueries({ queryKey: ['clients', 'list'] });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', 'detail'] });
      queryClient.invalidateQueries({ queryKey: ['clients', 'list'] });
    },
  });
}

// Create package definition mutation
export function useCreatePackageDefinition() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Partial<PackageDefinition>) => {
      return offlineMutation({
        entity: 'packageDefinitions',
        operation: 'create',
        entityId: `pkg-def-${Date.now()}`,
        data,
        apiCall: () => api.post('/packages/definitions', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.lists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.lists() });
    },
  });
}

// Update package definition mutation
export function useUpdatePackageDefinition() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<PackageDefinition> }) => {
      return offlineMutation({
        entity: 'packageDefinitions',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/packages/definitions/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.lists() });
          queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.detail(id) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.lists() });
      queryClient.invalidateQueries({ queryKey: packageDefinitionKeys.detail(variables.id) });
    },
  });
}
