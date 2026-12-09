import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, offlineMutation } from '../../../lib/api';
import type {
  Expense,
  ExpenseFormData,
  ExpenseFilters,
  PaginatedResponse,
} from '../types';

// Query keys
export const expenseKeys = {
  all: ['expenses'] as const,
  lists: () => [...expenseKeys.all, 'list'] as const,
  list: (filters: ExpenseFilters) => [...expenseKeys.lists(), filters] as const,
  detail: (id: string) => [...expenseKeys.all, 'detail', id] as const,
  summary: (filters: { dateFrom?: string; dateTo?: string; branchId?: string }) =>
    [...expenseKeys.all, 'summary', filters] as const,
};

// ===== EXPENSES =====

export function useExpenses(filters: ExpenseFilters = {}) {
  return useQuery({
    queryKey: expenseKeys.list(filters),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.dateFrom) searchParams.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) searchParams.set('dateTo', filters.dateTo);
      if (filters.category) searchParams.set('category', filters.category);
      if (filters.branchId) searchParams.set('branchId', filters.branchId);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.limit) searchParams.set('limit', String(filters.limit));

      const response = await api.get<PaginatedResponse<Expense>>(`/expenses?${searchParams.toString()}`);
      return response.data;
    },
    placeholderData: (previousData) => previousData,
  });
}

export function useExpense(id: string) {
  return useQuery({
    queryKey: expenseKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<Expense>(`/expenses/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useExpenseSummary(filters: { dateFrom?: string; dateTo?: string; branchId?: string } = {}) {
  return useQuery({
    queryKey: expenseKeys.summary(filters),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.dateFrom) searchParams.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) searchParams.set('dateTo', filters.dateTo);
      if (filters.branchId) searchParams.set('branchId', filters.branchId);

      const response = await api.get<{
        totalAmount: number;
        byCategory: Array<{ category: string; total: number; count: number }>;
        count: number;
      }>(`/expenses/summary?${searchParams.toString()}`);
      return response.data;
    },
  });
}

export function useCreateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ExpenseFormData) => {
      return offlineMutation({
        entity: 'expenses',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => api.post('/expenses', data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
          queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
      queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
    },
  });
}

export function useUpdateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ExpenseFormData> }) => {
      return offlineMutation({
        entity: 'expenses',
        operation: 'update',
        entityId: id,
        data,
        apiCall: () => api.patch(`/expenses/${id}`, data),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
          queryClient.invalidateQueries({ queryKey: expenseKeys.detail(id) });
          queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
        },
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
      queryClient.invalidateQueries({ queryKey: expenseKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
    },
  });
}

export function useDeleteExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return offlineMutation({
        entity: 'expenses',
        operation: 'delete',
        entityId: id,
        data: {},
        apiCall: () => api.delete(`/expenses/${id}`),
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
          queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.lists() });
      queryClient.invalidateQueries({ queryKey: expenseKeys.summary({}) });
    },
  });
}

// Export to CSV helper
export function exportExpensesToCSV(expenses: Expense[]): string {
  const headers = [
    'Date',
    'Category',
    'Description',
    'Supplier',
    'Quantity',
    'Total Amount (₱)',
    'Payment Method',
    'Notes',
  ];

  const rows = expenses.map((expense) => [
    expense.date,
    expense.category,
    expense.description,
    expense.supplier || '',
    expense.quantity.toString(),
    (expense.totalAmount / 100).toFixed(2),
    expense.paymentMethod,
    expense.notes || '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${cell}"`).join(','))
    .join('\n');

  return csvContent;
}

export function downloadCSV(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}