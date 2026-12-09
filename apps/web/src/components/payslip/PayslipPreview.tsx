'use client';

import type { PayslipData } from '../../features/therapist-profile/types';

interface PayslipPreviewProps {
  data: PayslipData;
  currency?: string;
}

export function PayslipPreview({ data, currency = '₱' }: PayslipPreviewProps) {
  const formatCurrency = (amount: number) => {
    return `${currency}${(amount / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="bg-white p-8 max-w-2xl mx-auto" style={{ fontFamily: 'Georgia, serif' }}>
      {/* Header */}
      <div className="text-center mb-8 border-b-2 border-neutral-800 pb-6">
        <h1 className="text-3xl font-bold text-neutral-900 uppercase tracking-wider">El Buen Massage Center</h1>
        <p className="text-neutral-600 mt-1">Payslip</p>
      </div>

      {/* Employee Info */}
      <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div>
          <p className="text-neutral-500">Employee Code</p>
          <p className="font-semibold">{data.staff.employeeCode}</p>
        </div>
        <div className="text-right">
          <p className="text-neutral-500">Name</p>
          <p className="font-semibold">{data.staff.fullName}</p>
        </div>
        <div>
          <p className="text-neutral-500">Pay Period</p>
          <p className="font-semibold">{formatDate(data.period.start)} - {formatDate(data.period.end)}</p>
        </div>
        <div className="text-right">
          <p className="text-neutral-500">Generated</p>
          <p className="font-semibold">{formatDate(data.generatedAt)}</p>
        </div>
      </div>

      {/* Attendance Summary */}
      <div className="mb-6 p-4 bg-neutral-50 rounded-lg border border-neutral-200">
        <h3 className="text-sm font-semibold text-neutral-900 uppercase tracking-wider mb-3">Attendance Summary</h3>
        <div className="grid grid-cols-6 gap-2 text-sm">
          <div className="col-span-2">
            <p className="text-neutral-500">Total Days</p>
            <p className="font-semibold">{data.attendance.totalDays}</p>
          </div>
          <div>
            <p className="text-neutral-500">Present</p>
            <p className="font-semibold text-green-600">{data.attendance.present}</p>
          </div>
          <div>
            <p className="text-neutral-500">Late</p>
            <p className="font-semibold text-yellow-600">{data.attendance.late}</p>
          </div>
          <div>
            <p className="text-neutral-500">Absent</p>
            <p className="font-semibold text-red-600">{data.attendance.absent}</p>
          </div>
          <div>
            <p className="text-neutral-500">On Leave</p>
            <p className="font-semibold text-blue-600">{data.attendance.onLeave}</p>
          </div>
        </div>
      </div>

      {/* Earnings */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-neutral-900 uppercase tracking-wider mb-3 border-b border-neutral-300 pb-1">Earnings</h3>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-neutral-300">
              <th className="text-left py-2 font-semibold text-neutral-700">Description</th>
              <th className="text-right py-2 font-semibold text-neutral-700">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.earnings.map((row, index) => (
              <tr key={index} className="border-b border-neutral-100">
                <td className="py-2 text-neutral-900">{row.label}</td>
                <td className="py-2 text-right font-medium text-neutral-900">{formatCurrency(row.amount)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-neutral-800">
              <td className="py-3 font-bold text-neutral-900">Total Earnings</td>
              <td className="py-3 text-right font-bold text-neutral-900">{formatCurrency(data.totals.grossEarnings)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Deductions */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-neutral-900 uppercase tracking-wider mb-3 border-b border-neutral-300 pb-1">Deductions</h3>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-neutral-300">
              <th className="text-left py-2 font-semibold text-neutral-700">Description</th>
              <th className="text-right py-2 font-semibold text-neutral-700">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.deductions.map((row, index) => (
              <tr key={index} className="border-b border-neutral-100">
                <td className="py-2 text-neutral-900">{row.label}</td>
                <td className="py-2 text-right font-medium text-red-600">{formatCurrency(row.amount)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-neutral-800">
              <td className="py-3 font-bold text-neutral-900">Total Deductions</td>
              <td className="py-3 text-right font-bold text-red-600">{formatCurrency(data.totals.totalDeductions)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Net Pay */}
      <div className="bg-neutral-900 text-white p-6 rounded-lg text-center">
        <p className="text-sm uppercase tracking-wider opacity-70">Net Pay</p>
        <p className="text-4xl font-bold mt-2">{formatCurrency(data.totals.netPay)}</p>
      </div>

      {/* Footer */}
      <div className="mt-8 text-center text-xs text-neutral-400">
        <p>This is a computer-generated payslip. No signature required.</p>
        <p className="mt-1">El Buen Massage Center - Confidential</p>
      </div>
    </div>
  );
}