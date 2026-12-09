import { useState, useCallback, useMemo } from 'react';
import { startOfWeek, endOfWeek, startOfDay, endOfDay, addDays, addWeeks, subWeeks, format } from 'date-fns';
import type { CalendarViewState, TimeSlot, Appointment } from '../types';

export function useCalendar(initialDate = new Date()) {
  const [viewState, setViewState] = useState<CalendarViewState>({
    view: 'week',
    selectedDate: startOfDay(initialDate),
  });

  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [draggedAppointment, setDraggedAppointment] = useState<Appointment | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<TimeSlot | null>(null);

  // Navigation
  const goToToday = useCallback(() => {
    setViewState(prev => ({
      ...prev,
      selectedDate: startOfDay(new Date()),
    }));
  }, []);

  const goToPrevious = useCallback(() => {
    setViewState(prev => {
      const newDate = prev.view === 'week'
        ? subWeeks(prev.selectedDate, 1)
        : addDays(prev.selectedDate, -1);
      return { ...prev, selectedDate: startOfDay(newDate) };
    });
  }, []);

  const goToNext = useCallback(() => {
    setViewState(prev => {
      const newDate = prev.view === 'week'
        ? addWeeks(prev.selectedDate, 1)
        : addDays(prev.selectedDate, 1);
      return { ...prev, selectedDate: startOfDay(newDate) };
    });
  }, []);

  const setView = useCallback((view: 'week' | 'day') => {
    setViewState(prev => ({ ...prev, view }));
  }, []);

  const setSelectedDate = useCallback((date: Date) => {
    setViewState(prev => ({ ...prev, selectedDate: startOfDay(date) }));
  }, []);

  const updateViewState = useCallback((partial: Partial<CalendarViewState>) => {
    setViewState(prev => ({ ...prev, ...partial }));
  }, []);

  // Computed date ranges
  const weekStart = useMemo(() => startOfWeek(viewState.selectedDate, { weekStartsOn: 1 }), [viewState.selectedDate]);
  const weekEnd = useMemo(() => endOfWeek(viewState.selectedDate, { weekStartsOn: 1 }), [viewState.selectedDate]);
  const dayStart = useMemo(() => startOfDay(viewState.selectedDate), [viewState.selectedDate]);
  const dayEnd = useMemo(() => endOfDay(viewState.selectedDate), [viewState.selectedDate]);

  const visibleDays = useMemo(() => {
    if (viewState.view === 'week') {
      const days = [];
      for (let i = 0; i < 7; i++) {
        days.push(addDays(weekStart, i));
      }
      return days;
    }
    return [dayStart];
  }, [viewState.view, weekStart, dayStart]);

  // Time slots configuration
  const timeSlots = useMemo(() => {
    const slots: Date[] = [];
    const startHour = 8;
    const endHour = 22;
    const intervalMinutes = 30;

    const baseDate = startOfDay(new Date());
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += intervalMinutes) {
        const slot = new Date(baseDate);
        slot.setHours(hour, minute, 0, 0);
        slots.push(slot);
      }
    }
    return slots;
  }, []);

  // Modal handlers
  const openCreateModal = useCallback((_slot?: TimeSlot) => {
    setSelectedAppointment(null);
    setModalMode('create');
    setIsModalOpen(true);
  }, []);

  const openEditModal = useCallback((appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setModalMode('edit');
    setIsModalOpen(true);
  }, []);

  const openViewModal = useCallback((appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setModalMode('view');
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedAppointment(null);
    setModalMode('create');
  }, []);

  // Drag and drop handlers
  const handleDragStart = useCallback((appointment: Appointment) => {
    setDraggedAppointment(appointment);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedAppointment(null);
    setDragOverSlot(null);
  }, []);

  const handleDragOver = useCallback((slot: TimeSlot) => {
    setDragOverSlot(slot);
  }, []);

  const handleDrop = useCallback(() => {
    // This will be handled by the parent component with the mutation
    setDragOverSlot(null);
  }, []);

  // Format helpers
  const formatTimeSlot = useCallback((date: Date) => {
    return format(date, 'h:mm a');
  }, []);

  const formatDateHeader = useCallback((date: Date) => {
    return format(date, 'EEE, MMM d');
  }, []);

  const formatWeekRange = useCallback(() => {
    return `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;
  }, [weekStart, weekEnd]);

  const formatDayHeader = useCallback(() => {
    return format(dayStart, 'EEEE, MMMM d, yyyy');
  }, [dayStart]);

  return {
    // State
    viewState,
    selectedAppointment,
    isModalOpen,
    modalMode,
    draggedAppointment,
    dragOverSlot,

    // Computed
    weekStart,
    weekEnd,
    dayStart,
    dayEnd,
    visibleDays,
    timeSlots,

    // Actions
    goToToday,
    goToPrevious,
    goToNext,
    setView,
    setSelectedDate,
    setViewState: updateViewState,
    openCreateModal,
    openEditModal,
    openViewModal,
    closeModal,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDrop,

    // Formatters
    formatTimeSlot,
    formatDateHeader,
    formatWeekRange,
    formatDayHeader,
  };
}