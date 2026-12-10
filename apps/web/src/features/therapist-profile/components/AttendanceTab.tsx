'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Clock, User, AlertCircle, CheckCircle, MinusCircle, Circle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { Badge } from '../../../components/ui/Badge';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, addMonths, subMonths, isSameMonth, isToday, isSameDay, parseISO } from 'date-fns';
import { useTherapistAttendance } from '../hooks/useTherapistProfile';
import type { AttendanceRecord } from '../types';

interface AttendanceTabProps {
  staffId: string;
}

const statusConfig = {
  PRESENT: { label: 'Present', icon: CheckCircle, color: 'bg-green-500', badge: 'success' as const },
  ABSENT: { label: 'Absent', icon: MinusCircle, color: 'bg-red-500', badge: 'danger' as const },
  LATE: { label: 'Late', icon: AlertCircle, color: 'bg-yellow-500', badge: 'warning' as const },
  HALF_DAY: { label: 'Half Day', icon: Circle, color: 'bg-blue-500', badge: 'info' as const },
  ON_LEAVE: { label: 'On Leave', icon: User, color: 'bg-purple-500', badge: 'neutral' as const },
} as const;

type StatusKey = keyof typeof statusConfig;

export function AttendanceTab({ staffId }: AttendanceTabProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const { data: attendanceData, isLoading } = useTherapistAttendance(staffId, {
    preset: 'custom',
    from: format(startOfMonth(currentMonth), 'yyyy-MM-dd'),
    to: format(endOfMonth(currentMonth), 'yyyy-MM-dd'),
  });

  const records = attendanceData?.records || [];
  const summary = attendanceData?.summary || {
    totalDays: 0, present: 0, late: 0, absent: 0, halfDay: 0, onLeave: 0, totalHours: 0
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getRecordForDate = (date: Date): AttendanceRecord | undefined => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return records.find(r => r.date === dateStr);
  };

  const record = selectedDate ? getRecordForDate(selectedDate) : null;
  const selectedRecordConfig = record ? statusConfig[record.status as StatusKey] : null;

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  if (isLoading) {
    return <div className="space-y-5" role="status" aria-label="Loading attendance"><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div><Skeleton className="h-96 rounded-xl" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100">
              <CheckCircle className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Present</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.present}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-yellow-100">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Late</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.late}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100">
              <MinusCircle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Absent</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.absent}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100">
              <Clock className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Hours</p>
              <p className="text-2xl font-bold text-neutral-900">{summary.totalHours.toFixed(1)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Calendar */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="sm" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h3 className="text-lg font-semibold text-neutral-900">
            {format(currentMonth, 'MMMM yyyy')}
          </h3>
          <Button variant="ghost" size="sm" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <div key={day} className="text-center text-xs font-medium text-neutral-500 py-2">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const record = getRecordForDate(day);
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isSelected = selectedDate && isSameDay(day, selectedDate);
            const isTodayDate = isToday(day);

            const config = record ? statusConfig[record.status as StatusKey] : null;

            return (
              <button
                key={day.toISOString()}
                onClick={() => {
                  setSelectedDate(day);
                  setShowDetails(true);
                }}
                className={`
                  aspect-square flex flex-col items-center justify-center text-sm rounded-lg transition-all
                  ${!isCurrentMonth ? 'text-neutral-300' : 'text-neutral-900 hover:bg-neutral-100'}
                  ${isSelected ? 'ring-2 ring-primary-500 bg-primary-50' : ''}
                  ${isTodayDate && !isSelected ? 'ring-2 ring-primary-500' : ''}
                  ${config ? `bg-${config.color.replace('bg-', '')}/10` : ''}
                `}
                disabled={!isCurrentMonth}
              >
                <span className="font-medium">{format(day, 'd')}</span>
                {record && config && (
                  <div className="w-1.5 h-1.5 rounded-full mt-1" style={{ backgroundColor: config.color.replace('bg-', '') }} />
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Detail Panel */}
      {showDetails && selectedDate && (
        <Card className="p-4 animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-neutral-900">
              {format(selectedDate, 'EEEE, MMMM d, yyyy')}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setShowDetails(false)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {record ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-lg">
                <div className={`p-2 rounded-lg ${selectedRecordConfig?.color}`}>
                  {selectedRecordConfig && <selectedRecordConfig.icon className="h-5 w-5 text-white" />}
                </div>
                <div>
                  <p className="font-semibold text-neutral-900">{selectedRecordConfig?.label}</p>
                  <p className="text-sm text-neutral-500">
                    {record.timeIn && `In: ${format(parseISO(record.timeIn), 'HH:mm')}`}
                    {record.timeOut && ` • Out: ${format(parseISO(record.timeOut), 'HH:mm')}`}
                    {record.breakMin && ` • Break: ${record.breakMin}min`}
                  </p>
                </div>
              </div>

              {record.notes && (
                <div className="p-3 bg-neutral-50 rounded-lg">
                  <p className="text-sm text-neutral-500">Notes:</p>
                  <p className="text-neutral-900">{record.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-neutral-500">
              <Calendar className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>No attendance record for this date</p>
            </div>
          )}
        </Card>
      )}

      {/* Records List */}
      <Card className="p-4">
        <h3 className="text-lg font-semibold text-neutral-900 mb-4">All Records</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Time In</th>
                <th className="py-2 px-3">Time Out</th>
                <th className="py-2 px-3">Hours</th>
                <th className="py-2 px-3">Notes</th>
              </tr>
            </thead>
            <tbody>
              {records
                .sort((a: AttendanceRecord, b: AttendanceRecord) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((record: AttendanceRecord) => {
                  const config = statusConfig[record.status as StatusKey];
                  const hours = record.timeIn && record.timeOut
                    ? ((new Date(record.timeOut).getTime() - new Date(record.timeIn).getTime()) / 3600000 - record.breakMin / 60).toFixed(1)
                    : '-';
                  return (
                    <tr key={record.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                      <td className="py-2 px-3 font-medium">{format(parseISO(record.date), 'MMM d, yyyy')}</td>
                      <td className="py-2 px-3">
                        <Badge variant={config.badge} className="gap-1">
                          <config.icon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-neutral-500">{record.timeIn ? format(parseISO(record.timeIn), 'HH:mm') : '-'}</td>
                      <td className="py-2 px-3 text-neutral-500">{record.timeOut ? format(parseISO(record.timeOut), 'HH:mm') : '-'}</td>
                      <td className="py-2 px-3 font-medium">{hours}</td>
                      <td className="py-2 px-3 text-neutral-500 truncate max-w-xs">{record.notes || '-'}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
