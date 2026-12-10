'use client';

import { useState, useMemo, useRef } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Skeleton, SkeletonRows } from '../../../components/ui/Skeleton';
import { Badge } from '../../../components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../components/ui/Tabs';
import { PayslipEditor } from '../../../components/payslip/PayslipEditor';
import { PayslipPreview } from '../../../components/payslip/PayslipPreview';
import { PayslipPDFExport } from '../../../components/payslip/PayslipPDFExport';
import { useTherapistPayslip, useGeneratePayslip } from '../hooks/useTherapistProfile';
import type { PayslipData, PayslipRow } from '../types';

interface PayslipBuilderProps {
  staffId: string;
  staffName: string;
  defaultPeriodStart: string;
  defaultPeriodEnd: string;
}

export function PayslipBuilder({ staffId, staffName, defaultPeriodStart, defaultPeriodEnd }: PayslipBuilderProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [periodStart, setPeriodStart] = useState(defaultPeriodStart);
  const [periodEnd, setPeriodEnd] = useState(defaultPeriodEnd);
  const [activeTab, setActiveTab] = useState<string>('editor');
  const [customEarnings, setCustomEarnings] = useState<PayslipRow[]>([]);
  const [customDeductions, setCustomDeductions] = useState<PayslipRow[]>([]);
  const [useCustomRows, setUseCustomRows] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: payslipData, isLoading, refetch } = useTherapistPayslip(staffId, periodStart, periodEnd);
  const generatePayslipMutation = useGeneratePayslip(staffId);

  const earnings = useCustomRows && customEarnings.length > 0 ? customEarnings : (payslipData?.earnings || []);
  const deductions = useCustomRows && customDeductions.length > 0 ? customDeductions : (payslipData?.deductions || []);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const customRows = useCustomRows ? [...customEarnings, ...customDeductions] : undefined;
      await generatePayslipMutation.mutateAsync({
        periodStart,
        periodEnd,
        customRows,
      });
      toast.success('Payslip generated successfully');
    } catch (error) {
      toast.error('Failed to generate payslip');
    } finally {
      setIsGenerating(false);
    }
  };

  const totals = useMemo(() => {
    const grossEarnings = earnings.reduce((sum, r) => sum + r.amount, 0);
    const totalDeductions = deductions.reduce((sum, r) => sum + r.amount, 0);
    return { grossEarnings, totalDeductions, netPay: grossEarnings - totalDeductions };
  }, [earnings, deductions]);

  const formatCurrency = (amount: number) => {
    return `₱${(amount / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (isLoading) {
    return <div className="grid gap-6 lg:grid-cols-2" role="status" aria-label="Loading payslip"><Skeleton className="h-96 rounded-xl" /><div className="rounded-xl border border-neutral-200 bg-white p-6"><SkeletonRows rows={7} /></div></div>;
  }

  const previewData: PayslipData = {
    staff: { id: staffId, employeeCode: '', fullName: staffName },
    period: { start: periodStart, end: periodEnd },
    attendance: payslipData?.attendance || { totalDays: 0, present: 0, late: 0, absent: 0, halfDay: 0, onLeave: 0, totalHours: 0 },
    sessions: payslipData?.sessions || { totalSessions: 0, completed: 0, totalHours: 0, overtimeHours: 0, avgDuration: 0 },
    appointments: payslipData?.appointments || 0,
    earnings,
    deductions,
    totals,
    generatedAt: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-neutral-700">Period:</label>
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <span className="text-neutral-400">to</span>
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <Button onClick={() => refetch()} disabled={isGenerating}>
            <Loader2 className="h-4 w-4 mr-1" />
            Load Data
          </Button>
          <div className="flex-1" />
          <Badge variant={useCustomRows ? 'success' : 'neutral'} className="cursor-pointer" onClick={() => setUseCustomRows(!useCustomRows)}>
            {useCustomRows ? 'Custom Rows' : 'Calculated'}
          </Badge>
        </div>
      </Card>

      {/* Quick Totals */}
      <Card className="p-4 bg-neutral-50 border-neutral-200">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="border-r border-neutral-200">
            <p className="text-sm text-neutral-500">Gross Earnings</p>
            <p className="text-2xl font-bold text-neutral-900">{formatCurrency(totals.grossEarnings)}</p>
          </div>
          <div className="border-r border-neutral-200">
            <p className="text-sm text-neutral-500">Total Deductions</p>
            <p className="text-2xl font-bold text-red-600">{formatCurrency(totals.totalDeductions)}</p>
          </div>
          <div>
            <p className="text-sm text-neutral-500">Net Pay</p>
            <p className="text-2xl font-bold text-primary-600">{formatCurrency(totals.netPay)}</p>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="editor" className="flex-1">Editor</TabsTrigger>
          <TabsTrigger value="preview" className="flex-1">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="editor" className="mt-4">
          <PayslipEditor
            earnings={earnings}
            deductions={deductions}
            onChange={setUseCustomRows ? (e, d) => { setCustomEarnings(e); setCustomDeductions(d); setUseCustomRows(true); } : (e, d) => { setCustomEarnings(e); setCustomDeductions(d); }}
            currency="₱"
          />
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="secondary" onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-1" />
                  Generate Payslip
                </>
              )}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="preview" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-neutral-900">Payslip Preview</h3>
            <div className="flex items-center gap-2">
              <PayslipPDFExport filename={`payslip-${staffName}-${periodStart}-to-${periodEnd}`} previewRef={previewRef} />
            </div>
          </div>
          <div className="border border-neutral-200 rounded-lg overflow-hidden" ref={previewRef}>
            <PayslipPreview data={previewData} currency="₱" />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

import { toast } from 'sonner';
