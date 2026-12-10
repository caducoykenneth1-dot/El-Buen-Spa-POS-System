import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, User, Calendar, DollarSign, Package, AlertCircle, Settings, Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { StaffProfileTab } from './components/StaffProfileTab';
import { AttendanceTab } from './components/AttendanceTab';
import { CommissionsTab } from './components/CommissionsTab';
import { AssignmentsTab } from './components/AssignmentsTab';
import { useStaffDetail, useTodayAttendance, useRotationQueue } from './hooks/useStaff';

export function StaffDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: staff, isLoading: staffLoading, error: staffError, refetch: refetchStaff } = useStaffDetail(id || '');
  const { data: todayAttendance = [] } = useTodayAttendance();
  const { data: rotationQueue = [] } = useRotationQueue();

  const [activeTab, setActiveTab] = useState<'profile' | 'attendance' | 'commissions' | 'assignments'>('profile');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const handleStaffUpdate = () => {
    refetchStaff();
  };

  const downloadAttendanceQr = () => {
    const qr = document.getElementById('staff-attendance-qr');
    if (!qr) return;

    const svg = new XMLSerializer().serializeToString(qr);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-${staff?.employeeCode}.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (staffLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading staff profile">
        <Skeleton className="h-6 w-32" />
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <div className="mb-6 flex items-center gap-4"><Skeleton className="h-16 w-16 rounded-full" /><div className="space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32" /></div></div>
          <Skeleton className="mb-6 h-10 w-full" />
          <SkeletonRows rows={5} />
        </div>
      </div>
    );
  }

  if (staffError || !staff) {
    return (
      <div className="space-y-6">
        <Link to="/staff" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900">
          <ArrowLeft className="h-4 w-4" />
          Back to Staff
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-red-500 mb-3" />
            <h2 className="text-xl font-semibold text-neutral-900 mb-2">Staff Member Not Found</h2>
            <p className="text-neutral-500 mb-4">The staff member you're looking for doesn't exist or has been removed.</p>
            <Link to="/staff"><Button>Back to Staff</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const todayRecord = todayAttendance.find(a => a.staffId === staff.id);
  const isOnDuty = !!todayRecord?.timeIn && !todayRecord?.timeOut;
  const rotationPosition = rotationQueue.findIndex(t => t.id === staff.id) + 1;

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'attendance', label: 'Attendance', icon: Calendar },
    { id: 'commissions', label: 'Commissions', icon: DollarSign },
    { id: 'assignments', label: 'Assignments', icon: Package },
  ];

  return (
    <div className="space-y-6">
      <Link to="/staff" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Staff
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm text-neutral-500">{staff.employeeCode}</p>
          <h1 className="text-2xl font-bold text-neutral-900">{staff.fullName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setActiveTab('profile');
              setIsEditingProfile(true);
            }}
          >
            <Settings className="h-4 w-4 mr-1" />
            Edit Profile
          </Button>
          <Button onClick={() => navigate(`/calendar?staffId=${staff.id}`)}>
            <Calendar className="h-4 w-4 mr-1" />
            View Calendar
          </Button>
        </div>
      </div>

      {/* Status Badges */}
      <div className="flex flex-wrap gap-3">
        <Badge variant={staff.role === 'THERAPIST' ? 'blue' : staff.role === 'RECEPTIONIST' ? 'green' : 'purple'}>
          {staff.role}
        </Badge>
        <Badge variant={staff.status === 'ACTIVE' ? 'success' : staff.status === 'ON_LEAVE' ? 'warning' : 'danger'}>
          {staff.status}
        </Badge>
        {staff.role === 'THERAPIST' && (
          <Badge variant={isOnDuty ? 'success' : 'neutral'} className="flex items-center gap-1">
            {isOnDuty ? <span className="w-2 h-2 rounded-full bg-green-500" /> : <span className="w-2 h-2 rounded-full bg-neutral-400" />}
            {isOnDuty ? 'On Duty' : 'Off Duty'}
          </Badge>
        )}
        {staff.role === 'THERAPIST' && rotationPosition > 0 && (
          <Badge variant="info" className="flex items-center gap-1">
            Rotation: #{rotationPosition}
          </Badge>
        )}
        {staff.commissionOverride && (
          <Badge variant="purple" className="flex items-center gap-1">
            <DollarSign className="h-3 w-3" />
            {(staff.commissionOverride * 100).toFixed(1)}% Commission
          </Badge>
        )}
      </div>

      <Card>
        <CardContent className="flex flex-col items-center gap-4 sm:flex-row">
          <QRCodeSVG id="staff-attendance-qr" value={`ELBUENSPA:${staff.employeeCode}`} size={144} />
          <div className="text-center sm:text-left">
            <h2 className="font-semibold text-neutral-900">Attendance QR badge</h2>
            <p className="mt-1 text-sm text-neutral-500">
              Scan at the logged-in attendance kiosk to clock in and out. The QR identifies the staff member but does not verify who is holding it.
            </p>
            <Button className="mt-3" variant="secondary" onClick={downloadAttendanceQr}>
              <Download className="h-4 w-4" />
              Download QR badge
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-primary-100 rounded-xl">
              <User className="h-6 w-6 text-primary-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Appointments</p>
              <p className="text-2xl font-bold text-neutral-900">{staff._count?.appointments || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <Calendar className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Attendance Records</p>
              <p className="text-2xl font-bold text-neutral-900">{staff._count?.attendance || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Commission Entries</p>
              <p className="text-2xl font-bold text-neutral-900">{staff._count?.commissionEntries || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Package className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Hire Date</p>
              <p className="text-2xl font-bold text-neutral-900">
                {new Date(staff.hireDate).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-neutral-200 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'primary' : 'ghost'}
              onClick={() => {
                setActiveTab(tab.id as any);
                if (tab.id !== 'profile') setIsEditingProfile(false);
              }}
              className="whitespace-nowrap rounded-tl-lg rounded-tr-lg"
            >
              <Icon className="h-4 w-4 mr-1" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="space-y-4">
        {activeTab === 'profile' && (
          <StaffProfileTab
            staff={staff}
            isEditing={isEditingProfile}
            onEditingChange={setIsEditingProfile}
            onStaffUpdate={handleStaffUpdate}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceTab staffId={staff.id} staffName={staff.fullName} />
        )}

        {activeTab === 'commissions' && (
          <CommissionsTab staffId={staff.id} staffName={staff.fullName} />
        )}

        {activeTab === 'assignments' && (
          <AssignmentsTab staffId={staff.id} />
        )}
      </div>
    </div>
  );
}
