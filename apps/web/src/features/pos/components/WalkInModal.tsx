import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Clock3,
  CreditCard,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../../../lib/api';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { Card } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';

interface ClientOption {
  id: string;
  name: string;
  code: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
}

interface ClientRecord {
  id: string;
  code: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  phone?: string;
}

interface ServiceOption {
  id: string;
  name: string;
  category: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
}

interface RoomOption {
  id: string;
  name: string;
  code: string;
}

interface TherapistOption {
  id: string;
  name: string;
}

interface WalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (data: { appointmentId: string; orderId: string; sessionId: string }) => void;
}

const steps = [
  { number: 1, title: 'Client', description: 'Choose a guest' },
  { number: 2, title: 'Service', description: 'Choose treatment' },
  { number: 3, title: 'Review', description: 'Confirm details' },
];

const categoryStyles: Record<string, string> = {
  Wellness: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  Therapeutic: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  Scrub: 'bg-amber-50 text-amber-700 ring-amber-600/10',
};

const formatMoney = (centavos: number) =>
  `₱${(centavos / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const normalizeClient = (client: ClientRecord): ClientOption => ({
  ...client,
  name: `${client.firstName || ''} ${client.lastName || ''}`.trim() || client.name || 'Guest',
});

export function WalkInModal({ isOpen, onClose, onSuccess }: WalkInModalProps) {
  const [step, setStep] = useState(1);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [therapists, setTherapists] = useState<TherapistOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [error, setError] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [notes, setNotes] = useState('');

  const selectedClient = clients.find(client => client.id === selectedClientId);
  const selectedService = services.find(service => service.id === selectedServiceId);
  const selectedRoom = rooms.find(room => room.id === selectedRoomId);
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(services.map(service => service.category))).sort()],
    [services],
  );
  const filteredClients = clients.filter(client => {
    const query = clientSearch.trim().toLowerCase();
    return !query || client.name.toLowerCase().includes(query) || client.code.toLowerCase().includes(query);
  });
  const filteredServices = services.filter(service => {
    const matchesSearch = service.name.toLowerCase().includes(serviceSearch.trim().toLowerCase());
    const matchesCategory = selectedCategory === 'All' || service.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });
  const estimatedTotal = selectedService
    ? Math.round(selectedService.basePrice * (1 + selectedService.taxRate))
    : 0;

  useEffect(() => {
    if (!isOpen) return;

    const loadReferenceData = async () => {
      setLoading(true);
      setError('');
      try {
        const [clientsRes, servicesRes, roomsRes, attendanceRes] = await Promise.all([
          api.get('/clients?limit=100'),
          api.get('/services?limit=100'),
          api.get('/rooms'),
          api.get('/attendance/today'),
        ]);
        const clientData = clientsRes.data.data || clientsRes.data;
        const serviceData = servicesRes.data.data || servicesRes.data;
        const attendanceData = attendanceRes.data.data || attendanceRes.data;

        setClients(Array.isArray(clientData) ? clientData.map(normalizeClient) : []);
        setServices(
          (Array.isArray(serviceData) ? serviceData : []).map((service: ServiceOption) => ({
            ...service,
            basePrice: Number(service.basePrice),
            taxRate: Number(service.taxRate) || 0,
          })),
        );
        setRooms(Array.isArray(roomsRes.data) ? roomsRes.data : []);
        setTherapists(
          Array.isArray(attendanceData)
            ? attendanceData
                .filter((record: { staffId?: string; fullName?: string; isCheckedIn?: boolean }) =>
                  record.isCheckedIn && record.staffId,
                )
                .map((record: { staffId: string; fullName?: string }) => ({
                  id: record.staffId,
                  name: record.fullName || 'Therapist',
                }))
            : [],
        );
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load walk-in information. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    void loadReferenceData();
  }, [isOpen]);

  const resetForm = () => {
    setStep(1);
    setError('');
    setClientSearch('');
    setServiceSearch('');
    setSelectedCategory('All');
    setSelectedClientId('');
    setSelectedServiceId('');
    setSelectedRoomId('');
    setNewClientName('');
    setNewClientPhone('');
    setNotes('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleNext = () => {
    setError('');
    if (step === 1 && !selectedClientId) {
      setError('Select an existing client or add a walk-in guest to continue.');
      return;
    }
    if (step === 2 && !selectedServiceId) {
      setError('Choose a service to continue.');
      return;
    }
    setStep(current => Math.min(current + 1, 3));
  };

  const handleBack = () => {
    setError('');
    setStep(current => Math.max(current - 1, 1));
  };

  const handleQuickCreateClient = async () => {
    if (!newClientName.trim()) {
      setError('Enter the guest’s name to continue.');
      return;
    }

    setCreatingClient(true);
    setError('');
    try {
      const [firstName, ...lastNameParts] = newClientName.trim().split(/\s+/);
      const response = await api.post('/clients', {
        firstName,
        lastName: lastNameParts.join(' '),
        phone: newClientPhone.trim() || undefined,
      });
      const client = normalizeClient(response.data.data || response.data);
      setClients(current => [client, ...current.filter(existing => existing.id !== client.id)]);
      setSelectedClientId(client.id);
      setNewClientName('');
      setNewClientPhone('');
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add this guest. Please try again.');
    } finally {
      setCreatingClient(false);
    }
  };

  const handleCreateWalkIn = async () => {
    if (!selectedClientId || !selectedServiceId) {
      setError('A client and service are required.');
      return;
    }
    if (therapists.length === 0) {
      setError('No therapists are checked in. Check in a therapist before starting a walk-in.');
      return;
    }

    setCreating(true);
    setError('');
    try {
      const response = await api.post('/sessions/walk-in', {
        clientId: selectedClientId,
        serviceId: selectedServiceId,
        roomId: selectedRoomId || undefined,
        notes: notes.trim() || undefined,
      });
      const result = response.data.data || response.data;
      if (!result.appointment?.id || !result.order?.id || !result.session?.id) {
        throw new Error('Walk-in was created but the response is missing its appointment, order, or session.');
      }
      onSuccess({
        appointmentId: result.appointment.id,
        orderId: result.order.id,
        sessionId: result.session.id,
      });
      handleClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to create the walk-in. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-2 backdrop-blur-sm sm:p-5">
      <button
        type="button"
        aria-label="Close walk-in dialog"
        className="absolute inset-0 cursor-default"
        onClick={handleClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="walk-in-title"
        className="relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5"
      >
        <div className="h-1.5 shrink-0 bg-gradient-to-r from-primary-600 via-emerald-500 to-teal-400" />

        <header className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary-700">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2">
                <h2 id="walk-in-title" className="text-xl font-bold tracking-tight text-neutral-900">
                  Start a walk-in
                </h2>
                <Badge variant="success">Walk-in</Badge>
              </div>
              <p className="text-sm text-neutral-500">A simple check-in, from guest to treatment.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <nav aria-label="Walk-in steps" className="border-b border-neutral-100 bg-neutral-50/70 px-5 py-4 sm:px-7">
          <div className="flex items-center">
            {steps.map((item, index) => {
              const isComplete = step > item.number;
              const isCurrent = step === item.number;
              return (
                <div key={item.number} className={clsx('flex min-w-0 items-center', index < steps.length - 1 && 'flex-1')}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-current={isCurrent ? 'step' : undefined}
                      className={clsx(
                        'grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold transition-colors',
                        isComplete && 'bg-primary-600 text-white',
                        isCurrent && 'bg-primary-600 text-white ring-4 ring-primary-100',
                        !isComplete && !isCurrent && 'bg-neutral-200 text-neutral-600',
                      )}
                    >
                      {isComplete ? <Check className="h-4 w-4" /> : item.number}
                    </span>
                    <span className="min-w-0">
                      <span className={clsx('block truncate text-xs font-semibold sm:text-sm', isCurrent ? 'text-primary-800' : 'text-neutral-700')}>
                        {item.title}
                      </span>
                      <span className="hidden text-xs text-neutral-500 sm:block">{item.description}</span>
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={clsx('mx-2 h-px flex-1 sm:mx-5', step > item.number ? 'bg-primary-500' : 'bg-neutral-200')} />
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {error && (
          <div role="alert" className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:mx-7">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          {step === 1 && (
            <div className="grid gap-5 md:grid-cols-2">
              <section className="min-w-0">
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">Step 1 · Guest</p>
                    <h3 className="mt-1 text-lg font-bold text-neutral-900">Select a client</h3>
                  </div>
                  <span className="text-xs text-neutral-500">{clients.length} saved</span>
                </div>

                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={clientSearch}
                    onChange={event => setClientSearch(event.target.value)}
                    placeholder="Search name or client ID"
                    aria-label="Search clients"
                    className="h-11 w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
                  />
                </div>

                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {loading ? (
                    <div className="space-y-3 rounded-xl border border-neutral-100 p-4" role="status" aria-label="Loading clients">
                      {[0, 1, 2].map(i => <div key={i} className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-4 flex-1" /></div>)}
                    </div>
                  ) : filteredClients.length > 0 ? (
                    filteredClients.map(client => {
                      const isSelected = selectedClientId === client.id;
                      return (
                        <button
                          key={client.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedClientId(client.id);
                            setError('');
                          }}
                          className={clsx(
                            'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition',
                            isSelected
                              ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-100'
                              : 'border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50',
                          )}
                        >
                          <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', isSelected ? 'bg-white text-primary-700' : 'bg-neutral-100 text-neutral-600')}>
                            <UserRound className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-neutral-900">{client.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-neutral-500">{client.code}</span>
                          </span>
                          {isSelected && <CheckCircle className="h-5 w-5 shrink-0 text-primary-600" />}
                        </button>
                      );
                    })
                  ) : (
                    <div className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center">
                      <Users className="mx-auto h-6 w-6 text-neutral-400" />
                      <p className="mt-2 text-sm font-medium text-neutral-700">No matching clients</p>
                      <p className="mt-1 text-xs text-neutral-500">Add a guest using the form beside this list.</p>
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50/80 to-white p-4 sm:p-5">
                <div className="mb-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">New guest</p>
                  <h3 className="mt-1 text-lg font-bold text-neutral-900">Add by name</h3>
                  <p className="mt-1 text-sm leading-5 text-neutral-600">
                    No account setup needed. The guest will be saved so this visit can be linked to their history.
                  </p>
                </div>
                <div className="space-y-3">
                  <Input
                    label="Guest name"
                    value={newClientName}
                    onChange={event => setNewClientName(event.target.value)}
                    placeholder="Enter full name"
                    autoComplete="name"
                  />
                  <Input
                    label="Phone number (optional)"
                    value={newClientPhone}
                    onChange={event => setNewClientPhone(event.target.value)}
                    placeholder="Add later if unavailable"
                    autoComplete="tel"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleQuickCreateClient}
                    disabled={creatingClient || loading || !newClientName.trim()}
                    className="w-full"
                  >
                    {creatingClient ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserRound className="mr-2 h-4 w-4" />}
                    Add guest and continue
                  </Button>
                </div>
              </section>
            </div>
          )}

          {step === 2 && (
            <section>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">Step 2 · Treatment</p>
                  <h3 className="mt-1 text-lg font-bold text-neutral-900">Choose a service</h3>
                  <p className="mt-1 text-sm text-neutral-500">
                    For <span className="font-medium text-neutral-700">{selectedClient?.name}</span>
                  </p>
                </div>
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={serviceSearch}
                    onChange={event => setServiceSearch(event.target.value)}
                    placeholder="Search treatments"
                    aria-label="Search services"
                    className="h-10 w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
                  />
                </div>
              </div>

              <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter by service category">
                {categories.map(category => (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={selectedCategory === category}
                    onClick={() => setSelectedCategory(category)}
                    className={clsx(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                      selectedCategory === category
                        ? 'bg-primary-700 text-white shadow-sm'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200',
                    )}
                  >
                    {category}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="grid gap-3 rounded-2xl border border-neutral-100 p-4 sm:grid-cols-2" role="status" aria-label="Loading services">
                  {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 rounded-xl" />)}
                </div>
              ) : filteredServices.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredServices.map(service => {
                    const isSelected = selectedServiceId === service.id;
                    return (
                      <button
                        key={service.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedServiceId(service.id);
                          setError('');
                        }}
                        className={clsx(
                          'group flex min-h-28 w-full items-start gap-3 rounded-2xl border p-4 text-left transition',
                          isSelected
                            ? 'border-primary-500 bg-primary-50/70 ring-2 ring-primary-100'
                            : 'border-neutral-200 bg-white hover:border-primary-200 hover:bg-neutral-50',
                        )}
                      >
                        <span className={clsx('grid h-11 w-11 shrink-0 place-items-center rounded-xl', isSelected ? 'bg-white text-primary-700' : 'bg-neutral-100 text-neutral-600 group-hover:bg-primary-50 group-hover:text-primary-700')}>
                          <Sparkles className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-semibold leading-5 text-neutral-900">{service.name}</span>
                            {isSelected && <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />}
                          </span>
                          <span className="mt-2 flex flex-wrap items-center gap-2">
                            <span className={clsx('rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset', categoryStyles[service.category] || 'bg-neutral-100 text-neutral-700 ring-neutral-600/10')}>
                              {service.category}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                              <Clock3 className="h-3.5 w-3.5" /> {service.durationMin} min
                            </span>
                            <span className="ml-auto text-sm font-bold text-primary-800">{formatMoney(service.basePrice)}</span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-neutral-300 px-4 py-14 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-neutral-400" />
                  <p className="mt-2 text-sm font-semibold text-neutral-700">No services found</p>
                  <p className="mt-1 text-xs text-neutral-500">Try another search or category.</p>
                </div>
              )}
            </section>
          )}

          {step === 3 && (
            <section>
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">Step 3 · Final check</p>
                <h3 className="mt-1 text-lg font-bold text-neutral-900">Review walk-in details</h3>
                <p className="mt-1 text-sm text-neutral-500">Confirm the visit before starting the session.</p>
              </div>

              <div className="grid gap-5 lg:grid-cols-[1fr_0.9fr]">
                <div className="space-y-4">
                  <Card className="overflow-hidden rounded-2xl border border-neutral-200 shadow-none">
                    <div className="border-b border-neutral-100 px-4 py-3">
                      <h4 className="text-sm font-semibold text-neutral-900">Visit details</h4>
                    </div>
                    <div className="space-y-4 p-4">
                      <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <p className="text-xs text-neutral-500">Client</p>
                          <p className="truncate text-sm font-semibold text-neutral-900">{selectedClient?.name}</p>
                          <p className="text-xs text-neutral-500">{selectedClient?.code}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="text-xs text-neutral-500">Service</p>
                          <p className="text-sm font-semibold text-neutral-900">{selectedService?.name}</p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
                            <Clock3 className="h-3.5 w-3.5" /> {selectedService?.durationMin} minutes
                            <span aria-hidden="true">·</span>
                            {selectedService?.category}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card className="rounded-2xl border border-neutral-200 p-4 shadow-none">
                    <label htmlFor="walk-in-room" className="mb-2 flex items-center gap-2 text-sm font-semibold text-neutral-800">
                      <MapPin className="h-4 w-4 text-neutral-500" /> Room
                      <span className="text-xs font-normal text-neutral-400">Optional</span>
                    </label>
                    <select
                      id="walk-in-room"
                      value={selectedRoomId}
                      onChange={event => setSelectedRoomId(event.target.value)}
                      className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
                    >
                      <option value="">Auto-assign available room</option>
                      {rooms.map(room => (
                        <option key={room.id} value={room.id}>{room.name} ({room.code})</option>
                      ))}
                    </select>

                    <div className="mt-4 flex items-start gap-3 rounded-xl bg-blue-50 px-3.5 py-3 text-blue-900">
                      <Users className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">Therapist assigned automatically</p>
                        <p className="mt-0.5 text-xs leading-5 text-blue-800">
                          {therapists.length
                            ? `Rotation will select from ${therapists.length} checked-in therapist${therapists.length === 1 ? '' : 's'}.`
                            : 'No therapists are currently checked in.'}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-neutral-800">Visit notes <span className="font-normal text-neutral-400">Optional</span></span>
                    <textarea
                      value={notes}
                      onChange={event => setNotes(event.target.value)}
                      rows={3}
                      placeholder="Any special requests or notes..."
                      className="w-full resize-y rounded-xl border border-neutral-200 px-3.5 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
                    />
                  </label>
                </div>

                <aside className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary-800 to-emerald-900 text-white shadow-lg shadow-primary-900/10">
                  <div className="p-5 sm:p-6">
                    <div className="flex items-center gap-2 text-primary-100">
                      <CheckCircle className="h-5 w-5" />
                      <span className="text-sm font-semibold">Walk-in summary</span>
                    </div>
                    <p className="mt-5 text-sm text-primary-100">Estimated total</p>
                    <p className="mt-1 text-4xl font-bold tracking-tight">{formatMoney(estimatedTotal)}</p>
                    <p className="mt-1 text-xs text-primary-200">
                      Includes {(selectedService?.taxRate || 0) * 100}% tax
                    </p>
                    <div className="my-5 border-t border-white/15" />
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-primary-100">Service</span>
                        <span className="max-w-[65%] text-right font-medium">{selectedService?.name}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-primary-100">Duration</span>
                        <span className="font-medium">{selectedService?.durationMin} min</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-primary-100">Room</span>
                        <span className="text-right font-medium">{selectedRoom ? selectedRoom.name : 'Auto-assign'}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-primary-100">Therapist</span>
                        <span className="font-medium">{therapists.length ? 'Auto-assign' : 'Unavailable'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-white/10 bg-black/10 px-5 py-3 text-xs text-primary-100 sm:px-6">
                    <CreditCard className="h-3.5 w-3.5" />
                    Payment is completed at POS checkout.
                  </div>
                </aside>
              </div>
            </section>
          )}
        </main>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-neutral-100 bg-white px-5 py-4 sm:px-7">
          <div>
            {step > 1 ? (
              <Button type="button" variant="secondary" onClick={handleBack} disabled={creating}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
            ) : (
              <span className="hidden text-xs text-neutral-400 sm:inline">Step {step} of {steps.length}</span>
            )}
          </div>
          {step < 3 ? (
            <Button type="button" variant="primary" onClick={handleNext} disabled={loading || creating || creatingClient}>
              {step === 1 ? 'Continue to services' : 'Review walk-in'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={handleCreateWalkIn}
              disabled={creating || creatingClient || !selectedClientId || !selectedServiceId || therapists.length === 0}
              loading={creating}
            >
              {creating ? 'Starting...' : 'Start walk-in'}
              {!creating && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          )}
        </footer>
      </section>
    </div>
  );
}
