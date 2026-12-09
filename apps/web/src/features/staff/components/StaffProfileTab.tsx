import { useState } from 'react';
import { User, Mail, Phone, Calendar, Building2, Settings, DollarSign } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { useUpdateStaff, useBranches } from '../hooks/useStaff';
import type { Staff, StaffFormData, StaffRole, StaffStatus } from '../types';

interface StaffProfileTabProps {
  staff: Staff;
  onStaffUpdate: () => void;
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

export function StaffProfileTab({ staff, onStaffUpdate }: StaffProfileTabProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Partial<StaffFormData>>({});
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  const { data: branches = [] } = useBranches();
  const updateMutation = useUpdateStaff();

  const handleEditClick = () => {
    setFormData({
      fullName: staff.fullName,
      email: staff.email || '',
      phone: staff.phone || '',
      role: staff.role,
      hireDate: staff.hireDate.split('T')[0],
      status: staff.status,
      branchId: staff.branchId,
      userId: staff.userId || '',
      rotationPosition: staff.rotationPosition,
      commissionOverride: staff.commissionOverride,
    });
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({});
    setErrors({});
  };

  const validate = (): boolean => {
    const newErrors: Partial<Record<string, string>> = {};

    if (!formData.fullName?.trim()) newErrors.fullName = 'Full name is required';
    if (!formData.email?.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.phone?.trim()) newErrors.phone = 'Phone is required';
    if (!formData.branchId) newErrors.branchId = 'Branch is required';
    if (!formData.hireDate) newErrors.hireDate = 'Hire date is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    try {
      const submitData = { ...formData };
      if (!submitData.userId) delete submitData.userId;
      if (submitData.commissionOverride === undefined || submitData.commissionOverride === null) delete submitData.commissionOverride;

      await updateMutation.mutateAsync({ id: staff.id, data: submitData });
      onStaffUpdate();
      setIsEditing(false);
      setFormData({});
      setErrors({});
    } catch (err: any) {
      console.error('Failed to update staff:', err);
      setErrors({ fullName: err.message || 'Failed to update staff' });
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const getRoleBadgeVariant = (role: StaffRole) => {
    switch (role) {
      case 'THERAPIST': return 'blue';
      case 'RECEPTIONIST': return 'green';
      case 'MANAGER': return 'purple';
      default: return 'neutral';
    }
  };

  const getStatusBadgeVariant = (status: StaffStatus) => {
    switch (status) {
      case 'ACTIVE': return 'success';
      case 'INACTIVE': return 'danger';
      case 'ON_LEAVE': return 'warning';
      default: return 'neutral';
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <Card>
        <CardContent className="px-6 py-6">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-primary-100 flex items-center justify-center">
                <User className="h-10 w-10 text-primary-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-neutral-900">{staff.fullName}</h2>
                <p className="text-neutral-500 font-mono">{staff.employeeCode}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={getRoleBadgeVariant(staff.role)} className="text-sm">{staff.role}</Badge>
              <Badge variant={getStatusBadgeVariant(staff.status)} className="text-sm">{staff.status}</Badge>
              <span className="px-3 py-1 rounded-full text-sm font-medium bg-primary-100 text-primary-700">
                Rotation: #{staff.rotationPosition}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Details */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEditing ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Full Name *"
                  value={formData.fullName || ''}
                  onChange={(e) => handleChange('fullName', e.target.value)}
                  error={errors.fullName}
                />
                <Input
                  label="Email *"
                  type="email"
                  value={formData.email || ''}
                  onChange={(e) => handleChange('email', e.target.value)}
                  error={errors.email}
                />
                <Input
                  label="Phone *"
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  error={errors.phone}
                />
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Role *</label>
                  <select
                    value={formData.role || ''}
                    onChange={(e) => handleChange('role', e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    disabled // Role typically shouldn't change after creation
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Hire Date *"
                  type="date"
                  value={formData.hireDate || ''}
                  onChange={(e) => handleChange('hireDate', e.target.value)}
                  error={errors.hireDate}
                />
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Branch *</label>
                  <select
                    value={formData.branchId || ''}
                    onChange={(e) => handleChange('branchId', e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    {branches.map((branch: any) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                  {errors.branchId && <p className="mt-1 text-sm text-red-600">{errors.branchId}</p>}
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Status *</label>
                    <select
                      value={formData.status || ''}
                      onChange={(e) => handleChange('status', e.target.value)}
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
                      value={formData.rotationPosition ?? ''}
                      onChange={(e) => handleChange('rotationPosition', parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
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
                <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
                  <Button type="button" variant="secondary" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={updateMutation.isPending}>
                    Save Changes
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <div className="grid gap-4">
                  <div>
                    <p className="text-sm text-neutral-500">Full Name</p>
                    <p className="font-medium text-neutral-900">{staff.fullName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Email</p>
                    <p className="font-medium text-neutral-900 flex items-center gap-2">
                      <Mail className="h-4 w-4 text-neutral-400" />
                      {staff.email || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Phone</p>
                    <p className="font-medium text-neutral-900 flex items-center gap-2">
                      <Phone className="h-4 w-4 text-neutral-400" />
                      {staff.phone || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Role</p>
                    <p className="font-medium text-neutral-900">{staff.role}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Hire Date</p>
                    <p className="font-medium text-neutral-900 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-neutral-400" />
                      {new Date(staff.hireDate).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Branch</p>
                    <p className="font-medium text-neutral-900 flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-neutral-400" />
                      {branches.find((b: any) => b.id === staff.branchId)?.name || staff.branchId}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Rotation Position</p>
                    <p className="font-medium text-neutral-900">#{staff.rotationPosition}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Commission Rate</p>
                    <p className="font-medium text-neutral-900 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-neutral-400" />
                      {staff.commissionOverride
                        ? `${(staff.commissionOverride * 100).toFixed(1)}% (override)`
                        : 'Global default (20%)'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Status</p>
                    <p className="font-medium text-neutral-900">
                      <Badge variant={getStatusBadgeVariant(staff.status)}>{staff.status}</Badge>
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-neutral-200">
                  <Button variant="secondary" onClick={handleEditClick}>
                    <Settings className="h-4 w-4 mr-1" />
                    Edit Profile
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* System Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              System Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="grid gap-4">
              <div>
                <dt className="text-sm text-neutral-500">Staff ID</dt>
                <dd className="font-mono text-sm text-neutral-900 break-all">{staff.id}</dd>
              </div>
              <div>
                <dt className="text-sm text-neutral-500">User Account</dt>
                <dd className="font-medium text-neutral-900">{staff.user?.email || 'Not linked'}</dd>
              </div>
              <div>
                <dt className="text-sm text-neutral-500">Created</dt>
                <dd className="font-medium text-neutral-900">{new Date(staff.createdAt).toLocaleDateString('en-PH')}</dd>
              </div>
              <div>
                <dt className="text-sm text-neutral-500">Last Updated</dt>
                <dd className="font-medium text-neutral-900">{new Date(staff.updatedAt).toLocaleDateString('en-PH')}</dd>
              </div>
              {staff._count && (
                <>
                  <div>
                    <dt className="text-sm text-neutral-500">Total Appointments</dt>
                    <dd className="font-medium text-neutral-900">{staff._count.appointments}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-neutral-500">Attendance Records</dt>
                    <dd className="font-medium text-neutral-900">{staff._count.attendance}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-neutral-500">Commission Entries</dt>
                    <dd className="font-medium text-neutral-900">{staff._count.commissionEntries}</dd>
                  </div>
                </>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}