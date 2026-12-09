import { useState } from 'react';
import { Users, Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ClientList } from './components/ClientList';
import { ClientFormModal } from './components/ClientFormModal';
import { useClients, useCreateClient } from './hooks/useClients';
import type { Client, ClientFormData } from './types';

export function ClientsPage() {
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { refetch } = useClients({ limit: 50 });
  const createMutation = useCreateClient();

  const handleCreateClient = async (formData: ClientFormData) => {
    await createMutation.mutateAsync(formData);
    setShowCreateModal(false);
    refetch();
  };

  const handleClientClick = (client: Client) => {
    // Navigate to client detail page
    window.location.href = `/clients/${client.id}`;
  };

  const handleAddClient = () => {
    setShowCreateModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Users className="h-6 w-6" />
            Clients
          </h1>
          <p className="text-neutral-500">Manage client records and packages</p>
        </div>
        <Button onClick={handleAddClient} disabled={createMutation.isPending}>
          <Plus className="h-4 w-4 mr-1" />
          Add Client
        </Button>
      </div>

      <ClientList
        onClientClick={handleClientClick}
        onAddClient={handleAddClient}
      />

      {/* Create Client Modal */}
      <ClientFormModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateClient}
        isLoading={createMutation.isPending}
      />
    </div>
  );
}
