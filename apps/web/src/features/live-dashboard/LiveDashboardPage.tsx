import { useState, useEffect } from 'react';
import { Clock, Users, CheckCircle, AlertCircle, RotateCcw, Plus } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { AttendanceCheckInModal } from './AttendanceCheckInModal';
import { useAuthStore } from '../../stores/authStore';
import api from '../../lib/api';

interface TherapistStatus {
  staffId: string;
  employeeCode: string;
  fullName: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE';
  timeIn?: string;
  timeOut?: string;
  isCheckedIn: boolean;
  hasAppointments: boolean;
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

export function LiveDashboardPage() {
  const [therapists, setTherapists] = useState<TherapistStatus[]>([]);
  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const { accessToken } = useAuthStore();

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch today's attendance
      const attendanceRes = await api.get('/attendance/today', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      // Fetch today's appointments
      const today = new Date().toISOString().split('T')[0];
      const appointmentsRes = await api.get('/appointments', {
        params: { dateFrom: today, dateTo: today },
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const therapistsWithAppointments = attendanceRes.data.map((t: any) => {
        const therapistAppointments = appointmentsRes.data.filter(
          (a: any) => a.staff?.some((s: any) => s.staffId === t.staffId)
        );

        return {
          staffId: t.staffId,
          employeeCode: t.employeeCode,
          fullName: t.fullName,
          status: t.status || 'ABSENT',
          timeIn: t.timeIn,
          timeOut: t.timeOut,
          isCheckedIn: !!t.attendanceId,
          hasAppointments: therapistAppointments.length > 0,
        };
      });

      setTherapists(therapistsWithAppointments);
      setAppointments(appointmentsRes.data);
      setLastRefreshed(new Date());
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckInSuccess = () => {
    fetchData();
  };

  const handleOpenShift = async () => {
    // Auto-create attendance records for all therapists
    try {
      await api.post('/attendance/auto-create', {}, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      fetchData();
      setShowCheckInModal(true);
    } catch (error) {
      console.error('Failed to auto-create attendance:', error);
    }
  };

  useEffect(() => {
    fetchData();

    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Live Dashboard</h1>
          <p className="text-neutral-500 mt-1">
            {lastRefreshed ? `Last updated: ${lastRefreshed.toLocaleTimeString()}` : 'Loading...'}
          </p>
        </div>
        <div className="flex gap-2">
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
          <h2 className="text-lg font-semibold text-neutral-900">Therapist Attendance</h2>
        </div>
        <div className="divide-y divide-neutral-200">
          {loading ? (
            <div className="p-8 text-center">
              <RotateCcw className="h-8 w-8 animate-spin text-primary-600 mx-auto mb-2" />
              <p className="text-neutral-500">Loading therapist status...</p>
            </div>
          ) : therapists.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">
              No therapists found. Add staff to get started.
            </div>
          ) : (
            therapists.map(therapist => (
              <div key={therapist.staffId} className="p-4 hover:bg-neutral-50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-primary-700 font-medium text-lg">
                        {therapist.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-neutral-900">{therapist.fullName}</p>
                      <p className="text-sm text-neutral-500">
                        {therapist.employeeCode} • {therapist.hasAppointments ? 'Has appointments' : 'No appointments'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={getStatusColor(therapist.status) as any}>
                      {getStatusIcon(therapist.status)}
                      <span className="ml-1 capitalize">{therapist.status.toLowerCase().replace('_', ' ')}</span>
                    </Badge>

                    {therapist.timeIn && (
                      <span className="text-sm text-neutral-500">
                        In: {new Date(therapist.timeIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                    {therapist.timeOut && (
                      <span className="text-sm text-neutral-500">
                        Out: {new Date(therapist.timeOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Today's Appointments */}
      <Card>
        <div className="p-4 border-b border-neutral-200">
          <h2 className="text-lg font-semibold text-neutral-900">Today's Appointments</h2>
        </div>
        <div className="divide-y divide-neutral-200">
          {loading ? (
            <div className="p-8 text-center text-neutral-500">Loading appointments...</div>
          ) : appointments.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">No appointments scheduled for today</div>
          ) : (
            appointments.map(appointment => (
              <div key={appointment.id} className="p-4 hover:bg-neutral-50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                      <Clock className="h-6 w-6 text-primary-600" />
                    </div>
                    <div>
                      <p className="font-medium text-neutral-900">{appointment.clientName}</p>
                      <p className="text-sm text-neutral-500">
                        {appointment.service} • {appointment.therapistName}
                        {appointment.roomName && ` • ${appointment.roomName}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <span className="font-medium text-neutral-900">
                      {new Date(appointment.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      -
                      {new Date(appointment.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <Badge variant={
                      appointment.status === 'COMPLETED' ? 'green' :
                      appointment.status === 'IN_SERVICE' ? 'blue' :
                      appointment.status === 'ARRIVED' ? 'yellow' :
                      appointment.status === 'CANCELLED' ? 'red' : 'neutral'
                    }>
                      {appointment.status}
                    </Badge>
                  </div>
                </div>
              </div>
            ))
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