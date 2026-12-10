'use client';

import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, User, Calendar, AlertTriangle, ClipboardList, TrendingUp, Sparkles, DollarSign } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { Badge } from '../../components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { AttendanceTab } from './components/AttendanceTab';
import { IncidentsTab } from './components/IncidentsTab';
import { AssignmentsTab } from './components/AssignmentsTab';
import { PerformanceTab } from './components/PerformanceTab';
import { AISummaryCard } from './components/AISummaryCard';
import { PayslipBuilder } from './components/PayslipBuilder';
import { useTherapistProfile } from './hooks/useTherapistProfile';
import { format, startOfMonth, endOfMonth, parseISO } from 'date-fns';

const tabs = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'attendance', label: 'Attendance', icon: Calendar },
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  { id: 'assignments', label: 'Assignments', icon: ClipboardList },
  { id: 'performance', label: 'Performance', icon: TrendingUp },
  { id: 'ai-summary', label: 'AI Summary', icon: Sparkles },
  { id: 'payslip', label: 'Payslip', icon: DollarSign },
] as const;

export function TherapistProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'quarter' | 'year'>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const { data: profile, isLoading, error } = useTherapistProfile(id!, {
    preset: period,
    from: customFrom || undefined,
    to: customTo || undefined,
  });

  const handlePeriodChange = (newPeriod: typeof period) => {
    setPeriod(newPeriod);
    setCustomFrom('');
    setCustomTo('');
  };

  const defaultPeriodStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const defaultPeriodEnd = format(endOfMonth(new Date()), 'yyyy-MM-dd');

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading therapist profile">
        <Skeleton className="h-8 w-56" />
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <div className="mb-6 flex items-center gap-4"><Skeleton className="h-16 w-16 rounded-full" /><div className="space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32" /></div></div>
          <Skeleton className="mb-6 h-10 w-full" />
          <div className="mb-6 grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <SkeletonRows rows={4} />
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="h-[calc(100dvh-4rem)] flex items-center justify-center">
        <Card className="p-8 text-center max-w-md">
          <User className="h-16 w-16 mx-auto text-neutral-300 mb-4" />
          <h2 className="text-xl font-semibold text-neutral-900 mb-2">Therapist Not Found</h2>
          <p className="text-neutral-500 mb-6">The therapist profile could not be loaded.</p>
          <Button onClick={() => navigate('/staff')}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Staff
          </Button>
        </Card>
      </div>
    );
  }

  const staff = profile.staff;

  return (
    <div className="h-[calc(100dvh-4rem)] min-h-0 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-neutral-200 bg-white p-3 sticky top-0 z-20 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/staff')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <User className="h-6 w-6 text-primary-600" />
              {staff.fullName}
            </h1>
            <p className="text-sm text-neutral-500">{staff.employeeCode} • {staff.role}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Selector */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-sm text-neutral-500">Period:</span>
            {(['today', 'week', 'month', 'quarter', 'year'] as const).map((p) => (
              <Button
                key={p}
                variant={period === p ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => handlePeriodChange(p)}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Button>
            ))}
          </div>

          <Badge variant="info" className="text-xs">
            Rotation: #{staff.rotationPosition}
          </Badge>
        </div>
      </header>

      {/* Mobile Period Selector */}
      <div className="sm:hidden border-b border-neutral-200 bg-white p-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="text-sm text-neutral-500 whitespace-nowrap">Period:</span>
          {(['today', 'week', 'month', 'quarter', 'year'] as const).map((p) => (
            <Button
              key={p}
              variant={period === p ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => handlePeriodChange(p)}
              className="whitespace-nowrap"
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 sm:grid-cols-7 gap-1 p-1 bg-neutral-100 rounded-lg mb-6">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="flex items-center justify-center gap-1 py-2">
                <tab.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{tab.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Profile Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-4 md:col-span-2">
                <h3 className="text-lg font-semibold text-neutral-900 mb-4">Profile Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-neutral-500">Employee Code</p>
                    <p className="font-medium text-neutral-900">{staff.employeeCode}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Role</p>
                    <p className="font-medium text-neutral-900">{staff.role}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Phone</p>
                    <p className="font-medium text-neutral-900">{staff.phone || '—'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Email</p>
                    <p className="font-medium text-neutral-900">{staff.email || '—'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Hire Date</p>
                    <p className="font-medium text-neutral-900">{staff.hireDate ? format(parseISO(staff.hireDate), 'MMM d, yyyy') : '—'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500">Rotation Position</p>
                    <p className="font-medium text-neutral-900">#{staff.rotationPosition}</p>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h3 className="text-lg font-semibold text-neutral-900 mb-4">Quick Stats</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-neutral-100">
                    <span className="text-neutral-600">Attendance Rate</span>
                    <span className="font-semibold text-neutral-900">
                      {profile.attendance.summary.totalDays > 0
                        ? Math.round((profile.attendance.summary.present / profile.attendance.summary.totalDays) * 100)
                        : 0}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-neutral-100">
                    <span className="text-neutral-600">Completed Sessions</span>
                    <span className="font-semibold text-neutral-900">{profile.sessions.summary.completed}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-neutral-100">
                    <span className="text-neutral-600">Total Hours</span>
                    <span className="font-semibold text-neutral-900">{profile.sessions.summary.totalHours.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-neutral-100">
                    <span className="text-neutral-600">Overtime Hours</span>
                    <span className="font-semibold text-orange-600">{profile.sessions.summary.overtimeHours.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-neutral-100">
                    <span className="text-neutral-600">Commission Earnings</span>
                    <span className="font-semibold text-green-600">
                      ₱{((profile.commissions.byStatus.APPROVED + profile.commissions.byStatus.PAID) / 100).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-neutral-600">Appointments</span>
                    <span className="font-semibold text-neutral-900">{profile.appointments.total}</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* Incident Summary */}
            <Card className="p-4">
              <h3 className="text-lg font-semibold text-neutral-900 mb-4">Incidents Summary</h3>
              <div className="grid grid-cols-3 gap-4">
                {(['MISHAP', 'COMPLAINT', 'COMMENDATION'] as const).map((type) => {
                  const count = profile.incidents.byType[type];
                  const config = {
                    MISHAP: { label: 'Mishaps', color: 'bg-red-100 text-red-700' },
                    COMPLAINT: { label: 'Complaints', color: 'bg-yellow-100 text-yellow-700' },
                    COMMENDATION: { label: 'Commendations', color: 'bg-green-100 text-green-700' },
                  }[type];
                  return (
                    <div key={type} className="text-center p-4 rounded-lg" style={{ backgroundColor: config.color.replace('text-', 'bg-') }}>
                      <p className="text-3xl font-bold" style={{ color: config.color.replace('bg-', 'text-') }}>{count}</p>
                      <p className="text-sm" style={{ color: config.color.replace('bg-', 'text-') }}>{config.label}</p>
                    </div>
                  );
                })}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="attendance" className="space-y-6">
            <AttendanceTab staffId={id!} />
          </TabsContent>

          <TabsContent value="incidents" className="space-y-6">
            <IncidentsTab staffId={id!} staffName={staff.fullName} />
          </TabsContent>

          <TabsContent value="assignments" className="space-y-6">
            <AssignmentsTab staffId={id!} />
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <PerformanceTab staffId={id!} />
          </TabsContent>

          <TabsContent value="ai-summary" className="space-y-6">
            <AISummaryCard staffId={id!} period={period} />
          </TabsContent>

          <TabsContent value="payslip" className="space-y-6">
            <PayslipBuilder
              staffId={id!}
              staffName={staff.fullName}
              defaultPeriodStart={defaultPeriodStart}
              defaultPeriodEnd={defaultPeriodEnd}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
