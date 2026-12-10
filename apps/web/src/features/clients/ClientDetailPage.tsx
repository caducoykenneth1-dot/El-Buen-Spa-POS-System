import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, DollarSign, Package, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { ClientProfileTab } from './components/ClientProfileTab';
import { VisitHistoryTab } from './components/VisitHistoryTab';
import { PackagesTab } from './components/PackagesTab';
import { NotesConsentsTab } from './components/NotesConsentsTab';
import { useClient, useClientPackages, useClientAppointments, useClientOrders, useClientNotes, useClientConsents } from './hooks/useClients';

export function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: client, isLoading: clientLoading, error: clientError, refetch: refetchClient } = useClient(id || '');
  const { data: packages = [], refetch: refetchPackages } = useClientPackages(id || '');
  const { data: appointments = [] } = useClientAppointments(id || '');
  const { data: orders = [] } = useClientOrders(id || '');
  const { data: notes = [] } = useClientNotes(id || '');
  const { data: consents = [] } = useClientConsents(id || '');

  const [activeTab, setActiveTab] = useState<'profile' | 'visits' | 'packages' | 'notes'>('profile');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const handleClientUpdate = () => {
    // The query invalidation will handle the refetch
  };

  const handlePackagesChange = () => {
    refetchPackages();
    refetchClient();
  };

  if (clientLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading client">
        <Skeleton className="h-6 w-36" />
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <div className="mb-6 flex items-center gap-4"><Skeleton className="h-16 w-16 rounded-full" /><div className="space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32" /></div></div>
          <Skeleton className="mb-6 h-10 w-full" />
          <SkeletonRows rows={5} />
        </div>
      </div>
    );
  }

  if (clientError || !client) {
    return (
      <div className="space-y-6">
        <Link to="/clients" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900">
          <ArrowLeft className="h-4 w-4" />
          Back to Clients
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-red-500 mb-3" />
            <h2 className="text-xl font-semibold text-neutral-900 mb-2">Client Not Found</h2>
            <p className="text-neutral-500 mb-4">The client you're looking for doesn't exist or has been removed.</p>
            <Link to="/clients"><Button>Back to Clients</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activePackages = packages.filter((p: any) => p.status === 'ACTIVE');
  const totalSpent = orders.reduce((sum: number, o: any) => sum + o.paidTotal, 0) / 100;

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User, count: 0 },
    { id: 'visits', label: 'Visit History', icon: Package, count: appointments.length + orders.length },
    { id: 'packages', label: 'Packages', icon: Package, count: packages.length },
    { id: 'notes', label: 'Notes & Consents', icon: Package, count: notes.length + consents.length },
  ];

  return (
    <div className="space-y-6">
      <Link to="/clients" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Clients
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-neutral-500">{client.code}</p>
          <h1 className="text-2xl font-bold text-neutral-900">{client.firstName} {client.lastName}</h1>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setActiveTab('profile');
              setIsEditingProfile(true);
            }}
          >
            Edit Profile
          </Button>
          <Button onClick={() => navigate(`/calendar?clientId=${client.id}`)}>
            New Appointment
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-primary-100 rounded-xl">
              <User className="h-6 w-6 text-primary-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Visits</p>
              <p className="text-2xl font-bold text-neutral-900">{appointments.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Spent</p>
              <p className="text-2xl font-bold text-neutral-900">
                {new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0 }).format(totalSpent)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <Package className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Active Packages</p>
              <p className="text-2xl font-bold text-neutral-900">{activePackages.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-neutral-200 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'primary' : 'ghost'}
              onClick={() => {
                setActiveTab(tab.id as any);
                if (tab.id !== 'profile') setIsEditingProfile(false);
              }}
              className="whitespace-nowrap rounded-tl-lg rounded-tr-lg"
            >
              <Icon className="h-4 w-4 mr-1" />
              {tab.label}
              {tab.count > 0 && (
                <Badge variant="neutral" className="ml-1">{tab.count}</Badge>
              )}
            </Button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="space-y-4">
        {activeTab === 'profile' && (
          <ClientProfileTab
            key={client.id}
            client={client}
            isEditing={isEditingProfile}
            onEditingChange={setIsEditingProfile}
            onClientUpdate={handleClientUpdate}
          />
        )}

        {activeTab === 'visits' && (
          <VisitHistoryTab
            clientId={client.id}
            appointments={appointments}
            orders={orders}
          />
        )}

        {activeTab === 'packages' && (
          <PackagesTab
            clientId={client.id}
            clientPackages={packages}
            onPackagesChange={handlePackagesChange}
          />
        )}

        {activeTab === 'notes' && (
          <NotesConsentsTab
            clientId={client.id}
            notes={notes}
            consents={consents}
            onNotesChange={() => refetchClient()}
            onConsentsChange={() => refetchClient()}
          />
        )}
      </div>
    </div>
  );
}
