import { useState, useEffect, useCallback, useRef } from 'react';
import { Clock, Users, CheckCircle, AlertCircle, RotateCcw, Plus, WifiOff, Activity, Timer, Calendar, Zap, Radio } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { AttendanceCheckInModal } from './AttendanceCheckInModal';
import { useAuthStore } from '../../stores/authStore';
import api from '../../lib/api';
import {
  useTherapistStatus,
  useTherapistCheckIn,
  useTherapistCheckOut,
  useRotationQueue,
  useAppointmentStatus,
  useCashSession,
  TherapistStatusEvent,
  TherapistCheckedInEvent,
  TherapistCheckedOutEvent,
  RotationUpdatedEvent,
  AppointmentStatusEvent,
  CashSessionEvent,
  CashSessionMovementEvent,
} from '../../hooks/useWebSocket';
import { useWebSocketContext } from '../../components/WebSocketProvider';
import { format, differenceInMinutes, parseISO } from 'date-fns';

interface TherapistStatus {
  staffId: string;
  employeeCode: string;
  fullName: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  timeIn?: string;
  timeOut?: string;
  isCheckedIn: boolean;
  hasAppointments: boolean;
  rotationPosition?: number;
  currentSession?: {
    id: string;
    code: string;
    startTime: string;
    elapsedSeconds: number;
    overtimeSeconds: number;
    status: string;
    serviceName: string;
  };
}

interface AppointmentSummary {
  id: string;
  code: string;
  clientName: string;
  service: string;
  therapistName: string;
  startTime: string;
  endTime: string;
  status: string;
  roomName?: string;
}

interface CashSessionSummary {
  id: string;
  status: string;
  openingAmount: number;
  currentAmount: number;
  openedAt: string;
}

interface CashSessionResponse {
  id: string;
  status: string;
  openingFloat: number;
  expectedCash: number;
  openedAt: string;
}

export function LiveDashboardPage() {
  const [therapists, setTherapists] = useState<TherapistStatus[]>([]);
  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [cashSession, setCashSession] = useState<CashSessionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [now, setNow] = useState(new Date());
  const { accessToken } = useAuthStore();
  const { isConnected: wsConnected } = useWebSocketContext();

  // Live clock - updates every second
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Track last update time for visual feedback
  const [lastLiveUpdate, setLastLiveUpdate] = useState<Date | null>(null);
  const liveUpdateRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pulse the live indicator on any real-time update
  const triggerLivePulse = useCallback(() => {
    setLastLiveUpdate(new Date());
    if (liveUpdateRef.current) clearTimeout(liveUpdateRef.current);
    liveUpdateRef.current = setTimeout(() => setLastLiveUpdate(null), 2000);
  }, []);

  // Calculate elapsed time since check-in
  const getElapsedTime = useCallback((timeIn?: string) => {
    if (!timeIn) return '00:00';
    const start = parseISO(timeIn);
    const diffMs = now.getTime() - start.getTime();
    const hours = Math.floor(diffMs / 3600000);
    const minutes = Math.floor((diffMs % 3600000) / 60000);
    const seconds = Math.floor((diffMs % 60000) / 1000);
    if (hours > 0) return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, [now]);

  // Calculate session elapsed time
  const getSessionElapsed = useCallback((session: TherapistStatus['currentSession']) => {
    if (!session) return '00:00';
    const baseSeconds = session.elapsedSeconds || 0;
    const nowSeconds = Math.floor((now.getTime() - parseISO(session.startTime).getTime()) / 1000);
    const totalSeconds = Math.max(baseSeconds, nowSeconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }, [now]);

  // Initial data fetch
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch today's attendance
      const attendanceRes = await api.get('/attendance/today', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      // Fetch today's appointments
      const today = new Date().toISOString().split('T')[0];
      const appointmentsRes = await api.get('/appointments', {
        params: { date: today },
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const appointmentData = appointmentsRes.data.data;

      // Fetch cash session
      const cashRes = await api.get<CashSessionResponse | null>('/cash-sessions/current', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const cashSessionData: CashSessionSummary | null = cashRes.data
        ? {
            id: cashRes.data.id,
            status: cashRes.data.status,
            openingAmount: cashRes.data.openingFloat,
            currentAmount: cashRes.data.expectedCash,
            openedAt: cashRes.data.openedAt,
          }
        : null;

      const therapistsWithAppointments = attendanceRes.data.map((t: any) => {
        const therapistAppointments = appointmentData.filter(
          (a: any) => a.staff?.some((s: any) => s.staffId === t.staffId)
        );

        // Find active session for this therapist
        const activeSession = therapistAppointments.find((a: any) =>
          a.sessions?.some((s: any) => ['ACTIVE', 'PAUSED'].includes(s.status))
        );
        const sessionData = activeSession?.sessions?.find((s: any) => ['ACTIVE', 'PAUSED'].includes(s.status));

        return {
          staffId: t.staffId,
          employeeCode: t.employeeCode,
          fullName: t.fullName,
          status: t.status || 'ABSENT',
          timeIn: t.timeIn,
          timeOut: t.timeOut,
          isCheckedIn: !!t.timeIn && !t.timeOut,
          hasAppointments: therapistAppointments.length > 0,
          rotationPosition: t.rotationPosition,
          currentSession: sessionData ? {
            id: sessionData.id,
            code: sessionData.code,
            startTime: sessionData.startTime,
            elapsedSeconds: sessionData.elapsedSeconds || 0,
            overtimeSeconds: sessionData.overtimeSeconds || 0,
            status: sessionData.status,
            serviceName: activeSession?.services[0]?.service?.name || 'Service',
          } : undefined,
        };
      });

      setTherapists(therapistsWithAppointments);
      setAppointments(appointmentData);
      setCashSession(cashSessionData);
      setLastRefreshed(new Date());
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  // WebSocket event handlers
  const handleTherapistStatus = useCallback((data: TherapistStatusEvent) => {
    setTherapists(prev => prev.map(t => {
      if (t.staffId !== data.staffId) return t;
      const timeIn = data.timeIn === undefined ? t.timeIn : data.timeIn ?? undefined;
      const timeOut = data.timeOut === undefined ? t.timeOut : data.timeOut ?? undefined;
      const status = timeIn && (data.status === 'ABSENT' || data.status === 'ON_LEAVE')
        ? 'PRESENT'
        : data.status as TherapistStatus['status'];
      return {
        ...t,
        status,
        timeIn,
        timeOut,
        isCheckedIn: !!timeIn && !timeOut,
      };
    }));
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleTherapistCheckIn = useCallback((data: TherapistCheckedInEvent) => {
    setTherapists(prev => prev.map(t => {
      if (t.staffId !== data.staffId) return t;
      return {
        ...t,
        status: 'PRESENT',
        isCheckedIn: true,
        timeIn: new Date().toISOString(),
      };
    }));
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleTherapistCheckOut = useCallback((data: TherapistCheckedOutEvent) => {
    setTherapists(prev => prev.map(t => {
      if (t.staffId !== data.staffId) return t;
      return {
        ...t,
        status: 'PRESENT', // Still present but checked out
        timeOut: new Date().toISOString(),
        isCheckedIn: false,
      };
    }));
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleRotationUpdated = useCallback((data: RotationUpdatedEvent) => {
    // Update rotation positions if needed
    setTherapists(prev => prev.map(t => {
      const updated = data.therapists.find(rt => rt.id === t.staffId);
      if (!updated) return t;
      return { ...t, rotationPosition: updated.rotationPosition };
    }));
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleAppointmentStatus = useCallback((data: AppointmentStatusEvent) => {
    setAppointments(prev => prev.map(a => {
      if (a.id !== data.appointmentId) return a;
      return { ...a, status: data.status };
    }));
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleCashSessionOpened = useCallback((data: CashSessionEvent) => {
    setCashSession({
      id: data.session.id,
      status: data.session.status,
      openingAmount: data.session.openingAmount,
      currentAmount: data.session.currentAmount,
      openedAt: data.session.openedAt,
    });
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleCashSessionClosed = useCallback(() => {
    setCashSession(null);
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  const handleCashSessionMovement = useCallback((data: CashSessionMovementEvent) => {
    setCashSession(prev => prev ? {
      ...prev,
      currentAmount: data.movement?.currentAmount || prev.currentAmount,
    } : null);
    setLastRefreshed(new Date());
    triggerLivePulse();
  }, [triggerLivePulse]);

  // Subscribe to WebSocket events
  useTherapistStatus(handleTherapistStatus);
  useTherapistCheckIn(handleTherapistCheckIn);
  useTherapistCheckOut(handleTherapistCheckOut);
  useRotationQueue(handleRotationUpdated);
  useAppointmentStatus(handleAppointmentStatus);
  useCashSession(handleCashSessionOpened, handleCashSessionClosed, handleCashSessionMovement);

  const handleCheckInSuccess = useCallback(() => {
    fetchData();
    setShowCheckInModal(false);
  }, [fetchData]);

  const handleOpenShift = useCallback(async () => {
    try {
      await api.post('/attendance/auto-create', {}, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      fetchData();
      setShowCheckInModal(true);
    } catch (error) {
      console.error('Failed to auto-create attendance:', error);
    }
  }, [accessToken, fetchData]);

  // Initial fetch on mount
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const presentCount = therapists.filter(t => t.status === 'PRESENT' || t.status === 'LATE').length;
  const absentCount = therapists.filter(t => t.status === 'ABSENT').length;
  const totalCount = therapists.length;
  const activeAppointments = appointments.filter(a =>
    ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'].includes(a.status)
  ).length;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PRESENT': return 'green';
      case 'LATE': return 'yellow';
      case 'ABSENT': return 'red';
      case 'HALF_DAY': return 'blue';
      case 'ON_LEAVE': return 'purple';
      default: return 'neutral';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PRESENT': return <CheckCircle className="h-4 w-4" />;
      case 'LATE': return <Clock className="h-4 w-4" />;
      case 'ABSENT': return <AlertCircle className="h-4 w-4" />;
      case 'HALF_DAY': return <Users className="h-4 w-4" />;
      case 'ON_LEAVE': return <RotateCcw className="h-4 w-4" />;
      default: return <AlertCircle className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Live Clock */}
      <div className="responsive-page-header flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            Live Dashboard
            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${wsConnected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {wsConnected ? (
                <>
                  <Radio className={`h-3 w-3 ${lastLiveUpdate ? 'animate-pulse text-green-500' : 'text-green-700'}`} />
                  <span className={lastLiveUpdate ? 'text-green-600 font-medium' : ''}>● Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  Offline
                </>
              )}
            </span>
          </h1>
          <p className="text-neutral-500 mt-1 flex items-center gap-2">
            {lastRefreshed ? `Last updated: ${lastRefreshed.toLocaleTimeString()}` : 'Loading...'}
            {lastLiveUpdate && <span className="text-primary-600 text-sm font-mono animate-pulse">↻ Live update</span>}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
          {/* Prominent Live Clock */}
          <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-xl border border-neutral-200 min-w-[200px]">
            <div className="p-2 bg-primary-100 rounded-lg">
              <Clock className="h-5 w-5 text-primary-600" />
            </div>
            <div className="text-right">
              <p className="text-xs text-neutral-500 uppercase tracking-wide">Current Time</p>
              <p className="font-mono text-xl font-bold text-neutral-900 tabular-nums animate-count">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={fetchData} disabled={loading} loading={loading}>
              <RotateCcw className="h-4 w-4" />
              Refresh
            </Button>
            {totalCount === 0 && (
              <Button variant="primary" onClick={handleOpenShift}>
                <Plus className="h-4 w-4" />
                Open Shift
              </Button>
            )}
            {totalCount > 0 && !therapists.every(t => t.isCheckedIn) && (
              <Button variant="primary" onClick={() => setShowCheckInModal(true)}>
                <CheckCircle className="h-4 w-4" />
                Check-In Staff
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-neutral-500">Therapists Present</p>
              <p className="text-3xl font-bold text-green-600">{presentCount}</p>
            </div>
            <div className="p-3 bg-green-100 rounded-xl">
              <Users className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-neutral-500">Absent</p>
              <p className="text-3xl font-bold text-red-600">{absentCount}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-xl">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-neutral-500">Total Staff</p>
              <p className="text-3xl font-bold text-neutral-900">{totalCount}</p>
            </div>
            <div className="p-3 bg-neutral-100 rounded-xl">
              <Users className="h-6 w-6 text-neutral-600" />
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-neutral-500">Active Appointments</p>
              <p className="text-3xl font-bold text-primary-600">{activeAppointments}</p>
            </div>
            <div className="p-3 bg-primary-100 rounded-xl">
              <Clock className="h-6 w-6 text-primary-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Therapist Status Grid */}
      <Card>
        <div className="p-4 border-b border-neutral-200">
          <h2 className="text-lg font-semibold text-neutral-900">Therapist Attendance <span className="text-sm font-normal text-neutral-500 ml-2">(Real-time)</span></h2>
        </div>
        <div className="divide-y divide-neutral-200">
          {loading ? (
            <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading therapist status">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="rounded-xl border border-neutral-200 p-4"><div className="mb-4 flex items-center gap-3"><Skeleton className="h-10 w-10 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div><Skeleton className="h-8 w-full" /></div>)}
            </div>
          ) : therapists.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">
              No therapists found. Add staff to get started.
            </div>
          ) : (
            therapists.map(therapist => (
              <div key={therapist.staffId} className="p-4 hover:bg-neutral-50 transition-colors relative">
                {/* Live indicator for checked-in therapists */}
                {therapist.isCheckedIn && (
                  <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-xs font-medium animate-pulse-subtle">
                    <Radio className="h-3 w-3 text-green-500" />
                    Live
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${therapist.isCheckedIn ? 'bg-green-100' : 'bg-primary-100'}`}>
                      <span className={`font-medium text-lg ${therapist.isCheckedIn ? 'text-green-700' : 'text-primary-700'}`}>
                        {therapist.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-neutral-900">{therapist.fullName}</p>
                      <p className="text-sm text-neutral-500 flex items-center gap-2">
                        <span>{therapist.employeeCode}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                          {therapist.hasAppointments ? 'Has appointments' : 'No appointments'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={getStatusColor(therapist.status) as any} className={therapist.isCheckedIn ? 'animate-pulse-subtle' : ''}>
                      {getStatusIcon(therapist.status)}
                      <span className="ml-1 capitalize">{therapist.status.toLowerCase().replace('_', ' ')}</span>
                    </Badge>

                    {therapist.timeIn && (
                      <span className="text-sm text-neutral-500 flex items-center gap-1">
                        <span className={therapist.isCheckedIn ? 'text-green-600 animate-pulse' : ''}>●</span>
                        In: {new Date(therapist.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {therapist.isCheckedIn && (
                          <span className="ml-2 px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-xs font-mono font-medium tabular-nums animate-count">
                            {getElapsedTime(therapist.timeIn)}
                          </span>
                        )}
                      </span>
                    )}
                    {therapist.timeOut && (
                      <span className="text-sm text-neutral-500">
                        Out: {new Date(therapist.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                    {therapist.rotationPosition && (
                      <span className="text-sm ml-2 px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full">
                        <span className="text-neutral-500">Queue: </span>#{therapist.rotationPosition}
                      </span>
                    )}
                  </div>
                </div>

                {/* Active Session Display */}
                {therapist.currentSession && (
                  <div className="mt-3 p-3 bg-primary-50 rounded-lg border border-primary-100 animate-pulse-subtle">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-primary-600 animate-pulse" />
                        <span className="font-medium text-primary-800">{therapist.currentSession.serviceName}</span>
                        <Badge variant={therapist.currentSession.status === 'ACTIVE' ? 'success' : 'warning'} className="text-xs animate-pulse-subtle">
                          {therapist.currentSession.status}
                          {therapist.currentSession.status === 'ACTIVE' && <Radio className="h-3 w-3 ml-1 text-green-500" />}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="font-mono font-medium text-primary-700 bg-primary-100 px-2 py-0.5 rounded tabular-nums animate-count">
                          {getSessionElapsed(therapist.currentSession)}
                        </span>
                        {therapist.currentSession.overtimeSeconds && therapist.currentSession.overtimeSeconds > 0 && (
                          <span className="text-orange-600 font-medium flex items-center gap-1 animate-pulse">
                            <AlertCircle className="h-3 w-3" />
                            OT: {Math.floor(therapist.currentSession.overtimeSeconds / 60)}m
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Cash Session & Rotation Queue */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Cash Session Card */}
        <Card>
          <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
              <Timer className="h-5 w-5 text-primary-600" />
              Cash Session <span className="text-sm font-normal text-neutral-500 ml-2">(Real-time)</span>
            </h2>
            {cashSession && (
              <Badge variant={cashSession.status === 'OPEN' ? 'success' : 'neutral'} className={cashSession.status === 'OPEN' ? 'animate-pulse-subtle' : ''}>
                {cashSession.status}
                {cashSession.status === 'OPEN' && <Zap className="h-3 w-3 ml-1 animate-pulse" />}
              </Badge>
            )}
          </div>
          <div className="p-4">
            {cashSession ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-neutral-50 rounded-lg">
                    <p className="text-xs text-neutral-500 uppercase tracking-wide">Opening Amount</p>
                    <p className="text-2xl font-bold text-neutral-900 tabular-nums">₱{cashSession.openingAmount.toLocaleString()}</p>
                  </div>
                  <div className="p-3 bg-neutral-50 rounded-lg">
                    <p className="text-xs text-neutral-500 uppercase tracking-wide">Current Amount</p>
                    <p className="text-2xl font-bold text-green-600 tabular-nums animate-count">₱{cashSession.currentAmount.toLocaleString()}</p>
                  </div>
                </div>
                <div className="p-3 bg-primary-50 rounded-lg border border-primary-100 animate-count">
                  <p className="text-xs text-neutral-500 uppercase tracking-wide">Net Sales</p>
                  <p className="text-xl font-bold text-primary-700 tabular-nums">₱{(cashSession.currentAmount - cashSession.openingAmount).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2 text-sm text-neutral-500">
                  <Calendar className="h-4 w-4" />
                  <span>Opened: {format(parseISO(cashSession.openedAt), 'MMM d, yyyy HH:mm')}</span>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <Timer className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-lg">No active cash session</p>
                <p className="text-sm">Open a shift to start tracking</p>
              </div>
            )}
          </div>
        </Card>

        {/* Rotation Queue Card */}
        <Card>
          <div className="p-4 border-b border-neutral-200">
            <h2 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-primary-600 animate-pulse" />
              Rotation Queue <span className="text-sm font-normal text-neutral-500 ml-2">(Real-time)</span>
            </h2>
          </div>
          <div className="p-4">
            {therapists.filter(t => t.isCheckedIn && t.rotationPosition).sort((a, b) => (a.rotationPosition || 999) - (b.rotationPosition || 999)).length > 0 ? (
              <div className="space-y-2">
                {therapists
                  .filter(t => t.isCheckedIn && t.rotationPosition)
                  .sort((a, b) => (a.rotationPosition || 999) - (b.rotationPosition || 999))
                  .map((therapist, index) => (
                    <div key={therapist.staffId} className={`flex items-center gap-3 p-3 rounded-lg transition-all animate-count ${index === 0 ? 'bg-primary-50 border border-primary-200 animate-pulse-subtle' : 'bg-neutral-50 hover:bg-neutral-100'}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${index === 0 ? 'bg-primary-600 text-white animate-pulse' : 'bg-neutral-200 text-neutral-600'}`}>
                        #{therapist.rotationPosition}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-neutral-900 truncate">{therapist.fullName}</p>
                        <p className="text-xs text-neutral-500 flex items-center gap-1">
                          {therapist.employeeCode}
                          {therapist.currentSession && <Activity className="h-3 w-3 text-primary-600 animate-pulse" />}
                          {therapist.currentSession && <span className="text-primary-600">In Session</span>}
                        </p>
                      </div>
                      {index === 0 && (
                        <Badge variant="success" className="animate-pulse flex items-center gap-1">
                          <Radio className="h-3 w-3" />
                          Next Up
                        </Badge>
                      )}
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <RotateCcw className="h-12 w-12 mx-auto mb-3 opacity-30 animate-pulse" />
                <p className="text-lg">No therapists in rotation</p>
                <p className="text-sm">Staff check-in to join queue</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Today's Appointments */}
      <Card>
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900 flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary-600 animate-pulse" />
            Today's Appointments <span className="text-sm font-normal text-neutral-500 ml-2">(Real-time)</span>
          </h2>
          <span className="text-sm text-neutral-500 font-mono tabular-nums animate-count">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
        <div className="divide-y divide-neutral-200">
          {loading ? (
            <div className="p-4" role="status" aria-label="Loading appointments">
              <SkeletonRows rows={5} />
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">
              <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30 animate-pulse" />
              <p className="text-lg">No appointments scheduled for today</p>
            </div>
          ) : (
            appointments.map(appointment => {
              const startTime = parseISO(appointment.startTime);
              const endTime = parseISO(appointment.endTime);
              const isNow = now >= startTime && now <= endTime;
              const isUpcoming = now < startTime && differenceInMinutes(startTime, now) <= 30;
              const isPast = now > endTime;
              const minsUntilStart = differenceInMinutes(startTime, now);

              return (
                <div key={appointment.id} className={`p-4 hover:bg-neutral-50 transition-all animate-count ${isNow ? 'bg-primary-50 border-l-4 border-primary-500 animate-pulse-subtle' : isUpcoming ? 'bg-yellow-50 border-l-4 border-yellow-500' : isPast ? 'bg-neutral-50' : ''}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isNow ? 'bg-primary-100 animate-pulse' : isUpcoming ? 'bg-yellow-100' : isPast ? 'bg-neutral-100' : 'bg-primary-100'}`}>
                        <Clock className={`h-6 w-6 ${isNow ? 'text-primary-600 animate-pulse' : isUpcoming ? 'text-yellow-600' : isPast ? 'text-neutral-400' : 'text-primary-600'}`} />
                      </div>
                      <div>
                        <p className="font-medium text-neutral-900">{appointment.clientName}</p>
                        <p className="text-sm text-neutral-500 flex items-center gap-2">
                          <span>{appointment.service} • {appointment.therapistName}</span>
                          {appointment.roomName && <span className="text-xs px-2 py-0.5 bg-neutral-100 rounded">🚪 {appointment.roomName}</span>}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                      <span className={`font-medium tabular-nums ${isNow ? 'text-primary-600 animate-pulse' : isUpcoming ? 'text-yellow-600' : 'text-neutral-900'}`}>
                        {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        -
                        {endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isNow && (
                        <Badge variant="info" className="animate-pulse flex items-center gap-1">
                          <Radio className="h-3 w-3 text-primary-500" />
                          <Activity className="h-3 w-3" />
                          In Progress
                        </Badge>
                      )}
                      {isUpcoming && !isNow && (
                        <Badge variant="warning" className="animate-pulse flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {minsUntilStart <= 5 ? 'Starting Now' : `In ${minsUntilStart}m`}
                        </Badge>
                      )}
                      {isPast && !isNow && !isUpcoming && (
                        <Badge variant="neutral" className="text-xs">
                          Ended
                        </Badge>
                      )}
                      <Badge variant={
                        appointment.status === 'COMPLETED' ? 'green' :
                        appointment.status === 'IN_SERVICE' ? 'blue' :
                        appointment.status === 'ARRIVED' ? 'yellow' :
                        appointment.status === 'CANCELLED' ? 'red' : 'neutral'
                      } className={appointment.status === 'IN_SERVICE' ? 'animate-pulse-subtle' : ''}>
                        {appointment.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Attendance Check-In Modal */}
      <AttendanceCheckInModal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
        onSuccess={handleCheckInSuccess}
      />
    </div>
  );
}
