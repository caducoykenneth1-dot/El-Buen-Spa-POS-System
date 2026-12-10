import { useState, useCallback, useEffect } from 'react';
import { addDays, differenceInMinutes, endOfWeek, startOfDay, startOfWeek } from 'date-fns';
import { Activity, AlertCircle, Calendar, CalendarCheck, CheckCircle2, Plus, UserCheck } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarGrid } from './components/CalendarGrid';
import { AppointmentModal } from './components/AppointmentModal';
import { useAppointments, useClients, useServices, useStaff, useRooms, clientKeys } from './hooks/useAppointments';
import { useCalendar } from './hooks/useCalendar';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { api, offlineMutation } from '../../lib/api';
import type { Appointment, TimeSlot, CreateAppointmentData, UpdateAppointmentData, Client } from './types';
import type { AppointmentStatus } from './status-machine';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export function CalendarPage() {
  const { isOnline } = useOnlineStatus();
  const queryClient = useQueryClient();
  const calendar = useCalendar();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rangeStart = calendar.viewState.view === 'week'
    ? startOfWeek(calendar.viewState.selectedDate, { weekStartsOn: 1 })
    : startOfDay(calendar.viewState.selectedDate);
  const rangeEnd = calendar.viewState.view === 'week'
    ? addDays(endOfWeek(calendar.viewState.selectedDate, { weekStartsOn: 1 }), 1)
    : addDays(rangeStart, 1);

  // Data fetching hooks
  const { data: appointmentsData, isLoading: appointmentsLoading, refetch: refetchAppointments } = useAppointments({
    startDate: rangeStart.toISOString(),
    endDate: rangeEnd.toISOString(),
    staffId: calendar.viewState.selectedStaffId,
    roomId: calendar.viewState.selectedRoomId,
    limit: 500,
  });

  const { data: clientsData, isLoading: clientsLoading } = useClients();
  const { data: servicesData, isLoading: servicesLoading } = useServices(undefined, true);
  const { data: staffData, isLoading: staffLoading } = useStaff();
  const { data: roomsData, isLoading: roomsLoading } = useRooms();

  const appointments = appointmentsData?.data || [];
  const clients = clientsData?.data || [];
  const services = servicesData || [];
  const staff = staffData || [];
  const rooms = roomsData || [];
  const appointmentSummary = [
    {
      label: 'Appointments',
      value: appointments.length,
      icon: CalendarCheck,
      iconClass: 'bg-primary-50 text-primary-700',
    },
    {
      label: 'Awaiting arrival',
      value: appointments.filter((appointment) => ['BOOKED', 'CONFIRMED'].includes(appointment.status)).length,
      icon: UserCheck,
      iconClass: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'In service',
      value: appointments.filter((appointment) => appointment.status === 'IN_SERVICE').length,
      icon: Activity,
      iconClass: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Completed',
      value: appointments.filter((appointment) => appointment.status === 'COMPLETED').length,
      icon: CheckCircle2,
      iconClass: 'bg-green-50 text-green-700',
    },
  ];

  // Check for pending sync items
  useEffect(() => {
    const checkPendingSync = async () => {
      const { db } = await import('../../lib/db');
      const unsynced = await db.appointments.filter(a => !a.synced).toArray();
      setPendingSyncCount(unsynced.length);
    };
    checkPendingSync();
    const interval = setInterval(checkPendingSync, 10000);
    return () => clearInterval(interval);
  }, []);

  // Handle time slot click
  const handleTimeSlotClick = useCallback((slot: TimeSlot) => {
    calendar.openCreateModal(slot);
  }, [calendar]);

  // Handle appointment click
  const handleAppointmentClick = useCallback((appointment: Appointment) => {
    calendar.openEditModal(appointment);
  }, [calendar]);

  // Handle drag start
  const handleDragStart = useCallback((appointment: Appointment) => {
    calendar.handleDragStart(appointment);
  }, [calendar]);

  // Handle drop
  const handleDrop = useCallback(async (appointment: Appointment, targetSlot: TimeSlot) => {
    if (!targetSlot) return;

    const newStartTime = targetSlot.start.toISOString();
    const duration = differenceInMinutes(new Date(appointment.endTime), new Date(appointment.startTime));
    const newEndTime = new Date(targetSlot.start.getTime() + duration * 60000).toISOString();

    const updateData = {
      startTime: newStartTime,
      endTime: newEndTime,
      ...(targetSlot.staffId !== undefined
        ? { staffIds: targetSlot.staffId ? [targetSlot.staffId] : [] }
        : {}),
      roomId: targetSlot.roomId !== undefined ? targetSlot.roomId : appointment.roomId,
    };

    try {
      await offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: appointment.id,
        data: updateData,
        apiCall: () => import('../../lib/api').then(m => m.api.patch(`/appointments/${appointment.id}`, updateData)),
        onSuccess: () => {
          refetchAppointments();
        },
      });
    } catch (error) {
      console.error('Failed to move appointment:', error);
    }
  }, [refetchAppointments]);

  // Handle status change
  const handleStatusChange = useCallback(async (appointment: Appointment, newStatus: string) => {
    const status = newStatus as AppointmentStatus;

    // For terminal statuses that need special endpoints
    let apiCall: () => Promise<any>;
    switch (status) {
      case 'ARRIVED':
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/check-in`));
        break;
      case 'IN_SERVICE':
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/start-service`));
        break;
      case 'COMPLETED':
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/complete`));
        break;
      case 'CANCELLED':
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/cancel`, { reason: 'Cancelled from calendar' }));
        break;
      case 'NO_SHOW':
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/no-show`));
        break;
      default:
        apiCall = () => import('../../lib/api').then(m => m.api.post(`/appointments/${appointment.id}/status`, { status }));
    }

    try {
      await offlineMutation({
        entity: 'appointments',
        operation: 'update',
        entityId: appointment.id,
        data: { status },
        apiCall,
        onSuccess: () => {
          refetchAppointments();
        },
      });
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  }, [refetchAppointments]);

  // Handle form submit
  const handleSubmit = useCallback(async (
    data: CreateAppointmentData | UpdateAppointmentData,
    appointmentId?: string,
  ) => {
    setIsSubmitting(true);
    try {
      await offlineMutation({
        entity: 'appointments',
        operation: appointmentId ? 'update' : 'create',
        entityId: appointmentId || `temp-${Date.now()}`,
        data,
        apiCall: () => appointmentId
          ? api.patch(`/appointments/${appointmentId}`, data)
          : api.post('/appointments', data),
        onSuccess: () => {
          refetchAppointments();
          calendar.closeModal();
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [refetchAppointments, calendar]);

  const handleCreateClient = useCallback(async (data: {
    firstName: string;
    lastName: string;
    phone?: string;
    email?: string;
  }): Promise<Client> => {
    if (!isOnline) throw new Error('Creating a client requires an internet connection.');
    const response = await api.post<Client>('/clients', data);
    const client = response.data;
    await queryClient.invalidateQueries({ queryKey: clientKeys.lists() });
    return {
      ...client,
      name: `${data.firstName} ${data.lastName}`.trim(),
      firstName: data.firstName,
      lastName: data.lastName,
      tags: client.tags || [],
      isActive: client.isActive ?? true,
    };
  }, [isOnline, queryClient]);

  // Format helpers for calendar grid
  const formatTimeSlot = (date: Date) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const formatDateHeader = (date: Date) => date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const formatWeekRange = () => {
    const weekStart = new Date(calendar.viewState.selectedDate);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    return `${weekStart.toLocaleDateString([], { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };
  const formatDayHeader = () => calendar.viewState.selectedDate.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const isLoading = appointmentsLoading || clientsLoading || servicesLoading || staffLoading || roomsLoading;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Calendar className="h-6 w-6" />
            Calendar
          </h1>
          <p className="text-neutral-500">Manage appointments and schedule</p>
        </div>
        <div className="flex items-center gap-2">
          {pendingSyncCount > 0 && (
            <Button variant="secondary" size="sm" className="relative">
              <AlertCircle className="h-4 w-4 mr-1 animate-pulse" />
              <span className="relative">Pending Sync</span>
              <Badge variant="danger" className="absolute -top-1 -right-1 h-5 w-5 min-w-0 p-0 flex items-center justify-center text-xs">
                {pendingSyncCount}
              </Badge>
            </Button>
          )}
          {!isOnline && (
            <Badge variant="warning" className="flex items-center gap-1">
              Offline Mode
            </Badge>
          )}
          <Button onClick={() => calendar.openCreateModal()} disabled={isLoading}>
            <Plus className="h-4 w-4 mr-1" />
            New Appointment
          </Button>
        </div>
      </div>

      {/* Workload summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {appointmentSummary.map(({ label, value, icon: Icon, iconClass }) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
            <span className={`rounded-lg p-2 ${iconClass}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-neutral-500 sm:text-sm">{label}</p>
              <p className="text-xl font-semibold text-neutral-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <CalendarGrid
        appointments={appointments}
        viewState={calendar.viewState}
        onViewChange={calendar.setView}
        onDateChange={calendar.setSelectedDate}
        onGoToToday={calendar.goToToday}
        onGoToPrevious={calendar.goToPrevious}
        onGoToNext={calendar.goToNext}
        onTimeSlotClick={handleTimeSlotClick}
        onAppointmentClick={handleAppointmentClick}
        onAppointmentDragStart={handleDragStart}
        onAppointmentDrop={handleDrop}
        onStatusChange={handleStatusChange}
        staffList={staff.map((s: typeof staff[0]) => ({ id: s.id, name: s.name }))}
        roomList={rooms.map((r: typeof rooms[0]) => ({ id: r.id, name: r.name }))}
        selectedStaffId={calendar.viewState.selectedStaffId}
        selectedRoomId={calendar.viewState.selectedRoomId}
        onStaffChange={(id) => calendar.setViewState({ selectedStaffId: id })}
        onRoomChange={(id) => calendar.setViewState({ selectedRoomId: id })}
        isOnline={isOnline}
        formatTimeSlot={formatTimeSlot}
        formatDateHeader={formatDateHeader}
        formatWeekRange={formatWeekRange}
        formatDayHeader={formatDayHeader}
      />

      {/* Appointment Modal */}
      <AppointmentModal
        isOpen={calendar.isModalOpen}
        onClose={calendar.closeModal}
        mode={calendar.modalMode}
        appointment={calendar.selectedAppointment}
        clients={clients}
        services={services}
        staff={staff}
        rooms={rooms}
        defaultDate={calendar.createDefaultSlot?.start || calendar.viewState.selectedDate}
        defaultStaffId={calendar.createDefaultSlot ? calendar.createDefaultSlot.staffId : calendar.viewState.selectedStaffId}
        defaultRoomId={calendar.createDefaultSlot ? calendar.createDefaultSlot.roomId : calendar.viewState.selectedRoomId}
        onSubmit={handleSubmit}
        onCreateClient={handleCreateClient}
        isSubmitting={isSubmitting}
        isOnline={isOnline}
      />
    </div>
  );
}