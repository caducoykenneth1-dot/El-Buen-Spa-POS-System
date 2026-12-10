import { useState, useMemo } from 'react';
import { Search, Clock, CheckCircle, XCircle, MinusCircle, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { useStaff, useTodayAttendance, useDeleteStaff } from '../hooks/useStaff';
import type { Staff, StaffRole, StaffStatus, Attendance } from '../types';
import { StaffFormModal } from './StaffFormModal';
import { SkeletonRows } from '../../../components/ui/Skeleton';

interface StaffListProps {
  onStaffClick?: (staff: Staff) => void;
  onAddStaff?: () => void;
}

const ROLE_OPTIONS = ['THERAPIST', 'RECEPTIONIST', 'MANAGER'] as const;
const STATUS_OPTIONS = ['ACTIVE', 'INACTIVE'] as const;

const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half Day',
  ON_LEAVE: 'On Leave',
};

const ATTENDANCE_STATUS_COLORS: Record<string, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  PRESENT: 'success',
  ABSENT: 'danger',
  LATE: 'warning',
  HALF_DAY: 'info',
  ON_LEAVE: 'neutral',
};

export function StaffList({ onStaffClick, onAddStaff }: StaffListProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<StaffRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<StaffStatus | ''>('ACTIVE');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const limit = 20;

  const { data, isLoading, error, refetch } = useStaff({
    search: search || undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
    page,
    limit,
    sortBy: 'rotationPosition',
    sortOrder: 'asc',
  });

  const { data: todayAttendance = [] } = useTodayAttendance();
  const deleteMutation = useDeleteStaff();

  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    todayAttendance.forEach((a) => map.set(a.staffId, a));
    return map;
  }, [todayAttendance]);

  const handleDeactivate = async (id: string) => {
    if (!confirm('Deactivate this staff member? Their attendance and work history will be retained.')) return;
    setDeletingId(id);
    try {
      await deleteMutation.mutateAsync(id);
      refetch();
    } catch (err) {
      console.error('Failed to delete staff:', err);
      alert('Failed to deactivate staff member');
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (staff: Staff) => {
    setEditingStaff(staff);
  };

  const handleCreateSubmit = async () => {
    await refetch();
    setShowCreateModal(false);
  };

  const handleEditSubmit = async () => {
    await refetch();
    setEditingStaff(null);
  };

  if (isLoading && !data) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6">
          <div className="h-10 animate-pulse rounded-md bg-neutral-200/80" />
          <SkeletonRows rows={6} />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-red-600">
          <p>Failed to load staff: {error.message}</p>
          <Button onClick={() => refetch()} className="mt-2">Retry</Button>
        </CardContent>
      </Card>
    );
  }

  const staff = data?.data || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  return (
    <div className="space-y-4">
      {/* Filters and Search */}
      <Card>
        <CardContent className="px-4 py-3">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                type="text"
                placeholder="Search by name, code, email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as StaffRole | '');
                  setPage(1);
                }}
                className="px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">All Roles</option>
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StaffStatus | '');
                  setPage(1);
                }}
                className="px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">All Status</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>{status === 'ACTIVE' ? 'Active' : 'Inactive'}</option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Staff Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-0">
          <CardTitle>Staff List ({total})</CardTitle>
          <Button onClick={() => { setShowCreateModal(true); onAddStaff?.(); }} disabled={showCreateModal}>
            Add Staff
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200 bg-neutral-50">
                  <th className="px-6 py-3 font-medium">Code</th>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Role</th>
                  <th className="px-6 py-3 font-medium hidden md:table-cell">Phone</th>
                  <th className="px-6 py-3 font-medium hidden lg:table-cell">Email</th>
                  <th className="px-6 py-3 font-medium hidden lg:table-cell">Hire Date</th>
                  <th className="px-6 py-3 font-medium">Rotation</th>
                  <th className="px-6 py-3 font-medium">Attendance Today</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {staff.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-6 py-12 text-center text-neutral-500">
                      No staff found
                    </td>
                  </tr>
                ) : (
                  staff.map((staffMember) => {
                    const attendance = attendanceMap.get(staffMember.id);
                    const attendanceStatus = attendance?.status || 'NOT_CHECKED';
                    return (
                      <tr
                        key={staffMember.id}
                        className="hover:bg-neutral-50 cursor-pointer transition-colors"
                        onClick={() => onStaffClick?.(staffMember)}
                      >
                        <td className="px-6 py-4 font-mono text-sm text-neutral-700">{staffMember.employeeCode}</td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-neutral-900">{staffMember.fullName}</p>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="neutral">{staffMember.role}</Badge>
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell text-sm text-neutral-600">{staffMember.phone || '—'}</td>
                        <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-600">{staffMember.email || '—'}</td>
                        <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-500">{staffMember.hireDate}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-700">
                            #{staffMember.rotationPosition}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {attendance ? (
                            <Badge variant={ATTENDANCE_STATUS_COLORS[attendanceStatus] || 'neutral'}>
                              <span className="flex items-center gap-1">
                                {attendanceStatus === 'PRESENT' && <CheckCircle className="h-3 w-3" />}
                                {attendanceStatus === 'ABSENT' && <XCircle className="h-3 w-3" />}
                                {attendanceStatus === 'LATE' && <Clock className="h-3 w-3" />}
                                {attendanceStatus === 'HALF_DAY' && <MinusCircle className="h-3 w-3" />}
                                {attendanceStatus === 'ON_LEAVE' && <Clock className="h-3 w-3" />}
                                {ATTENDANCE_STATUS_LABELS[attendanceStatus] || attendanceStatus}
                              </span>
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Not Checked</Badge>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={staffMember.status === 'ACTIVE' ? 'success' : staffMember.status === 'ON_LEAVE' ? 'warning' : 'danger'}>
                            {staffMember.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleEdit(staffMember); }}>
                              Edit
                            </Button>
                            {staffMember.status === 'ACTIVE' && (
                              <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDeactivate(staffMember.id); }} disabled={deletingId === staffMember.id}>
                                {deletingId === staffMember.id ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Deactivate'}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-200">
              <p className="text-sm text-neutral-500">
                Page {page} of {totalPages} ({total} total)
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Staff Modal */}
      <StaffFormModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateSubmit}
      />

      <StaffFormModal
        isOpen={!!editingStaff}
        onClose={() => setEditingStaff(null)}
        onSubmit={handleEditSubmit}
        initialData={editingStaff || undefined}
      />
    </div>
  );
}
