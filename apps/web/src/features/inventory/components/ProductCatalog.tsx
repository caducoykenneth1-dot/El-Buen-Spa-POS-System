import { useState, useMemo } from 'react';
import { Search, Plus, Package, Tag, AlertTriangle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ProductFormModal } from './ProductFormModal';
import { useProducts, useCreateProduct, useUpdateProduct, useDeleteProduct } from '../hooks/useInventory';
import type { Product, ProductFormData } from '../types';
import { formatCurrency, getStockStatus, STOCK_STATUS_COLORS, CATEGORIES } from '../types';

interface ProductCatalogProps {
  branchId?: string;
}

export function ProductCatalog({ branchId }: ProductCatalogProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showModal, setShowModal] = useState<{ product?: Product } | null>(null);

  const { data: productsData, isLoading, refetch } = useProducts({ branchId, limit: 1000 });
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const products = productsData?.data || [];
  const categories = useMemo(() => ['ALL', ...CATEGORIES.map(c => c.value)], []);

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = !search ||
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        product.sku.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === 'ALL' || product.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const lowStockCount = products.filter(p => {
    const status = getStockStatus((p as any).stockLevel?.quantity || 0, p.minLevel);
    return status === 'LOW' || status === 'OUT';
  }).length;

  const handleSubmit = async (data: ProductFormData) => {
    try {
      if (showModal?.product) {
        await updateProduct.mutateAsync({ id: showModal.product.id, data });
      } else {
        await createProduct.mutateAsync(data);
      }
      refetch();
      setShowModal(null);
    } catch (error) {
      console.error('Failed to save product:', error);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!confirm(`Delete "${product.name}"? This action cannot be undone.`)) return;
    try {
      await deleteProduct.mutateAsync(product.id);
      refetch();
    } catch (error) {
      console.error('Failed to delete product:', error);
    }
  };

  const handleEdit = (product: Product) => {
    setShowModal({ product });
  };

  const handleAdd = () => {
    setShowModal({});
  };

  if (isLoading) {
    return (
      <Card role="status" aria-label="Loading products">
        <CardContent className="space-y-5 py-6">
          <div className="flex justify-between gap-4"><Skeleton className="h-9 w-48" /><Skeleton className="h-9 w-28" /></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <Package className="h-5 w-5" />
            Product Catalog
          </h2>
          <p className="text-neutral-500">{products.length} products • {lowStockCount} low stock</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setViewMode('grid')} className={viewMode === 'grid' ? 'bg-blue-50 text-blue-600' : ''}>
            <Package className="h-4 w-4 mr-1" /> Grid
          </Button>
          <Button variant="secondary" onClick={() => setViewMode('list')} className={viewMode === 'list' ? 'bg-blue-50 text-blue-600' : ''}>
            <Tag className="h-4 w-4 mr-1" /> List
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {categories.map(cat => (
            <Button
              key={cat}
              variant={categoryFilter === cat ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === 'ALL' ? 'All' : cat}
            </Button>
          ))}
        </div>
      </div>

      {/* Product Grid/List */}
      {viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full text-center py-12 text-neutral-500">
              <Package className="h-12 w-12 mx-auto text-neutral-300 mb-4" />
              <p>No products found</p>
            </div>
          ) : (
            filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 px-4 font-medium">Product</th>
                    <th className="pb-3 px-4 font-medium">SKU</th>
                    <th className="pb-3 px-4 font-medium">Category</th>
                    <th className="pb-3 px-4 font-medium">Stock</th>
                    <th className="pb-3 px-4 font-medium">Cost</th>
                    <th className="pb-3 px-4 font-medium">Price</th>
                    <th className="pb-3 px-4 font-medium">Status</th>
                    <th className="pb-3 px-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-neutral-500">No products found</td>
                    </tr>
                  ) : (
                    filteredProducts.map(product => (
                      <ProductRow
                        key={product.id}
                        product={product}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal */}
      {showModal !== null && (
        <ProductFormModal
          isOpen
          product={showModal.product}
          onClose={() => setShowModal(null)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

function ProductCard({ product, onEdit, onDelete }: { product: Product; onEdit: (p: Product) => void; onDelete: (p: Product) => void }) {
  const stockLevel = (product as any).stockLevel;
  const quantity = stockLevel?.quantity || 0;
  const status = getStockStatus(quantity, product.minLevel);
  const colors = STOCK_STATUS_COLORS[status];

  return (
    <Card className="h-full hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {product.imageUrl && (
              <img src={product.imageUrl} alt={product.name} className="w-full h-32 object-cover rounded-lg mb-3" />
            )}
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium text-neutral-900 truncate">{product.name}</h3>
              <Badge variant="neutral" className="text-xs">{product.category}</Badge>
            </div>
            <p className="text-xs text-neutral-500 font-mono truncate">{product.sku}</p>
            {product.description && <p className="text-sm text-neutral-600 mt-1 line-clamp-2">{product.description}</p>}
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant={colors.badge as any} className="flex items-center gap-1">
              <span className={`h-1.5 w-1.5 rounded-full ${colors.dot}`}></span>
              {status}
            </Badge>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-neutral-100 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500">Stock:</span>
            <span className="font-medium">{quantity} {product.unit}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500">Min/Max:</span>
            <span className="font-medium">{product.minLevel} / {product.maxLevel}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500">Cost:</span>
            <span className="font-medium">{formatCurrency(product.costPrice)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-500">Price:</span>
            <span className="font-medium text-green-600">{formatCurrency(product.salePrice)}</span>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => onEdit(product)}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => onDelete(product)}>
            <AlertTriangle className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ProductRow({ product, onEdit, onDelete }: { product: Product; onEdit: (p: Product) => void; onDelete: (p: Product) => void }) {
  const stockLevel = (product as any).stockLevel;
  const quantity = stockLevel?.quantity || 0;
  const status = getStockStatus(quantity, product.minLevel);
  const colors = STOCK_STATUS_COLORS[status];

  return (
    <tr className="hover:bg-neutral-50">
      <td className="py-4 px-4">
        <div className="flex items-center gap-3">
          {product.imageUrl && <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />}
          <div>
            <p className="font-medium text-neutral-900">{product.name}</p>
            <p className="text-xs text-neutral-500 font-mono">{product.sku}</p>
          </div>
        </div>
      </td>
      <td className="py-4 px-4 text-sm text-neutral-500 font-mono">{product.sku}</td>
      <td className="py-4 px-4"><Badge variant="neutral">{product.category}</Badge></td>
      <td className="py-4 px-4 font-medium">{quantity} {product.unit}</td>
      <td className="py-4 px-4 text-sm text-neutral-600">{formatCurrency(product.costPrice)}</td>
      <td className="py-4 px-4 text-sm font-medium">{formatCurrency(product.salePrice)}</td>
      <td className="py-4 px-4">
        <Badge variant={colors.badge as any} className="flex items-center gap-1">
          <span className={`h-2 w-2 rounded-full ${colors.dot}`}></span>
          {status}
        </Badge>
      </td>
      <td className="py-4 px-4">
        <div className="flex gap-1">
          <Button variant="secondary" size="sm" onClick={() => onEdit(product)}>Edit</Button>
          <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => onDelete(product)}>
            <AlertTriangle className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
