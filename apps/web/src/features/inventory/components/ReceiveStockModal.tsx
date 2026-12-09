import { useState } from 'react';
import { X, Loader2, Plus, Trash2, Search } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import type { Product, ReceiveStockItem } from '../types';
import { useProducts } from '../hooks/useInventory';
import { formatCurrency } from '../types';

interface ReceiveStockModalProps {
  isOpen: boolean;
  branchId?: string;
  onClose: () => void;
  onSubmit: (items: ReceiveStockItem[]) => Promise<void>;
}

export function ReceiveStockModal({ isOpen, branchId, onClose, onSubmit }: ReceiveStockModalProps) {
  const [items, setItems] = useState<ReceiveStockItem[]>([]);
  const [reference, setReference] = useState(`REC-${Date.now()}`);
  const [notes, setNotes] = useState('');
  const [supplier, setSupplier] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const { data: productsData } = useProducts({ branchId, limit: 1000 });
  const products = productsData?.data || [];

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const addProduct = (product: Product) => {
    if (items.some(i => i.productId === product.id)) return;
    setItems(prev => [...prev, {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      quantity: 1,
      unitCost: product.costPrice,
    }]);
    setShowAddProduct(false);
    setSearchTerm('');
  };

  const updateItem = (index: number, field: keyof ReceiveStockItem, value: any) => {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const removeItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    const validItems = items.filter(item => item.quantity > 0 && item.unitCost >= 0);
    if (validItems.length === 0) return;

    setIsSubmitting(true);
    try {
      await onSubmit(validItems);
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalCost = items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} size="xl" title="Receive Stock">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Header Info */}
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Reference / PO Number</label>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="REC-123456"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Supplier</label>
            <Input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Supplier name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
            />
          </div>
        </div>

        {/* Add Product */}
        <div className="border-t border-neutral-200 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-neutral-900">Products to Receive</h3>
            <Button variant="secondary" size="sm" onClick={() => setShowAddProduct(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Add Product
            </Button>
          </div>

          {/* Product Search Modal */}
          {showAddProduct && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
              <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[70vh] flex flex-col">
                <div className="flex items-center justify-between p-4 border-b border-neutral-200">
                  <h3 className="font-semibold">Add Product to Receive</h3>
                  <Button variant="ghost" size="sm" className="p-2" onClick={() => setShowAddProduct(false)}>
                    <X className="h-5 w-5" />
                  </Button>
                </div>
                <div className="p-4 border-b border-neutral-200">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                    <Input
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search products..."
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-auto">
                  {filteredProducts.length === 0 ? (
                    <div className="p-8 text-center text-neutral-500">No products found</div>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {filteredProducts.map(product => (
                        <Button
                          key={product.id}
                          type="button"
                          variant="ghost"
                          className="w-full justify-start p-3 hover:bg-blue-50"
                          onClick={() => addProduct(product)}
                        >
                          <div className="flex-1 text-left">
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-neutral-500">{product.sku} • {product.category} • {formatCurrency(product.costPrice)}</p>
                          </div>
                          <span className="text-sm text-green-600">{formatCurrency(product.salePrice)}</span>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Items Table */}
          {items.length === 0 ? (
            <div className="text-center py-8 text-neutral-500 border-2 border-dashed border-neutral-200 rounded-lg">
              <Plus className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
              <p>No products added yet. Click "Add Product" to start.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 font-medium">Product</th>
                    <th className="pb-3 font-medium">SKU</th>
                    <th className="pb-3 font-medium">Qty</th>
                    <th className="pb-3 font-medium">Unit Cost</th>
                    <th className="pb-3 font-medium">Line Total</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {items.map((item, index) => (
                    <tr key={index} className="hover:bg-neutral-50">
                      <td className="py-3">
                        <p className="font-medium text-neutral-900">{item.productName}</p>
                      </td>
                      <td className="py-3 text-sm text-neutral-500 font-mono">{item.sku}</td>
                      <td className="py-3">
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                          min="0.01"
                          step="0.01"
                          className="w-24 text-center"
                        />
                      </td>
                      <td className="py-3">
                        <Input
                          type="number"
                          value={item.unitCost / 100}
                          onChange={(e) => updateItem(index, 'unitCost', Math.round(parseFloat(e.target.value) * 100) || 0)}
                          min="0"
                          step="0.01"
                          className="w-28 text-right"
                        />
                      </td>
                      <td className="py-3 font-medium text-right tabular-nums">
                        {formatCurrency(item.quantity * item.unitCost)}
                      </td>
                      <td className="py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => removeItem(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-neutral-50 border-t-2 border-neutral-200">
                    <td className="py-3 font-medium" colSpan={2}>Totals</td>
                    <td className="py-3 font-medium tabular-nums">{totalItems}</td>
                    <td className="py-3"></td>
                    <td className="py-3 font-medium text-right text-green-600">{formatCurrency(totalCost)}</td>
                    <td className="py-3"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || items.length === 0}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Receiving...
              </>
            ) : (
              `Receive ${items.length} Product${items.length !== 1 ? 's' : ''}`
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}