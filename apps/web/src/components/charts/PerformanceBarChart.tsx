'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from 'recharts';
import { Card } from '../../components/ui/Card';

interface PerformanceBarChartProps {
  data: Array<{
    label: string;
    current: number;
    previous: number;
  }>;
  title: string;
  subtitle?: string;
  formatValue?: (value: number) => string;
}

export function PerformanceBarChart({
  data,
  title,
  subtitle,
  formatValue = (v) => v.toLocaleString(),
}: PerformanceBarChartProps) {
  const maxValue = Math.max(...data.flatMap(d => [d.current, d.previous]));

  return (
    <Card className="p-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-neutral-900">{title}</h3>
        {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      </div>
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={{ stroke: '#e5e7eb' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#6b7280' }}
              axisLine={false}
              tickLine={false}
              domain={[0, maxValue * 1.2]}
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
            <Bar
              dataKey="current"
              name="Current"
              fill="#1a5c2e"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            >
              {data.map((_, index) => (
                <Cell key={`current-${index}`} fill="#1a5c2e" />
              ))}
            </Bar>
            <Bar
              dataKey="previous"
              name="Previous"
              fill="#9ca3af"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            >
              {data.map((_, index) => (
                <Cell key={`previous-${index}`} fill="#9ca3af" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}