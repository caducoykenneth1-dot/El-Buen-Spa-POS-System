import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import type { Expense, ExpenseFormData } from '../types';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../types';

interface ExpenseFormModalProps {
  isOpen: boolean;
  expense?: Expense;
  onClose: () => void;
  onSubmit: (data: ExpenseFormData) => Promise<void>;
}

export function ExpenseFormModal({ isOpen, expense, onClose, onSubmit }: ExpenseFormModalProps) {
  const [formData, setFormData] = useState<ExpenseFormData>({
    date: new Date().toISOString().split('T')[0],
    category: 'OILS_CONSUMABLES',
    description: '',
    supplier: '',
    quantity: 1,
    totalAmount: 0,
    paymentMethod: 'CASH',
    notes: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ExpenseFormData, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (expense) {
      setFormData({
        date: expense.date.split('T')[0],
        category: expense.category,
        description: expense.description,
        supplier: expense.supplier || '',
        quantity: expense.quantity,
        totalAmount: expense.totalAmount,
        paymentMethod: expense.paymentMethod,
        notes: expense.notes || '',
      });
    } else {
      setFormData({
        date: new Date().toISOString().split('T')[0],
        category: 'OILS_CONSUMABLES',
        description: '',
        supplier: '',
        quantity: 1,
        totalAmount: 0,
        paymentMethod: 'CASH',
        notes: '',
      });
    }
    setErrors({});
  }, [expense, isOpen]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof ExpenseFormData, string>> = {};

    if (!formData.date) {
      newErrors.date = 'Date is required';
    }
    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }
    if (formData.quantity <= 0) {
      newErrors.quantity = 'Quantity must be greater than 0';
    }
    if (formData.totalAmount < 0) {
      newErrors.totalAmount = 'Total amount must be non-negative';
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

  const handleChange = (field: keyof ExpenseFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} size="lg" title={expense ? 'Edit Expense' : 'Add Expense'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Date *</label>
            <Input
              type="date"
              value={formData.date}
              onChange={(e) => handleChange('date', e.target.value)}
              error={errors.date}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Category *</label>
            <select
              value={formData.category}
              onChange={(e) => handleChange('category', e.target.value)}
              className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {EXPENSE_CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Description *</label>
          <Input
            value={formData.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="e.g., Lavender Massage Oil 100ml x 10"
            error={errors.description}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Supplier / Vendor</label>
            <Input
              value={formData.supplier}
              onChange={(e) => handleChange('supplier', e.target.value)}
              placeholder="Optional supplier name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Quantity *</label>
            <Input
              type="number"
              value={formData.quantity}
              onChange={(e) => handleChange('quantity', parseFloat(e.target.value) || 0)}
              min="0.01"
              step="0.01"
              error={errors.quantity}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Total Amount (₱) *</label>
            <Input
              type="number"
              value={formData.totalAmount / 100}
              onChange={(e) => handleChange('totalAmount', Math.round(parseFloat(e.target.value) * 100) || 0)}
              min="0"
              step="0.01"
              placeholder="0.00"
              error={errors.totalAmount}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Payment Method *</label>
            <select
              value={formData.paymentMethod}
              onChange={(e) => handleChange('paymentMethod', e.target.value)}
              className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {PAYMENT_METHODS.map(method => (
                <option key={method.value} value={method.value}>{method.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
          <Input
            value={formData.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="Optional notes"
            className="min-h-[80px]"
          />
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
              expense ? 'Update Expense' : 'Create Expense'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}