import { useState } from 'react';
import { UserCog, Clock, DollarSign } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { useStaff, useTodayAttendance } from './hooks/useStaff';
import { StaffList } from './components/StaffList';
import { StaffFormModal } from './components/StaffFormModal';
import type { Staff } from './types';
import { useNavigate } from 'react-router-dom';

export function StaffPage() {
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);

  const { data, isLoading, refetch } = useStaff({
    status: 'ACTIVE',
    limit: 50,
    sortBy: 'rotationPosition',
    sortOrder: 'asc',
  });
  const { data: todayAttendance = [] } = useTodayAttendance();

  const onDutyCount = todayAttendance.filter(a => a.status === 'PRESENT').length;
  const pendingCommissions = 45000; // Would come from API

  const handleStaffClick = (staff: Staff) => {
    navigate(`/staff/${staff.id}`);
  };

  const handleAddStaff = () => {
    setShowCreateModal(true);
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
      <div className="space-y-6" role="status" aria-label="Loading staff">
        <div className="space-y-2"><Skeleton className="h-8 w-56" /><Skeleton className="h-4 w-72 max-w-full" /></div>
        <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        <div className="rounded-xl border border-neutral-200 bg-white p-6"><SkeletonRows rows={6} /></div>
      </div>
    );
  }

  const total = data?.total || 0;

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <UserCog className="h-6 w-6" />
            Staff Management
          </h1>
          <p className="text-neutral-500">Manage staff, attendance, and commissions</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <UserCog className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Active Staff</p>
              <p className="text-2xl font-bold text-neutral-900">{total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <Clock className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">On Duty Today</p>
              <p className="text-2xl font-bold text-neutral-900">{onDutyCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Pending Commissions</p>
              <p className="text-2xl font-bold text-neutral-900">
                {new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0 }).format(pendingCommissions)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <StaffList
        onStaffClick={handleStaffClick}
        onAddStaff={handleAddStaff}
      />

      {/* Create Staff Modal */}
      <StaffFormModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateSubmit}
      />

      {/* Edit Staff Modal */}
      <StaffFormModal
        isOpen={!!editingStaff}
        onClose={() => setEditingStaff(null)}
        onSubmit={handleEditSubmit}
        initialData={editingStaff || undefined}
      />
    </div>
  );
}
