import { useState, useEffect } from 'react';
import { Loader2, Search } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import type { Product, StockMovementFormData, StockMovementType } from '../types';
import { STOCK_MOVEMENT_TYPES, formatCurrency } from '../types';

interface StockMovementModalProps {
  isOpen: boolean;
  product?: Product;
  initialProductId?: string;
  initialType?: StockMovementType;
  products?: Product[];
  branches?: Array<{ id: string; name: string; code: string }>;
  onClose: () => void;
  onSubmit: (data: StockMovementFormData) => Promise<void>;
}

export function StockMovementModal({
  isOpen,
  product,
  initialProductId,
  initialType,
  products = [],
  branches = [],
  onClose,
  onSubmit,
}: StockMovementModalProps) {
  const [formData, setFormData] = useState<StockMovementFormData>({
    type: initialType || 'RECEIVE',
    productId: initialProductId || product?.id || '',
    quantity: 1,
    unitCost: product?.costPrice || 0,
    reference: '',
    notes: '',
    fromBranchId: '',
    toBranchId: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof StockMovementFormData, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showProductSearch, setShowProductSearch] = useState(false);

  useEffect(() => {
    if (product) {
      setFormData(prev => ({
        ...prev,
        productId: product.id,
        unitCost: prev.unitCost || product.costPrice,
      }));
    }
  }, [product, initialProductId, initialType]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof StockMovementFormData, string>> = {};

    if (!formData.productId) {
      newErrors.productId = 'Product is required';
    }
    if (formData.quantity <= 0) {
      newErrors.quantity = 'Quantity must be greater than 0';
    }
    if (formData.unitCost !== undefined && formData.unitCost < 0) {
      newErrors.unitCost = 'Unit cost must be non-negative';
    }
    if ((formData.type === 'TRANSFER_IN' || formData.type === 'TRANSFER_OUT') && !formData.fromBranchId) {
      newErrors.fromBranchId = 'Source branch is required for transfers';
    }
    if ((formData.type === 'TRANSFER_IN' || formData.type === 'TRANSFER_OUT') && !formData.toBranchId) {
      newErrors.toBranchId = 'Destination branch is required for transfers';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await onSubmit(formData);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: keyof StockMovementFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const selectedProduct = products.find(p => p.id === formData.productId);

  const requiresUnitCost = ['RECEIVE', 'ADJUST_IN', 'TRANSFER_IN'].includes(formData.type);
  const isTransfer = ['TRANSFER_IN', 'TRANSFER_OUT'].includes(formData.type);

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} size="lg" title="Stock Movement">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type Selector */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">Movement Type *</label>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {STOCK_MOVEMENT_TYPES.map(type => (
              <Button
                key={type.value}
                type="button"
                variant={formData.type === type.value ? 'primary' : 'secondary'}
                className="h-auto py-3 text-left gap-2"
                onClick={() => handleChange('type', type.value)}
              >
                <span className="font-medium">{type.label}</span>
                <span className="text-xs text-neutral-500">{type.description}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Product Selector */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Product *</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              value={selectedProduct ? `${selectedProduct.name} (${selectedProduct.sku})` : ''}
              onClick={() => setShowProductSearch(true)}
              readOnly
              placeholder="Select a product..."
              className="pl-10 cursor-pointer"
              error={errors.productId}
            />
            {showProductSearch && (
              <div className="absolute z-10 w-full mt-1 border border-neutral-300 rounded-lg bg-white shadow-lg max-h-60 overflow-auto">
                <div className="p-2 border-b border-neutral-200">
                  <Input
                    placeholder="Search products..."
                    onChange={() => {
                      // Filter handled by product list
                    }}
                    className="text-sm"
                  />
                </div>
                {products.map(p => (
                  <Button
                    key={p.id}
                    type="button"
                    variant="ghost"
                    className="w-full justify-start px-3 py-2 text-sm hover:bg-blue-50"
                    onClick={() => {
                      handleChange('productId', p.id);
                      handleChange('unitCost', p.costPrice);
                      setShowProductSearch(false);
                    }}
                  >
                    <div className="flex-1 text-left">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-neutral-500">{p.sku} • {p.category}</p>
                    </div>
                    <span className="text-sm text-green-600">{formatCurrency(p.salePrice)}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quantity & Unit Cost */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Quantity *</label>
            <Input
              type="number"
              value={formData.quantity}
              onChange={(e) => handleChange('quantity', parseFloat(e.target.value) || 0)}
              min="0.01"
              step="0.01"
              placeholder="0"
              error={errors.quantity}
            />
          </div>

          {requiresUnitCost && (
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Unit Cost (₱)</label>
              <Input
                type="number"
                value={formData.unitCost ? formData.unitCost / 100 : ''}
                onChange={(e) => handleChange('unitCost', Math.round(parseFloat(e.target.value) * 100) || 0)}
                min="0"
                step="0.01"
                placeholder="0.00"
                error={errors.unitCost}
              />
            </div>
          )}
        </div>

        {/* Reference */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Reference (PO #, Invoice, etc.)</label>
          <Input
            value={formData.reference}
            onChange={(e) => handleChange('reference', e.target.value)}
            placeholder="Optional reference number"
          />
        </div>

        {/* Transfer Branches */}
        {isTransfer && (
          <div className="grid gap-4 md:grid-cols-2 border-t border-neutral-200 pt-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {formData.type === 'TRANSFER_OUT' ? 'From Branch *' : 'To Branch *'}
              </label>
              <select
                value={formData.fromBranchId}
                onChange={(e) => handleChange('fromBranchId', e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="">Select branch...</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
              {errors.fromBranchId && <p className="mt-1 text-sm text-red-600">{errors.fromBranchId}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {formData.type === 'TRANSFER_OUT' ? 'To Branch *' : 'From Branch *'}
              </label>
              <select
                value={formData.toBranchId}
                onChange={(e) => handleChange('toBranchId', e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="">Select branch...</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
              {errors.toBranchId && <p className="mt-1 text-sm text-red-600">{errors.toBranchId}</p>}
            </div>
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
          <Input
            value={formData.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="Optional notes"
            className="min-h-[80px]"
          />
        </div>

        {/* Product Info Display */}
        {selectedProduct && (
          <div className="bg-neutral-50 rounded-lg p-3 border border-neutral-200">
            <div className="grid gap-2 md:grid-cols-4 text-sm">
              <div>
                <span className="text-neutral-500">Current Stock:</span>
                <span className="ml-2 font-medium">{(selectedProduct as any).stockLevel?.quantity || 0} {selectedProduct.unit}</span>
              </div>
              <div>
                <span className="text-neutral-500">Min/Max:</span>
                <span className="ml-2 font-medium">{selectedProduct.minLevel} / {selectedProduct.maxLevel}</span>
              </div>
              <div>
                <span className="text-neutral-500">Cost Price:</span>
                <span className="ml-2 font-medium">{formatCurrency(selectedProduct.costPrice)}</span>
              </div>
              <div>
                <span className="text-neutral-500">Sale Price:</span>
                <span className="ml-2 font-medium text-green-600">{formatCurrency(selectedProduct.salePrice)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              'Create Movement'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}