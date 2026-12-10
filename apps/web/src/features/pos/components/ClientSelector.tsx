import { useState, useCallback } from 'react';
import { Search, UserPlus, User, Phone, Mail, Package, CheckCircle } from 'lucide-react';
import { useClients, useCreateClient, useClientPackages } from '../hooks/usePOS';
import { useCartStore } from '../hooks/useCart';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { clsx } from 'clsx';

interface ClientSelectorProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ClientWithPackages {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  packages?: any[];
}

export function ClientSelector({ isOpen, onClose }: ClientSelectorProps) {
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const { data: clientsData, isLoading: clientsLoading } = useClients(search);
  const createClient = useCreateClient();
  const { setClient, addPackageSession } = useCartStore();

  const clients = clientsData?.data || [];

  // Get packages for selected client
  const { data: packagesData } = useClientPackages(selectedClientId || '');
  const clientPackages = packagesData || [];

  const handleSelectClient = useCallback((client: ClientWithPackages) => {
    setClient({
      id: client.id,
      name: `${client.firstName} ${client.lastName}`,
      phone: client.phone,
    });
    setSelectedClientId(client.id);
    onClose();
  }, [setClient, onClose]);

  const handleCreateClient = useCallback(async () => {
    if (!newClientName.trim()) return;

    try {
      const [firstName, ...lastNameParts] = newClientName.trim().split(' ');
      const lastName = lastNameParts.join(' ') || '';

      const result = await createClient.mutateAsync({
        firstName,
        lastName,
        phone: newClientPhone.trim() || undefined,
        email: newClientEmail.trim() || undefined,
        marketingOptIn: false,
      });

      const createdClient = result.data;
      if (!createdClient?.id) throw new Error('The client was created without an ID');
      setClient({
        id: createdClient.id,
        name: `${createdClient.firstName || firstName} ${createdClient.lastName || lastName}`.trim(),
        phone: createdClient.phone ?? (newClientPhone.trim() || undefined),
      });

      // Reset form
      setNewClientName('');
      setNewClientPhone('');
      setNewClientEmail('');
      setShowCreateForm(false);
      onClose();
    } catch (err) {
      console.error('Failed to create client:', err);
      alert('Failed to create client. Please try again.');
    }
  }, [newClientName, newClientPhone, newClientEmail, createClient, setClient, onClose]);

  const handleAddPackageSession = useCallback(async (client: ClientWithPackages, packageItem: any) => {
    // Select the package owner first so changing clients clears any previous client's package entries.
    handleSelectClient(client);
    // Add package session to cart
    addPackageSession(
      { id: packageItem.packageDefId, name: packageItem.packageDef?.name || packageItem.packageDefinition?.name || 'Package' },
      { id: packageItem.id, sessionsRemaining: packageItem.sessionsRemaining }
    );
  }, [addPackageSession, handleSelectClient]);

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Select Client" size="lg">
      <div className="space-y-4">
        {/* Search & Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search clients by name, phone, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Button
            variant="secondary"
            onClick={() => {
              setShowCreateForm(true);
              setSelectedClientId(null);
            }}
          >
            <UserPlus className="h-4 w-4 mr-1" />
            New Client
          </Button>
        </div>

        {/* Create Client Form */}
        {showCreateForm && (
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-blue-600" />
                Quick Create Client
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <Input
                label="Full Name *"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="Juan Dela Cruz"
                required
              />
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
                <Button variant="secondary" onClick={() => setShowCreateForm(false)}>Cancel</Button>
                <Button onClick={handleCreateClient} disabled={!newClientName.trim() || createClient.isPending}>
                  <UserPlus className="h-4 w-4 mr-1" />
                  Create Client
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Client List */}
        <div className="max-h-[50vh] overflow-y-auto">
          {clientsLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-4">
                    <div className="h-4 bg-neutral-200 rounded w-1/4 mb-2" />
                    <div className="h-3 bg-neutral-200 rounded w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-12">
              <User className="mx-auto h-12 w-12 text-neutral-300 mb-3" />
              <p className="text-neutral-500">No clients found</p>
              <p className="text-sm text-neutral-400 mt-1">
                {search ? 'Try a different search term' : 'Create a new client to get started'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {clients.map((client) => {
                const hasPackages = clientPackages.some(p => p.clientId === client.id);
                const activePackages = clientPackages.filter(p => p.clientId === client.id && p.status === 'ACTIVE');

                return (
                  <Card
                    key={client.id}
                    className={clsx(
                      'transition-all duration-150 hover:shadow-md',
                      selectedClientId === client.id && 'ring-2 ring-primary-500 bg-primary-50'
                    )}
                    onClick={() => !showCreateForm && handleSelectClient(client)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className={clsx('h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0',
                            selectedClientId === client.id ? 'bg-primary-100 text-primary-600' : 'bg-neutral-100 text-neutral-600'
                          )}>
                            <User className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className={clsx('font-medium truncate', selectedClientId === client.id ? 'text-primary-900' : 'text-neutral-900')}>
                              {client.firstName} {client.lastName}
                            </p>
                            <p className="text-sm text-neutral-500 truncate">{client.code}</p>
                            <div className="flex items-center gap-3 mt-1">
                              {client.phone && (
                                <span className="flex items-center gap-1 text-xs text-neutral-500">
                                  <Phone className="h-3 w-3" />
                                  {client.phone}
                                </span>
                              )}
                              {client.email && (
                                <span className="flex items-center gap-1 text-xs text-neutral-500">
                                  <Mail className="h-3 w-3" />
                                  {client.email}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {hasPackages && activePackages.length > 0 && selectedClientId !== client.id && (
                            <span className="flex items-center gap-1 text-xs text-neutral-500">
                              <Package className="h-3 w-3" />
                              {activePackages.length} Package{activePackages.length > 1 ? 's' : ''}
                            </span>
                          )}

                          {selectedClientId === client.id && (
                            <CheckCircle className="h-5 w-5 text-primary-600" />
                          )}
                        </div>
                      </div>

                      {/* Package preview when selected */}
                      {selectedClientId === client.id && activePackages.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-neutral-200 animate-slide-down">
                          <p className="text-xs font-medium text-neutral-700 mb-2">Available Package Sessions:</p>
                          <div className="flex flex-wrap gap-2">
                            {activePackages.map((pkg) => (
                              <Button
                                key={pkg.id}
                                variant="ghost"
                                size="sm"
                                className="gap-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddPackageSession(client, pkg);
                                }}
                              >
                                <Package className="h-3 w-3" />
                                <span className="text-xs">{pkg.packageDefinition?.name || 'Package'}</span>
                                <Badge variant="info" className="text-xs h-5">
                                  {pkg.sessionsRemaining} left
                                </Badge>
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
