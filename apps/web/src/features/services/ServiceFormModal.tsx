import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import type { Service } from '../calendar/types';

export interface ServiceFormPayload {
  code: string;
  name: string;
  category: string;
  description?: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
  requiresRoom: boolean;
  bufferMin: number;
  isActive: boolean;
}

interface ServiceFormModalProps {
  isOpen: boolean;
  service: Service | null;
  onClose: () => void;
  onSubmit: (data: ServiceFormPayload) => Promise<void>;
}

interface ServiceFormState {
  code: string;
  name: string;
  category: string;
  description: string;
  durationMin: string;
  basePrice: string;
  taxPercent: string;
  requiresRoom: boolean;
  bufferMin: string;
  isActive: boolean;
}

function toFormState(service: Service | null): ServiceFormState {
  return {
    code: service?.code || '',
    name: service?.name || '',
    category: service?.category || 'Massage',
    description: service?.description || '',
    durationMin: String(service?.durationMin ?? 60),
    basePrice: ((service?.basePrice ?? 0) / 100).toFixed(2),
    taxPercent: String(Math.round(Number(service?.taxRate ?? 0.12) * 100)),
    requiresRoom: service?.requiresRoom ?? true,
    bufferMin: String(service?.bufferMin ?? 0),
    isActive: service?.isActive ?? true,
  };
}

export function ServiceFormModal({ isOpen, service, onClose, onSubmit }: ServiceFormModalProps) {
  const [form, setForm] = useState<ServiceFormState>(() => toFormState(service));
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(toFormState(service));
      setError('');
    }
  }, [isOpen, service]);

  const update = <K extends keyof ServiceFormState>(key: K, value: ServiceFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    const durationMin = Number(form.durationMin);
    const pricePesos = Number(form.basePrice);
    const taxPercent = Number(form.taxPercent);
    const bufferMin = Number(form.bufferMin);
    if (!form.code.trim() || !form.name.trim() || !form.category.trim()) {
      setError('Code, service name, and category are required.');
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
    if (!Number.isInteger(taxPercent) || taxPercent < 0 || taxPercent > 100) {
      setError('Tax must be a whole percentage from 0 to 100.');
      return;
    }
    if (!Number.isInteger(bufferMin) || bufferMin < 0 || bufferMin > 480) {
      setError('Buffer time must be between 0 and 480 minutes.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim() || undefined,
        durationMin,
        basePrice: Math.round(pricePesos * 100),
        taxRate: taxPercent / 100,
        requiresRoom: form.requiresRoom,
        bufferMin,
        isActive: form.isActive,
      });
    } catch (submitError) {
      console.error('Failed to save service:', submitError);
      setError('Unable to save the service. Check the fields and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} size="lg" title={service ? 'Edit Service' : 'Add Service'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Service code *"
            value={form.code}
            onChange={(event) => update('code', event.target.value)}
            placeholder="e.g. MASSAGE-60"
            maxLength={40}
            required
          />
          <Input
            label="Service name *"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="e.g. Swedish Massage"
            maxLength={120}
            required
          />
          <Input
            label="Category *"
            value={form.category}
            onChange={(event) => update('category', event.target.value)}
            placeholder="Massage, Facial, Add-on..."
            maxLength={60}
            required
          />
          <Input
            label="Duration (minutes) *"
            type="number"
            min="1"
            max="480"
            step="1"
            value={form.durationMin}
            onChange={(event) => update('durationMin', event.target.value)}
            required
          />
          <Input
            label="Base price (₱) *"
            type="number"
            min="0"
            step="0.01"
            value={form.basePrice}
            onChange={(event) => update('basePrice', event.target.value)}
            required
          />
          <Input
            label="Tax (%)"
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.taxPercent}
            onChange={(event) => update('taxPercent', event.target.value)}
            required
          />
          <Input
            label="Room buffer (minutes)"
            type="number"
            min="0"
            max="480"
            step="1"
            value={form.bufferMin}
            onChange={(event) => update('bufferMin', event.target.value)}
            required
          />
        </div>

        <Input
          label="Description"
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
          placeholder="Optional service details"
          maxLength={1000}
        />

        <div className="flex flex-wrap gap-6 rounded-lg border border-neutral-200 p-3">
          <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={form.requiresRoom}
              onChange={(event) => update('requiresRoom', event.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            Requires a room
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => update('isActive', event.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            Active and available in POS
          </label>
        </div>
        <p className="text-xs text-neutral-500">
          Use the <strong>Add-on</strong> category for catalog extras. Tips are entered during checkout.
        </p>

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>
            {service ? 'Save Service' : 'Create Service'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
