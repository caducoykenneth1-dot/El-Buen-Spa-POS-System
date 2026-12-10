import { useState, useMemo } from 'react';
import { Receipt, Download, Plus, ChevronDown, ChevronUp, Search, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { useExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense, exportExpensesToCSV, downloadCSV } from './hooks/useExpenses';
import type { Expense, ExpenseFilters } from './types';
import { formatCurrency, EXPENSE_CATEGORIES, PAYMENT_METHODS } from './types';

export function ExpenseLogPage() {
  const [filters, setFilters] = useState<ExpenseFilters>({
    page: 1,
    limit: 50,
  });
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  const [showModal, setShowModal] = useState<{ expense?: Expense } | null>(null);

  const { data: expensesData, isLoading, refetch } = useExpenses(filters);
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  const expenses = expensesData?.data || [];
  const totalPages = expensesData?.totalPages || 1;
  const total = expensesData?.total || 0;

  const handleFilterChange = (key: keyof ExpenseFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const SortIcon = ({ key }: { key: string }) => {
    if (sortConfig.key !== key) return <ChevronDown className="h-4 w-4 text-neutral-400" />;
    return sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 text-neutral-600" /> : <ChevronDown className="h-4 w-4 text-neutral-600" />;
  };

  const sortedExpenses = useMemo(() => {
    return [...expenses].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof typeof a] ?? '';
      const bVal = b[sortConfig.key as keyof typeof b] ?? '';
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (aVal instanceof Date && bVal instanceof Date) {
        return (aVal.getTime() - bVal.getTime()) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return String(aVal).localeCompare(String(bVal)) * direction;
    });
  }, [expenses, sortConfig]);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, { amount: number; count: number }> = {};
    expenses.forEach(e => {
      if (!totals[e.category]) totals[e.category] = { amount: 0, count: 0 };
      totals[e.category].amount += e.totalAmount;
      totals[e.category].count += 1;
    });
    return totals;
  }, [expenses]);

  const handleSubmit = async (data: any) => {
    try {
      if (showModal?.expense) {
        await updateExpense.mutateAsync({ id: showModal.expense.id, data });
      } else {
        await createExpense.mutateAsync(data);
      }
      refetch();
      setShowModal(null);
    } catch (error) {
      console.error('Failed to save expense:', error);
    }
  };

  const handleDelete = async (expense: Expense) => {
    if (!confirm(`Delete expense "${expense.description}"? This action cannot be undone.`)) return;
    try {
      await deleteExpense.mutateAsync(expense.id);
      refetch();
    } catch (error) {
      console.error('Failed to delete expense:', error);
    }
  };

  const handleExport = () => {
    const csv = exportExpensesToCSV(expenses);
    downloadCSV(csv, `expenses-${new Date().toISOString().split('T')[0]}.csv`);
  };

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Receipt className="h-6 w-6" />
            Expense Log
          </h1>
          <p className="text-neutral-500">Manual expense tracking - separate from stock movements</p>
        </div>
        <Button onClick={() => setShowModal({})}>
          <Plus className="h-4 w-4 mr-2" />
          Add Expense
        </Button>
      </div>

      {/* Category Totals */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        {EXPENSE_CATEGORIES.map(cat => {
          const total = categoryTotals[cat.value]?.amount || 0;
          const count = categoryTotals[cat.value]?.count || 0;
          return (
            <Card key={cat.value} className="border-l-4 border-blue-500">
              <CardContent className="p-4">
                <p className="text-sm text-neutral-500 truncate">{cat.label}</p>
                <div className="flex items-baseline justify-between mt-1">
                  <p className="text-xl font-bold text-neutral-900">{formatCurrency(total)}</p>
                  <span className="text-sm text-neutral-500">{count} entries</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
        <Card className="border-l-4 border-green-500">
          <CardContent className="p-4">
            <p className="text-sm text-neutral-500">Total Expenses</p>
            <p className="text-xl font-bold text-green-600 mt-1">
              {formatCurrency(expenses.reduce((sum, e) => sum + e.totalAmount, 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
            <div className="relative min-w-0 sm:col-span-2 lg:flex-1 lg:min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search description, supplier..."
                value={filters.category || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFilterChange('category', e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filters.category || ''}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleFilterChange('category', e.target.value || undefined)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[200px]"
            >
              <option value="">All Categories</option>
              {EXPENSE_CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:flex">
              <Input
                type="date"
                value={filters.dateFrom || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFilterChange('dateFrom', e.target.value || undefined)}
                placeholder="From"
                className="w-full lg:w-40"
              />
              <Input
                type="date"
                value={filters.dateTo || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleFilterChange('dateTo', e.target.value || undefined)}
                placeholder="To"
                className="w-full lg:w-40"
              />
            </div>
            <Button variant="secondary" onClick={handleExport} disabled={expenses.length === 0}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardContent className="min-w-0 overflow-hidden p-0">
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200 bg-neutral-50">
                  <th className="pb-3 px-4 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('date')}>
                    Date <SortIcon key="date" />
                  </th>
                  <th className="pb-3 px-4 font-medium">Category</th>
                  <th className="pb-3 px-4 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('description')}>
                    Description <SortIcon key="description" />
                  </th>
                  <th className="pb-3 px-4 font-medium">Supplier</th>
                  <th className="pb-3 px-4 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('quantity')}>
                    Qty <SortIcon key="quantity" />
                  </th>
                  <th className="pb-3 px-4 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('totalAmount')}>
                    Amount <SortIcon key="totalAmount" />
                  </th>
                  <th className="pb-3 px-4 font-medium">Payment</th>
                  <th className="pb-3 px-4 font-medium">Notes</th>
                  <th className="pb-3 px-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-5" role="status" aria-label="Loading expenses">
                      <div className="space-y-4 px-4">{[0, 1, 2, 3, 4].map(i => <div key={i} className="flex gap-4"><Skeleton className="h-5 flex-1" /><Skeleton className="h-5 w-24" /><Skeleton className="h-5 w-32" /></div>)}</div>
                    </td>
                  </tr>
                ) : sortedExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-neutral-500">
                      <Receipt className="h-12 w-12 mx-auto text-neutral-300 mb-4" />
                      <p>No expenses recorded yet.</p>
                      <p className="text-sm">Click "Add Expense" to create your first entry.</p>
                    </td>
                  </tr>
                ) : (
                  sortedExpenses.map(expense => (
                    <tr key={expense.id} className="hover:bg-neutral-50">
                      <td className="py-4 px-4 text-sm text-neutral-600 whitespace-nowrap">
                        {new Date(expense.date).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-4">
                        <Badge variant="neutral">{EXPENSE_CATEGORIES.find(c => c.value === expense.category)?.label || expense.category}</Badge>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-medium text-neutral-900">{expense.description}</p>
                      </td>
                      <td className="py-4 px-4 text-sm text-neutral-500">{expense.supplier || '-'}</td>
                      <td className="py-4 px-4 text-sm tabular-nums">{expense.quantity}</td>
                      <td className="py-4 px-4 font-medium text-green-600 tabular-nums">{formatCurrency(expense.totalAmount)}</td>
                      <td className="py-4 px-4">
                        <Badge variant="neutral">{PAYMENT_METHODS.find(p => p.value === expense.paymentMethod)?.label || expense.paymentMethod}</Badge>
                      </td>
                      <td className="py-4 px-4 text-sm text-neutral-500 max-w-xs truncate">{expense.notes || '-'}</td>
                      <td className="py-4 px-4">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setShowModal({ expense })}>Edit</Button>
                          <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => handleDelete(expense)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-neutral-200">
              <p className="text-sm text-neutral-500">
                Page {filters.page} of {totalPages} ({total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page! - 1 }))}
                  disabled={filters.page! <= 1}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page! + 1 }))}
                  disabled={filters.page! >= totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal */}
      {showModal !== null && (
        <ExpenseFormModal
          isOpen
          expense={showModal.expense}
          onClose={() => setShowModal(null)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
