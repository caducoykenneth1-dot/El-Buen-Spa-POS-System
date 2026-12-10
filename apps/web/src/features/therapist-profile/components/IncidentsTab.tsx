'use client';

import { useState } from 'react';
import { Plus, AlertTriangle, MessageSquare, Award, X, Edit2, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../../components/ui/Skeleton';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Textarea } from '../../../components/ui/Textarea';
import { format, parseISO } from 'date-fns';
import { useTherapistIncidents, useCreateIncident } from '../hooks/useTherapistProfile';
import type { Incident } from '../types';

interface IncidentsTabProps {
  staffId: string;
  staffName?: string;
}

const incidentConfig = {
  MISHAP: { label: 'Mishap', icon: AlertTriangle, color: 'bg-red-100 text-red-700 border-red-200', badge: 'danger' as const },
  COMPLAINT: { label: 'Complaint', icon: MessageSquare, color: 'bg-yellow-100 text-yellow-700 border-yellow-200', badge: 'warning' as const },
  COMMENDATION: { label: 'Commendation', icon: Award, color: 'bg-green-100 text-green-700 border-green-200', badge: 'success' as const },
} as const;

type IncidentType = keyof typeof incidentConfig;

export function IncidentsTab({ staffId }: IncidentsTabProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [formData, setFormData] = useState({
    type: 'MISHAP' as Incident['type'],
    description: '',
    date: format(new Date(), 'yyyy-MM-dd'),
  });

  const { data: incidents = [], isLoading, refetch } = useTherapistIncidents(staffId);
  const createIncidentMutation = useCreateIncident(staffId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createIncidentMutation.mutateAsync(formData);
      toast.success(editingIncident ? 'Incident updated' : 'Incident created');
      closeModal();
      refetch();
    } catch (error) {
      toast.error('Failed to save incident');
    }
  };

  const openModal = (incident?: Incident) => {
    if (incident) {
      setEditingIncident(incident);
      setFormData({
        type: incident.type,
        description: incident.description,
        date: format(parseISO(incident.date), 'yyyy-MM-dd'),
      });
    } else {
      setEditingIncident(null);
      setFormData({ type: 'MISHAP', description: '', date: format(new Date(), 'yyyy-MM-dd') });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingIncident(null);
  };

  const handleDelete = async (_incidentId: string) => {
    if (!confirm('Are you sure you want to delete this incident?')) return;
    // TODO: Implement delete API
    toast.error('Delete not implemented yet');
  };

  if (isLoading) {
    return <div className="space-y-5" role="status" aria-label="Loading incidents"><div className="grid grid-cols-3 gap-4">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div><SkeletonRows rows={5} /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {(['MISHAP', 'COMPLAINT', 'COMMENDATION'] as const).map((type) => {
          const count = incidents.filter(i => i.type === type).length;
          const config = incidentConfig[type];
          return (
            <Card key={type} className="p-4 border-l-4" style={{ borderLeftColor: config.color.replace('bg-', '').replace('text-', '').replace('border-', '') }}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${config.color.replace('text-', 'bg-').replace('border-', '')}`}>
                  <config.icon className="h-5 w-5" style={{ color: config.color.replace('bg-', '').replace('text-', '').replace('border-', '') }} />
                </div>
                <div>
                  <p className="text-sm text-neutral-500">{config.label}s</p>
                  <p className="text-2xl font-bold text-neutral-900">{count}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Incidents List */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-neutral-900">Incident Log</h3>
          <Button onClick={() => openModal()}>
            <Plus className="h-4 w-4 mr-1" />
            Add Incident
          </Button>
        </div>

        {incidents.length === 0 ? (
          <div className="text-center py-12 text-neutral-500">
            <AlertTriangle className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg">No incidents recorded</p>
            <p className="text-sm">Click "Add Incident" to log a new entry</p>
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((incident) => {
              const config = incidentConfig[incident.type as IncidentType];
              return (
                <div
                  key={incident.id}
                  className="flex items-start gap-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors"
                >
                  <div className={`p-3 rounded-lg ${config.color}`}>
                    <config.icon className="h-6 w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={config.badge} className="gap-1">
                        <config.icon className="h-3 w-3" />
                        {config.label}
                      </Badge>
                      <span className="text-sm text-neutral-500">
                        {format(parseISO(incident.date), 'MMM d, yyyy')}
                      </span>
                    </div>
                    <p className="text-neutral-900">{incident.description}</p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Logged by {incident.createdBy.fullName} · {format(parseISO(incident.createdAt), 'MMM d, yyyy HH:mm')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openModal(incident)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(incident.id)} className="text-red-600 hover:text-red-700">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-neutral-200">
              <h3 className="text-lg font-semibold text-neutral-900">
                {editingIncident ? 'Edit Incident' : 'Add Incident'}
              </h3>
              <Button variant="ghost" size="sm" onClick={closeModal}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div>
                <Label htmlFor="type">Type</Label>
                <select
                  id="type"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as Incident['type'] })}
                  className="mt-1 w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="MISHAP">Mishap</option>
                  <option value="COMPLAINT">Complaint</option>
                  <option value="COMMENDATION">Commendation</option>
                </select>
              </div>
              <div>
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  required
                  placeholder="Describe the incident..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-200">
                <Button type="button" variant="secondary" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createIncidentMutation.isPending}>
                  {createIncidentMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { toast } from 'sonner';
