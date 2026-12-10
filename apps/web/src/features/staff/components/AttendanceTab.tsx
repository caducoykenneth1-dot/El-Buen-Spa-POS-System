import { useState, useMemo } from 'react';
import { Calendar, CheckCircle, XCircle, Clock, MinusCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { useStaffAttendance, useTodayAttendance, useCheckInAttendance, useUpdateAttendance } from '../hooks/useStaff';
import type { Attendance, AttendanceStatus } from '../types';
import { SkeletonRows } from '../../../components/ui/Skeleton';

interface AttendanceTabProps {
  staffId: string;
  staffName?: string;
}

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half Day',
  ON_LEAVE: 'On Leave',
};

const STATUS_COLORS: Record<AttendanceStatus, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  PRESENT: 'success',
  ABSENT: 'danger',
  LATE: 'warning',
  HALF_DAY: 'info',
  ON_LEAVE: 'neutral',
};

const STATUS_ICONS: Record<AttendanceStatus, React.ReactNode> = {
  PRESENT: <CheckCircle className="h-3 w-3" />,
  ABSENT: <XCircle className="h-3 w-3" />,
  LATE: <Clock className="h-3 w-3" />,
  HALF_DAY: <MinusCircle className="h-3 w-3" />,
  ON_LEAVE: <Calendar className="h-3 w-3" />,
};

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(timeStr?: string): string {
  if (!timeStr) return '—';
  const date = timeStr.includes('T') ? new Date(timeStr) : new Date(`2000-01-01T${timeStr}`);
  return date.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AttendanceTab({ staffId }: AttendanceTabProps) {
  const [viewDate, setViewDate] = useState(new Date());

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  // Date range for monthly view
  const startOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const endOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
  const dateFrom = startOfMonth.toISOString().split('T')[0];
  const dateTo = endOfMonth.toISOString().split('T')[0];

  const { data: attendanceData, isLoading, refetch } = useStaffAttendance(staffId, {
    dateFrom,
    dateTo,
    limit: 100,
  });

  const { data: todayAttendance = [] } = useTodayAttendance();
  const checkInMutation = useCheckInAttendance();
  const updateMutation = useUpdateAttendance();

  const todayRecord = todayAttendance.find(a => a.staffId === staffId);

  // Build calendar days
  const calendarDays = useMemo(() => {
    const days: (Date | null)[] = [];
    const firstDayOfMonth = startOfMonth.getDay(); // 0 = Sunday
    const daysInMonth = endOfMonth.getDate();

    // Previous month padding
    const prevMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 0);
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      days.push(new Date(prevMonth.getFullYear(), prevMonth.getMonth(), prevMonth.getDate() - i));
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(viewDate.getFullYear(), viewDate.getMonth(), i));
    }

    // Next month padding to fill 6 weeks (42 days)
    while (days.length < 42) {
      const nextDay = new Date(days[days.length - 1]!);
      nextDay.setDate(nextDay.getDate() + 1);
      days.push(nextDay);
    }

    return days;
  }, [viewDate]);

  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    attendanceData?.forEach(a => map.set(a.date, a));
    return map;
  }, [attendanceData]);

  // Monthly summary
  const summary = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      PRESENT: 0,
      ABSENT: 0,
      LATE: 0,
      HALF_DAY: 0,
      ON_LEAVE: 0,
    };
    attendanceData?.forEach(a => {
      if (a.date >= dateFrom && a.date <= dateTo) {
        counts[a.status]++;
      }
    });
    return counts;
  }, [attendanceData, dateFrom, dateTo]);

  const handleCheckIn = async () => {
    try {
      await checkInMutation.mutateAsync({
        staffId,
        date: todayStr,
        status: 'PRESENT',
        timeIn: new Date().toISOString(),
        breakMin: 0,
      });
      refetch();
    } catch (err) {
      console.error('Check-in failed:', err);
      alert('Failed to check in');
    }
  };

  const handleCheckOut = async (attendance: Attendance) => {
    try {
      await updateMutation.mutateAsync({
        id: attendance.id,
        data: {
          timeOut: new Date().toISOString(),
          status: 'PRESENT',
        },
      });
      refetch();
    } catch (err) {
      console.error('Check-out failed:', err);
      alert('Failed to check out');
    }
  };

  const handleDateClick = (date: Date | null) => {
    if (!date) return;
    const dateStr = date.toISOString().split('T')[0];
    const record = attendanceMap.get(dateStr);
    // Could open a detail modal here if needed
    console.log('Date clicked:', dateStr, record);
  };

  const navigateMonth = (delta: number) => {
    setViewDate(d => {
      const newDate = new Date(d);
      newDate.setMonth(newDate.getMonth() + delta);
      return newDate;
    });
  };

  const getDayStatus = (date: Date | null): AttendanceStatus | null => {
    if (!date) return null;
    const dateStr = date.toISOString().split('T')[0];
    const record = attendanceMap.get(dateStr);
    return record?.status || null;
  };

  const isToday = (date: Date | null) => {
    if (!date) return false;
    return date.toISOString().split('T')[0] === todayStr;
  };

  const isCurrentMonth = (date: Date | null) => {
    if (!date) return false;
    return date.getMonth() === viewDate.getMonth();
  };

  return (
    <div className="space-y-6">
      {/* Today's Status & Quick Actions */}
      <Card>
        <CardContent className="px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-sm text-neutral-500">Today's Status</p>
              <div className="flex items-center gap-3 mt-1">
                {todayRecord ? (
                  <>
                    <Badge variant={STATUS_COLORS[todayRecord.status]}>
                      {STATUS_ICONS[todayRecord.status]}
                      {STATUS_LABELS[todayRecord.status]}
                    </Badge>
                    <span className="text-sm text-neutral-500">
                      In: {formatTime(todayRecord.timeIn)}
                      {todayRecord.timeOut && ` • Out: ${formatTime(todayRecord.timeOut)}`}
                    </span>
                  </>
                ) : (
                  <Badge variant="neutral">Not checked in</Badge>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {!todayRecord && (
                <Button onClick={handleCheckIn} disabled={checkInMutation.isPending}>
                  <Calendar className="h-4 w-4 mr-1" />
                  Check In
                </Button>
              )}
              {todayRecord && todayRecord.status === 'PRESENT' && !todayRecord.timeOut && (
                <Button variant="secondary" onClick={() => handleCheckOut(todayRecord)} disabled={updateMutation.isPending}>
                  <Clock className="h-4 w-4 mr-1" />
                  Check Out
                </Button>
              )}
              <Button variant="ghost" onClick={() => setViewDate(new Date())}>
                <Calendar className="h-4 w-4 mr-1" />
                Today
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Summary */}
      <div className="grid gap-4 md:grid-cols-5">
        {([
          { key: 'PRESENT', label: 'Present', color: 'bg-green-100 text-green-600', icon: CheckCircle },
          { key: 'ABSENT', label: 'Absent', color: 'bg-red-100 text-red-600', icon: XCircle },
          { key: 'LATE', label: 'Late', color: 'bg-yellow-100 text-yellow-600', icon: Clock },
          { key: 'HALF_DAY', label: 'Half Day', color: 'bg-blue-100 text-blue-600', icon: MinusCircle },
          { key: 'ON_LEAVE', label: 'On Leave', color: 'bg-neutral-100 text-neutral-600', icon: Calendar },
        ] as const).map(({ key, label, color, icon: Icon }) => (
          <Card key={key}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className={`p-2 rounded-lg ${color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-neutral-900">{summary[key] || 0}</p>
                <p className="text-sm text-neutral-500">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Calendar View */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Attendance Calendar</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigateMonth(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-medium text-neutral-900 min-w-[150px] text-center">
              {viewDate.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
            </span>
            <Button variant="ghost" size="sm" onClick={() => navigateMonth(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center text-xs font-medium text-neutral-500 py-2">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((date, index) => {
              if (!date) return <div key={index} className="aspect-square" />;
              const status = getDayStatus(date);
              const currentMonth = isCurrentMonth(date);
              const todayFlag = isToday(date);

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleDateClick(date)}
                  className={`relative aspect-square p-1 rounded-lg transition-colors ${
                    !currentMonth ? 'text-neutral-300' : 'text-neutral-900 hover:bg-neutral-100'
                  } ${todayFlag ? 'ring-2 ring-primary-500' : ''} ${status ? 'bg-opacity-10' : ''}`}
                  disabled={!currentMonth && !status}
                >
                  <span className={`text-sm font-medium ${todayFlag ? 'text-primary-600' : ''}`}>
                    {date.getDate()}
                  </span>
                  {status && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          STATUS_COLORS[status] === 'success' ? 'bg-green-500' :
                          STATUS_COLORS[status] === 'danger' ? 'bg-red-500' :
                          STATUS_COLORS[status] === 'warning' ? 'bg-yellow-500' :
                          STATUS_COLORS[status] === 'info' ? 'bg-blue-500' : 'bg-neutral-500'
                        }`}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-neutral-200">
            {([
              { key: 'PRESENT', label: 'Present', color: 'bg-green-500' },
              { key: 'ABSENT', label: 'Absent', color: 'bg-red-500' },
              { key: 'LATE', label: 'Late', color: 'bg-yellow-500' },
              { key: 'HALF_DAY', label: 'Half Day', color: 'bg-blue-500' },
              { key: 'ON_LEAVE', label: 'On Leave', color: 'bg-neutral-500' },
            ] as const).map(({ key, label, color }) => (
              <span key={key} className="flex items-center gap-1 text-sm text-neutral-600">
                <span className={`w-3 h-3 rounded-full ${color}`} />
                {label}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Attendance History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-4" role="status" aria-label="Loading attendance history">
              <SkeletonRows rows={5} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Time In</th>
                    <th className="pb-3 font-medium">Time Out</th>
                    <th className="pb-3 font-medium">Break (min)</th>
                    <th className="pb-3 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {attendanceData?.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-neutral-500">
                        No attendance records for this period
                      </td>
                    </tr>
                  ) : (
                    [...(attendanceData ?? [])].sort((a, b) => b.date.localeCompare(a.date)).map((record) => (
                      <tr key={record.id} className="hover:bg-neutral-50">
                        <td className="px-6 py-4 font-medium text-neutral-900">{formatDate(record.date)}</td>
                        <td className="px-6 py-4">
                          <Badge variant={STATUS_COLORS[record.status]}>
                            {STATUS_ICONS[record.status]}
                            {STATUS_LABELS[record.status]}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{formatTime(record.timeIn)}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{formatTime(record.timeOut)}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{record.breakMin}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{record.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
