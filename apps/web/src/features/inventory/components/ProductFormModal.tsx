import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import type { Product, ProductFormData } from '../types';
import { CATEGORIES, UNITS } from '../types';

interface ProductFormModalProps {
  isOpen: boolean;
  product?: Product;
  onClose: () => void;
  onSubmit: (data: ProductFormData) => Promise<void>;
}

export function ProductFormModal({ isOpen, product, onClose, onSubmit }: ProductFormModalProps) {
  const [formData, setFormData] = useState<ProductFormData>({
    name: '',
    description: '',
    category: 'CONSUMABLE',
    unit: 'PCS',
    costPrice: 0,
    salePrice: 0,
    taxRate: 0,
    trackStock: true,
    minLevel: 0,
    maxLevel: 100,
    barcode: '',
    imageUrl: '',
    isActive: true,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProductFormData, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (product) {
      setFormData({
        sku: product.sku,
        name: product.name,
        description: product.description || '',
        category: product.category,
        unit: product.unit,
        costPrice: product.costPrice,
        salePrice: product.salePrice,
        taxRate: product.taxRate,
        trackStock: product.trackStock,
        minLevel: product.minLevel,
        maxLevel: product.maxLevel,
        barcode: product.barcode || '',
        imageUrl: product.imageUrl || '',
        isActive: product.isActive,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        category: 'CONSUMABLE',
        unit: 'PCS',
        costPrice: 0,
        salePrice: 0,
        taxRate: 0,
        trackStock: true,
        minLevel: 0,
        maxLevel: 100,
        barcode: '',
        imageUrl: '',
        isActive: true,
      });
    }
    setErrors({});
  }, [product, isOpen]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof ProductFormData, string>> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Product name is required';
    }
    if (formData.costPrice < 0) {
      newErrors.costPrice = 'Cost price must be non-negative';
    }
    if (formData.salePrice < 0) {
      newErrors.salePrice = 'Sale price must be non-negative';
    }
    if (formData.minLevel < 0) {
      newErrors.minLevel = 'Minimum level must be non-negative';
    }
    if (formData.maxLevel < formData.minLevel) {
      newErrors.maxLevel = 'Maximum level must be >= minimum level';
    }
    if (formData.taxRate < 0 || formData.taxRate > 100) {
      newErrors.taxRate = 'Tax rate must be between 0 and 100';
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

  const handleChange = (field: keyof ProductFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} size="lg" title={product ? 'Edit Product' : 'Add Product'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">SKU</label>
            <Input
              value={formData.sku || ''}
              onChange={(e) => handleChange('sku', e.target.value)}
              placeholder="Auto-generated if empty"
              disabled={!!product}
              className={product ? 'bg-neutral-50' : ''}
            />
            {product && <p className="text-xs text-neutral-500 mt-1">SKU cannot be changed after creation</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Name *</label>
            <Input
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Product name"
              error={errors.name}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Description</label>
          <Input
            value={formData.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Optional description"
            className="min-h-[80px]"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Category *</label>
            <select
              value={formData.category}
              onChange={(e) => handleChange('category', e.target.value)}
              className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Unit *</label>
            <select
              value={formData.unit}
              onChange={(e) => handleChange('unit', e.target.value)}
              className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {UNITS.map(unit => (
                <option key={unit.value} value={unit.value}>{unit.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Tax Rate (%)</label>
            <Input
              type="number"
              value={formData.taxRate}
              onChange={(e) => handleChange('taxRate', parseFloat(e.target.value) || 0)}
              min="0"
              max="100"
              step="0.01"
              error={errors.taxRate}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Cost Price (₱) *</label>
            <Input
              type="number"
              value={formData.costPrice / 100}
              onChange={(e) => handleChange('costPrice', Math.round(parseFloat(e.target.value) * 100) || 0)}
              min="0"
              step="0.01"
              placeholder="0.00"
              error={errors.costPrice}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Sale Price (₱) *</label>
            <Input
              type="number"
              value={formData.salePrice / 100}
              onChange={(e) => handleChange('salePrice', Math.round(parseFloat(e.target.value) * 100) || 0)}
              min="0"
              step="0.01"
              placeholder="0.00"
              error={errors.salePrice}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Min Stock Level</label>
            <Input
              type="number"
              value={formData.minLevel}
              onChange={(e) => handleChange('minLevel', parseInt(e.target.value) || 0)}
              min="0"
              error={errors.minLevel}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Max Stock Level</label>
            <Input
              type="number"
              value={formData.maxLevel}
              onChange={(e) => handleChange('maxLevel', parseInt(e.target.value) || 100)}
              min="0"
              error={errors.maxLevel}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Barcode</label>
            <Input
              value={formData.barcode}
              onChange={(e) => handleChange('barcode', e.target.value)}
              placeholder="Optional barcode"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Image URL</label>
            <Input
              value={formData.imageUrl}
              onChange={(e) => handleChange('imageUrl', e.target.value)}
              placeholder="https://example.com/image.jpg"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="trackStock"
            checked={formData.trackStock}
            onChange={(e) => handleChange('trackStock', e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
          />
          <label htmlFor="trackStock" className="text-sm text-neutral-700">Track stock levels</label>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isActive"
            checked={formData.isActive}
            onChange={(e) => handleChange('isActive', e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
          />
          <label htmlFor="isActive" className="text-sm text-neutral-700">Active</label>
        </div>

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
              product ? 'Update Product' : 'Create Product'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}