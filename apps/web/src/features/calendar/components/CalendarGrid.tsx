import { useCallback, useMemo, useRef, useState } from 'react';
import { format, isSameDay, addMinutes } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, LayoutGrid, Search, X, Calendar as CalendarIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { AppointmentCard } from './AppointmentCard';
import type { Appointment, TimeSlot, CalendarViewState } from '../types';
import { APPOINTMENT_STATUS_CONFIG } from '../types';
import type { AppointmentStatus } from '../status-machine';

interface CalendarGridProps {
  appointments: Appointment[];
  viewState: CalendarViewState;
  onViewChange: (view: 'week' | 'day') => void;
  onDateChange: (date: Date) => void;
  onGoToToday: () => void;
  onGoToPrevious: () => void;
  onGoToNext: () => void;
  onTimeSlotClick: (slot: TimeSlot) => void;
  onAppointmentClick: (appointment: Appointment) => void;
  onAppointmentDragStart: (appointment: Appointment) => void;
  onAppointmentDrop: (appointment: Appointment, targetSlot: TimeSlot) => void;
  onStatusChange: (appointment: Appointment, status: string) => void;
  staffList: Array<{ id: string; name: string }>;
  roomList: Array<{ id: string; name: string }>;
  selectedStaffId?: string;
  selectedRoomId?: string;
  onStaffChange: (staffId: string | undefined) => void;
  onRoomChange: (roomId: string | undefined) => void;
  isOnline: boolean;
  formatTimeSlot: (date: Date) => string;
  formatDateHeader: (date: Date) => string;
  formatWeekRange: () => string;
  formatDayHeader: () => string;
}

const TIME_SLOT_HEIGHT = 48; // 30 minutes = 48px
const HOUR_HEIGHT = TIME_SLOT_HEIGHT * 2;
const START_HOUR = 9;
const END_HOUR = 21;
const SLOT_DURATION = 30; // minutes

export function CalendarGrid({
  appointments,
  viewState,
  onViewChange,
  onDateChange,
  onGoToToday,
  onGoToPrevious,
  onGoToNext,
  onTimeSlotClick,
  onAppointmentClick,
  onAppointmentDragStart,
  onAppointmentDrop,
  onStatusChange,
  staffList,
  roomList,
  selectedStaffId,
  selectedRoomId,
  onStaffChange,
  onRoomChange,
  isOnline,
  formatTimeSlot,
  formatDateHeader,
  formatWeekRange,
  formatDayHeader,
}: CalendarGridProps) {
  const [dragOverSlot, setDragOverSlot] = useState<TimeSlot | null>(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const gridRef = useRef<HTMLDivElement>(null);
  const timeColumnRef = useRef<HTMLDivElement>(null);

  // Filter appointments by schedule assignment and the quick search controls.
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const aptRoomId = apt.roomId;
      if (selectedStaffId && !apt.staff.some((assignment) => assignment.staffId === selectedStaffId)) return false;
      if (selectedRoomId && aptRoomId !== selectedRoomId) return false;
      if (statusFilter && apt.status !== statusFilter) return false;

      const query = searchText.trim().toLocaleLowerCase();
      if (query) {
        const searchableText = [
          apt.code,
          apt.client?.name,
          apt.room?.name,
          ...apt.services.map((service) => service.service?.name),
          ...apt.staff.map((assignment) => assignment.staff?.name),
        ].filter(Boolean).join(' ').toLocaleLowerCase();
        if (!searchableText.includes(query)) return false;
      }

      return true;
    });
  }, [appointments, selectedStaffId, selectedRoomId, searchText, statusFilter]);

  // Get visible days
  const visibleDays = useMemo(() => {
    if (viewState.view === 'week') {
      const days = [];
      const weekStart = new Date(viewState.selectedDate);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday
      for (let i = 0; i < 7; i++) {
        days.push(new Date(weekStart));
        weekStart.setDate(weekStart.getDate() + 1);
      }
      return days;
    }
    return [new Date(viewState.selectedDate)];
  }, [viewState]);

  // Group appointments by day and staff/room
  const appointmentsByDayAndColumn = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    filteredAppointments.forEach((apt) => {
      const aptDate = new Date(apt.startTime);
      const dayKey = format(aptDate, 'yyyy-MM-dd');
      const columnKeys = selectedStaffId
        ? [`staff-${selectedStaffId}`]
        : selectedRoomId
          ? [`room-${selectedRoomId}`]
          : viewState.view === 'week'
            ? apt.staff.length > 0
              ? apt.staff.map((assignment) => `staff-${assignment.staffId}`)
              : ['staff-none']
            : [apt.roomId ? `room-${apt.roomId}` : 'room-none'];
      columnKeys.forEach((columnKey) => {
        const key = `${dayKey}-${columnKey}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(apt);
      });
    });
    return map;
  }, [filteredAppointments, selectedStaffId, selectedRoomId, viewState.view]);

  // Calculate columns to display
  const columns = useMemo(() => {
    if (selectedStaffId) {
      return [{ id: `staff-${selectedStaffId}`, type: 'staff' as const, name: staffList.find(s => s.id === selectedStaffId)?.name || 'Staff' }];
    }
    if (selectedRoomId) {
      return [{ id: `room-${selectedRoomId}`, type: 'room' as const, name: roomList.find(r => r.id === selectedRoomId)?.name || 'Room' }];
    }
    if (viewState.view === 'week') {
      const staffColumns = staffList.map(s => ({ id: `staff-${s.id}`, type: 'staff' as const, name: s.name }));
      return filteredAppointments.some((appointment) => appointment.staff.length === 0)
        ? [...staffColumns, { id: 'staff-none', type: 'staff' as const, name: 'Unassigned' }]
        : staffColumns;
    }
    const roomColumns = roomList.map(r => ({ id: `room-${r.id}`, type: 'room' as const, name: r.name }));
    return filteredAppointments.some((appointment) => !appointment.roomId)
      ? [...roomColumns, { id: 'room-none', type: 'room' as const, name: 'Unassigned' }]
      : roomColumns;
  }, [viewState.view, selectedStaffId, selectedRoomId, staffList, roomList, filteredAppointments]);

  // Generate time slots
  const timeSlots = useMemo(
    () => Array.from({ length: ((END_HOUR - START_HOUR) * 60) / SLOT_DURATION }, (_, index) => index),
    [],
  );

  const getSlotStart = useCallback((day: Date, slotIndex: number) => {
    const slot = new Date(day);
    slot.setHours(START_HOUR + Math.floor(slotIndex / 2), (slotIndex % 2) * SLOT_DURATION, 0, 0);
    return slot;
  }, []);

  // Calculate appointment position and height
  const getAppointmentStyle = useCallback((appointment: Appointment, columnIndex: number) => {
    const start = new Date(appointment.startTime);
    const end = new Date(appointment.endTime);
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const endMinutes = end.getHours() * 60 + end.getMinutes();
    const startOfDayMinutes = START_HOUR * 60;

    const top = ((startMinutes - startOfDayMinutes) / SLOT_DURATION) * TIME_SLOT_HEIGHT;
    const height = ((endMinutes - startMinutes) / SLOT_DURATION) * TIME_SLOT_HEIGHT;

    return {
      top: `${top}px`,
      height: `${height}px`,
      left: `${columnIndex * 100}%`,
      width: '100%',
    };
  }, []);

  // Check if appointment overlaps with drop target
  const isAppointmentOverlapping = useCallback((appointment: Appointment, targetSlot: TimeSlot, targetColumnId: string) => {
    const aptStart = new Date(appointment.startTime);
    const aptEnd = new Date(appointment.endTime);
    const targetStart = targetSlot.start;
    const targetEnd = targetSlot.end;

    // Check if same column
    const aptColumnId = selectedStaffId ? `staff-${selectedStaffId}` : selectedRoomId ? `room-${selectedRoomId}` : `staff-${appointment.staff[0]?.staffId || 'none'}`;
    if (aptColumnId !== targetColumnId) return false;

    // Check time overlap
    return aptStart < targetEnd && aptEnd > targetStart;
  }, [selectedStaffId, selectedRoomId]);

  // Handle drop
  const handleDrop = useCallback((e: React.DragEvent, _day: Date, _column: { id: string; type: string }) => {
    e.preventDefault();
    if (!dragOverSlot) return;

    const draggedAptId = e.dataTransfer.getData('appointmentId');
    const appointment = appointments.find(a => a.id === draggedAptId);
    if (appointment) {
      onAppointmentDrop(appointment, dragOverSlot);
    }
    setDragOverSlot(null);
  }, [dragOverSlot, appointments, onAppointmentDrop]);

  const handleDragOver = useCallback((e: React.DragEvent, _day: Date, _column: { id: string; type: string }) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent, day: Date, column: { id: string; type: string }, slotIndex: number) => {
    e.preventDefault();
    const slotStart = getSlotStart(day, slotIndex);
    const slotEnd = addMinutes(slotStart, SLOT_DURATION);
    setDragOverSlot({
      start: slotStart,
      end: slotEnd,
      staffId: column.type === 'staff' ? (column.id === 'staff-none' ? null : column.id.replace('staff-', '')) : undefined,
      roomId: column.type === 'room' ? (column.id === 'room-none' ? null : column.id.replace('room-', '')) : undefined,
    });
  }, [getSlotStart]);

  const handleDragLeave = useCallback(() => {
    setDragOverSlot(null);
  }, []);

  // Render time column
  const renderTimeColumn = () => (
    <div ref={timeColumnRef} className="w-24 flex-shrink-0 border-r border-neutral-200 bg-neutral-50">
      <div className="h-12 border-b border-neutral-200" /> {/* Day header spacer */}
      {columns.length > 1 && <div className="h-8 border-b border-neutral-200" />} {/* Column header spacer */}
      {timeSlots.map((slotIndex, index) => (
        <div
          key={index}
          className="h-[48px] border-b border-neutral-100 px-2 py-1 text-xs text-neutral-500 flex items-end"
          style={{ height: `${TIME_SLOT_HEIGHT}px` }}
        >
          {index % 2 === 0 && formatTimeSlot(getSlotStart(viewState.selectedDate, slotIndex))}
        </div>
      ))}
    </div>
  );

  // Render day columns
  const renderDayColumns = () => (
    <div className="flex-1 overflow-x-auto" ref={gridRef}>
      <div className="flex min-w-max">
        {visibleDays.map((day, dayIndex) => (
          <div
            key={dayIndex}
            className="flex-1 min-w-[200px] border-r border-neutral-200 relative"
            style={{ minWidth: viewState.view === 'week' ? '150px' : '300px' }}
          >
            {/* Day header */}
            <div className={clsx(
              'h-12 px-2 py-2 text-center text-sm font-medium border-b border-neutral-200 sticky top-0 z-10',
              isSameDay(day, new Date()) && 'bg-primary-50 text-primary-700'
            )}>
              {formatDateHeader(day)}
            </div>

            {/* Column headers (staff/room names) */}
            {columns.length > 1 && (
              <div className="flex border-b border-neutral-200 sticky top-12 z-10 bg-white">
                {columns.map((column) => (
                  <div
                    key={column.id}
                    className="flex-1 px-2 py-1 text-xs text-center text-neutral-500 font-medium border-r border-neutral-200"
                    style={{ minWidth: viewState.view === 'week' ? '150px' : '300px' }}
                  >
                    {column.name}
                  </div>
                ))}
              </div>
            )}

            {/* Time slots grid - one per column */}
            <div className="relative" style={{ height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}>
              {columns.map((column, colIndex) => (
                <div
                  key={column.id}
                  className="absolute w-full"
                  style={{
                    left: `${colIndex * 100}%`,
                    width: '100%',
                    height: '100%',
                  }}
                >
                  {/* Time slot lines */}
                  {timeSlots.map((_slot, slotIndex) => (
                    <div
                      key={slotIndex}
                      className="absolute w-full border-b border-neutral-100"
                      style={{
                        top: `${slotIndex * TIME_SLOT_HEIGHT}px`,
                        height: `${TIME_SLOT_HEIGHT}px`,
                      }}
                    />
                  ))}

                  {/* Drop zones for each slot in this column */}
                  {timeSlots.map((slotIndex) => (
                    <div
                      key={`drop-${slotIndex}`}
                      className="absolute w-full"
                      style={{
                        top: `${slotIndex * TIME_SLOT_HEIGHT}px`,
                        height: `${TIME_SLOT_HEIGHT}px`,
                      }}
                      onDrop={(e) => handleDrop(e, day, column)}
                      onDragOver={(e) => handleDragOver(e, day, column)}
                      onDragEnter={(e) => handleDragEnter(e, day, column, slotIndex)}
                      onDragLeave={handleDragLeave}
                      onClick={() => onTimeSlotClick({
                        start: getSlotStart(day, slotIndex),
                        end: addMinutes(getSlotStart(day, slotIndex), SLOT_DURATION),
                        staffId: column.type === 'staff' ? (column.id === 'staff-none' ? null : column.id.replace('staff-', '')) : selectedStaffId,
                        roomId: column.type === 'room' ? (column.id === 'room-none' ? null : column.id.replace('room-', '')) : selectedRoomId,
                      })}
                    />
                  ))}

                  {/* Appointments for this day and column */}
                  {(() => {
                    const dayKey = format(day, 'yyyy-MM-dd');
                    const key = `${dayKey}-${column.id}`;
                    const dayAppointments = appointmentsByDayAndColumn.get(key) || [];

                    return dayAppointments.map((appointment) => (
                      <div
                        key={appointment.id}
                        className="absolute z-10 pointer-events-auto"
                        style={getAppointmentStyle(appointment, colIndex)}
                        onClick={(e) => {
                          e.stopPropagation();
                          onAppointmentClick(appointment);
                        }}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('appointmentId', appointment.id);
                          e.dataTransfer.effectAllowed = 'move';
                          onAppointmentDragStart(appointment);
                        }}
                        draggable
                      >
                        <AppointmentCard
                          appointment={appointment}
                          onStatusChange={(status) => onStatusChange(appointment, status)}
                          onDragStart={() => onAppointmentDragStart(appointment)}
                          isDragging={false}
                          isDropTarget={dragOverSlot !== null && isAppointmentOverlapping(appointment, dragOverSlot, column.id)}
                          compact={viewState.view === 'week'}
                        />
                      </div>
                    ));
                  })()}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="mb-4 space-y-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onGoToPrevious} aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onGoToToday}>
              <Clock className="h-4 w-4" />
              Today
            </Button>
            <Button variant="ghost" size="sm" onClick={onGoToNext} aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </Button>

            <div className="min-w-0 border-l border-neutral-200 pl-3 sm:pl-4">
              <p className="truncate font-medium text-neutral-900">
                {viewState.view === 'week' ? formatWeekRange() : formatDayHeader()}
              </p>
            </div>

            <label className="relative ml-auto flex h-11 flex-shrink-0 items-center gap-2 rounded-lg border border-neutral-300 px-2.5 text-sm text-neutral-600 focus-within:ring-2 focus-within:ring-primary-500 sm:ml-0">
              <CalendarDays className="h-4 w-4" />
              <span className="sr-only">Jump to date</span>
              <input
                type="date"
                value={format(viewState.selectedDate, 'yyyy-MM-dd')}
                onChange={(event) => {
                  if (event.target.value) onDateChange(new Date(`${event.target.value}T00:00:00`));
                }}
                className="w-[8.5rem] bg-transparent text-neutral-700 outline-none"
                aria-label="Jump to date"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-neutral-100 p-1" role="radiogroup" aria-label="Calendar view">
              <Button
                variant={viewState.view === 'week' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => onViewChange('week')}
                className="rounded-md"
                role="radio"
                aria-checked={viewState.view === 'week'}
              >
                <LayoutGrid className="h-4 w-4" />
                Week
              </Button>
              <Button
                variant={viewState.view === 'day' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => onViewChange('day')}
                className="rounded-md"
                role="radio"
                aria-checked={viewState.view === 'day'}
              >
                <CalendarIcon className="h-4 w-4" />
                Day
              </Button>
            </div>

            {staffList.length > 0 && (
              <select
                value={selectedStaffId || ''}
                onChange={(e) => onStaffChange(e.target.value || undefined)}
                className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                aria-label="Filter by staff"
              >
                <option value="">All Staff</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
            {roomList.length > 0 && (
              <select
                value={selectedRoomId || ''}
                onChange={(e) => onRoomChange(e.target.value || undefined)}
                className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                aria-label="Filter by room"
              >
                <option value="">All Rooms</option>
                {roomList.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            )}

            {!isOnline && (
              <Badge variant="warning" className="flex items-center gap-1">
                Offline
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-neutral-100 pt-3 sm:flex-row">
          <label className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-neutral-400" />
            <span className="sr-only">Search appointments</span>
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search client, service, staff, or code"
              className="h-11 w-full rounded-lg border border-neutral-300 bg-white pl-9 pr-10 text-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500"
              aria-label="Search appointments"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2 rounded-md p-1 text-neutral-500 hover:bg-neutral-100"
                aria-label="Clear appointment search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as AppointmentStatus | '')}
            className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 sm:w-48"
            aria-label="Filter by appointment status"
          >
            <option value="">All statuses</option>
            {Object.entries(APPOINTMENT_STATUS_CONFIG).map(([status, config]) => (
              <option key={status} value={status}>{config.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="h-[calc(100dvh-18rem)] min-h-[420px] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm sm:h-[calc(100dvh-16rem)]">
        <div className="flex h-full overflow-hidden">
          {renderTimeColumn()}
          {renderDayColumns()}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 mt-4 p-4 bg-white rounded-xl border border-neutral-200">
        <span className="text-sm font-medium text-neutral-700">Status:</span>
        {Object.entries(APPOINTMENT_STATUS_CONFIG).map(([status, config]) => (
          <span
            key={status}
            className={clsx('inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium', config.bgColor, config.textColor)}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: config.color }} />
            {config.label}
          </span>
        ))}
      </div>
    </div>
  );
}