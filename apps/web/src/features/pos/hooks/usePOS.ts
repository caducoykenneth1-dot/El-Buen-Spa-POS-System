import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type { Service, PaginatedResponse } from '../../calendar/types';

// ============================================
// Types (matching backend Prisma models)
// ============================================

export interface Product {
  id: string;
  code: string;
  name: string;
  description?: string;
  category: string;
  barcode?: string;
  unit: string;
  basePrice: number;
  taxRate: number;
  stockQuantity?: number;
  minStockLevel: number;
  trackStock: boolean;
  isActive: boolean;
  isRetail: boolean;
  createdAt: string;
  updatedAt: string;
  variants?: ProductVariant[];
}

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
  productId: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  type: 'SERVICE' | 'PRODUCT' | 'PACKAGE_SESSION' | 'ADD_ON';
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
  variantId?: string;
}

export interface Payment {
  id: string;
  orderId: string;
  method: 'CASH' | 'GCASH' | 'PAYMAYA' | 'BANK_TRANSFER' | 'GIFT_CARD' | 'PACKAGE_SESSION' | 'UNPAID';
  amount: number;
  reference?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  metadata?: Record<string, unknown>;
  processedAt: string;
}

export interface Order {
  id: string;
  code: string;
  branchId: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  status: 'DRAFT' | 'PENDING_PAYMENT' | 'PAID' | 'PARTIALLY_PAID' | 'REFUNDED' | 'VOIDED';
  payments: Payment[];
  cashSessionId?: string;
  appointmentId?: string;
  tipAmount?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashSession {
  id: string;
  code: string;
  branchId: string;
  openingFloat: number;
  expectedCash: number;
  actualCash?: number;
  status: 'OPEN' | 'CLOSED' | 'DISCREPANCY';
  openedById: string;
  openedBy?: { id: string; name: string };
  closedById?: string;
  closedAt?: string;
  movements: CashMovement[];
  createdAt: string;
  updatedAt: string;
}

export interface CashMovement {
  id: string;
  cashSessionId: string;
  type: 'SALE' | 'REFUND' | 'EXPENSE' | 'DEPOSIT' | 'WITHDRAWAL' | 'FLOAT';
  amount: number;
  description: string;
  reference?: string;
  paymentId?: string;
  createdById: string;
  createdAt: string;
}

export interface Client {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  notes?: string;
  marketingOptIn: boolean;
  source?: string;
  branchId: string;
  createdAt: string;
  updatedAt: string;
  packages?: ClientPackage[];
}

export interface ClientPackage {
  id: string;
  code: string;
  status: 'ACTIVE' | 'EXPIRED' | 'USED_UP' | 'CANCELLED';
  sessionsTotal: number;
  sessionsUsed: number;
  sessionsRemaining: number;
  purchasedAt: string;
  expiresAt: string;
  pricePaid: number;
  notes?: string;
  clientId: string;
  packageDefId: string;
  packageDefinition?: {
    id: string;
    name: string;
    sessionCount: number;
    services: string[];
  };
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

// ============================================
// Query Keys
// ============================================

export const posKeys = {
  all: ['pos'] as const,
  services: () => [...posKeys.all, 'services'] as const,
  servicesList: (params: Record<string, unknown>) => [...posKeys.services(), 'list', params] as const,
  serviceDetail: (id: string) => [...posKeys.services(), 'detail', id] as const,
  products: () => [...posKeys.all, 'products'] as const,
  productsList: (params: Record<string, unknown>) => [...posKeys.products(), 'list', params] as const,
  productDetail: (id: string) => [...posKeys.products(), 'detail', id] as const,
  orders: () => [...posKeys.all, 'orders'] as const,
  ordersList: (params: Record<string, unknown>) => [...posKeys.orders(), 'list', params] as const,
  orderDetail: (id: string) => [...posKeys.orders(), 'detail', id] as const,
  payments: () => [...posKeys.all, 'payments'] as const,
  paymentsList: (params: Record<string, unknown>) => [...posKeys.payments(), 'list', params] as const,
  cashSessions: () => [...posKeys.all, 'cashSessions'] as const,
  currentCashSession: () => [...posKeys.cashSessions(), 'current'] as const,
  clients: () => [...posKeys.all, 'clients'] as const,
  clientsList: (params: Record<string, unknown>) => [...posKeys.clients(), 'list', params] as const,
  clientPackages: (clientId: string) => [...posKeys.clients(), 'packages', clientId] as const,
  packageDefinitions: () => [...posKeys.all, 'packageDefinitions'] as const,
};

// ============================================
// Services
// ============================================

export function useServices(category?: string, active = true) {
  return useQuery({
    queryKey: posKeys.servicesList({ category, active }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (category) searchParams.set('category', category);
      searchParams.set('active', String(active));
      searchParams.set('includeVariants', 'true');

      const response = await api.get<PaginatedResponse<Service> | Service[]>(
        `/services?${searchParams.toString()}`,
      );
      return Array.isArray(response.data) ? response.data : response.data.data;
    },
  });
}

export function useService(id: string) {
  return useQuery({
    queryKey: posKeys.serviceDetail(id),
    queryFn: async () => {
      const response = await api.get<Service>(`/services/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// ============================================
// Products
// ============================================

export function useProducts(category?: string, active = true) {
  return useQuery({
    queryKey: posKeys.productsList({ category, active }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (category) searchParams.set('category', category);
      searchParams.set('active', String(active));
      searchParams.set('includeVariants', 'true');

      const response = await api.get<PaginatedResponse<Product> | Product[]>(
        `/products?${searchParams.toString()}`,
      );
      return Array.isArray(response.data) ? response.data : response.data.data;
    },
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: posKeys.productDetail(id),
    queryFn: async () => {
      const response = await api.get<Product>(`/products/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// ============================================
// Orders
// ============================================

export function useOrders(params?: {
  date?: string;
  status?: string;
  clientId?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: posKeys.ordersList(params ?? {}),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.date) searchParams.set('date', params.date);
      if (params?.status) searchParams.set('status', params.status);
      if (params?.clientId) searchParams.set('clientId', params.clientId);
      if (params?.page) searchParams.set('page', String(params.page));
      if (params?.limit) searchParams.set('limit', String(params.limit));

      const response = await api.get<PaginatedResponse<Order>>(`/orders?${searchParams.toString()}`);
      return response.data;
    },
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: posKeys.orderDetail(id),
    queryFn: async () => {
      const response = await api.get<Order>(`/orders/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// Create order mutation
export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<Order, 'id' | 'code' | 'createdAt' | 'updatedAt' | 'payments'> & { items: Omit<OrderItem, 'id' | 'orderId'>[] }) => {
      return offlineMutation({
        entity: 'orders',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/orders', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.orders() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.orders() });
    },
  });
}

// ============================================
// Payments
// ============================================

export function useCreatePayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<Payment, 'id' | 'status' | 'processedAt'> & { allocations?: { orderId: string; amount: number }[] }) => {
      return offlineMutation({
        entity: 'orders', // Using orders entity for payment since it's tied to order
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/payments', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.orders() });
          queryClient.invalidateQueries({ queryKey: posKeys.payments() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.orders() });
      queryClient.invalidateQueries({ queryKey: posKeys.payments() });
    },
  });
}

// ============================================
// Cash Sessions
// ============================================

export function useCurrentCashSession() {
  return useQuery({
    queryKey: posKeys.currentCashSession(),
    queryFn: async () => {
      const response = await api.get<CashSession | null>('/cash-sessions/current');
      return response.data;
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useOpenCashSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (openingFloat: number) => {
      return offlineMutation({
        entity: 'cashSessions',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data: { openingFloat },
        apiCall: () => api.post('/cash-sessions/open', { openingFloat }),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
    },
  });
}

export function useCloseCashSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sessionId, actualCash }: { sessionId: string; actualCash: number }) => {
      return offlineMutation({
        entity: 'cashSessions',
        operation: 'update',
        entityId: sessionId,
        data: { actualCash, status: 'CLOSED' },
        apiCall: () => api.post(`/cash-sessions/${sessionId}/close`, { actualCash }),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
    },
  });
}

export function useCashMovement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<CashMovement, 'id' | 'createdAt' | 'cashSessionId' | 'createdById'> & { cashSessionId: string }) => {
      return offlineMutation({
        entity: 'cashSessions',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post(`/cash-sessions/${data.cashSessionId}/movements`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.cashSessions() });
    },
  });
}

// ============================================
// Clients
// ============================================

export function useClients(search?: string) {
  return useQuery({
    queryKey: posKeys.clientsList({ search }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (search) searchParams.set('search', search);
      searchParams.set('limit', '100');
      searchParams.set('isActive', 'true');

      const response = await api.get<PaginatedResponse<Client>>(`/clients?${searchParams.toString()}`);
      return response.data;
    },
  });
}

export function useClientPackages(clientId: string) {
  return useQuery({
    queryKey: posKeys.clientPackages(clientId),
    queryFn: async () => {
      const response = await api.get<ClientPackage[]>(`/packages/clients/${clientId}`);
      return response.data.filter((clientPackage) => clientPackage.status === 'ACTIVE');
    },
    enabled: !!clientId,
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<Client, 'id' | 'code' | 'createdAt' | 'updatedAt' | 'packages' | 'branchId'>) => {
      return offlineMutation({
        entity: 'clients',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/clients', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: posKeys.clients() });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: posKeys.clients() });
    },
  });
}

// ============================================
// Package Definitions
// ============================================

export function usePackageDefinitions() {
  return useQuery({
    queryKey: posKeys.packageDefinitions(),
    queryFn: async () => {
      const response = await api.get<PackageDefinition[]>('/packages/definitions?isActive=true');
      return response.data;
    },
  });
}

// ============================================
// Reports
// ============================================

export interface DashboardReport {
  date: string;
  orders: number;
  totalSales: number;
  paidSales: number;
  outstanding: number;
  cashPayments: number;
  cardPayments: number;
  appointments: number;
  completedAppointments: number;
  noShows: number;
  staffCount: number;
  clientCount: number;
  cashSession: {
    code: string;
    expectedCash: number;
    actualCash: number | null;
    variance: number | null;
  } | null;
}

export interface SalesReport {
  period: { from: Date; to: Date };
  totalOrders: number;
  totalSales: number;
  totalTax: number;
  byService: Array<{ name: string; amount: number }>;
  byProduct: Array<{ name: string; amount: number }>;
  byPaymentMethod: Array<{ method: string; amount: number }>;
}

export interface UtilizationReport {
  period: { from: Date; to: Date };
  staffUtilization: Array<{ name: string; hours: number }>;
  roomUtilization: Array<{ name: string; hours: number }>;
}

export interface CommissionReport {
  cutoff: { code: string; periodStart: string; periodEnd: string; status: string };
  totalAmount: number;
  entryCount: number;
  byStaff: Array<{
    staffName: string;
    total: number;
    count: number;
    details: Array<{
      amount: number;
      rule: string | null;
      baseAmount: number;
      appointment: string | null;
      orderItem: string | null;
    }>;
  }>;
}

export function useDashboardReport(date?: string) {
  return useQuery({
    queryKey: ['reports', 'dashboard', date],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (date) searchParams.set('date', date);
      const response = await api.get<DashboardReport>(`/reports/dashboard?${searchParams.toString()}`);
      return response.data;
    },
  });
}

export function useSalesReport(from: string, to: string) {
  return useQuery({
    queryKey: ['reports', 'sales', from, to],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('from', from);
      searchParams.set('to', to);
      const response = await api.get<SalesReport>(`/reports/sales?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!from && !!to,
  });
}

export function useUtilizationReport(from: string, to: string) {
  return useQuery({
    queryKey: ['reports', 'utilization', from, to],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('from', from);
      searchParams.set('to', to);
      const response = await api.get<UtilizationReport>(`/reports/utilization?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!from && !!to,
  });
}

export function useCommissionReport(cutoffId: string) {
  return useQuery({
    queryKey: ['reports', 'commissions', cutoffId],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('cutoffId', cutoffId);
      const response = await api.get<CommissionReport>(`/reports/commissions?${searchParams.toString()}`);
      return response.data;
    },
    enabled: !!cutoffId,
  });
}