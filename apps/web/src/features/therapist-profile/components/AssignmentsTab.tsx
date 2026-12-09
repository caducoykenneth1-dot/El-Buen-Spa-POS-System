'use client';

import { useState } from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { format, parseISO, startOfDay, endOfDay, subDays, addDays } from 'date-fns';
import { useTherapistAppointments, useTherapistSessions } from '../hooks/useTherapistProfile';
import type { Appointment, Session } from '../types';

interface AssignmentsTabProps {
  staffId: string;
}

export function AssignmentsTab({ staffId }: AssignmentsTabProps) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  const { data: appointmentsData } = useTherapistAppointments(staffId, {
    preset: 'custom',
    from: format(startOfDay(subDays(selectedDate, 6)), 'yyyy-MM-dd'),
    to: format(endOfDay(addDays(selectedDate, 6)), 'yyyy-MM-dd'),
  });

  const { data: sessionsData } = useTherapistSessions(staffId, {
    preset: 'custom',
    from: format(startOfDay(subDays(selectedDate, 6)), 'yyyy-MM-dd'),
    to: format(endOfDay(addDays(selectedDate, 6)), 'yyyy-MM-dd'),
  });

  const appointments = appointmentsData?.records || [];
  const sessions = sessionsData?.records || [];

  const getAppointmentsForDate = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return appointments.filter(a => format(parseISO(a.startTime), 'yyyy-MM-dd') === dateStr);
  };

  const getSessionsForDate = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return sessions.filter(s => format(parseISO(s.startTime), 'yyyy-MM-dd') === dateStr);
  };

  const dayAppointments = getAppointmentsForDate(selectedDate);
  const daySessions = getSessionsForDate(selectedDate);

  const prevDay = () => setSelectedDate(subDays(selectedDate, 1));
  const nextDay = () => setSelectedDate(addDays(selectedDate, 1));
  const goToday = () => setSelectedDate(new Date());

  const renderDayView = () => (
    <>
      {/* Day View - Appointments */}
      <Card className="p-4">
        <h3 className="text-lg font-semibold text-neutral-900 mb-4 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-primary-600" />
          Appointments ({dayAppointments.length})
        </h3>
        {dayAppointments.length === 0 ? (
          <div className="text-center py-8 text-neutral-500">
            <Calendar className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>No appointments scheduled</p>
          </div>
        ) : (
          <div className="space-y-3">
            {dayAppointments
              .sort((a: Appointment, b: Appointment) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
              .map((appt) => {
                const statusConfig = {
                  BOOKED: { color: 'bg-blue-100 text-blue-700', icon: Clock },
                  CONFIRMED: { color: 'bg-green-100 text-green-700', icon: Calendar },
                  ARRIVED: { color: 'bg-yellow-100 text-yellow-700', icon: Calendar },
                  IN_SERVICE: { color: 'bg-purple-100 text-purple-700', icon: Clock },
                  COMPLETED: { color: 'bg-gray-100 text-gray-700', icon: Calendar },
                  CANCELLED: { color: 'bg-red-100 text-red-700', icon: Clock },
                  NO_SHOW: { color: 'bg-orange-100 text-orange-700', icon: Clock },
                } as const;
                const config = statusConfig[appt.status as keyof typeof statusConfig] || statusConfig.BOOKED;
                return (
                  <div key={appt.id} className="flex items-center gap-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200">
                    <div className={`p-2 rounded-lg ${config.color}`}>
                      <config.icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-neutral-900">
                          {format(parseISO(appt.startTime), 'HH:mm')} - {format(parseISO(appt.endTime), 'HH:mm')}
                        </span>
                        <Badge variant="neutral" className="text-xs">{appt.code}</Badge>
                      </div>
                      <p className="text-sm text-neutral-600">
                        {appt.client.firstName} {appt.client.lastName}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        {appt.services.map(s => s.service.name).join(', ')}
                      </p>
                    </div>
                    <Badge variant={config.color.includes('green') ? 'success' : config.color.includes('red') ? 'danger' : config.color.includes('yellow') ? 'warning' : config.color.includes('purple') ? 'info' : 'neutral'}>
                      {appt.status}
                    </Badge>
                  </div>
                );
              })}
          </div>
        )}
      </Card>

      {/* Day View - Sessions */}
      <Card className="p-4">
        <h3 className="text-lg font-semibold text-neutral-900 mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary-600" />
          Sessions ({daySessions.length})
        </h3>
        {daySessions.length === 0 ? (
          <div className="text-center py-8 text-neutral-500">
            <Clock className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>No sessions recorded</p>
          </div>
        ) : (
          <div className="space-y-3">
            {daySessions
              .sort((a: Session, b: Session) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
              .map((session) => {
                const sessionStatusConfig = {
                  ACTIVE: { color: 'bg-green-100 text-green-700', label: 'Active' },
                  PAUSED: { color: 'bg-yellow-100 text-yellow-700', label: 'Paused' },
                  COMPLETED: { color: 'bg-gray-100 text-gray-700', label: 'Completed' },
                  OVERTIME: { color: 'bg-orange-100 text-orange-700', label: 'Overtime' },
                } as const;
                const config = sessionStatusConfig[session.status];
                const duration = session.elapsedSeconds > 0
                  ? `${Math.floor(session.elapsedSeconds / 60)}m ${session.elapsedSeconds % 60}s`
                  : '-';
                return (
                  <div key={session.id} className="flex items-center gap-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200">
                    <div className={`p-2 rounded-lg ${config.color}`}>
                      <Clock className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-neutral-900">{session.code}</span>
                        <Badge variant={config.color.includes('green') ? 'success' : config.color.includes('orange') ? 'warning' : config.color.includes('yellow') ? 'warning' : 'neutral'}>
                          {config.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-neutral-600">
                        {session.appointment?.services[0]?.service?.name || 'Service'}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        Duration: {duration} / Planned: {session.durationMin}min
                        {session.overtimeSeconds > 0 && ` • Overtime: ${Math.floor(session.overtimeSeconds / 60)}m`}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </Card>
    </>
  );

  const renderWeekView = () => (
    <Card className="p-4">
      <h3 className="text-lg font-semibold text-neutral-900 mb-4">Week Overview</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-neutral-500">
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3">Appointments</th>
              <th className="py-2 px-3">Sessions</th>
              <th className="py-2 px-3">Hours</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 7 }, (_, i) => addDays(subDays(selectedDate, selectedDate.getDay() === 0 ? 6 : selectedDate.getDay() - 1), i))
              .map((date) => {
                const dayAppts = getAppointmentsForDate(date);
                const daySess = getSessionsForDate(date);
                const hours = daySess.reduce((sum: number, s: Session) => sum + s.elapsedSeconds / 3600, 0);
                return (
                  <tr key={date.toISOString()} className="border-b border-neutral-100 hover:bg-neutral-50">
                    <td className="py-2 px-3 font-medium">
                      {format(date, 'EEE, MMM d')}
                      {isToday(date) && <span className="ml-2 text-xs text-primary-600 font-medium">Today</span>}
                    </td>
                    <td className="py-2 px-3">{dayAppts.length}</td>
                    <td className="py-2 px-3">{daySess.length}</td>
                    <td className="py-2 px-3 font-medium">{hours.toFixed(1)}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Date Navigation */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={prevDay}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button variant="ghost" size="sm" onClick={nextDay}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="text-center">
            <p className="text-sm text-neutral-500">{format(selectedDate, 'EEEE')}</p>
            <p className="text-xl font-semibold text-neutral-900">{format(selectedDate, 'MMMM d, yyyy')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={viewMode === 'day' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('day')}
            >
              Day
            </Button>
            <Button
              variant={viewMode === 'week' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('week')}
            >
              Week
            </Button>
          </div>
        </div>
      </Card>

      {viewMode === 'day' ? renderDayView() : renderWeekView()}
    </div>
  );
}

function isToday(date: Date) {
  const today = new Date();
  return date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
}