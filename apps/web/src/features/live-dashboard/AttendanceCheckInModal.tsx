import { useState, useEffect } from 'react';
import { Check, UserCheck, UserX, Loader2, AlertCircle } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { db } from '../../lib/db';
import { addToQueue } from '../../lib/syncQueue';
import api from '../../lib/api';
import { useAuthStore } from '../../stores/authStore';

interface TherapistAttendance {
  staffId: string;
  employeeCode: string;
  fullName: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  isCheckedIn: boolean;
  attendanceId?: string;
}

interface AttendanceCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AttendanceCheckInModal({ isOpen, onClose, onSuccess }: AttendanceCheckInModalProps) {
  const [therapists, setTherapists] = useState<TherapistAttendance[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { accessToken } = useAuthStore();

  const fetchTodayAttendance = async () => {
    try {
      setLoading(true);
      const response = await api.get('/attendance/today', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setTherapists(response.data);
    } catch (err: any) {
      setError('Failed to load attendance. Please try again.');
      console.error('Failed to fetch attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = (staffId: string) => {
    setTherapists(prev =>
      prev.map(t =>
        t.staffId === staffId
          ? { ...t, status: t.status === 'PRESENT' ? 'ABSENT' : 'PRESENT' }
          : t
      )
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);

      const attendanceData = therapists.map(t => ({
        staffId: t.staffId,
        status: t.status,
      }));

      // Try to send to server
      try {
        const response = await api.post(
          '/attendance/check-in',
          { attendance: attendanceData },
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        // Mark as synced in IndexedDB
        await Promise.all(
          response.data.attendance.map((a: any) => {
            if (a.attendanceId) {
              return db.attendance.update(a.attendanceId, { synced: true });
            }
            return db.attendance.add({
              id: a.id,
              staffId: a.staffId,
              date: response.data.date,
              status: a.status,
              timeIn: a.timeIn,
              breakMin: 0,
              synced: true,
            });
          })
        );

        // Update local therapists cache
        await Promise.all(
          therapists.map(t =>
            db.therapists.update(t.staffId, {
              isPresent: t.status === 'PRESENT' || t.status === 'LATE',
              synced: true,
            })
          )
        );

        onSuccess();
        onClose();
      } catch (networkError: any) {
        // Offline: save to IndexedDB and add to sync queue
        if (!navigator.onLine || networkError.code === 'ERR_NETWORK' || networkError.message?.includes('Network Error')) {
          const today = new Date().toISOString().split('T')[0];

          // Save attendance records locally
          await Promise.all(
            attendanceData.map(async ({ staffId, status }) => {
              const existing = await db.attendance.where('[staffId+date]').equals([staffId, today]).first();
              const attendanceRecord = {
                id: existing?.id || crypto.randomUUID(),
                staffId,
                date: today,
                status,
                timeIn: (status === 'PRESENT' || status === 'LATE') ? new Date().toISOString() : undefined,
                breakMin: 0,
                notes: status === 'ABSENT' ? 'Marked absent at shift open (offline)' : undefined,
                synced: false,
              };

              await db.attendance.put(attendanceRecord);
              addToQueue('create', 'attendance', attendanceRecord.id, attendanceRecord);
            })
          );

          // Update therapists locally
          await Promise.all(
            therapists.map(t =>
              db.therapists.update(t.staffId, {
                isPresent: t.status === 'PRESENT' || t.status === 'LATE',
                synced: false,
              })
            )
          );

          onSuccess();
          onClose();
        } else {
          throw networkError;
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save attendance. Please try again.');
      console.error('Failed to save attendance:', err);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTodayAttendance();
    }
  }, [isOpen]);

  const presentCount = therapists.filter(t => t.status === 'PRESENT' || t.status === 'LATE').length;
  const totalCount = therapists.length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Attendance Check-In" size="lg">
      <div className="space-y-4">
        {/* Header Info */}
        <div className="flex items-center justify-between p-4 bg-neutral-50 rounded-lg">
          <div>
            <p className="text-sm font-medium text-neutral-900">Shift Opening</p>
            <p className="text-sm text-neutral-500">
              {presentCount} of {totalCount} therapists present
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full">
              <UserCheck className="h-3 w-3 inline mr-1" /> Present: {presentCount}
            </span>
            <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full">
              <UserX className="h-3 w-3 inline mr-1" /> Absent: {totalCount - presentCount}
            </span>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Therapist List */}
        <div className="max-h-96 overflow-y-auto space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
            </div>
          ) : therapists.length === 0 ? (
            <div className="text-center py-8 text-neutral-500">
              No therapists found for this branch.
            </div>
          ) : (
            therapists.map(therapist => (
              <Card
                key={therapist.staffId}
                className="p-3 hover:bg-neutral-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-primary-700 font-medium">
                        {therapist.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-neutral-900">{therapist.fullName}</p>
                      <p className="text-xs text-neutral-500">{therapist.employeeCode}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleToggleStatus(therapist.staffId)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        therapist.status === 'PRESENT' || therapist.status === 'LATE'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {therapist.status === 'PRESENT' || therapist.status === 'LATE' ? (
                        <>
                          <UserCheck className="h-4 w-4" />
                          Present
                        </>
                      ) : (
                        <>
                          <UserX className="h-4 w-4" />
                          Absent
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={saving || loading}
            loading={saving}
            size="md"
          >
            <Check className="h-4 w-4" />
            Save & Open Shift
          </Button>
        </div>
      </div>
    </Modal>
  );
}