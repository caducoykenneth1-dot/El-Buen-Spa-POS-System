import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Clock3, Edit2, Plus, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { Input } from '../../components/ui/Input';
import { api } from '../../lib/api';
import type { PaginatedResponse, Service } from '../calendar/types';
import { ServiceFormModal, type ServiceFormPayload } from './ServiceFormModal';
import { ServiceVariantsModal } from './ServiceVariantsModal';

const serviceQueryKey = ['service-management'] as const;

function formatPrice(cents: number) {
  return `₱${(cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
}

export function ServicesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [variantsService, setVariantsService] = useState<Service | null>(null);

  const {
    data: services = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: serviceQueryKey,
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<Service>>('/services?limit=500');
      return response.data.data;
    },
  });

  const categories = useMemo(
    () => Array.from(new Set(services.map((service) => service.category))).sort(),
    [services],
  );
  const filteredServices = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return services.filter((service) => {
      const matchesSearch = !normalizedSearch
        || service.name.toLocaleLowerCase().includes(normalizedSearch)
        || service.code.toLocaleLowerCase().includes(normalizedSearch)
        || service.category.toLocaleLowerCase().includes(normalizedSearch);
      const matchesCategory = categoryFilter === 'ALL' || service.category === categoryFilter;
      const matchesActive = activeFilter === 'ALL'
        || (activeFilter === 'ACTIVE' ? service.isActive : !service.isActive);
      return matchesSearch && matchesCategory && matchesActive;
    });
  }, [services, search, categoryFilter, activeFilter]);

  const invalidateServiceQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: serviceQueryKey }),
      queryClient.invalidateQueries({ queryKey: ['services'] }),
      queryClient.invalidateQueries({ queryKey: ['pos', 'services'] }),
    ]);
  };

  const handleSaveService = async (data: ServiceFormPayload) => {
    if (editingService) {
      await api.patch(`/services/${editingService.id}`, data);
      toast.success('Service updated.');
    } else {
      await api.post('/services', data);
      toast.success('Service created.');
    }
    await invalidateServiceQueries();
    setShowServiceForm(false);
    setEditingService(null);
  };

  const handleToggleActive = async (service: Service) => {
    try {
      if (service.isActive) {
        if (!window.confirm(`Deactivate "${service.name}"? It will no longer appear in POS or new appointments.`)) return;
        await api.delete(`/services/${service.id}`);
      } else {
        await api.patch(`/services/${service.id}`, { isActive: true });
      }
      await invalidateServiceQueries();
      toast.success(service.isActive ? 'Service deactivated.' : 'Service activated.');
    } catch (error) {
      console.error('Failed to change service status:', error);
      toast.error('Unable to update service status.');
    }
  };

  const openNewService = () => {
    setEditingService(null);
    setShowServiceForm(true);
  };

  const openEditService = (service: Service) => {
    setEditingService(service);
    setShowServiceForm(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6" role="status" aria-label="Loading service catalog">
          <div className="flex justify-between gap-4"><Skeleton className="h-9 w-48" /><Skeleton className="h-9 w-28" /></div>
          <SkeletonRows rows={6} />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="space-y-3 py-12 text-center">
          <p className="text-red-700">Unable to load the service catalog.</p>
          <Button variant="secondary" onClick={() => refetch()}>Try again</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900">
            <Briefcase className="h-6 w-6 text-primary-600" />
            Service Catalog
          </h1>
          <p className="mt-1 text-neutral-500">Manage services, prices, durations, variants, and POS add-ons.</p>
        </div>
        <Button onClick={openNewService}>
          <Plus className="h-4 w-4" />
          Add Service
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-sm text-neutral-500">Active services</p><p className="mt-1 text-2xl font-semibold">{services.filter((service) => service.isActive).length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-neutral-500">Categories</p><p className="mt-1 text-2xl font-semibold">{categories.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-neutral-500">Add-ons</p><p className="mt-1 text-2xl font-semibold">{services.filter((service) => service.isActive && service.category.toLocaleLowerCase() === 'add-on').length}</p></CardContent></Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search services</span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                aria-label="Search services"
                placeholder="Search by service name, code, or category"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-10"
              />
            </label>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="ALL">All categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <select
              aria-label="Filter by service status"
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value as typeof activeFilter)}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ALL">All statuses</option>
            </select>
          </div>

          {filteredServices.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-300 py-12 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-neutral-300" />
              <p className="mt-2 font-medium text-neutral-700">No services found</p>
              <p className="mt-1 text-sm text-neutral-500">Add a service or adjust the search filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px]">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    <th className="px-3 py-3">Service</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Duration</th>
                    <th className="px-3 py-3">Base price</th>
                    <th className="px-3 py-3">Variants</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredServices.map((service) => (
                    <tr key={service.id} className="hover:bg-neutral-50">
                      <td className="px-3 py-3">
                        <p className="font-medium text-neutral-900">{service.name}</p>
                        <p className="text-xs text-neutral-500">{service.code}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={service.category.toLocaleLowerCase() === 'add-on' ? 'info' : 'neutral'}>
                          {service.category}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-sm text-neutral-600">
                        <span className="inline-flex items-center gap-1"><Clock3 className="h-4 w-4" />{service.durationMin} min</span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-neutral-900">{formatPrice(service.basePrice)}</td>
                      <td className="px-3 py-3 text-sm text-neutral-600">{service.variants?.length || 0}</td>
                      <td className="px-3 py-3">
                        <Badge variant={service.isActive ? 'success' : 'neutral'}>
                          {service.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <Button variant="secondary" size="sm" onClick={() => setVariantsService(service)}>
                            Variants
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => openEditService(service)} aria-label={`Edit ${service.name}`}>
                            <Edit2 className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button
                            variant={service.isActive ? 'ghost' : 'secondary'}
                            size="sm"
                            onClick={() => handleToggleActive(service)}
                          >
                            {service.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-neutral-500">
        Prices are saved in cents. Service and variant changes update the catalog used by POS and appointment booking.
      </p>

      <ServiceFormModal
        isOpen={showServiceForm}
        service={editingService}
        onClose={() => {
          setShowServiceForm(false);
          setEditingService(null);
        }}
        onSubmit={handleSaveService}
      />
      <ServiceVariantsModal
        isOpen={variantsService !== null}
        service={variantsService}
        onClose={() => setVariantsService(null)}
        onSaved={invalidateServiceQueries}
      />
    </div>
  );
}
