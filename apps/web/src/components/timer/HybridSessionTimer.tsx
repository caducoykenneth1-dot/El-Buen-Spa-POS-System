import { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, Pause, Play, Square, RotateCcw } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface SessionTimerProps {
  /** Planned duration in minutes */
  durationMin: number;
  /** Session status */
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'OVERTIME';
  /** Initial elapsed seconds (for offline sync) */
  initialElapsedSeconds?: number;
  /** Initial overtime seconds (for offline sync) */
  initialOvertimeSeconds?: number;
  /** Called when timer ticks (for persistence) */
  onTick?: (elapsedSeconds: number, overtimeSeconds: number) => void;
  /** Called when timer completes (elapsed >= duration) */
  onComplete?: () => void;
  /** Called when status changes */
  onStatusChange?: (status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'OVERTIME') => void;
  /** Tick interval in ms (default 1000) */
  tickInterval?: number;
  /** Show compact version */
  compact?: boolean;
  /** Theme color for the timer */
  themeColor?: string;
}

export function HybridSessionTimer({
  durationMin,
  status: initialStatus,
  initialElapsedSeconds = 0,
  initialOvertimeSeconds = 0,
  onTick,
  onComplete,
  onStatusChange,
  tickInterval = 1000,
  compact = false,
  themeColor = '#1a5c2e',
}: SessionTimerProps) {
  const durationSeconds = durationMin * 60;
  const [elapsedSeconds, setElapsedSeconds] = useState(initialElapsedSeconds);
  const [overtimeSeconds, setOvertimeSeconds] = useState(initialOvertimeSeconds);
  const [status, setStatus] = useState(initialStatus);
  const [isRunning, setIsRunning] = useState(initialStatus === 'ACTIVE' || initialStatus === 'OVERTIME');

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastTickRef = useRef(Date.now());
  const onTickRef = useRef(onTick);
  const onCompleteRef = useRef(onComplete);
  const onStatusChangeRef = useRef(onStatusChange);

  // Update refs when callbacks change
  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  // Calculate remaining time (negative when in overtime)
  const remainingSeconds = durationSeconds - elapsedSeconds;
  const isOvertime = elapsedSeconds > durationSeconds;
  const currentOvertime = isOvertime ? elapsedSeconds - durationSeconds : overtimeSeconds;

  // Format time as MM:SS or HH:MM:SS
  const formatTime = useCallback((seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, []);

  // Format time with sign for overtime
  const formatOvertime = useCallback((seconds: number) => {
    return `+${formatTime(seconds)}`;
  }, [formatTime]);

  // Get progress percentage (capped at 100% for normal, can exceed for overtime)
  const progress = Math.min((elapsedSeconds / durationSeconds) * 100, 100);
  const overtimeProgress = isOvertime ? Math.min((currentOvertime / 600) * 100, 100) : 0; // 10 min overtime = 100%

  // Timer tick handler
  const tick = useCallback(() => {
    if (!isRunning) return;

    const now = Date.now();
    const delta = Math.floor((now - lastTickRef.current) / 1000);
    lastTickRef.current = now;

    setElapsedSeconds(prev => {
      const newElapsed = prev + delta;

      // Check for completion transition
      if (prev < durationSeconds && newElapsed >= durationSeconds) {
        // Just entered overtime
        setStatus('OVERTIME');
        onStatusChangeRef.current?.('OVERTIME');
      }

      // Call onTick callback
      const overtime = newElapsed > durationSeconds ? newElapsed - durationSeconds : 0;
      onTickRef.current?.(newElapsed, overtime);

      return newElapsed;
    });
  }, [durationSeconds, isRunning]);

  // Start/Resume timer
  const start = useCallback(() => {
    if (status === 'COMPLETED') return;
    setIsRunning(true);
    lastTickRef.current = Date.now();
    const newStatus = isOvertime ? 'OVERTIME' : 'ACTIVE';
    setStatus(newStatus);
    onStatusChangeRef.current?.(newStatus);
  }, [status, isOvertime]);

  // Pause timer
  const pause = useCallback(() => {
    setIsRunning(false);
    if (status !== 'COMPLETED') {
      setStatus('PAUSED');
      onStatusChangeRef.current?.('PAUSED');
    }
  }, [status]);

  // Reset timer
  const reset = useCallback(() => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setOvertimeSeconds(0);
    setStatus('ACTIVE');
    onStatusChangeRef.current?.('ACTIVE');
    lastTickRef.current = Date.now();
  }, []);


  // Effect for timer interval
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(tick, tickInterval);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, tick, tickInterval]);

  // Effect for external status changes
  useEffect(() => {
    if (initialStatus !== status) {
      setStatus(initialStatus);
      setIsRunning(initialStatus === 'ACTIVE' || initialStatus === 'OVERTIME');
      lastTickRef.current = Date.now();
    }
  }, [initialStatus]);

  // Sync initial values
  useEffect(() => {
    setElapsedSeconds(initialElapsedSeconds);
  }, [initialElapsedSeconds]);

  useEffect(() => {
    setOvertimeSeconds(initialOvertimeSeconds);
  }, [initialOvertimeSeconds]);

  // Compact view
  if (compact) {
    return (
      <div
        className="flex items-center gap-3 p-3 bg-white rounded-xl border"
        style={{ borderColor: isOvertime ? '#f59e0b' : themeColor }}
      >
        <div className="relative w-12 h-12">
          <svg className="w-12 h-12 transform -rotate-90">
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="#e5e7eb"
              strokeWidth="3"
              fill="none"
            />
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke={isOvertime ? '#f59e0b' : themeColor}
              strokeWidth="3"
              fill="none"
              strokeDasharray={`${(2 * Math.PI * 20) * (progress / 100)} ${2 * Math.PI * 20}`}
              strokeLinecap="round"
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="font-mono text-sm font-bold"
              style={{ color: isOvertime ? '#f59e0b' : themeColor }}
            >
              {isOvertime ? formatOvertime(currentOvertime) : formatTime(remainingSeconds)}
            </span>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-neutral-500 truncate">Session Timer</p>
          <p className="font-mono text-lg font-semibold" style={{ color: isOvertime ? '#f59e0b' : 'inherit' }}>
            {isOvertime ? `Overtime: ${formatOvertime(currentOvertime)}` : `${formatTime(remainingSeconds)} remaining`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {isRunning ? (
            <Button variant="ghost" size="sm" onClick={pause} aria-label="Pause" className="p-1.5">
              <Pause className="h-4 w-4" />
            </Button>
          ) : status !== 'COMPLETED' ? (
            <Button variant="ghost" size="sm" onClick={start} aria-label="Resume" className="p-1.5">
              <Play className="h-4 w-4" />
            </Button>
          ) : (
            <Badge variant="success" className="text-xs">
              <Square className="h-3 w-3 mr-1" />
              Done
            </Badge>
          )}
        </div>
      </div>
    );
  }

  // Full view
  const getStatusColor = () => {
    switch (status) {
      case 'ACTIVE': return themeColor;
      case 'OVERTIME': return '#f59e0b';
      case 'PAUSED': return '#6b7280';
      case 'COMPLETED': return '#10b981';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'ACTIVE': return <Play className="h-5 w-5" />;
      case 'OVERTIME': return <AlertTriangle className="h-5 w-5" />;
      case 'PAUSED': return <Pause className="h-5 w-5" />;
      case 'COMPLETED': return <Square className="h-5 w-5" />;
    }
  };

  const getStatusLabel = () => {
    switch (status) {
      case 'ACTIVE': return 'In Progress';
      case 'OVERTIME': return 'Overtime';
      case 'PAUSED': return 'Paused';
      case 'COMPLETED': return 'Completed';
    }
  };

  return (
    <Card
      className="p-4"
      style={{ borderColor: getStatusColor() }}
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div
            className="p-2 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: `${getStatusColor()}15`, color: getStatusColor() }}
          >
            {getStatusIcon()}
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-900">Session Timer</p>
            <p className="text-xs" style={{ color: getStatusColor() }}>
              {getStatusLabel()}
            </p>
          </div>
        </div>
        {status !== 'COMPLETED' && (
          <div className="flex items-center gap-1">
            {isRunning ? (
              <Button variant="secondary" size="sm" onClick={pause}>
                <Pause className="h-4 w-4 mr-1" />
                Pause
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={start} style={{ backgroundColor: getStatusColor() }}>
                <Play className="h-4 w-4 mr-1" />
                Resume
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={reset}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Main Timer Display */}
      <div className="relative mb-4">
        <svg className="w-full h-24 transform -rotate-90 mx-auto">
          {/* Background track */}
          <circle
            cx="60"
            cy="60"
            r="50"
            stroke="#e5e7eb"
            strokeWidth="6"
            fill="none"
          />
          {/* Progress ring */}
          <circle
            cx="60"
            cy="60"
            r="50"
            stroke={getStatusColor()}
            strokeWidth="6"
            fill="none"
            strokeDasharray={`${(2 * Math.PI * 50) * (progress / 100)} ${2 * Math.PI * 50}`}
            strokeLinecap="round"
            className="transition-all duration-500"
            style={{ filter: isOvertime ? 'drop-shadow(0 0 4px #f59e0b)' : 'none' }}
          />
          {/* Overtime ring (outer) */}
          {isOvertime && (
            <circle
              cx="60"
              cy="60"
              r="54"
              stroke="#f59e0b"
              strokeWidth="3"
              fill="none"
              strokeDasharray={`${(2 * Math.PI * 54) * (overtimeProgress / 100)} ${2 * Math.PI * 54}`}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-mono text-3xl md:text-4xl font-bold" style={{ color: getStatusColor() }}>
            {isOvertime ? formatOvertime(currentOvertime) : formatTime(remainingSeconds)}
          </div>
          <div className="text-sm text-neutral-500 mt-1">
            {isOvertime ? 'Overtime' : 'Remaining'}
          </div>
        </div>
      </div>

      {/* Details Row */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="text-center p-2 rounded-lg bg-neutral-50">
          <p className="text-xs text-neutral-500">Planned</p>
          <p className="font-mono font-semibold">{formatTime(durationSeconds)}</p>
        </div>
        <div className="text-center p-2 rounded-lg bg-neutral-50">
          <p className="text-xs text-neutral-500">Elapsed</p>
          <p className="font-mono font-semibold">{formatTime(elapsedSeconds)}</p>
        </div>
        <div className="text-center p-2 rounded-lg" style={{ backgroundColor: isOvertime ? '#fef3c7' : '#f3f4f6' }}>
          <p className="text-xs" style={{ color: isOvertime ? '#92400e' : '#6b7280' }}>
            {isOvertime ? 'Overtime' : 'Overtime'}
          </p>
          <p className="font-mono font-semibold" style={{ color: isOvertime ? '#f59e0b' : '#6b7280' }}>
            {isOvertime ? formatOvertime(currentOvertime) : '0:00'}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
        <div
          className="h-full transition-all duration-500 rounded-full"
          style={{
            width: `${progress}%`,
            backgroundColor: getStatusColor(),
          }}
        />
      </div>

      {isOvertime && (
        <div className="mt-2 h-1.5 bg-neutral-200 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${overtimeProgress}%`,
              backgroundColor: '#f59e0b',
            }}
          />
        </div>
      )}

      {/* Actions for completed */}
      {status === 'COMPLETED' && (
        <div className="mt-4 pt-4 border-t border-neutral-200">
          <div className="flex items-center justify-center gap-2 text-neutral-500">
            <Square className="h-5 w-5 text-green-500" />
            <span className="font-medium">Session completed at {formatTime(elapsedSeconds)}</span>
          </div>
          <div className="mt-2 text-center text-xs text-neutral-400">
            {elapsedSeconds > durationSeconds
              ? `Overtime: ${formatOvertime(currentOvertime)}`
              : 'Completed within planned duration'}
          </div>
        </div>
      )}
    </Card>
  );
}

// Badge component for compact view
function Badge({ variant = 'neutral', children, className = '' }: { variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; children: React.ReactNode; className?: string }) {
  const colors = {
    success: 'bg-green-100 text-green-700',
    warning: 'bg-yellow-100 text-yellow-700',
    danger: 'bg-red-100 text-red-700',
    info: 'bg-blue-100 text-blue-700',
    neutral: 'bg-neutral-100 text-neutral-700',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colors[variant]} ${className}`}>
      {children}
    </span>
  );
}