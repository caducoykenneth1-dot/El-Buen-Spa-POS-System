import { useState, useEffect } from 'react';
import { Package, Search } from 'lucide-react';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../../components/ui/Skeleton';
import type { ServiceConsumable } from '../types';
import { formatCurrency } from '../types';
import { api } from '../../../lib/api';

export function ConsumablesView() {
  const [services, setServices] = useState<Array<{ id: string; name: string; category: string }>>([]);
  const [consumables, setConsumables] = useState<Record<string, ServiceConsumable[]>>({});
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Fetch services on mount
  useEffect(() => {
    const fetchServices = async () => {
      try {
        const response = await api.get<Array<{ id: string; name: string; category: string }>>('/services');
        setServices(response.data);
        if (response.data.length > 0) {
          setSelectedServiceId(response.data[0].id);
        }
      } catch (error) {
        console.error('Failed to fetch services:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchServices();
  }, []);

  // Fetch consumables when service changes
  useEffect(() => {
    if (!selectedServiceId) return;
    const fetchConsumables = async () => {
      try {
        const response = await api.get<ServiceConsumable[]>(`/services/${selectedServiceId}/consumables`);
        setConsumables(prev => ({ ...prev, [selectedServiceId]: response.data }));
      } catch (error) {
        console.error('Failed to fetch consumables:', error);
      }
    };
    fetchConsumables();
  }, [selectedServiceId]);

  const serviceConsumables = consumables[selectedServiceId] || [];
  const selectedService = services.find(s => s.id === selectedServiceId);

  const filteredConsumables = serviceConsumables.filter(sc =>
    sc.product?.name.toLowerCase().includes(search.toLowerCase()) ||
    sc.product?.sku.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6" role="status" aria-label="Loading consumables">
          <Skeleton className="h-10 w-64" />
          <SkeletonRows rows={5} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <Package className="h-5 w-5" />
            Service Consumables
          </h2>
          <p className="text-neutral-500">View products consumed by each service</p>
        </div>
      </div>

      {/* Service Selector */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search consumables..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="border border-neutral-300 rounded-lg px-3 py-2 text-sm min-w-[250px]"
            >
              {services.map(service => (
                <option key={service.id} value={service.id}>
                  {service.name} ({service.category})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Consumables Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            {selectedService ? `Consumables for ${selectedService.name}` : 'Select a service'}
            <span className="ml-2 text-sm font-normal text-neutral-500">
              ({filteredConsumables.length} products)
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredConsumables.length === 0 ? (
            <div className="text-center py-12 text-neutral-500">
              <Package className="h-12 w-12 mx-auto text-neutral-300 mb-4" />
              <p>No consumables linked to this service</p>
              <p className="text-sm">Add consumables in the service settings</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 font-medium">Product</th>
                    <th className="pb-3 font-medium">SKU</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Qty per Service</th>
                    <th className="pb-3 font-medium">Unit</th>
                    <th className="pb-3 font-medium">Product Cost</th>
                    <th className="pb-3 font-medium">Cost per Service</th>
                    <th className="pb-3 font-medium">Stock Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredConsumables.map(consumable => {
                    const product = consumable.product;
                    if (!product) return null;
                    const stockLevel = (product as any).stockLevel;
                    const quantity = stockLevel?.quantity || 0;
                    const status = quantity <= 0 ? 'OUT' : quantity <= product.minLevel ? 'LOW' : 'OK';
                    const statusColors = {
                      OK: { badge: 'success', dot: 'bg-green-500', text: 'text-green-600' },
                      LOW: { badge: 'warning', dot: 'bg-yellow-500', text: 'text-yellow-600' },
                      OUT: { badge: 'danger', dot: 'bg-red-500', text: 'text-red-600' },
                    };
                    const colors = statusColors[status as keyof typeof statusColors];

                    return (
                      <tr key={consumable.id} className="hover:bg-neutral-50">
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            {product.imageUrl && <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                            <div>
                              <p className="font-medium text-neutral-900">{product.name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 text-sm text-neutral-500 font-mono">{product.sku}</td>
                        <td className="py-4"><Badge variant="neutral">{product.category}</Badge></td>
                        <td className="py-4 font-medium tabular-nums">{consumable.quantity}</td>
                        <td className="py-4 text-sm text-neutral-600">{product.unit}</td>
                        <td className="py-4 text-sm text-neutral-600">{formatCurrency(product.costPrice)}</td>
                        <td className="py-4 font-medium text-green-600 tabular-nums">
                          {formatCurrency(consumable.quantity * product.costPrice)}
                        </td>
                        <td className="py-4">
                          <Badge variant={colors.badge as any} className="flex items-center gap-1">
                            <span className={`h-2 w-2 rounded-full ${colors.dot}`}></span>
                            {status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary */}
      {selectedService && filteredConsumables.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Cost Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="bg-neutral-50 rounded-lg p-4">
                <p className="text-sm text-neutral-500">Total Cost per Service</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(filteredConsumables.reduce((sum, c) => sum + c.quantity * (c.product?.costPrice || 0), 0))}
                </p>
              </div>
              <div className="bg-neutral-50 rounded-lg p-4">
                <p className="text-sm text-neutral-500">Products Used</p>
                <p className="text-2xl font-bold text-neutral-900">{filteredConsumables.length}</p>
              </div>
              <div className="bg-neutral-50 rounded-lg p-4">
                <p className="text-sm text-neutral-500">Low Stock Items</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {filteredConsumables.filter(c => {
                    const p = c.product;
                    if (!p) return false;
                    const stock = (p as any).stockLevel?.quantity || 0;
                    return stock > 0 && stock <= p.minLevel;
                  }).length}
                </p>
              </div>
              <div className="bg-neutral-50 rounded-lg p-4">
                <p className="text-sm text-neutral-500">Out of Stock Items</p>
                <p className="text-2xl font-bold text-red-600">
                  {filteredConsumables.filter(c => {
                    const p = c.product;
                    if (!p) return false;
                    const stock = (p as any).stockLevel?.quantity || 0;
                    return stock <= 0;
                  }).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
