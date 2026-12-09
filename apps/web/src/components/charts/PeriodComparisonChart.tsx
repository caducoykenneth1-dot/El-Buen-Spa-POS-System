'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card } from '../../components/ui/Card';

interface PeriodComparisonChartProps {
  data: Array<{
    date: string;
    current: number;
    previous?: number;
  }>;
  title: string;
  subtitle?: string;
  formatValue?: (value: number) => string;
  showPrevious?: boolean;
}

export function PeriodComparisonChart({
  data,
  title,
  subtitle,
  formatValue = (v) => v.toLocaleString(),
  showPrevious = true,
}: PeriodComparisonChartProps) {
  return (
    <Card className="p-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-neutral-900">{title}</h3>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={{ stroke: '#e5e7eb' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatValue}
            />
            <Tooltip
              formatter={(value: unknown) => [typeof value === 'number' ? formatValue(value) : '', '']}
              labelFormatter={(label: string | React.ReactNode) => String(label)}
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="current"
              name="Current Period"
              stroke="#1a5c2e"
              strokeWidth={2}
              dot={{ fill: '#1a5c2e', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6 }}
            />
            {showPrevious && (
              <Line
                type="monotone"
                dataKey="previous"
                name="Previous Period"
                stroke="#9ca3af"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ fill: '#9ca3af', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}