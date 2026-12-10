import { useState, useMemo } from 'react';
import { Search, Filter, MoreHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../../components/ui/Skeleton';
import { StockMovementModal } from './StockMovementModal';
import { ReceiveStockModal } from './ReceiveStockModal';
import { useStockLevels, useCreateStockMovement, useReceiveStock } from '../hooks/useInventory';
import type { StockLevel, StockMovementFormData, ReceiveStockItem, StockMovementType } from '../types';
import { formatCurrency, formatQuantity, getStockStatus, STOCK_STATUS_COLORS } from '../types';

interface StockLevelsTableProps {
  branchId?: string;
  onProductSelect?: (product: StockLevel['product']) => void;
}

export function StockLevelsTable({ branchId, onProductSelect }: StockLevelsTableProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OK' | 'LOW' | 'OUT'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  const [showMovementModal, setShowMovementModal] = useState<{ product?: StockLevel['product']; type?: StockMovementType } | null>(null);
  const [showReceiveModal, setShowReceiveModal] = useState(false);

  const { data: stockLevels, isLoading, refetch } = useStockLevels(branchId);
  const createMovement = useCreateStockMovement();
  const receiveStock = useReceiveStock();

  const categories = useMemo(() => {
    const cats = new Set(stockLevels?.map(sl => sl.product?.category).filter(Boolean) || []);
    return ['ALL', ...Array.from(cats)];
  }, [stockLevels]);

  const filteredAndSorted = useMemo(() => {
    let result = stockLevels || [];

    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(sl =>
        sl.product?.name.toLowerCase().includes(searchLower) ||
        sl.product?.sku.toLowerCase().includes(searchLower)
      );
    }

    // Filter by status
    if (statusFilter !== 'ALL') {
      result = result.filter(sl => {
        const product = sl.product;
        if (!product) return false;
        const status = getStockStatus(sl.quantity, product.minLevel);
        return status === statusFilter;
      });
    }

    // Filter by category
    if (categoryFilter !== 'ALL') {
      result = result.filter(sl => sl.product?.category === categoryFilter);
    }

    // Sort
    result.sort((a, b) => {
      const aVal = a.product?.[sortConfig.key as keyof typeof a.product] ?? '';
      const bVal = b.product?.[sortConfig.key as keyof typeof b.product] ?? '';
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return String(aVal).localeCompare(String(bVal)) * direction;
    });

    return result;
  }, [stockLevels, search, statusFilter, categoryFilter, sortConfig]);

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

  const handleMovementClick = (product: StockLevel['product'], type: StockMovementType) => {
    if (!product) return;
    setShowMovementModal({ product, type });
  };

  const handleReceiveClick = (product: StockLevel['product']) => {
    if (!product) return;
    setShowMovementModal({ product, type: 'RECEIVE' });
  };

  const handleBulkReceive = () => {
    setShowReceiveModal(true);
  };

  const handleMovementSubmit = async (data: StockMovementFormData) => {
    try {
      await createMovement.mutateAsync(data);
      refetch();
      setShowMovementModal(null);
    } catch (error) {
      console.error('Failed to create stock movement:', error);
    }
  };

  const handleReceiveSubmit = async (items: ReceiveStockItem[]) => {
    try {
      await receiveStock.mutateAsync(items);
      refetch();
      setShowReceiveModal(false);
    } catch (error) {
      console.error('Failed to receive stock:', error);
    }
  };

  const lowStockCount = stockLevels?.filter(sl => {
    const product = sl.product;
    if (!product) return false;
    const status = getStockStatus(sl.quantity, product.minLevel);
    return status === 'LOW' || status === 'OUT';
  }).length || 0;

  const outOfStockCount = stockLevels?.filter(sl => {
    const product = sl.product;
    if (!product) return false;
    return getStockStatus(sl.quantity, product.minLevel) === 'OUT';
  }).length || 0;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6" role="status" aria-label="Loading stock levels">
          <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <SkeletonRows rows={6} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Search className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Products</p>
              <p className="text-2xl font-bold text-neutral-900">{stockLevels?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-yellow-100 rounded-xl">
              <Filter className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Low Stock</p>
              <p className="text-2xl font-bold text-neutral-900">{lowStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-xl">
              <MoreHorizontal className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Out of Stock</p>
              <p className="text-2xl font-bold text-neutral-900">{outOfStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <MoreHorizontal className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Value</p>
              <p className="text-2xl font-bold text-neutral-900">
                {formatCurrency(stockLevels?.reduce((sum, sl) => sum + sl.quantity * (sl.product?.costPrice || 0), 0) || 0)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Stock Levels</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleBulkReceive}>
              Receive Stock
            </Button>
            <Button onClick={() => onProductSelect?.(undefined)}>
              Add Product
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-4 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search by name or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[140px]"
            >
              <option value="ALL">All Status</option>
              <option value="OK">OK</option>
              <option value="LOW">Low</option>
              <option value="OUT">Out</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[140px]"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat === 'ALL' ? 'All Categories' : cat}</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('name')}>
                    Product <SortIcon key="name" />
                  </th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('sku')}>
                    SKU <SortIcon key="sku" />
                  </th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('unit')}>
                    Unit <SortIcon key="unit" />
                  </th>
                  <th className="pb-3 font-medium cursor-pointer hover:text-neutral-700 flex items-center gap-1" onClick={() => handleSort('quantity')}>
                    Current Stock <SortIcon key="quantity" />
                  </th>
                  <th className="pb-3 font-medium">Min Level</th>
                  <th className="pb-3 font-medium">Max Level</th>
                  <th className="pb-3 font-medium">Cost Price</th>
                  <th className="pb-3 font-medium">Sale Price</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Last Updated</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredAndSorted.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-neutral-500">
                      No products found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredAndSorted.map((stockLevel) => {
                    const product = stockLevel.product;
                    if (!product) return null;
                    const status = getStockStatus(stockLevel.quantity, product.minLevel);
                    const colors = STOCK_STATUS_COLORS[status];

                    return (
                      <tr key={stockLevel.id} className="hover:bg-neutral-50">
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            {product.imageUrl && (
                              <img src={product.imageUrl} alt={product.name} className="h-10 w-10 rounded-lg object-cover" />
                            )}
                            <div>
                              <p className="font-medium text-neutral-900">{product.name}</p>
                              {product.description && (
                                <p className="text-xs text-neutral-500 line-clamp-1">{product.description}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 text-sm text-neutral-500 font-mono">{product.sku}</td>
                        <td className="py-4">
                          <Badge variant="neutral">{product.category}</Badge>
                        </td>
                        <td className="py-4 text-sm text-neutral-600">{product.unit}</td>
                        <td className="py-4 font-medium tabular-nums">{formatQuantity(stockLevel.quantity, product.unit)}</td>
                        <td className="py-4 text-sm text-neutral-500 tabular-nums">{formatQuantity(product.minLevel, product.unit)}</td>
                        <td className="py-4 text-sm text-neutral-500 tabular-nums">{formatQuantity(product.maxLevel, product.unit)}</td>
                        <td className="py-4 text-sm text-neutral-600">{formatCurrency(product.costPrice)}</td>
                        <td className="py-4 text-sm font-medium">{formatCurrency(product.salePrice)}</td>
                        <td className="py-4">
                          <Badge variant={colors.badge as any} className="flex items-center gap-1">
                            <span className={`h-2 w-2 rounded-full ${colors.dot}`}></span>
                            {status}
                          </Badge>
                        </td>
                        <td className="py-4 text-sm text-neutral-500">
                          {stockLevel.lastUpdated ? new Date(stockLevel.lastUpdated).toLocaleDateString() : '-'}
                        </td>
                        <td className="py-4">
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReceiveClick(product)}
                              disabled={createMovement.isPending}
                            >
                              Receive
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleMovementClick(product, 'ADJUST_IN')}
                              disabled={createMovement.isPending}
                            >
                              Adjust +
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleMovementClick(product, 'ADJUST_OUT')}
                              disabled={createMovement.isPending}
                            >
                              Adjust -
                            </Button>
                          </div>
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

      {/* Modals */}
      {showMovementModal && (
        <StockMovementModal
          isOpen
          product={showMovementModal.product}
          initialType={showMovementModal.type}
          onClose={() => setShowMovementModal(null)}
          onSubmit={handleMovementSubmit}
        />
      )}

      {showReceiveModal && (
        <ReceiveStockModal
          isOpen
          onClose={() => setShowReceiveModal(false)}
          onSubmit={handleReceiveSubmit}
          branchId={branchId}
        />
      )}
    </div>
  );
}
