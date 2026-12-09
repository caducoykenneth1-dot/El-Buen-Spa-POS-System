import { format } from 'date-fns';
import { MoreVertical, Clock, User, MapPin } from 'lucide-react';
import { clsx } from 'clsx';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import type { Appointment } from '../types';
import type { AppointmentStatus } from '../status-machine';
import { APPOINTMENT_STATUS_CONFIG, getValidNextStatuses } from '../types';

interface AppointmentCardProps {
  appointment: Appointment;
  onClick?: () => void;
  onStatusChange?: (status: AppointmentStatus) => void;
  onDragStart?: () => void;
  isDragging?: boolean;
  isDropTarget?: boolean;
  compact?: boolean;
}

export function AppointmentCard({
  appointment,
  onClick,
  onStatusChange,
  onDragStart,
  isDragging = false,
  isDropTarget = false,
  compact = false,
}: AppointmentCardProps) {
  const statusConfig = APPOINTMENT_STATUS_CONFIG[appointment.status];
  const validNextStatuses = getValidNextStatuses(appointment.status);
  const primaryStaff = appointment.staff[0]?.staff;
  const primaryService = appointment.services[0]?.service;

  const duration = appointment.totalDuration;
  const startTime = format(new Date(appointment.startTime), 'h:mm a');
  const endTime = format(new Date(appointment.endTime), 'h:mm a');

  if (compact) {
    return (
      <div
        className={clsx(
          'relative cursor-pointer transition-all duration-200',
          'border-l-3 rounded-r-lg p-2',
          statusConfig.bgColor,
          statusConfig.borderColor,
          isDragging && 'opacity-50 rotate-2 scale-105 shadow-lg z-50',
          isDropTarget && 'ring-2 ring-primary-500 bg-primary-50'
        )}
        onClick={onClick}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          onDragStart?.();
        }}
        draggable={!!onDragStart}
        title={`${primaryService?.name} - ${appointment.client.name}`}
      >
        <div className="flex items-start justify-between gap-1">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-neutral-900 truncate">
              {primaryService?.name || 'Appointment'}
            </p>
            <p className="text-xs text-neutral-600 truncate">{appointment.client.name}</p>
            <div className="flex items-center gap-1 mt-1 text-xs text-neutral-500">
              <span>{startTime} - {endTime}</span>
              {primaryStaff && (
                <>
                  <User className="h-3 w-3" />
                  <span className="truncate">{primaryStaff.name}</span>
                </>
              )}
            </div>
          </div>
          <Badge variant={statusConfig.color as any} className="flex-shrink-0">
            {statusConfig.label}
          </Badge>
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'relative cursor-pointer transition-all duration-200',
        'border-l-4 rounded-r-lg p-3 bg-white shadow-sm',
        statusConfig.borderColor,
        isDragging && 'opacity-50 rotate-2 scale-105 shadow-xl z-50',
        isDropTarget && 'ring-2 ring-primary-500 bg-primary-50'
      )}
      onClick={onClick}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.();
      }}
      draggable={!!onDragStart}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h4 className="font-medium text-neutral-900 truncate">
              {primaryService?.name || 'Appointment'}
            </h4>
            <Badge variant={statusConfig.color as any} className="flex-shrink-0">
              {statusConfig.label}
            </Badge>
          </div>

          <p className="text-sm text-neutral-700 truncate mb-1">{appointment.client.name}</p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {startTime} - {endTime} ({duration}min)
            </span>
            {primaryStaff && (
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {primaryStaff.name}
              </span>
            )}
            {appointment.room && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {appointment.room.name}
              </span>
            )}
          </div>

          {appointment.notes && (
            <p className="mt-2 text-xs text-neutral-500 italic truncate">{appointment.notes}</p>
          )}
        </div>

        {/* Status transition buttons */}
        {validNextStatuses.length > 0 && (
          <div className="flex flex-col gap-1 flex-shrink-0">
            {validNextStatuses.map((nextStatus) => {
              const nextConfig = APPOINTMENT_STATUS_CONFIG[nextStatus];
              return (
                <Button
                  key={nextStatus}
                  variant="ghost"
                  size="sm"
                  className={clsx('w-full justify-start px-2 py-1', `text-${nextConfig.color}-600 hover:bg-${nextConfig.color}-50`)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange?.(nextStatus);
                  }}
                >
                  {nextConfig.label}
                </Button>
              );
            })}
          </div>
        )}
      </div>

      {/* Drag handle */}
      {onDragStart && (
        <div
          className="absolute top-1 right-1 p-1 text-neutral-300 hover:text-neutral-500 cursor-grab active:cursor-grabbing"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreVertical className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}