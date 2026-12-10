import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { User, Mail, Phone, Calendar, MapPin, CheckCircle } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Card, CardContent } from '../../../components/ui/Card';
import type { ClientFormData, Gender } from '../types';
import { clsx } from 'clsx';

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ClientFormData) => Promise<void>;
  initialData?: Partial<ClientFormData> & { code?: string };
  isEditing?: boolean;
  isLoading?: boolean;
}

const GENDERS: Gender[] = ['Male', 'Female', 'Other', 'Prefer not to say'];
const SOURCES = ['Walk-in', 'Referral', 'Website', 'Social Media', 'Google Search', 'Other'];

export function ClientFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isEditing = false,
  isLoading = false,
}: ClientFormModalProps) {
  const [errors, setErrors] = useState<Partial<Record<keyof ClientFormData, string>>>({});

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { isSubmitting },
  } = useForm<ClientFormData>({
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      birthDate: '',
      gender: 'Prefer not to say',
      address: '',
      notes: '',
      marketingOptIn: false,
      source: 'Walk-in',
      ...initialData,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      birthDate: '',
      gender: 'Prefer not to say',
      address: '',
      notes: '',
      marketingOptIn: false,
      source: 'Walk-in',
      ...initialData,
    });
    setErrors({});
  }, [isOpen, initialData, reset]);

  // Auto-generate full name for display
  const firstName = watch('firstName');
  const lastName = watch('lastName');
  const fullName = `${firstName} ${lastName}`.trim();

  // Validate form
  const validate = (data: ClientFormData): boolean => {
    const newErrors: Partial<Record<keyof ClientFormData, string>> = {};

    if (!data.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!data.lastName.trim()) newErrors.lastName = 'Last name is required';

    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (data.phone && !/^[\+]?[\d\s\-\(\)]{10,}$/.test(data.phone)) {
      newErrors.phone = 'Invalid phone number';
    }

    if (data.birthDate) {
      const birthDate = new Date(data.birthDate);
      const today = new Date();
      if (birthDate > today) newErrors.birthDate = 'Birth date cannot be in the future';
      if (birthDate.getFullYear() < 1900) newErrors.birthDate = 'Invalid birth date';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFormSubmit = async (data: ClientFormData) => {
    if (validate(data)) {
      await onSubmit(data);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Client' : 'Add New Client'}
      size="lg"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
        {/* Preview Header */}
        <Card className="bg-primary-50 border-primary-200">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary-100 rounded-xl">
                <User className="h-6 w-6 text-primary-600" />
              </div>
              <div>
                <p className="text-sm text-neutral-500">Client Code</p>
                <p className="font-mono text-lg font-semibold text-primary-900">
                  {isEditing ? initialData?.code || 'CLI-XXXX' : 'CLI-XXXX (auto-generated)'}
                </p>
              </div>
              {fullName && (
                <div className="ml-auto">
                  <p className="text-sm text-neutral-500">Name</p>
                  <p className="text-lg font-semibold text-neutral-900">{fullName}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {/* First Name */}
          <div>
            <Input
              {...register('firstName')}
              label="First Name *"
              placeholder="Juan"
              error={errors.firstName}
              disabled={isLoading || isSubmitting}
            />
          </div>

          {/* Last Name */}
          <div>
            <Input
              {...register('lastName')}
              label="Last Name *"
              placeholder="Dela Cruz"
              error={errors.lastName}
              disabled={isLoading || isSubmitting}
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                {...register('email')}
                type="email"
                className={clsx(
                  'w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                  errors.email
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-neutral-300 focus:border-primary-500'
                )}
                placeholder="juan@email.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                disabled={isLoading || isSubmitting}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600" role="alert">{errors.email}</p>
              )}
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Phone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                {...register('phone')}
                type="tel"
                className={clsx(
                  'w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                  errors.phone
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-neutral-300 focus:border-primary-500'
                )}
                placeholder="+63 9XX XXX XXXX"
                aria-invalid={errors.phone ? 'true' : 'false'}
                disabled={isLoading || isSubmitting}
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-red-600" role="alert">{errors.phone}</p>
              )}
            </div>
          </div>

          {/* Birth Date */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Birth Date</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                {...register('birthDate')}
                type="date"
                className={clsx(
                  'w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                  errors.birthDate
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-neutral-300 focus:border-primary-500'
                )}
                aria-invalid={errors.birthDate ? 'true' : 'false'}
                disabled={isLoading || isSubmitting}
                max={new Date().toISOString().split('T')[0]}
              />
              {errors.birthDate && (
                <p className="mt-1 text-sm text-red-600" role="alert">{errors.birthDate}</p>
              )}
            </div>
          </div>

          {/* Gender */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Gender</label>
            <select
              {...register('gender')}
              className={clsx(
                'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                errors.gender ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : 'border-neutral-300'
              )}
              disabled={isLoading || isSubmitting}
            >
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {gender}
                </option>
              ))}
            </select>
            {errors.gender && <p className="mt-1 text-sm text-red-600">{errors.gender}</p>}
          </div>

          {/* Source */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Source</label>
            <select
              {...register('source')}
              className={clsx(
                'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                'border-neutral-300'
              )}
              disabled={isLoading || isSubmitting}
            >
              {SOURCES.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </div>

          {/* Address */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-neutral-700 mb-1">Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
              <textarea
                {...register('address')}
                rows={2}
                className={clsx(
                  'w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors resize-none',
                  'border-neutral-300'
                )}
                placeholder="123 Main St, City, Province"
                disabled={isLoading || isSubmitting}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
            <textarea
              {...register('notes')}
              rows={3}
              className={clsx(
                'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors resize-none',
                'border-neutral-300'
              )}
              placeholder="Any additional notes about the client..."
              disabled={isLoading || isSubmitting}
            />
          </div>

          {/* Marketing Opt-in */}
          <div className="md:col-span-2">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                {...register('marketingOptIn')}
                type="checkbox"
                className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                disabled={isLoading || isSubmitting}
              />
              <span className="text-sm text-neutral-700">
                Subscribe to marketing communications (SMS, email)
              </span>
              <CheckCircle className="h-4 w-4 text-green-500 ml-auto hidden peer-checked:block" />
            </label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isLoading || isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" loading={isLoading || isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Client'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
