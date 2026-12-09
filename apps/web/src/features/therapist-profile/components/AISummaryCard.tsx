'use client';

import { Sparkles, Target, AlertCircle, Lightbulb, TrendingUp, Award, Clock, RefreshCw } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { useTherapistAiSummary } from '../hooks/useTherapistProfile';

interface AISummaryCardProps {
  staffId: string;
  period?: string;
}

export function AISummaryCard({ staffId, period = 'month' }: AISummaryCardProps) {
  const { data: summary, isLoading, refetch } = useTherapistAiSummary(staffId, { preset: period as any });

  if (isLoading) {
    return (
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <div className="animate-pulse bg-neutral-200 rounded h-8 w-8" />
          <div className="flex-1">
            <div className="animate-pulse bg-neutral-200 rounded h-4 w-1/4" />
            <div className="animate-pulse bg-neutral-200 rounded h-4 w-1/2 mt-2" />
          </div>
        </div>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card className="p-4">
        <div className="text-center py-8 text-neutral-500">
          <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>AI summary not available</p>
          <Button variant="secondary" size="sm" onClick={() => refetch()} className="mt-2">
            <RefreshCw className="h-4 w-4 mr-1" />
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const getMetricColor = (value: number, threshold: number, higherIsBetter = true) => {
    const isGood = higherIsBetter ? value >= threshold : value <= threshold;
    return isGood ? 'text-green-600' : 'text-red-600';
  };

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-purple-100">
            <Sparkles className="h-5 w-5 text-purple-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-neutral-900">AI Performance Summary</h3>
            <p className="text-sm text-neutral-500">
              {summary.period.charAt(0).toUpperCase() + summary.period.slice(1)} • {summary.therapist}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Overview */}
      <div className="mb-6 p-4 bg-neutral-50 rounded-lg">
        <p className="text-neutral-700">{summary.overview}</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="p-3 bg-neutral-50 rounded-lg">
          <p className="text-xs text-neutral-500">Attendance Rate</p>
          <p className="text-2xl font-bold" style={{ color: getMetricColor(summary.keyMetrics.attendanceRate, 90) }}>
            {summary.keyMetrics.attendanceRate}%
          </p>
        </div>
        <div className="p-3 bg-neutral-50 rounded-lg">
          <p className="text-xs text-neutral-500">Sessions</p>
          <p className="text-2xl font-bold text-neutral-900">{summary.keyMetrics.completedSessions}</p>
        </div>
        <div className="p-3 bg-neutral-50 rounded-lg">
          <p className="text-xs text-neutral-500">Total Hours</p>
          <p className="text-2xl font-bold text-neutral-900">{summary.keyMetrics.totalHours}</p>
        </div>
        <div className="p-3 bg-neutral-50 rounded-lg">
          <p className="text-xs text-neutral-500">Commissions</p>
          <p className="text-2xl font-bold text-green-600">
            ₱{(summary.keyMetrics.commissionEarnings / 100).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Strengths */}
      {summary.strengths.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-neutral-900 mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-green-600" />
            Strengths
          </h4>
          <div className="flex flex-wrap gap-2">
            {summary.strengths.map((strength, i) => (
              <Badge key={i} variant="success" className="gap-1">
                <TrendingUp className="h-3 w-3" />
                {strength}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Areas for Improvement */}
      {summary.areasForImprovement.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-neutral-900 mb-2 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-yellow-600" />
            Areas for Improvement
          </h4>
          <div className="flex flex-wrap gap-2">
            {summary.areasForImprovement.map((area, i) => (
              <Badge key={i} variant="warning" className="gap-1">
                <AlertCircle className="h-3 w-3" />
                {area}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {summary.recommendations.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-neutral-900 mb-2 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-blue-600" />
            Recommendations
          </h4>
          <ul className="space-y-1">
            {summary.recommendations.map((rec, i) => (
              <li key={i} className="text-sm text-neutral-700 flex items-start gap-2">
                <Target className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Incidents Summary */}
      <div className="flex items-center gap-4 text-sm text-neutral-500 border-t border-neutral-200 pt-4">
        <span className="flex items-center gap-1">
          <AlertCircle className="h-4 w-4 text-red-500" />
          {summary.keyMetrics.incidentsCount} Incidents
        </span>
        <span className="flex items-center gap-1">
          <Award className="h-4 w-4 text-green-500" />
          {summary.keyMetrics.commendationsCount} Commendations
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-4 w-4 text-orange-500" />
          {summary.keyMetrics.overtimeHours}h Overtime
        </span>
      </div>
    </Card>
  );
}