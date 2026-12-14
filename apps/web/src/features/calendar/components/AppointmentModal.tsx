import { useState, useEffect, useCallback, useMemo } from 'react';
import { format } from 'date-fns';
import { Plus, Minus, UserPlus, Calendar, Tag, User } from 'lucide-react';
import { clsx } from 'clsx';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import type { Client, Service, Staff, Room, Appointment, CreateAppointmentData, UpdateAppointmentData } from '../types';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit' | 'view';
  appointment: Appointment | null;
  clients: Client[];
  services: Service[];
  staff: Staff[];
  rooms: Room[];
  defaultDate: Date;
  defaultStaffId?: string | null;
  defaultRoomId?: string | null;
  onSubmit: (data: CreateAppointmentData | UpdateAppointmentData, appointmentId?: string) => Promise<void>;
  onCreateClient: (data: { firstName: string; lastName: string; phone?: string; email?: string }) => Promise<Client>;
  isSubmitting: boolean;
  isOnline: boolean;
}

// Validation schema
const serviceSchema = z.object({
  serviceId: z.string().min(1, 'Service is required'),
  variantId: z.string().optional(),
  staffId: z.string().optional(),
});

const appointmentSchema = z.object({
  clientId: z.string().min(1, 'Client is required'),
  clientName: z.string().optional(), // For walk-in quick create
  clientPhone: z.string().optional(),
  clientEmail: z.string().email().optional().or(z.literal('')),
  services: z.array(serviceSchema).min(1, 'At least one service is required'),
  staffId: z.string().optional(),
  roomId: z.string().optional(),
  date: z.string().min(1, 'Date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  duration: z.number().min(15).max(480).optional(),
  notes: z.string().optional(),
  source: z.enum(['walk-in', 'reservation', 'manual', 'online']),
  isWalkIn: z.boolean().default(false),
});

type AppointmentFormInput = z.input<typeof appointmentSchema>;
type AppointmentFormData = z.output<typeof appointmentSchema>;

export function AppointmentModal({
  isOpen,
  onClose,
  mode,
  appointment,
  clients,
  services,
  staff,
  rooms,
  defaultDate,
  defaultStaffId,
  defaultRoomId,
  onSubmit,
  onCreateClient,
  isSubmitting,
  isOnline,
}: AppointmentModalProps) {
  const [showClientCreate, setShowClientCreate] = useState(false);
  const [newClientFirstName, setNewClientFirstName] = useState('');
  const [newClientLastName, setNewClientLastName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [createdClient, setCreatedClient] = useState<Client | null>(null);
  const [clientCreateError, setClientCreateError] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Compute default values
  const defaultValues = useMemo((): AppointmentFormData => {
    const baseDate = appointment ? new Date(appointment.startTime) : new Date(defaultDate);
    if (!appointment && baseDate.getHours() === 0 && baseDate.getMinutes() === 0) {
      baseDate.setHours(9, 0, 0, 0);
    }
    const dateStr = format(baseDate, 'yyyy-MM-dd');
    const timeStr = format(baseDate, 'HH:mm');

    const totalDuration = appointment?.totalDuration || services[0]?.durationMin || 60;
    const isWalkIn = appointment?.isWalkIn || false;

    return {
      clientId: appointment?.clientId || '',
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      services: appointment?.services.map(s => ({
        serviceId: s.serviceId,
        variantId: s.variantId,
        staffId: s.staff?.id,
      })) || [{ serviceId: services[0]?.id || '', variantId: '', staffId: '' }],
      staffId: appointment
        ? appointment.staff[0]?.staffId || ''
        : defaultStaffId !== undefined
          ? defaultStaffId || ''
          : staff[0]?.id || '',
      roomId: appointment
        ? appointment.roomId ?? ''
        : defaultRoomId !== undefined
          ? defaultRoomId || ''
          : rooms[0]?.id || '',
      date: dateStr,
      startTime: timeStr,
      duration: totalDuration,
      notes: appointment?.notes || '',
      source: appointment?.source || (isWalkIn ? 'walk-in' : 'reservation'),
      isWalkIn,
    };
  }, [appointment, defaultDate, defaultStaffId, defaultRoomId, services, staff, rooms]);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AppointmentFormInput, unknown, AppointmentFormData>({
    resolver: zodResolver(appointmentSchema),
    defaultValues,
    mode: 'onChange',
  });

  const { fields: serviceFields, append: appendService, remove: removeService } = useFieldArray({
    control,
    name: 'services',
  });

  const watchedServices = watch('services');
  const watchedSource = watch('source');
  const watchedClientId = watch('clientId');
  const watchedDate = watch('date');
  const watchedStartTime = watch('startTime');

  const earliestStartTime = new Date();
  earliestStartTime.setSeconds(0, 0);
  earliestStartTime.setMinutes(earliestStartTime.getMinutes() + 1);
  const earliestDate = format(earliestStartTime, 'yyyy-MM-dd');
  const originalStartTime = appointment ? new Date(appointment.startTime) : null;
  const isOriginalStartTime = Boolean(
    mode === 'edit'
    && originalStartTime
    && watchedDate
    && watchedStartTime
    && new Date(`${watchedDate}T${watchedStartTime}:00`).getTime() === originalStartTime.getTime(),
  );
  const selectedStartTime = watchedDate && watchedStartTime
    ? new Date(`${watchedDate}T${watchedStartTime}:00`)
    : null;
  const isPastStartTime = Boolean(
    mode !== 'view'
    && selectedStartTime
    && !Number.isNaN(selectedStartTime.getTime())
    && selectedStartTime.getTime() <= Date.now()
    && !isOriginalStartTime,
  );
  const minDate = mode === 'edit' && originalStartTime && originalStartTime < earliestStartTime
    ? format(originalStartTime, 'yyyy-MM-dd')
    : earliestDate;
  const minTime = watchedDate === earliestDate && !isOriginalStartTime
    ? format(earliestStartTime, 'HH:mm')
    : undefined;

  useEffect(() => {
    if (isOpen) reset(defaultValues);
    setCreatedClient(null);
    setShowClientCreate(false);
    setClientCreateError('');
  }, [isOpen, appointment, defaultValues, reset]);

  // Calculate total duration and price
  const { totalDuration, totalPrice } = useMemo(() => {
    let duration = 0;
    let price = 0;
    watchedServices.forEach((svc) => {
      const service = services.find(s => s.id === svc.serviceId);
      if (service) {
        if (svc.variantId) {
          const variant = service.variants.find(v => v.id === svc.variantId);
          if (variant) {
            duration += variant.durationMin;
            price += variant.price;
          } else {
            duration += service.durationMin;
            price += service.basePrice;
          }
        } else {
          duration += service.durationMin;
          price += service.basePrice;
        }
      }
    });
    return { totalDuration: duration, totalPrice: price };
  }, [watchedServices, services]);

  // Update duration when services change
  useEffect(() => {
    setValue('duration', totalDuration, { shouldValidate: true });
  }, [totalDuration, setValue]);

  // Handle client selection
  const modalClients = createdClient
    ? [...clients.filter((client) => client.id !== createdClient.id), createdClient]
    : clients;
  const selectedClient = modalClients.find(c => c.id === watchedClientId);

  const handleClientCreate = useCallback(async () => {
    if (!newClientFirstName.trim() || !newClientLastName.trim()) return;
    setClientCreateError('');
    try {
      const client = await onCreateClient({
        firstName: newClientFirstName.trim(),
        lastName: newClientLastName.trim(),
        phone: newClientPhone.trim() || undefined,
        email: newClientEmail.trim() || undefined,
      });
      setCreatedClient(client);
      setValue('clientId', client.id, { shouldValidate: true });
      setShowClientCreate(false);
      setNewClientFirstName('');
      setNewClientLastName('');
      setNewClientPhone('');
      setNewClientEmail('');
    } catch (error) {
      console.error('Failed to create appointment client:', error);
      setClientCreateError('Failed to create client. Please try again.');
    }
  }, [newClientFirstName, newClientLastName, newClientPhone, newClientEmail, onCreateClient, setValue]);

  const handleSubmitForm = useCallback(async (data: AppointmentFormData) => {
    setSubmitError('');
    try {
      const selectedStartTime = new Date(`${data.date}T${data.startTime}:00`);
      const unchangedExistingStart = mode === 'edit'
        && appointment
        && selectedStartTime.getTime() === new Date(appointment.startTime).getTime();
      if (
        Number.isNaN(selectedStartTime.getTime())
        || (selectedStartTime.getTime() <= Date.now() && !unchangedExistingStart)
      ) {
        setSubmitError('Appointments must be scheduled for a future date and time.');
        return;
      }

      const startTime = selectedStartTime.toISOString();
      if (mode === 'edit' && appointment) {
        const updateData: UpdateAppointmentData = {
          startTime,
          staffIds: data.staffId ? [data.staffId] : undefined,
          roomId: data.roomId || null,
          notes: data.notes,
        };
        await onSubmit(updateData, appointment.id);
        return;
      }

      const submitData = {
        clientId: data.clientId,
        serviceIds: data.services.map(s => s.serviceId),
        variantIds: data.services.map(s => s.variantId || ''),
        staffIds: data.staffId ? [data.staffId] : (data.services.map(s => s.staffId).filter(Boolean) as string[]),
        roomId: data.roomId || undefined,
        startTime,
        notes: data.notes,
        source: data.source,
        isWalkIn: data.isWalkIn,
      };
      await onSubmit(submitData);
    } catch (error) {
      console.error('Failed to save appointment:', error);
      setSubmitError('Unable to save appointment. Please try again.');
    }
  }, [mode, appointment, onSubmit]);

  if (!isOpen) return null;

  const title = mode === 'create' ? 'New Appointment' : mode === 'edit' ? 'Edit Appointment' : 'Appointment Details';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="xl"
    >
      <form onSubmit={handleSubmit(handleSubmitForm)} className="space-y-6">
        {/* Client Section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Client
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {showClientCreate ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="First Name *"
                    value={newClientFirstName}
                    onChange={(e) => setNewClientFirstName(e.target.value)}
                    placeholder="First name"
                    required
                  />
                  <Input
                    label="Last Name *"
                    value={newClientLastName}
                    onChange={(e) => setNewClientLastName(e.target.value)}
                    placeholder="Last name"
                    required
                  />
                </div>
                <Input
                  label="Phone"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                  placeholder="+63 9XX XXX XXXX"
                  type="tel"
                />
                <Input
                  label="Email"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  placeholder="client@email.com"
                  type="email"
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" onClick={() => setShowClientCreate(false)}>Cancel</Button>
                  <Button
                    type="button"
                    onClick={handleClientCreate}
                    disabled={!newClientFirstName.trim() || !newClientLastName.trim() || !isOnline}
                  >
                    <UserPlus className="h-4 w-4 mr-1" />
                    Create Client
                  </Button>
                </div>
                {clientCreateError && <p className="text-sm text-red-600" role="alert">{clientCreateError}</p>}
                {!isOnline && <p className="text-sm text-amber-700">Connect to the internet to create a new client.</p>}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Controller
                    name="clientId"
                    control={control}
                    rules={{ required: 'Client is required' }}
                    render={({ field }) => (
                      <select
                        {...field}
                        className={clsx(
                          'flex-1 px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500',
                          errors.clientId ? 'border-red-300 focus:border-red-500' : 'border-neutral-300'
                        )}
                        disabled={mode !== 'create'}
                      >
                        <option value="">Select existing client...</option>
                        {modalClients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name} ({client.code})
                          </option>
                        ))}
                      </select>
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowClientCreate(true)}
                    className="h-10"
                    disabled={mode !== 'create' || !isOnline}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span className="hidden sm:inline">New Client</span>
                  </Button>
                </div>
                {errors.clientId && (
                  <p className="text-sm text-red-600">{errors.clientId.message}</p>
                )}
                {selectedClient && (
                  <div className="p-3 bg-neutral-50 rounded-lg text-sm">
                    <p className="font-medium text-neutral-900">{selectedClient.name}</p>
                    <p className="text-neutral-500">{selectedClient.phone || 'No phone'} • {selectedClient.email || 'No email'}</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Source Type */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Appointment Type
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex items-center gap-2 cursor-pointer flex-1 p-4 border-2 rounded-xl transition-colors hover:bg-neutral-50">
                <input
                  type="radio"
                  name="source"
                  value="reservation"
                  checked={watchedSource === 'reservation'}
                  disabled={mode !== 'create'}
                  onChange={(e) => {
                    setValue('source', e.target.value as any);
                    setValue('isWalkIn', false);
                  }}
                  className="sr-only"
                />
                <div className={clsx('flex-1 p-2 rounded-lg', watchedSource === 'reservation' ? 'bg-primary-50 border-primary-200' : 'bg-white border-neutral-200')}>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary-600" />
                    <span className="font-medium">Reservation</span>
                  </div>
                  <p className="text-sm text-neutral-500 mt-1 ml-7">Client name + reserved time only</p>
                </div>
              </label>
              <label className="flex items-center gap-2 cursor-pointer flex-1 p-4 border-2 rounded-xl transition-colors hover:bg-neutral-50">
                <input
                  type="radio"
                  name="source"
                  value="walk-in"
                  checked={watchedSource === 'walk-in'}
                  disabled={mode !== 'create'}
                  onChange={(e) => {
                    setValue('source', e.target.value as any);
                    setValue('isWalkIn', true);
                  }}
                  className="sr-only"
                />
                <div className={clsx('flex-1 p-2 rounded-lg', watchedSource === 'walk-in' ? 'bg-green-50 border-green-200' : 'bg-white border-neutral-200')}>
                  <div className="flex items-center gap-2">
                    <User className="h-5 w-5 text-green-600" />
                    <span className="font-medium">Walk-in</span>
                  </div>
                  <p className="text-sm text-neutral-500 mt-1 ml-7">Full service selection</p>
                </div>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Services Section */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Services
            </CardTitle>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => appendService({ serviceId: '', variantId: '', staffId: '' })}
              disabled={mode !== 'create'}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Service
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {serviceFields.map((field, index) => (
              <div key={field.id} className="flex flex-col sm:flex-row gap-3 mb-4 p-4 bg-neutral-50 rounded-lg">
                <Controller
                  name={`services.${index}.serviceId`}
                  control={control}
                  rules={{ required: 'Service is required' }}
                  render={({ field }) => (
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-neutral-700 mb-1">Service *</label>
                      <select
                        {...field}
                        className={clsx(
                          'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500',
                          errors.services?.[index]?.serviceId ? 'border-red-300 focus:border-red-500' : 'border-neutral-300'
                        )}
                        disabled={mode !== 'create'}
                      >
                        <option value="">Select service...</option>
                        {services.map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.name} ({service.durationMin}min, ₱{(service.basePrice / 100).toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                />

                <Controller
                  name={`services.${index}.variantId`}
                  control={control}
                  render={({ field }) => {
                    const service = services.find(s => s.id === watch(`services.${index}.serviceId`));
                    const variants = service?.variants || [];
                    if (variants.length === 0) return <div className="flex-1" />;
                    return (
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-neutral-700 mb-1">Variant</label>
                        <select
                          {...field}
                          className="w-full px-3 py-2 border border-neutral-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                          disabled={mode !== 'create'}
                        >
                          <option value="">Default</option>
                          {variants.map((variant) => (
                            <option key={variant.id} value={variant.id}>
                              {variant.name} ({variant.durationMin}min, ₱{(variant.price / 100).toLocaleString()})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }}
                />

                <Controller
                  name={`services.${index}.staffId`}
                  control={control}
                  render={({ field }) => (
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-neutral-700 mb-1">Staff</label>
                      <select
                        {...field}
                        className="w-full px-3 py-2 border border-neutral-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                        disabled={mode !== 'create'}
                      >
                        <option value="">Auto-assign</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                />

                {serviceFields.length > 1 && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    className="h-10 mt-6"
                    onClick={() => removeService(index)}
                    disabled={mode !== 'create'}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {errors.services && (
              <p className="text-sm text-red-600">At least one service is required</p>
            )}
          </CardContent>
        </Card>

        {/* Date/Time/Staff/Room */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Controller
                name="date"
                control={control}
                rules={{ required: 'Date is required' }}
                render={({ field }) => (
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Date *</label>
                    <input
                      {...field}
                      type="date"
                      min={minDate}
                      className={clsx(
                        'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500',
                        errors.date ? 'border-red-300 focus:border-red-500' : 'border-neutral-300'
                      )}
                      disabled={mode === 'view'}
                    />
                    {errors.date && <p className="text-sm text-red-600 mt-1">{errors.date.message}</p>}
                  </div>
                )}
              />

              <Controller
                name="startTime"
                control={control}
                rules={{ required: 'Start time is required' }}
                render={({ field }) => (
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Start Time *</label>
                    <input
                      {...field}
                      type="time"
                      min={minTime}
                      className={clsx(
                        'w-full px-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500',
                        errors.startTime ? 'border-red-300 focus:border-red-500' : 'border-neutral-300'
                      )}
                      disabled={mode === 'view'}
                    />
                    {errors.startTime && <p className="text-sm text-red-600 mt-1">{errors.startTime.message}</p>}
                    {isPastStartTime && (
                      <p className="mt-1 text-sm text-red-600" role="alert">
                        Choose a future date and time.
                      </p>
                    )}
                  </div>
                )}
              />

              <Controller
                name="staffId"
                control={control}
                render={({ field }) => (
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Staff</label>
                    <select
                      {...field}
                      className="w-full px-3 py-2 border border-neutral-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                      disabled={mode === 'view'}
                    >
                      <option value="">Auto-assign</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              />

              <Controller
                name="roomId"
                control={control}
                render={({ field }) => (
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Room</label>
                    <select
                      {...field}
                      className="w-full px-3 py-2 border border-neutral-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                      disabled={mode === 'view'}
                    >
                      <option value="">Any available</option>
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              />
            </div>

            {/* Duration and Price Display */}
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-neutral-500">Total Duration</p>
                <p className="text-xl font-bold text-neutral-900">{totalDuration} min</p>
              </div>
              <div className="p-3 bg-green-50 rounded-lg">
                <p className="text-sm text-neutral-500">Estimated Price</p>
                <p className="text-xl font-bold text-neutral-900">₱{(totalPrice / 100).toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  rows={3}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Additional notes..."
                  disabled={mode === 'view'}
                />
              )}
            />
          </CardContent>
        </Card>

        {/* Offline indicator */}
        {!isOnline && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex items-center gap-2 text-yellow-800">
            <span className="text-sm">You're offline. Changes will be saved locally and synced when online.</span>
          </div>
        )}

        {/* Actions */}
        {submitError && <p className="text-sm text-red-600" role="alert">{submitError}</p>}
        <div className="sticky bottom-0 flex justify-end gap-3 border-t border-neutral-200 bg-white pt-4 pb-[env(safe-area-inset-bottom)]">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          {mode !== 'view' && (
            <Button type="submit" loading={isSubmitting} disabled={isPastStartTime}>
              {mode === 'create' ? 'Create Appointment' : 'Save Changes'}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}