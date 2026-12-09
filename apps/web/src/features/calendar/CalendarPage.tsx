import { useState, useCallback, useEffect } from 'react';
import { differenceInMinutes } from 'date-fns';
import { Calendar, Plus, AlertCircle } from 'lucide-react';
import { CalendarGrid } from './components/CalendarGrid';
import { AppointmentModal } from './components/AppointmentModal';
import { useAppointments, useClients, useServices, useStaff, useRooms } from './hooks/useAppointments';
import { useCalendar } from './hooks/useCalendar';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { offlineMutation } from '../../lib/api';
import type { Appointment, TimeSlot, CreateAppointmentData } from './types';
import type { AppointmentStatus } from './status-machine';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export function CalendarPage() {
  const { isOnline } = useOnlineStatus();
  const calendar = useCalendar();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Data fetching hooks
  const { data: appointmentsData, isLoading: appointmentsLoading, refetch: refetchAppointments } = useAppointments({
    date: calendar.formatDayHeader().includes(',') // Always pass date for current view
      ? new Date(calendar.viewState.selectedDate).toISOString().split('T')[0]
      : undefined,
    staffId: calendar.viewState.selectedStaffId,
    roomId: calendar.viewState.selectedRoomId,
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
      staffId: targetSlot.staffId || appointment.staff[0]?.staffId,
      roomId: targetSlot.roomId || appointment.roomId,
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
  const handleSubmit = useCallback(async (data: CreateAppointmentData) => {
    try {
      await offlineMutation({
        entity: 'appointments',
        operation: 'create',
        entityId: `temp-${Date.now()}`,
        data,
        apiCall: () => import('../../lib/api').then(m => m.api.post('/appointments', data)),
        onSuccess: () => {
          refetchAppointments();
          calendar.closeModal();
        },
      });
    } catch (error) {
      console.error('Failed to create appointment:', error);
    }
  }, [refetchAppointments, calendar]);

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

      {/* Calendar Grid */}
      <CalendarGrid
        appointments={appointments}
        viewState={calendar.viewState}
        onViewChange={calendar.setView}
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
        defaultDate={calendar.viewState.selectedDate}
        defaultStaffId={calendar.viewState.selectedStaffId}
        defaultRoomId={calendar.viewState.selectedRoomId}
        onSubmit={handleSubmit}
        isSubmitting={false}
        isOnline={isOnline}
      />
    </div>
  );
}