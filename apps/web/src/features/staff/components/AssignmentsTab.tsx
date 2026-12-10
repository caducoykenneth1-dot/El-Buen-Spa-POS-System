import { useState, useMemo } from 'react';
import { Calendar, Clock, DollarSign, ArrowRight, Package, Scissors } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { useDailyAssignments } from '../hooks/useStaff';
import { SkeletonRows } from '../../../components/ui/Skeleton';

interface AssignmentsTabProps {
  staffId: string;
}

const STATUS_COLORS: Record<string, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  SCHEDULED: 'info',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'danger',
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatTime(timeStr: string): string {
  return new Date(`2000-01-01T${timeStr}`).toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AssignmentsTab({ staffId }: AssignmentsTabProps) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  const { data: assignments = [], isLoading } = useDailyAssignments(staffId, selectedDate);

  const today = new Date().toISOString().split('T')[0];
  const isToday = selectedDate === today;

  // Group by status for summary
  const summary = useMemo(() => {
    return assignments.reduce((acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }, [assignments]);

  const totalRevenue = useMemo(() =>
    assignments.filter(a => a.status === 'COMPLETED').reduce((sum, a) => sum + a.grossSales, 0),
  [assignments]);

  const totalCommission = useMemo(() =>
    assignments.filter(a => a.status === 'COMPLETED').reduce((sum, a) => sum + a.commissionEarned, 0),
  [assignments]);

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
  };

  const navigateDay = (delta: number) => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() + delta);
    setSelectedDate(date.toISOString().split('T')[0]);
  };

  return (
    <div className="space-y-6">
      {/* Date Selector & Summary */}
      <Card>
        <CardContent className="px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigateDay(-1)}>
                <Calendar className="h-4 w-4" />
              </Button>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleDateChange(e.target.value)}
                className="w-48"
              />
              <Button variant="ghost" size="sm" onClick={() => navigateDay(1)}>
                <Calendar className="h-4 w-4" />
              </Button>
              <Button variant={isToday ? 'secondary' : 'ghost'} size="sm" onClick={() => handleDateChange(today)}>
                Today
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant={viewMode === 'day' ? 'primary' : 'secondary'} size="sm" onClick={() => setViewMode('day')}>
                Day
              </Button>
              <Button variant={viewMode === 'week' ? 'primary' : 'secondary'} size="sm" onClick={() => setViewMode('week')}>
                Week
              </Button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-5">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-neutral-500">Scheduled</p>
              <p className="text-2xl font-bold text-blue-700">{summary.SCHEDULED || 0}</p>
            </div>
            <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
              <p className="text-sm text-neutral-500">In Progress</p>
              <p className="text-2xl font-bold text-yellow-700">{summary.IN_PROGRESS || 0}</p>
            </div>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-neutral-500">Completed</p>
              <p className="text-2xl font-bold text-green-700">{summary.COMPLETED || 0}</p>
            </div>
            <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
              <p className="text-sm text-neutral-500">Day Revenue</p>
              <p className="text-2xl font-bold text-purple-700">{formatCurrency(totalRevenue)}</p>
            </div>
            <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
              <p className="text-sm text-neutral-500">Commission Earned</p>
              <p className="text-2xl font-bold text-emerald-700">{formatCurrency(totalCommission)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignments List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Appointments for {formatDate(selectedDate)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-4" role="status" aria-label="Loading appointments">
              <SkeletonRows rows={4} />
            </div>
          ) : assignments.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 mx-auto text-neutral-300 mb-4" />
              <p className="text-neutral-500">No appointments scheduled for this day</p>
              <Button variant="secondary" className="mt-4" onClick={() => { window.location.href = `/calendar?staffId=${staffId}&date=${selectedDate}`; }}>
                <ArrowRight className="h-4 w-4 mr-1" />
                View Calendar
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200 hover:border-primary-200 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="p-3 bg-white rounded-lg border border-neutral-200">
                      <Scissors className="h-6 w-6 text-primary-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-neutral-900 truncate">{assignment.serviceName}</p>
                      <p className="text-sm text-neutral-500 flex items-center gap-2">
                        <Clock className="h-3 w-3" />
                        {formatTime(assignment.startTime)} - {formatTime(assignment.endTime)}
                        <span className="mx-1">•</span>
                        {assignment.durationMin} min
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-sm text-neutral-600 flex-wrap">
                    <span className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3" />
                      {formatCurrency(assignment.grossSales)}
                    </span>
                    <span className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3 text-green-600" />
                      {formatCurrency(assignment.commissionEarned)} ({(assignment.commissionRate * 100).toFixed(0)}%)
                    </span>
                    <Badge variant={STATUS_COLORS[assignment.status]}>
                      {assignment.status}
                    </Badge>
                  </div>

                  <Button variant="ghost" size="sm" onClick={() => { window.location.href = `/calendar?staffId=${staffId}&date=${selectedDate}`; }}>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Past Completed Sessions */}
      {viewMode === 'day' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Past Completed Sessions (This Month)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Service</th>
                    <th className="pb-3 font-medium">Duration</th>
                    <th className="pb-3 font-medium">Revenue</th>
                    <th className="pb-3 font-medium">Commission</th>
                    <th className="pb-3 font-medium">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {/* This would come from a separate API call for past assignments */}
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-neutral-500">
                      Past sessions data requires additional API endpoint
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
