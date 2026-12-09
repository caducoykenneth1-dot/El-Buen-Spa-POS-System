import { useState } from 'react';
import { GripVertical, ArrowUp, ArrowDown, RotateCcw, Loader2, Shield, Users } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { useRotationQueue, useUpdateRotationPositions, useResetRotationToSeniority } from '../hooks/useStaff';
import type { Staff } from '../types';

interface RotationQueueManagerProps {
  isAdmin?: boolean;
}

export function RotationQueueManager({ isAdmin = true }: RotationQueueManagerProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const { data: therapists = [], isLoading, refetch } = useRotationQueue();
  const updatePositionsMutation = useUpdateRotationPositions();
  const resetMutation = useResetRotationToSeniority();

  const isPresent = (therapist: Staff) => therapist.status === 'ACTIVE';

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (draggedId && draggedId !== targetId) {
      const draggedIndex = therapists.findIndex(t => t.id === draggedId);
      const targetIndex = therapists.findIndex(t => t.id === targetId);

      if (draggedIndex !== -1 && targetIndex !== -1) {
        const newTherapists = [...therapists];
        const [removed] = newTherapists.splice(draggedIndex, 1);
        newTherapists.splice(targetIndex, 0, removed);

        // Save the new positions
        const updates = newTherapists.map((t, index) => ({
          id: t.id,
          rotationPosition: index + 1,
        }));

        updatePositionsMutation.mutate(updates, {
          onSuccess: () => refetch(),
        });
      }
    }
    setDraggedId(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
  };

  const handleResetToSeniority = async () => {
    try {
      await resetMutation.mutateAsync();
      refetch();
      setShowResetConfirm(false);
    } catch (err) {
      console.error('Failed to reset rotation:', err);
      alert('Failed to reset rotation to seniority');
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-600 mx-auto mb-2" />
          <p className="text-neutral-500">Loading rotation queue...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Therapist Rotation Queue
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowResetConfirm(true)}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Reset to Seniority
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-neutral-500 mb-4">
            Drag and drop to reorder the rotation queue. The therapist at position #1 gets the next walk-in client.
            <span className="ml-2 px-2 py-0.5 rounded text-xs bg-primary-100 text-primary-700">Admin only</span>
          </p>

          {/* Queue List */}
          <div className="space-y-2">
            {therapists.length === 0 ? (
              <div className="text-center py-8 text-neutral-500">
                <Users className="h-12 w-12 mx-auto mb-2 text-neutral-300" />
                <p>No active therapists found</p>
              </div>
            ) : (
              therapists.map((therapist, index) => (
                <div
                  key={therapist.id}
                  draggable={isAdmin}
                  onDragStart={(e) => handleDragStart(e, therapist.id)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, therapist.id)}
                  onDragEnd={handleDragEnd}
                  className={`flex items-center gap-4 p-4 bg-white rounded-lg border transition-all ${
                    draggedId === therapist.id ? 'border-primary-300 bg-primary-50 opacity-75' :
                    index === 0 ? 'border-green-200 bg-green-50' :
                    'border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {/* Position Number */}
                  <div className="flex-shrink-0 w-12 text-center">
                    {index === 0 ? (
                      <Badge variant="success" className="text-lg px-3 py-1">
                        #{index + 1}
                      </Badge>
                    ) : (
                      <span className="text-xl font-bold text-neutral-400">#{index + 1}</span>
                    )}
                  </div>

                  {/* Drag Handle */}
                  {isAdmin && (
                    <button
                      type="button"
                      className="p-1 text-neutral-400 hover:text-neutral-600 cursor-grab active:cursor-grabbing"
                      aria-label="Drag to reorder"
                    >
                      <GripVertical className="h-5 w-5" />
                    </button>
                  )}

                  {/* Therapist Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-neutral-900 truncate">{therapist.fullName}</p>
                    <p className="text-sm text-neutral-500 font-mono">{therapist.employeeCode}</p>
                  </div>

                  {/* Status Badge */}
                  <Badge variant={isPresent(therapist) ? 'success' : 'neutral'}>
                    {isPresent(therapist) ? 'On Duty' : 'Off Duty'}
                  </Badge>

                  {/* Move Buttons (fallback for non-drag) */}
                  {isAdmin && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (index > 0) {
                            const newTherapists = [...therapists];
                            const [removed] = newTherapists.splice(index, 1);
                            newTherapists.splice(index - 1, 0, removed);
                            const updates = newTherapists.map((t, i) => ({
                              id: t.id,
                              rotationPosition: i + 1,
                            }));
                            updatePositionsMutation.mutate(updates, { onSuccess: () => refetch() });
                          }
                        }}
                        disabled={index === 0 || updatePositionsMutation.isPending}
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (index < therapists.length - 1) {
                            const newTherapists = [...therapists];
                            const [removed] = newTherapists.splice(index, 1);
                            newTherapists.splice(index + 1, 0, removed);
                            const updates = newTherapists.map((t, i) => ({
                              id: t.id,
                              rotationPosition: i + 1,
                            }));
                            updatePositionsMutation.mutate(updates, { onSuccess: () => refetch() });
                          }
                        }}
                        disabled={index === therapists.length - 1 || updatePositionsMutation.isPending}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  {/* Next in Queue Indicator */}
                  {index === 0 && (
                    <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-green-100 text-green-700 text-xs font-medium">
                      <Shield className="h-3 w-3" />
                      Next
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Client Request Override Setting */}
          <div className="mt-6 pt-6 border-t border-neutral-200">
            <h4 className="font-medium text-neutral-900 mb-3">Client Request Override</h4>
            <p className="text-sm text-neutral-500 mb-3">
              When a client requests a specific therapist, how should it affect the rotation queue?
            </p>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="override" className="w-4 h-4 text-primary-600 border-neutral-300" defaultChecked />
                <span className="text-sm text-neutral-700">Hold Position — Therapist keeps their queue position</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="override" className="w-4 h-4 text-primary-600 border-neutral-300" />
                <span className="text-sm text-neutral-700">Count as Turn — Therapist moves to end of queue</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reset Confirmation Modal */}
      <Modal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        title="Reset Rotation to Seniority"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <RotateCcw className="h-6 w-6 text-yellow-600" />
            <div>
              <p className="font-medium text-yellow-800">This will reorder all therapists by hire date.</p>
              <p className="text-sm text-yellow-700">The most senior therapist (earliest hire date) will be position #1.</p>
            </div>
          </div>
          <p className="text-sm text-neutral-600">This action cannot be undone. Are you sure you want to proceed?</p>
          <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
            <Button variant="secondary" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleResetToSeniority} loading={resetMutation.isPending}>
              Yes, Reset to Seniority
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}