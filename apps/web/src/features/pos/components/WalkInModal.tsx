import { useState, useCallback, useEffect } from 'react';
import { User, Search, Loader2, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';

interface ClientOption {
  id: string;
  code: string;
  name: string;
  phone?: string;
}

interface ServiceOption {
  id: string;
  code: string;
  name: string;
  category: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
}

interface RoomOption {
  id: string;
  code: string;
  name: string;
}

interface TherapistOption {
  id: string;
  employeeCode: string;
  fullName: string;
  rotationPosition: number;
}

interface WalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (data: { appointmentId: string; orderId: string; sessionId: string }) => void;
}

export function WalkInModal({ isOpen, onClose, onSuccess }: WalkInModalProps) {
  const navigate = useNavigate();
  const { accessToken } = useAuthStore();

  // Step state
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Data state
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [therapists, setTherapists] = useState<TherapistOption[]>([]);

  // Selections
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [selectedTherapistId, setSelectedTherapistId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Search
  const [clientSearch, setClientSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');

  // Loading states
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Computed
  const filteredClients = clients.filter(c =>
    c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
    c.code.toLowerCase().includes(clientSearch.toLowerCase()) ||
    c.phone?.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const filteredServices = services.filter(s =>
    s.name.toLowerCase().includes(serviceSearch.toLowerCase()) ||
    s.category.toLowerCase().includes(serviceSearch.toLowerCase())
  );

  // Load reference data on open
  useEffect(() => {
    if (isOpen) {
      loadReferenceData();
    }
  }, [isOpen]);

  const loadReferenceData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };

      const [clientsRes, servicesRes, roomsRes, therapistsRes] = await Promise.all([
        api.get('/clients', { params: { limit: 100 }, headers }),
        api.get('/services', { params: { isActive: true, limit: 100 }, headers }),
        api.get('/rooms', { params: { isActive: true }, headers }),
        api.get('/staff', { params: { role: 'THERAPIST', isActive: true }, headers }),
      ]);

      setClients(clientsRes.data.data.map((c: any) => ({
        id: c.id,
        code: c.code,
        name: `${c.firstName} ${c.lastName}`,
        phone: c.phone,
      })));

      setServices(servicesRes.data.data.map((s: any) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        category: s.category,
        durationMin: s.durationMin,
        basePrice: s.basePrice,
        taxRate: s.taxRate,
      })));

      setRooms(roomsRes.data.data.map((r: any) => ({
        id: r.id,
        code: r.code,
        name: r.name,
      })));

      setTherapists(therapistsRes.data.data
        .filter((t: any) => t.attendance?.status === 'PRESENT' || t.attendance?.status === 'LATE')
        .sort((a: any, b: any) => (a.rotationPosition || 0) - (b.rotationPosition || 0))
        .map((t: any) => ({
          id: t.id,
          employeeCode: t.employeeCode,
          fullName: t.fullName,
          rotationPosition: t.rotationPosition || 0,
        })));

      // Auto-select first available therapist
      if (therapists.length > 0 && !selectedTherapistId) {
        setSelectedTherapistId(therapists[0].id);
      }
    } catch (err: any) {
      setError('Failed to load reference data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedTherapistId]);

  const handleNext = useCallback(() => {
    if (step === 1 && !selectedClientId) {
      setError('Please select a client');
      return;
    }
    if (step === 2 && !selectedServiceId) {
      setError('Please select a service');
      return;
    }
    setError(null);
    setStep(prev => (prev === 3 ? 3 : prev + 1) as 1 | 2 | 3);
  }, [step, selectedClientId, selectedServiceId]);

  const handleBack = useCallback(() => {
    setError(null);
    setStep(prev => (prev === 1 ? 1 : prev - 1) as 1 | 2 | 3);
  }, []);

  const handleCreateWalkIn = useCallback(async () => {
    if (!selectedClientId || !selectedServiceId) return;

    setCreating(true);
    setError(null);

    try {
      const response = await api.post('/sessions/walk-in', {
        clientId: selectedClientId,
        serviceId: selectedServiceId,
        roomId: selectedRoomId || undefined,
        notes: notes || undefined,
      }, { headers: { Authorization: `Bearer ${accessToken}` } });

      const { appointment, order, session } = response.data;

      onClose();
      onSuccess?.({
        appointmentId: appointment.id,
        orderId: order.id,
        sessionId: session.id,
      });

      // Navigate to POS with appointment data
      navigate('/pos', {
        state: {
          appointment: {
            id: appointment.id,
            code: appointment.code,
            clientId: appointment.clientId,
            client: { name: appointment.client.name, phone: appointment.client.phone },
            services: appointment.services.map((s: any) => ({
              id: s.id,
              serviceId: s.serviceId,
              service: s.service,
              durationMin: s.durationMin,
              price: s.price,
            })),
            status: appointment.status,
          },
        },
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create walk-in');
      console.error(err);
    } finally {
      setCreating(false);
    }
  }, [selectedClientId, selectedServiceId, selectedRoomId, notes, accessToken, onClose, onSuccess, navigate]);

  const resetForm = useCallback(() => {
    setStep(1);
    setSelectedClientId('');
    setSelectedServiceId('');
    setSelectedRoomId('');
    setNotes('');
    setClientSearch('');
    setServiceSearch('');
    setError(null);
  }, []);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  if (!isOpen) return null;

  const selectedClient = clients.find(c => c.id === selectedClientId);
  const selectedService = services.find(s => s.id === selectedServiceId);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 pb-[env(safe-area-inset-bottom)]">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close modal"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white overflow-hidden shadow-xl animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">Walk-In Client</h2>
            <p className="text-sm text-neutral-500">Step {step} of 3</p>
          </div>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-neutral-100"
            aria-label="Close modal"
            onClick={onClose}
          >
            <svg className="h-5 w-5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="flex border-b border-neutral-200">
          {[
            { num: 1, label: 'Client' },
            { num: 2, label: 'Service' },
            { num: 3, label: 'Confirm' },
          ].map((s, i) => (
            <div key={s.num} className="flex-1 flex flex-col items-center py-3 relative">
              <div className="flex items-center justify-center gap-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                    step >= s.num
                      ? 'bg-primary-600 text-white'
                      : 'bg-neutral-200 text-neutral-500'
                  }`}
                >
                  {step > s.num ? <CheckCircle className="h-4 w-4" /> : s.num}
                </div>
              </div>
              <p className={`text-xs mt-1 transition-colors ${
                step >= s.num ? 'text-primary-600' : 'text-neutral-500'
              }`}>
                {s.label}
              </p>
              {i < 2 && (
                <div
                  className="absolute top-6 left-1/2 w-full h-0.5 -translate-x-1/2"
                  style={{ backgroundColor: step > s.num ? 'var(--color-primary-600)' : '#e5e7eb' }}
                />
              )}
            </div>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="m-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {/* Step Content */}
        <div className="p-4 min-h-[300px]">
          {/* Step 1: Select Client */}
          {step === 1 && (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-neutral-700">Select or search client</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                <Input
                  placeholder="Search by name, code, or phone..."
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                  className="pl-10"
                />
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="text-center py-8 text-neutral-500">
                  No clients found. <Button variant="ghost" size="sm" onClick={() => navigate('/clients', { state: { fromWalkIn: true } })}>Add new client</Button>
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {filteredClients.map(client => (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => setSelectedClientId(client.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedClientId === client.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-neutral-900">{client.name}</p>
                          <p className="text-xs text-neutral-500 flex items-center gap-1">
                            <span className="px-1.5 py-0.5 bg-neutral-100 rounded text-neutral-600">{client.code}</span>
                            {client.phone && <span>• {client.phone}</span>}
                          </p>
                        </div>
                        {selectedClientId === client.id && (
                          <CheckCircle className="h-5 w-5 text-primary-600" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Select Service */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-primary-50 rounded-lg">
                <User className="h-5 w-5 text-primary-600" />
                <div>
                  <p className="text-sm font-medium text-primary-900">Client: {selectedClient?.name}</p>
                  <p className="text-xs text-primary-700">{selectedClient?.code}</p>
                </div>
              </div>

              <label className="block text-sm font-medium text-neutral-700">Select service</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                <Input
                  placeholder="Search services..."
                  value={serviceSearch}
                  onChange={e => setServiceSearch(e.target.value)}
                  className="pl-10"
                />
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="text-center py-8 text-neutral-500">No services found</div>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {filteredServices.map(service => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => setSelectedServiceId(service.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedServiceId === service.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-neutral-900">{service.name}</p>
                          <p className="text-xs text-neutral-500 flex items-center gap-2">
                            <Badge variant="info" className="text-xs">{service.category}</Badge>
                            <span>{service.durationMin} min</span>
                            <span className="font-semibold text-primary-600">₱{(service.basePrice / 100).toFixed(2)}</span>
                          </p>
                        </div>
                        {selectedServiceId === service.id && (
                          <CheckCircle className="h-5 w-5 text-primary-600" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Confirm */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-primary-50 rounded-lg">
                <ArrowRight className="h-5 w-5 text-primary-600" />
                <div>
                  <p className="text-sm font-medium text-primary-900">Client: {selectedClient?.name}</p>
                  <p className="text-xs text-primary-700">{selectedClient?.code}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium text-green-900">Service: {selectedService?.name}</p>
                  <p className="text-xs text-green-700">{selectedService?.durationMin} min • ₱{(selectedService?.basePrice || 0) / 100}</p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-medium text-neutral-700">Room (optional)</label>
                <select
                  value={selectedRoomId}
                  onChange={e => setSelectedRoomId(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
                >
                  <option value="">Auto-assign</option>
                  {rooms.map(r => (
                    <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
                  ))}
                </select>

                <label className="block text-sm font-medium text-neutral-700">Therapist</label>
                <select
                  value={selectedTherapistId}
                  onChange={e => setSelectedTherapistId(e.target.value)}
                  disabled={therapists.length === 0}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm disabled:bg-neutral-100"
                >
                  <option value="">Select therapist</option>
                  {therapists.map(t => (
                    <option key={t.id} value={t.id}>{t.fullName} ({t.employeeCode}) - Pos. {t.rotationPosition}</option>
                  ))}
                </select>

                <label className="block text-sm font-medium text-neutral-700">Notes</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
                  placeholder="Any special requests or notes..."
                />
              </div>

              {/* Summary */}
              <Card className="p-3 bg-neutral-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-neutral-900">Estimated Total</span>
                  <span className="text-lg font-bold text-primary-600">
                    ₱{((selectedService?.basePrice || 0) * (1 + (selectedService?.taxRate || 0)) / 100).toFixed(2)}
                  </span>
                </div>
                <div className="text-xs text-neutral-500">
                  Includes {(selectedService?.taxRate || 0) * 100}% tax
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 bg-neutral-50">
          {step > 1 && (
            <Button variant="secondary" onClick={handleBack} disabled={creating}>
              Back
            </Button>
          )}
          <div className="flex-1" />
          {step < 3 ? (
            <Button variant="primary" onClick={handleNext} disabled={loading || creating}>
              Next
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={handleCreateWalkIn}
              disabled={creating || !selectedClientId || !selectedServiceId || therapists.length === 0}
              loading={creating}
            >
              {creating ? 'Creating...' : 'Create Walk-In'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}