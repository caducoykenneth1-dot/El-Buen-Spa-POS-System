import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock, RotateCcw, UserCheck, UserX } from 'lucide-react';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { AttendanceCheckInModal } from '../live-dashboard/AttendanceCheckInModal';

interface TodayAttendanceRecord {
  staffId: string;
  employeeCode: string;
  fullName: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  timeIn?: string | null;
  timeOut?: string | null;
  isCheckedIn: boolean;
}

const STATUS_LABELS: Record<TodayAttendanceRecord['status'], string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  ON_LEAVE: 'On leave',
};

const STATUS_VARIANTS: Record<TodayAttendanceRecord['status'], 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  PRESENT: 'success',
  ABSENT: 'danger',
  LATE: 'warning',
  HALF_DAY: 'info',
  ON_LEAVE: 'neutral',
};

function formatTime(value?: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AttendancePage() {
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const { data = [], isLoading, isError, error, refetch } = useQuery<TodayAttendanceRecord[]>({
    queryKey: ['attendance', 'today'],
    queryFn: async () => {
      const response = await api.get<TodayAttendanceRecord[]>('/attendance/today');
      return response.data;
    },
    refetchInterval: 30000,
  });

  const presentCount = data.filter((record) =>
    record.status === 'PRESENT' || record.status === 'LATE',
  ).length;

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-900">
            <CalendarCheck className="h-6 w-6" />
            Staff Attendance
          </h1>
          <p className="text-neutral-500">Review today’s therapist attendance and check staff in.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void refetch()} disabled={isLoading}>
            <RotateCcw className="h-4 w-4" />
            Refresh
          </Button>
          <Button variant="primary" onClick={() => setIsCheckInModalOpen(true)}>
            <UserCheck className="h-4 w-4" />
            Check-In Staff
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 py-4">
          <span className="flex items-center gap-2 text-sm text-neutral-700">
            <UserCheck className="h-4 w-4 text-green-600" />
            Present: {presentCount}
          </span>
          <span className="flex items-center gap-2 text-sm text-neutral-700">
            <UserX className="h-4 w-4 text-red-600" />
            Not checked in: {Math.max(data.length - presentCount, 0)}
          </span>
          <span className="text-sm text-neutral-500">Active therapists: {data.length}</span>
        </CardContent>
      </Card>

      {isError ? (
        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
          <p role="alert">
            Unable to load attendance: {error instanceof Error ? error.message : 'Please try again.'}
          </p>
          <Button variant="secondary" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading today's attendance">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="rounded-xl border border-neutral-200 bg-white p-5"><div className="mb-4 flex items-center gap-3"><Skeleton className="h-10 w-10 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div><Skeleton className="h-8 w-full" /></div>)}
        </div>
      ) : data.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-neutral-500">
            No active therapists are assigned to this branch.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((record) => (
            <Card key={record.staffId}>
              <CardContent className="flex items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium text-neutral-900">{record.fullName}</p>
                  <p className="text-sm text-neutral-500">{record.employeeCode}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                    <Clock className="h-3 w-3" />
                    In: {formatTime(record.timeIn)}
                    {record.timeOut && ` · Out: ${formatTime(record.timeOut)}`}
                  </p>
                </div>
                <Badge variant={STATUS_VARIANTS[record.status]}>{STATUS_LABELS[record.status]}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AttendanceCheckInModal
        isOpen={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
        onSuccess={() => {
          void refetch();
          setIsCheckInModalOpen(false);
        }}
      />
    </div>
  );
}
