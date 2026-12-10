import { useEffect, useState } from 'react';
import { Edit2, Plus, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../lib/api';
import type { Service, ServiceVariant } from '../calendar/types';

interface ServiceVariantsModalProps {
  isOpen: boolean;
  service: Service | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

interface VariantFormState {
  name: string;
  durationMin: string;
  price: string;
  isDefault: boolean;
  sortOrder: string;
}

function toFormState(variant: ServiceVariant | null, service: Service): VariantFormState {
  return {
    name: variant?.name || '',
    durationMin: String(variant?.durationMin ?? service.durationMin),
    price: ((variant?.price ?? service.basePrice) / 100).toFixed(2),
    isDefault: variant?.isDefault ?? false,
    sortOrder: String(variant?.sortOrder ?? service.variants.length),
  };
}

export function ServiceVariantsModal({ isOpen, service, onClose, onSaved }: ServiceVariantsModalProps) {
  const [variants, setVariants] = useState<ServiceVariant[]>([]);
  const [editingVariant, setEditingVariant] = useState<ServiceVariant | null>(null);
  const [form, setForm] = useState<VariantFormState | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && service) {
      setVariants(service.variants || []);
      setEditingVariant(null);
      setForm(null);
      setError('');
    }
  }, [isOpen, service]);

  const startAdd = () => {
    if (!service) return;
    setEditingVariant(null);
    setForm(toFormState(null, service));
    setError('');
  };

  const startEdit = (variant: ServiceVariant) => {
    if (!service) return;
    setEditingVariant(variant);
    setForm(toFormState(variant, service));
    setError('');
  };

  const saveVariant = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!service || !form) return;

    const durationMin = Number(form.durationMin);
    const pricePesos = Number(form.price);
    const sortOrder = Number(form.sortOrder);
    if (!form.name.trim()) {
      setError('Variant name is required.');
      return;
    }
    if (!Number.isInteger(durationMin) || durationMin < 1 || durationMin > 480) {
      setError('Duration must be between 1 and 480 minutes.');
      return;
    }
    if (!Number.isFinite(pricePesos) || pricePesos < 0 || !Number.isSafeInteger(Math.round(pricePesos * 100))) {
      setError('Enter a valid non-negative price.');
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setError('Sort order must be a non-negative whole number.');
      return;
    }

    setSaving(true);
    setError('');
    const data = {
      name: form.name.trim(),
      durationMin,
      price: Math.round(pricePesos * 100),
      isDefault: form.isDefault,
      sortOrder,
    };
    try {
      const response = editingVariant
        ? await api.patch<ServiceVariant>(`/services/variants/${editingVariant.id}`, data)
        : await api.post<ServiceVariant>(`/services/${service.id}/variants`, data);
      const savedVariant = response.data;
      setVariants((current) => editingVariant
        ? current.map((variant) => variant.id === savedVariant.id ? savedVariant : variant)
        : [...current, savedVariant]);
      setForm(null);
      setEditingVariant(null);
      await onSaved();
      toast.success(editingVariant ? 'Service variant updated.' : 'Service variant added.');
    } catch (saveError) {
      console.error('Failed to save service variant:', saveError);
      setError('Unable to save this variant. Check the values and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !service) return null;

  return (
    <Modal isOpen onClose={onClose} size="lg" title={`Variants · ${service.name}`}>
      <div className="space-y-4">
        <p className="text-sm text-neutral-500">
          Variants appear as selectable price and duration options in the POS and appointment form.
        </p>

        {variants.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-300 py-6 text-center text-sm text-neutral-500">
            No variants yet. The base price and duration will be used.
          </div>
        ) : (
          <div className="space-y-2">
            {variants.map((variant) => (
              <div key={variant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 p-3">
                <div>
                  <p className="font-medium text-neutral-900">
                    {variant.name}{variant.isDefault && <span className="ml-2 text-xs text-primary-700">Default</span>}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {variant.durationMin} min · ₱{(variant.price / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(variant)}>
                  <Edit2 className="h-4 w-4" />
                  Edit
                </Button>
              </div>
            ))}
          </div>
        )}

        {form ? (
          <form onSubmit={saveVariant} className="space-y-3 rounded-lg border border-primary-200 bg-primary-50/40 p-4">
            <h3 className="font-medium text-neutral-900">{editingVariant ? 'Edit variant' : 'New variant'}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Variant name *"
                value={form.name}
                onChange={(event) => setForm((current) => current && ({ ...current, name: event.target.value }))}
                maxLength={80}
                required
              />
              <Input
                label="Duration (minutes) *"
                type="number"
                min="1"
                max="480"
                step="1"
                value={form.durationMin}
                onChange={(event) => setForm((current) => current && ({ ...current, durationMin: event.target.value }))}
                required
              />
              <Input
                label="Price (₱) *"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) => setForm((current) => current && ({ ...current, price: event.target.value }))}
                required
              />
              <Input
                label="Display order"
                type="number"
                min="0"
                step="1"
                value={form.sortOrder}
                onChange={(event) => setForm((current) => current && ({ ...current, sortOrder: event.target.value }))}
                required
              />
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm((current) => current && ({ ...current, isDefault: event.target.checked }))}
                className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
              />
              Default variant
            </label>
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setForm(null)} disabled={saving}>Cancel</Button>
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                Save Variant
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" variant="secondary" onClick={startAdd}>
            <Plus className="h-4 w-4" />
            Add variant
          </Button>
        )}

        {!form && (
          <div className="flex justify-end border-t border-neutral-200 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>Done</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
