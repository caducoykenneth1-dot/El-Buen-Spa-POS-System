import { useState, useMemo } from 'react';
import { AlertTriangle, Download, ArrowUp, ChevronDown, ChevronUp, Truck, Search } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../../components/ui/Skeleton';
import { StockMovementModal } from './StockMovementModal';
import { useStockLevels, useCreateStockMovement, useProducts } from '../hooks/useInventory';
import type { StockLevel } from '../types';
import { formatCurrency, formatQuantity, getStockStatus, STOCK_STATUS_COLORS } from '../types';

interface LowStockAlertsProps {
  branchId?: string;
}

export function LowStockAlerts({ branchId }: LowStockAlertsProps) {
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'quantity', direction: 'asc' });
  const [showReorderModal, setShowReorderModal] = useState<{ product?: StockLevel['product'] } | null>(null);

  const { data: stockLevels, isLoading, refetch } = useStockLevels(branchId);
  useProducts({ branchId, limit: 1000 });
  const createMovement = useCreateStockMovement();

  const lowStockItems = useMemo(() => {
    if (!stockLevels) return [];
    return stockLevels
      .filter(sl => {
        const product = sl.product;
        if (!product) return false;
        const status = getStockStatus(sl.quantity, product.minLevel);
        return status === 'LOW' || status === 'OUT';
      })
      .sort((a, b) => {
        const aVal = a[sortConfig.key as keyof typeof a] ?? '';
        const bVal = b[sortConfig.key as keyof typeof b] ?? '';
        const direction = sortConfig.direction === 'asc' ? 1 : -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return (aVal - bVal) * direction;
        }
        return String(aVal).localeCompare(String(bVal)) * direction;
      });
  }, [stockLevels, sortConfig]);

  const outOfStockCount = lowStockItems.filter(sl => {
    const product = sl.product;
    if (!product) return false;
    return getStockStatus(sl.quantity, product.minLevel) === 'OUT';
  }).length;

  const lowStockCount = lowStockItems.filter(sl => {
    const product = sl.product;
    if (!product) return false;
    return getStockStatus(sl.quantity, product.minLevel) === 'LOW';
  }).length;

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

  const handleReorder = (product: StockLevel['product']) => {
    if (!product) return;
    setShowReorderModal({ product });
  };

  const handleReorderSubmit = async (data: any) => {
    try {
      await createMovement.mutateAsync({
        ...data,
        type: 'RECEIVE',
        reference: `REORDER-${Date.now()}`,
        notes: 'Reorder for low stock',
      });
      refetch();
      setShowReorderModal(null);
    } catch (error) {
      console.error('Failed to create reorder movement:', error);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Product', 'SKU', 'Category', 'Current Stock', 'Min Level', 'Max Level', 'Status', 'Suggested Order Qty', 'Cost Price'];
    const rows = lowStockItems.map(sl => {
      const product = sl.product!;
      const status = getStockStatus(sl.quantity, product.minLevel);
      const suggestedQty = Math.max(product.maxLevel - sl.quantity, product.minLevel * 2);
      return [
        product.name,
        product.sku,
        product.category,
        formatQuantity(sl.quantity, product.unit),
        formatQuantity(product.minLevel, product.unit),
        formatQuantity(product.maxLevel, product.unit),
        status,
        formatQuantity(suggestedQty, product.unit),
        formatCurrency(product.costPrice),
      ];
    });
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `low-stock-alerts-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6" role="status" aria-label="Loading stock alerts">
          <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <SkeletonRows rows={6} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-l-4 border-red-500">
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-xl">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Out of Stock</p>
              <p className="text-2xl font-bold text-neutral-900">{outOfStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-yellow-500">
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-yellow-100 rounded-xl">
              <AlertTriangle className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Low Stock</p>
              <p className="text-2xl font-bold text-neutral-900">{lowStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-blue-500">
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Truck className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Items Needing Reorder</p>
              <p className="text-2xl font-bold text-neutral-900">{lowStockItems.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Low Stock Alerts</CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleExportCSV} disabled={lowStockItems.length === 0}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search */}
          <div className="mb-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Product</th>
                  <th className="pb-3 font-medium">SKU</th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('quantity')}>
                    Current Stock <SortIcon key="quantity" />
                  </th>
                  <th className="pb-3 font-medium">Min Level</th>
                  <th className="pb-3 font-medium">Max Level</th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('quantity')}>
                    Deficit <SortIcon key="quantity" />
                  </th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Suggested Qty</th>
                  <th className="pb-3 font-medium">Est. Cost</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center">
                      <div className="flex flex-col items-center gap-2 text-neutral-500">
                        <AlertTriangle className="h-12 w-12 text-green-400" />
                        <p className="text-lg">All stock levels are healthy!</p>
                        <p className="text-sm">No products are currently low or out of stock.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  lowStockItems
                    .filter(sl => {
                      const product = sl.product;
                      if (!product) return false;
                      const searchLower = search.toLowerCase();
                      return product.name.toLowerCase().includes(searchLower) || product.sku.toLowerCase().includes(searchLower);
                    })
                    .map((stockLevel) => {
                      const product = stockLevel.product!;
                      const status = getStockStatus(stockLevel.quantity, product.minLevel);
                      const colors = STOCK_STATUS_COLORS[status];
                      const deficit = Math.max(product.minLevel - stockLevel.quantity, 0);
                      const suggestedQty = Math.max(product.maxLevel - stockLevel.quantity, product.minLevel * 2);
                      const estCost = suggestedQty * product.costPrice;

                      return (
                        <tr key={stockLevel.id} className={`hover:bg-neutral-50 ${status === 'OUT' ? 'bg-red-25' : ''}`}>
                          <td className="py-4">
                            <div className="flex items-center gap-3">
                              {product.imageUrl && <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                              <div>
                                <p className="font-medium text-neutral-900">{product.name}</p>
                                <p className="text-xs text-neutral-500 font-mono">{product.sku}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 text-sm text-neutral-500 font-mono">{product.sku}</td>
                          <td className="py-4"><Badge variant="neutral">{product.category}</Badge></td>
                          <td className="py-4 font-medium tabular-nums text-red-600">{formatQuantity(stockLevel.quantity, product.unit)}</td>
                          <td className="py-4 text-sm text-neutral-500 tabular-nums">{formatQuantity(product.minLevel, product.unit)}</td>
                          <td className="py-4 text-sm text-neutral-500 tabular-nums">{formatQuantity(product.maxLevel, product.unit)}</td>
                          <td className="py-4 font-medium tabular-nums text-red-600">{deficit > 0 ? formatQuantity(deficit, product.unit) : '-'}</td>
                          <td className="py-4">
                            <Badge variant={colors.badge as any} className="flex items-center gap-1">
                              <span className={`h-2 w-2 rounded-full ${colors.dot}`}></span>
                              {status}
                            </Badge>
                          </td>
                          <td className="py-4 font-medium tabular-nums text-blue-600">{formatQuantity(suggestedQty, product.unit)}</td>
                          <td className="py-4 text-sm font-medium text-green-600">{formatCurrency(estCost)}</td>
                          <td className="py-4">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleReorder(product)}
                              disabled={createMovement.isPending}
                              className="w-full"
                            >
                              <ArrowUp className="h-3.5 w-3.5 mr-1" />
                              Reorder
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Reorder Modal */}
      {showReorderModal && (
        <StockMovementModal
          isOpen
          product={showReorderModal.product}
          initialType="RECEIVE"
          onClose={() => setShowReorderModal(null)}
          onSubmit={handleReorderSubmit}
        />
      )}
    </div>
  );
}
