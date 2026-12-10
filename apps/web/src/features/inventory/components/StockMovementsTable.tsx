import { useState, useMemo } from 'react';
import { Search, Download, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { StockMovementModal } from './StockMovementModal';
import { useStockMovements, useCreateStockMovement, useProducts, useBranches } from '../hooks/useInventory';
import type { StockMovementFilters, StockMovementType } from '../types';
import { formatCurrency, STOCK_MOVEMENT_TYPES } from '../types';

const MOVEMENT_TYPE_COLORS: Record<StockMovementType, string> = {
  RECEIVE: 'bg-green-100 text-green-700',
  SALE: 'bg-blue-100 text-blue-700',
  CONSUME: 'bg-purple-100 text-purple-700',
  ADJUST_IN: 'bg-emerald-100 text-emerald-700',
  ADJUST_OUT: 'bg-orange-100 text-orange-700',
  TRANSFER_IN: 'bg-cyan-100 text-cyan-700',
  TRANSFER_OUT: 'bg-sky-100 text-sky-700',
  RETURN: 'bg-indigo-100 text-indigo-700',
  WRITE_OFF: 'bg-red-100 text-red-700',
};

interface StockMovementsTableProps {
  branchId?: string;
}

export function StockMovementsTable({ branchId }: StockMovementsTableProps) {
  const [filters, setFilters] = useState<StockMovementFilters>({
    page: 1,
    limit: 20,
    branchId,
  });
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'createdAt', direction: 'desc' });
  const [showModal, setShowModal] = useState<{ productId?: string; type?: StockMovementType } | null>(null);

  const { data: movementsData, isLoading, refetch } = useStockMovements(filters);
  const { data: productsData } = useProducts({ branchId, limit: 1000 });
  const products = productsData?.data || [];
  const { data: branches } = useBranches();
  const createMovement = useCreateStockMovement();

  const handleFilterChange = (key: keyof StockMovementFilters, value: any) => {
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

  const sortedMovements = useMemo(() => {
    if (!movementsData?.data) return [];
    return [...movementsData.data].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof typeof a] ?? '';
      const bVal = b[sortConfig.key as keyof typeof b] ?? '';
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (aVal instanceof Date && bVal instanceof Date) {
        return (aVal.getTime() - bVal.getTime()) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * direction;
      }
      return String(aVal).localeCompare(String(bVal)) * direction;
    });
  }, [movementsData, sortConfig]);

  const handleMovementSubmit = async (data: any) => {
    try {
      await createMovement.mutateAsync(data);
      refetch();
      setShowModal(null);
    } catch (error) {
      console.error('Failed to create stock movement:', error);
    }
  };

  const handleExportCSV = () => {
    if (!movementsData?.data) return;
    const headers = ['Date', 'Type', 'Product', 'Quantity', 'Unit Cost', 'Reference', 'Staff', 'Notes'];
    const rows = movementsData.data.map(m => [
      new Date(m.createdAt).toLocaleString(),
      m.type,
      m.product?.name || 'Unknown',
      m.quantity.toString(),
      m.unitCost ? formatCurrency(m.unitCost) : '',
      m.reference || '',
      m.staff?.fullName || '',
      m.notes || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-movements-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Stock Movements</CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleExportCSV} disabled={!movementsData?.data?.length}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
            <Button onClick={() => setShowModal({})}>
              Add Movement
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-4 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search reference, notes..."
                value={filters.productId || ''}
                onChange={(e) => handleFilterChange('productId', e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filters.type || ''}
              onChange={(e) => handleFilterChange('type', e.target.value || undefined)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[160px]"
            >
              <option value="">All Types</option>
              {STOCK_MOVEMENT_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <Input
                type="date"
                value={filters.dateFrom || ''}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value || undefined)}
                placeholder="From"
                className="w-40"
              />
              <Input
                type="date"
                value={filters.dateTo || ''}
                onChange={(e) => handleFilterChange('dateTo', e.target.value || undefined)}
                placeholder="To"
                className="w-40"
              />
            </div>
            <select
              value={filters.staffId || ''}
              onChange={(e) => handleFilterChange('staffId', e.target.value || undefined)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[160px]"
            >
              <option value="">All Staff</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('createdAt')}>
                    Date <SortIcon key="createdAt" />
                  </th>
                  <th className="pb-3 font-medium">Type</th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('product.name')}>
                    Product <SortIcon key="product.name" />
                  </th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('quantity')}>
                    Quantity <SortIcon key="quantity" />
                  </th>
                  <th className="pb-3 font-medium">Unit Cost</th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('reference')}>
                    Reference <SortIcon key="reference" />
                  </th>
                  <th className="pb-3 font-medium">Staff</th>
                  <th className="pb-3 font-medium">From Branch</th>
                  <th className="pb-3 font-medium">To Branch</th>
                  <th className="pb-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={10} className="py-5" role="status" aria-label="Loading stock movements">
                      <div className="space-y-4 px-4">{[0, 1, 2, 3, 4].map(i => <div key={i} className="flex gap-4"><Skeleton className="h-5 flex-1" /><Skeleton className="h-5 w-24" /><Skeleton className="h-5 w-32" /></div>)}</div>
                    </td>
                  </tr>
                ) : sortedMovements.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-neutral-500">
                      No stock movements found.
                    </td>
                  </tr>
                ) : (
                  sortedMovements.map((movement) => (
                    <tr key={movement.id} className="hover:bg-neutral-50">
                      <td className="py-4 text-sm text-neutral-600 whitespace-nowrap">
                        {new Date(movement.createdAt).toLocaleString()}
                      </td>
                      <td className="py-4">
                        <Badge
                          variant="neutral"
                          className={MOVEMENT_TYPE_COLORS[movement.type as StockMovementType] || 'bg-neutral-100 text-neutral-700'}
                        >
                          {STOCK_MOVEMENT_TYPES.find(t => t.value === movement.type)?.label || movement.type}
                        </Badge>
                      </td>
                      <td className="py-4">
                        <p className="font-medium text-neutral-900">{movement.product?.name || 'Unknown Product'}</p>
                        <p className="text-xs text-neutral-500 font-mono">{movement.product?.sku || ''}</p>
                      </td>
                      <td className="py-4 font-medium tabular-nums">
                        {movement.quantity > 0 ? '+' : ''}{movement.quantity}
                      </td>
                      <td className="py-4 text-sm text-neutral-600">
                        {movement.unitCost ? formatCurrency(movement.unitCost) : '-'}
                      </td>
                      <td className="py-4 text-sm text-neutral-500 font-mono">{movement.reference || '-'}</td>
                      <td className="py-4 text-sm text-neutral-600">{movement.staff?.fullName || '-'}</td>
                      <td className="py-4 text-sm text-neutral-500">{movement.fromBranch?.name || '-'}</td>
                      <td className="py-4 text-sm text-neutral-500">{movement.toBranch?.name || '-'}</td>
                      <td className="py-4 text-sm text-neutral-500 max-w-xs truncate">{movement.notes || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {movementsData && movementsData.totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-neutral-200">
              <p className="text-sm text-neutral-500">
                Page {movementsData.page} of {movementsData.totalPages} ({movementsData.total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page! - 1 }))}
                  disabled={movementsData.page <= 1}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(prev => ({ ...prev, page: prev.page! + 1 }))}
                  disabled={movementsData.page >= movementsData.totalPages}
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
        <StockMovementModal
          isOpen
          initialProductId={showModal.productId}
          initialType={showModal.type}
          products={products || []}
          branches={branches || []}
          onClose={() => setShowModal(null)}
          onSubmit={handleMovementSubmit}
        />
      )}
    </div>
  );
}
