import { useState } from 'react';
import { Package, List, AlertTriangle, Grid, ChevronRight } from 'lucide-react';
import type { ComponentType } from 'react';
import { Card, CardContent } from '../../components/ui/Card';
import { StockLevelsTable } from './components/StockLevelsTable';
import { StockMovementsTable } from './components/StockMovementsTable';
import { ProductCatalog } from './components/ProductCatalog';
import { LowStockAlerts } from './components/LowStockAlerts';
import { ConsumablesView } from './components/ConsumablesView';
import { useStockLevels } from './hooks/useInventory';
import { getStockStatus } from './types';

const TABS = [
  { id: 'stock-levels', label: 'Stock Levels', icon: Package },
  { id: 'movements', label: 'Movements', icon: List },
  { id: 'catalog', label: 'Catalog', icon: Grid },
  { id: 'low-stock', label: 'Low Stock', icon: AlertTriangle },
  { id: 'consumables', label: 'Consumables', icon: ChevronRight },
] as const;

type TabId = typeof TABS[number]['id'];

export function InventoryPage() {
  const [activeTab, setActiveTab] = useState<TabId>('stock-levels');
  const { data: stockLevels } = useStockLevels();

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

  const renderTabIcon = (Icon: ComponentType<{ className?: string }>, hasAlert?: boolean) => (
    <span className="flex items-center gap-1.5">
      <Icon className="h-4 w-4" />
      {hasAlert && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
    </span>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Package className="h-6 w-6" />
            Inventory
          </h1>
          <p className="text-neutral-500">Manage products, stock levels, movements, and expenses</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Package className="h-6 w-6 text-blue-600" />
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
              <AlertTriangle className="h-6 w-6 text-yellow-600" />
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
              <AlertTriangle className="h-6 w-6 text-red-600" />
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
              <Package className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Stock Value</p>
              <p className="text-2xl font-bold text-neutral-900">
                {stockLevels?.reduce((sum, sl) => sum + sl.quantity * (sl.product?.costPrice || 0), 0).toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-neutral-200">
        <nav className="flex gap-1 overflow-x-auto" role="tablist">
          {TABS.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300'
              }`}
            >
              {renderTabIcon(tab.icon, tab.id === 'low-stock' && lowStockCount > 0)}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Panels */}
      <div className="space-y-4" role="tabpanel">
        {activeTab === 'stock-levels' && <StockLevelsTable />}
        {activeTab === 'movements' && <StockMovementsTable />}
        {activeTab === 'catalog' && <ProductCatalog />}
        {activeTab === 'low-stock' && <LowStockAlerts />}
        {activeTab === 'consumables' && <ConsumablesView />}
      </div>
    </div>
  );
}