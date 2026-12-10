'use client';

import { useState } from 'react';
import { Users, DollarSign, Award, Clock } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { Button } from '../../../components/ui/Button';
import { PerformanceBarChart } from '../../../components/charts/PerformanceBarChart';
import { PeriodComparisonChart } from '../../../components/charts/PeriodComparisonChart';
import { useTherapistPerformance, useTherapistProfile } from '../hooks/useTherapistProfile';
import { format, parseISO } from 'date-fns';

interface PerformanceTabProps {
  staffId: string;
}

export function PerformanceTab({ staffId }: PerformanceTabProps) {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'quarter' | 'year'>('month');

  const { data: performance } = useTherapistPerformance(staffId, { preset: period });
  const { data: profile } = useTherapistProfile(staffId, { preset: period });

  if (!performance) {
    return <div className="space-y-5" role="status" aria-label="Loading performance"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div><div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div></div>;
  }

  const getChangeColor = (change: number) => {
    if (change > 0) return 'text-green-600';
    if (change < 0) return 'text-red-600';
    return 'text-neutral-500';
  };

  // Prepare data for bar chart
  const barChartData = [
    { label: 'Sessions', current: performance.sessions.current, previous: performance.sessions.previous },
    { label: 'Revenue (₱)', current: Math.round(performance.revenue.current / 100), previous: Math.round(performance.revenue.previous / 100) },
    { label: 'Commissions (₱)', current: Math.round(performance.commissions.current / 100), previous: Math.round(performance.commissions.previous / 100) },
  ];

  // Prepare data for line chart (weekly breakdown for current period)
  const lineChartData = profile?.sessions?.records
    ?.filter(s => s.status === 'COMPLETED')
    .reduce((acc, session) => {
      const week = format(parseISO(session.startTime), 'MMM d');
      acc[week] = (acc[week] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {};

  const weeklyData = Object.entries(lineChartData).map(([date, current]) => ({
    date,
    current,
    previous: 0, // Would need previous period data
  }));

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-neutral-500">Period:</span>
          {(['today', 'week', 'month', 'quarter', 'year'] as const).map((p) => (
            <Button
              key={p}
              variant={period === p ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setPeriod(p)}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Button>
          ))}
        </div>
      </Card>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Sessions</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold text-neutral-900">{performance.sessions.current}</p>
                <span className={getChangeColor(performance.sessions.change)}>
                  {performance.sessions.change > 0 ? '+' : ''}{performance.sessions.change.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100">
              <DollarSign className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Revenue</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold text-neutral-900">
                  ₱{(performance.revenue.current / 100).toLocaleString()}
                </p>
                <span className={getChangeColor(performance.revenue.change)}>
                  {performance.revenue.change > 0 ? '+' : ''}{performance.revenue.change.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100">
              <Award className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Commissions</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold text-neutral-900">
                  ₱{(performance.commissions.current / 100).toLocaleString()}
                </p>
                <span className={getChangeColor(performance.commissions.change)}>
                  {performance.commissions.change > 0 ? '+' : ''}{performance.commissions.change.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-100">
              <Clock className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Avg Session</p>
              <p className="text-2xl font-bold text-neutral-900">
                {profile?.sessions?.summary?.avgDuration?.toFixed(0) || 0} min
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PerformanceBarChart
          data={barChartData}
          title="Current vs Previous Period"
          subtitle={`${period.charAt(0).toUpperCase() + period.slice(1)} comparison`}
          formatValue={(v) => v.toLocaleString()}
        />

        <PeriodComparisonChart
          data={weeklyData}
          title="Weekly Sessions"
          subtitle="Completed sessions per week"
          formatValue={(v) => v.toString()}
          showPrevious={false}
        />
      </div>

      {/* Detailed Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <h3 className="text-lg font-semibold text-neutral-900 mb-4">Sessions Breakdown</h3>
          <div className="space-y-3">
            {Object.entries(
              profile?.sessions?.records?.reduce((acc, s) => {
                acc[s.status] = (acc[s.status] || 0) + 1;
                return acc;
              }, {} as Record<string, number>) || {}
            ).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                <span className="text-neutral-600 capitalize">{status.toLowerCase().replace('_', ' ')}</span>
                <span className="font-semibold text-neutral-900">{count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-lg font-semibold text-neutral-900 mb-4">Appointments Breakdown</h3>
          <div className="space-y-3">
            {Object.entries(profile?.appointments?.byStatus || {}).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                <span className="text-neutral-600 capitalize">{status.toLowerCase().replace('_', ' ')}</span>
                <span className="font-semibold text-neutral-900">{count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-lg font-semibold text-neutral-900 mb-4">Commissions by Status</h3>
          <div className="space-y-3">
            {Object.entries(profile?.commissions?.byStatus || {}).map(([status, amount]) => (
              <div key={status} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                <span className="text-neutral-600 capitalize">{status.toLowerCase()}</span>
                <span className="font-semibold text-neutral-900">
                  ₱{(amount / 100).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Period Info */}
      <Card className="p-4 bg-neutral-50">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-neutral-500">Current Period</p>
            <p className="font-medium text-neutral-900">
              {format(parseISO(performance.period.current.from), 'MMM d, yyyy')} -{' '}
              {format(parseISO(performance.period.current.to), 'MMM d, yyyy')}
            </p>
          </div>
          <div>
            <p className="text-neutral-500">Previous Period</p>
            <p className="font-medium text-neutral-900">
              {format(parseISO(performance.period.previous.from), 'MMM d, yyyy')} -{' '}
              {format(parseISO(performance.period.previous.to), 'MMM d, yyyy')}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
