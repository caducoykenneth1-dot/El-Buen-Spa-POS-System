import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import {
  Calendar,
  DollarSign,
  Clock,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';

interface DashboardStats {
  date: string;
  orders: number;
  totalSales: number;
  paidSales: number;
  outstanding: number;
  cashPayments: number;
  cardPayments: number;
  appointments: number;
  completedAppointments: number;
  noShows: number;
  staffCount: number;
  clientCount: number;
  cashSession: {
    code: string;
    expectedCash: number;
    actualCash: number | null;
    variance: number | null;
  } | null;
}

const formatCurrency = (amount: number | null | undefined) =>
  amount == null ? '—' : `₱${(amount / 100).toLocaleString()}`;

export function DashboardPage() {
  const { data: stats, isLoading, isError, error, refetch } = useQuery<DashboardStats>({
    queryKey: ['dashboard', new Date().toISOString().split('T')[0]],
    queryFn: async () => {
      const response = await api.get('/reports/dashboard');
      return response.data;
    },
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading dashboard">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="rounded-xl border border-neutral-200 bg-white p-5">
              <Skeleton className="mb-5 h-4 w-28" />
              <Skeleton className="h-8 w-36" />
            </div>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <span className="sr-only">Loading dashboard...</span>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
        <p role="alert">
          {isError
            ? `Unable to load dashboard: ${error instanceof Error ? error.message : 'Please try again.'}`
            : 'Dashboard data is unavailable.'}
        </p>
        <Button variant="secondary" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Today\'s Sales',
      value: formatCurrency(stats.totalSales),
      icon: DollarSign,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      label: 'Appointments',
      value: stats?.appointments?.toString() || '—',
      icon: Calendar,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      label: 'Completed',
      value: stats?.completedAppointments?.toString() || '—',
      icon: TrendingUp,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
    {
      label: 'No Shows',
      value: stats?.noShows?.toString() || '—',
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Dashboard</h1>
          <p className="text-neutral-500">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-4">
              <div className={clsx('p-3 rounded-xl', stat.bgColor)}>
                <stat.icon className={clsx('h-6 w-6', stat.color)} />
              </div>
              <div>
                <p className="text-sm text-neutral-500">{stat.label}</p>
                <p className="text-2xl font-bold text-neutral-900">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Cash</span>
                  <span className="font-medium text-neutral-900">
                    {formatCurrency(stats.cashPayments)}
                  </span>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-600 rounded-full transition-all"
                    style={{ width: stats.totalSales ? `${(stats.cashPayments / stats.totalSales) * 100}%` : '0%' }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Card / Digital</span>
                  <span className="font-medium text-neutral-900">
                    {formatCurrency(stats.cardPayments)}
                  </span>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: stats.totalSales ? `${(stats.cardPayments / stats.totalSales) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cash Session</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.cashSession ? (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-neutral-600">Session</span>
                  <span className="font-mono text-sm">{stats.cashSession.code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Expected</span>
                  <span className="font-medium">{formatCurrency(stats.cashSession.expectedCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Actual</span>
                  <span className="font-medium">{formatCurrency(stats.cashSession.actualCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Variance</span>
                  <Badge variant={
                    stats.cashSession.variance === null
                      ? 'neutral'
                      : stats.cashSession.variance === 0
                        ? 'success'
                        : stats.cashSession.variance > 0
                          ? 'warning'
                          : 'danger'
                  }>
                    {formatCurrency(stats.cashSession.variance)}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <Clock className="mx-auto h-12 w-12 text-neutral-300 mb-2" />
                <p>No active cash session</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
