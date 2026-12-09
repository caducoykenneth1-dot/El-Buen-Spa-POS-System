import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  Product,
  ProductFormData,
  StockLevel,
  StockMovement,
  StockMovementFormData,
  StockMovementFilters,
  ServiceConsumable,
  PaginatedResponse,
  ReceiveStockItem,
} from '../types';

// Query keys
export const inventoryKeys = {
  all: ['inventory'] as const,
  products: () => [...inventoryKeys.all, 'products'] as const,
  productLists: () => [...inventoryKeys.products(), 'list'] as const,
  productList: (params: { search?: string; category?: string; status?: string; page?: number; limit?: number; branchId?: string }) =>
    [...inventoryKeys.productLists(), params] as const,
  product: (id: string) => [...inventoryKeys.products(), 'detail', id] as const,
  stockLevels: (branchId?: string) => [...inventoryKeys.all, 'stockLevels', branchId] as const,
  stockMovements: () => [...inventoryKeys.all, 'stockMovements'] as const,
  stockMovementsList: (filters: StockMovementFilters) => [...inventoryKeys.stockMovements(), 'list', filters] as const,
  serviceConsumables: (serviceId: string) => [...inventoryKeys.all, 'serviceConsumables', serviceId] as const,
  lowStock: (branchId?: string) => [...inventoryKeys.all, 'lowStock', branchId] as const,
  branches: () => [...inventoryKeys.all, 'branches'] as const,
};

// ===== PRODUCTS =====

export function useProducts(params: {
  search?: string;
  category?: string;
  status?: string;
  page?: number;
  limit?: number;
  branchId?: string;
} = {}) {
  return useQuery({
    queryKey: inventoryKeys.productList(params),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.set('search', params.search);
      if (params.category) searchParams.set('category', params.category);
      if (params.status) searchParams.set('status', params.status);
      if (params.page) searchParams.set('page', String(params.page));
      if (params.limit) searchParams.set('limit', String(params.limit));
      if (params.branchId) searchParams.set('branchId', params.branchId);

      const response = await api.get<PaginatedResponse<Product>>(`/products?${searchParams.toString()}`);
      return response.data;
    },
    placeholderData: (previousData) => previousData,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: inventoryKeys.product(id),
    queryFn: async () => {
      const response = await api.get<Product>(`/products/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ProductFormData) => {
      return offlineMutation({
        entity: 'products',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/products', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ProductFormData> }) => {
      return offlineMutation({
        entity: 'products',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/products/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
          queryClient.invalidateQueries({ queryKey: inventoryKeys.product(id) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.product(variables.id) });
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'products',
        operation: 'delete',
        entityId: id,
        data: {},
        apiCall: () => api.delete(`/products/${id}`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
    },
  });
}

// ===== STOCK LEVELS =====

export function useStockLevels(branchId?: string) {
  return useQuery({
    queryKey: inventoryKeys.stockLevels(branchId),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (branchId) searchParams.set('branchId', branchId);

      const response = await api.get<StockLevel[]>(`/stock?${searchParams.toString()}`);
      return response.data;
    },
  });
}

export function useLowStockProducts(branchId?: string) {
  return useQuery({
    queryKey: inventoryKeys.lowStock(branchId),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (branchId) searchParams.set('branchId', branchId);
      searchParams.set('lowStock', 'true');

      const response = await api.get<StockLevel[]>(`/stock?${searchParams.toString()}`);
      return response.data;
    },
  });
}

// ===== STOCK MOVEMENTS =====

export function useStockMovements(filters: StockMovementFilters = {}) {
  return useQuery({
    queryKey: inventoryKeys.stockMovementsList(filters),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.dateFrom) searchParams.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) searchParams.set('dateTo', filters.dateTo);
      if (filters.type) searchParams.set('type', filters.type);
      if (filters.productId) searchParams.set('productId', filters.productId);
      if (filters.staffId) searchParams.set('staffId', filters.staffId);
      if (filters.branchId) searchParams.set('branchId', filters.branchId);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.limit) searchParams.set('limit', String(filters.limit));

      const response = await api.get<PaginatedResponse<StockMovement>>(`/stock/movements?${searchParams.toString()}`);
      return response.data;
    },
    placeholderData: (previousData) => previousData,
  });
}

export function useCreateStockMovement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: StockMovementFormData) => {
      return offlineMutation({
        entity: 'stockMovements',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/stock/movements', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: inventoryKeys.stockMovements() });
          queryClient.invalidateQueries({ queryKey: inventoryKeys.stockLevels() });
          queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stockMovements() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stockLevels() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
    },
  });
}

// Quick receive stock mutation - handles multiple products at once
export function useReceiveStock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (items: ReceiveStockItem[]) => {
      // Create multiple receive movements
      const results = await Promise.all(
        items.map((item) =>
          offlineMutation({
            entity: 'stockMovements',
            operation: 'create',
            entityId: `receive-${item.productId}-${Date.now()}`,
            data: {
              type: 'RECEIVE' as const,
              productId: item.productId,
              quantity: item.quantity,
              unitCost: item.unitCost,
              reference: `REC-${Date.now()}`,
              notes: 'Stock received',
            },
            apiCall: () => api.post('/stock/movements', {
              type: 'RECEIVE',
              productId: item.productId,
              quantity: item.quantity,
              unitCost: item.unitCost,
              reference: `REC-${Date.now()}`,
              notes: 'Stock received',
            }),
          })
        )
      );
      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stockMovements() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stockLevels() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.productLists() });
    },
  });
}

// ===== SERVICE CONSUMABLES =====

export function useServiceConsumables(serviceId: string) {
  return useQuery({
    queryKey: inventoryKeys.serviceConsumables(serviceId),
    queryFn: async () => {
      const response = await api.get<ServiceConsumable[]>(`/services/${serviceId}/consumables`);
      return response.data;
    },
    enabled: !!serviceId,
  });
}

// ===== BRANCHES =====

export function useBranches() {
  return useQuery({
    queryKey: inventoryKeys.branches(),
    queryFn: async () => {
      const response = await api.get<Array<{ id: string; name: string; code: string }>>('/branches');
      return response.data;
    },
  });
}

// Helper to generate SKU
export function generateSKU(category: string, name: string): string {
  const catPrefix = category.substring(0, 3).toUpperCase();
  const namePrefix = name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase();
  const timestamp = Date.now().toString(36).toUpperCase().substring(0, 4);
  return `${catPrefix}-${namePrefix}-${timestamp}`;
}