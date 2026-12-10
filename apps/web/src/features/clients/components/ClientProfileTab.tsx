import { useEffect, useRef, useState } from 'react';
import { User, Mail, Phone, Calendar, MapPin, Save, Edit2, X, CheckCircle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import type { Client, ClientFormData, Gender } from '../types';
import { useUpdateClient } from '../hooks/useClients';

const GENDERS: Gender[] = ['Male', 'Female', 'Other', 'Prefer not to say'];
const GENDER_ICONS: Record<Gender, typeof User> = {
  Male: User,
  Female: User,
  Other: User,
  'Prefer not to say': User,
};

interface ClientProfileTabProps {
  client: Client;
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
  onClientUpdate: (updatedClient: Client) => void;
}

const getClientFormData = (client: Client): ClientFormData => ({
  firstName: client.firstName,
  lastName: client.lastName,
  email: client.email || '',
  phone: client.phone || '',
  birthDate: client.birthDate ? client.birthDate.split('T')[0] : '',
  gender: client.gender || 'Prefer not to say',
  address: client.address || '',
  notes: client.notes || '',
  marketingOptIn: client.marketingOptIn,
  source: client.source || 'Walk-in',
});

export function ClientProfileTab({ client, isEditing, onEditingChange, onClientUpdate }: ClientProfileTabProps) {
  const [editData, setEditData] = useState<ClientFormData>(() => getClientFormData(client));
  const [saveError, setSaveError] = useState<string | null>(null);
  const clientRef = useRef(client);
  clientRef.current = client;

  const updateMutation = useUpdateClient();

  useEffect(() => {
    if (!isEditing) return;
    setEditData(getClientFormData(clientRef.current));
    setSaveError(null);
  }, [isEditing]);

  const handleEdit = () => {
    onEditingChange(true);
  };

  const handleSave = async () => {
    setSaveError(null);
    try {
      await updateMutation.mutateAsync({ id: client.id, data: editData });
      onClientUpdate({ ...client, ...editData } as Client);
      onEditingChange(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to update client');
    }
  };

  const handleCancel = () => {
    setEditData(getClientFormData(client));
    setSaveError(null);
    onEditingChange(false);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const GenderIcon = GENDER_ICONS[client.gender || 'Prefer not to say'] || User;

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <Card>
        <CardContent className="py-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-primary-100 rounded-xl">
              <User className="h-8 w-8 text-primary-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-neutral-900">
                  {client.firstName} {client.lastName}
                </h3>
                <Badge variant={client.marketingOptIn ? 'success' : 'neutral'}>
                  {client.marketingOptIn ? 'Marketing Opt-in' : 'No Marketing'}
                </Badge>
              </div>
              <p className="text-neutral-500 font-mono">{client.code}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant={isEditing ? 'primary' : 'secondary'}
                onClick={() => isEditing ? handleCancel() : handleEdit()}
                disabled={updateMutation.isPending}
              >
                {isEditing ? (
                  <>
                    <X className="h-4 w-4" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Edit2 className="h-4 w-4" />
                    Edit Profile
                  </>
                )}
              </Button>
              {isEditing && (
                <Button
                  onClick={handleSave}
                  loading={updateMutation.isPending}
                  disabled={updateMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  Save
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Form / Display */}
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
              {saveError && (
                <p role="alert" className="text-sm text-red-600">{saveError}</p>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  label="First Name *"
                  value={editData.firstName}
                  onChange={(e) => setEditData({ ...editData, firstName: e.target.value })}
                  placeholder="First name"
                  required
                />
                <Input
                  label="Last Name *"
                  value={editData.lastName}
                  onChange={(e) => setEditData({ ...editData, lastName: e.target.value })}
                  placeholder="Last name"
                  required
                />
                <label className="block text-sm font-medium text-neutral-700 mb-1">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    type="email"
                    value={editData.email}
                    onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="email@example.com"
                  />
                </div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Phone</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    type="tel"
                    value={editData.phone}
                    onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="+63 9XX XXX XXXX"
                  />
                </div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Birth Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    type="date"
                    value={editData.birthDate}
                    onChange={(e) => setEditData({ ...editData, birthDate: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    max={new Date().toISOString().split('T')[0]}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Gender</label>
                  <select
                    value={editData.gender}
                    onChange={(e) => setEditData({ ...editData, gender: e.target.value as Gender })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Address</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                    <textarea
                      value={editData.address}
                      onChange={(e) => setEditData({ ...editData, address: e.target.value })}
                      rows={2}
                      className="w-full pl-10 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                      placeholder="Street, City, Province"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
                  <textarea
                    value={editData.notes}
                    onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                    placeholder="Internal notes about this client..."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Source</label>
                  <select
                    value={editData.source}
                    onChange={(e) => setEditData({ ...editData, source: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="Walk-in">Walk-in</option>
                    <option value="Referral">Referral</option>
                    <option value="Website">Website</option>
                    <option value="Social Media">Social Media</option>
                    <option value="Google Search">Google Search</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editData.marketingOptIn}
                      onChange={(e) => setEditData({ ...editData, marketingOptIn: e.target.checked })}
                      className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-neutral-700">
                      Subscribe to marketing communications (SMS, email)
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
                <Button type="button" variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button type="submit" loading={updateMutation.isPending}>
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </form>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="text-sm text-neutral-500">First Name</label>
                <p className="text-neutral-900 font-medium">{client.firstName}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Last Name</label>
                <p className="text-neutral-900 font-medium">{client.lastName}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Email</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Mail className="h-4 w-4 text-neutral-400" />
                  {client.email || '—'}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Phone</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Phone className="h-4 w-4 text-neutral-400" />
                  {client.phone || '—'}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Birth Date</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Calendar className="h-4 w-4 text-neutral-400" />
                  {formatDate(client.birthDate)}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Gender</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <GenderIcon className="h-4 w-4 text-neutral-400" />
                  {client.gender || '—'}
                </p>
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="text-sm text-neutral-500">Address</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <MapPin className="h-4 w-4 text-neutral-400" />
                  {client.address || '—'}
                </p>
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="text-sm text-neutral-500">Notes</label>
                <p className="text-neutral-900">{client.notes || '—'}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Source</label>
                <p className="text-neutral-900">{client.source || '—'}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Marketing</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  {client.marketingOptIn ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      Opted in
                    </>
                  ) : (
                    'Opted out'
                  )}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Created</label>
                <p className="text-neutral-900">{formatDate(client.createdAt)}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Updated</label>
                <p className="text-neutral-900">{formatDate(client.updatedAt)}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Contact Quick Actions */}
      {!isEditing && (client.email || client.phone) && (
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {client.phone && (
                <a
                  href={`tel:${client.phone.replace(/\s/g, '')}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 text-neutral-900 rounded-lg hover:bg-neutral-200 transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
              )}
              {client.email && (
                <a
                  href={`mailto:${client.email}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 text-neutral-900 rounded-lg hover:bg-neutral-200 transition-colors"
                >
                  <Mail className="h-4 w-4" />
                  Email
                </a>
              )}
              <Button variant="secondary">
                <User className="h-4 w-4" />
                New Appointment
              </Button>
              <Button variant="secondary">
                <CheckCircle className="h-4 w-4" />
                New Order
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
