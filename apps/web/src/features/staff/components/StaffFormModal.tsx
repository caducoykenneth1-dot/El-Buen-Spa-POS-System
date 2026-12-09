import { useState, useEffect } from 'react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { useCreateStaff, useUpdateStaff, useBranches } from '../hooks/useStaff';
import type { Staff, StaffFormData, StaffRole, StaffStatus } from '../types';

interface StaffFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: StaffFormData) => Promise<void>;
  initialData?: Staff;
}

const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: 'THERAPIST', label: 'Therapist' },
  { value: 'RECEPTIONIST', label: 'Receptionist' },
  { value: 'MANAGER', label: 'Manager' },
];

const STATUS_OPTIONS: { value: StaffStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'ON_LEAVE', label: 'On Leave' },
];

export function StaffFormModal({ isOpen, onClose, onSubmit, initialData }: StaffFormModalProps) {
  const { data: branches = [], isLoading: branchesLoading } = useBranches();
  const isEditing = !!initialData;

  const [formData, setFormData] = useState<StaffFormData>({
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    role: 'THERAPIST',
    hireDate: new Date().toISOString().split('T')[0],
    status: 'ACTIVE',
    branchId: branches[0]?.id || '',
    userId: '',
    rotationPosition: 0,
    commissionOverride: undefined,
  });

  const [errors, setErrors] = useState<Partial<Record<keyof StaffFormData, string>>>({});
  const [localLoading, setLocalLoading] = useState(false);

  const createMutation = useCreateStaff();
  const updateMutation = useUpdateStaff();
  const isPending = isEditing ? updateMutation.isPending : createMutation.isPending;

  // Reset form when modal opens/closes or initialData changes
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({
          employeeCode: initialData.employeeCode,
          fullName: initialData.fullName,
          email: initialData.email || '',
          phone: initialData.phone || '',
          role: initialData.role,
          hireDate: initialData.hireDate.split('T')[0],
          status: initialData.status,
          branchId: initialData.branchId,
          userId: initialData.userId || '',
          rotationPosition: initialData.rotationPosition,
          commissionOverride: initialData.commissionOverride,
        });
      } else {
        // Generate employee code for new staff
        const code = `EMP-${Date.now().toString(36).toUpperCase()}`;
        setFormData({
          employeeCode: code,
          fullName: '',
          email: '',
          phone: '',
          role: 'THERAPIST',
          hireDate: new Date().toISOString().split('T')[0],
          status: 'ACTIVE',
          branchId: branches[0]?.id || '',
          userId: '',
          rotationPosition: 0,
          commissionOverride: undefined,
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData, branches]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof StaffFormData, string>> = {};

    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.phone.trim()) newErrors.phone = 'Phone is required';
    if (!formData.branchId) newErrors.branchId = 'Branch is required';
    if (!formData.hireDate) newErrors.hireDate = 'Hire date is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    if (isPending || localLoading) return;

    setLocalLoading(true);

    try {
      const submitData = { ...formData };
      // Remove empty strings for optional fields
      if (!submitData.userId) delete submitData.userId;
      if (submitData.commissionOverride === undefined || submitData.commissionOverride === null) delete submitData.commissionOverride;

      if (isEditing) {
        await updateMutation.mutateAsync({ id: initialData!.id, data: submitData });
      } else {
        await createMutation.mutateAsync(submitData);
      }

      await onSubmit(submitData);
    } catch (err: any) {
      console.error('Failed to save staff:', err);
      // Set form-level error
      setErrors({ fullName: err.message || 'Failed to save staff' });
    } finally {
      setLocalLoading(false);
    }
  };

  const handleChange = (field: keyof StaffFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user types
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const title = isEditing ? 'Edit Staff' : 'Add New Staff';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            label="Employee Code"
            value={formData.employeeCode}
            onChange={(e) => handleChange('employeeCode', e.target.value)}
            error={errors.employeeCode}
            disabled={isEditing} // Code shouldn't change after creation
            placeholder="Auto-generated if empty"
          />
          <Input
            label="Full Name *"
            value={formData.fullName}
            onChange={(e) => handleChange('fullName', e.target.value)}
            error={errors.fullName}
            placeholder="Juan Dela Cruz"
          />
          <Input
            label="Email *"
            type="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            error={errors.email}
            placeholder="juan@spa.com"
          />
          <Input
            label="Phone *"
            type="tel"
            value={formData.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            error={errors.phone}
            placeholder="+63 912 345 6789"
          />
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-neutral-700 mb-1">Role *</label>
            <select
              value={formData.role}
              onChange={(e) => handleChange('role', e.target.value as StaffRole)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isEditing}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <Input
            label="Hire Date *"
            type="date"
            value={formData.hireDate}
            onChange={(e) => handleChange('hireDate', e.target.value)}
            error={errors.hireDate}
          />
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Branch *</label>
            <select
              value={formData.branchId}
              onChange={(e) => handleChange('branchId', e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={branchesLoading}
            >
              {branchesLoading ? (
                <option value="">Loading branches...</option>
              ) : (
                branches.map((branch: any) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))
              )}
            </select>
            {errors.branchId && <p className="mt-1 text-sm text-red-600">{errors.branchId}</p>}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3 pt-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Status *</label>
            <select
              value={formData.status}
              onChange={(e) => handleChange('status', e.target.value as StaffStatus)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Rotation Position</label>
            <input
              type="number"
              min="0"
              value={formData.rotationPosition}
              onChange={(e) => handleChange('rotationPosition', parseInt(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-neutral-500 mt-1">Lower number = higher priority in queue</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Commission Override (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={formData.commissionOverride ?? ''}
              onChange={(e) => handleChange('commissionOverride', e.target.value ? parseFloat(e.target.value) / 100 : undefined)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., 25 for 25%"
            />
            <p className="text-xs text-neutral-500 mt-1">Leave empty for global default</p>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
          <Button type="button" variant="secondary" onClick={onClose} disabled={localLoading || isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={localLoading || isPending}>
            {isEditing ? 'Save Changes' : 'Create Staff'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}