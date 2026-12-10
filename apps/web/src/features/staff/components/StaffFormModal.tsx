import { useState, useEffect } from 'react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { useCreateStaff, useUpdateStaff } from '../hooks/useStaff';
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
];

export function StaffFormModal({ isOpen, onClose, onSubmit, initialData }: StaffFormModalProps) {
  const isEditing = !!initialData;

  const [formData, setFormData] = useState<StaffFormData>({
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    role: 'THERAPIST',
    hireDate: new Date().toISOString().split('T')[0],
    status: 'ACTIVE',
    userId: '',
    rotationPosition: 0,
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
          hireDate: initialData.hireDate?.split('T')[0] || '',
          status: initialData.status,
          userId: initialData.userId || '',
          rotationPosition: initialData.rotationPosition,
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
          userId: '',
          rotationPosition: 0,
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData]);

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof StaffFormData, string>> = {};

    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';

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
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            error={errors.email}
            placeholder="juan@spa.com"
          />
          <Input
            label="Phone"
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
            label="Hire Date"
            type="date"
            value={formData.hireDate}
            onChange={(e) => handleChange('hireDate', e.target.value)}
            error={errors.hireDate}
          />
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
