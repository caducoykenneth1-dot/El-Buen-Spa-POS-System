'use client';

import { useState, useMemo } from 'react';
import { Plus, Trash2, GripVertical, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import type { PayslipRow } from '../../features/therapist-profile/types';

interface PayslipEditorProps {
  earnings: PayslipRow[];
  deductions: PayslipRow[];
  onChange: (earnings: PayslipRow[], deductions: PayslipRow[]) => void;
  currency?: string;
}

export function PayslipEditor({
  earnings: initialEarnings,
  deductions: initialDeductions,
  onChange,
  currency = '₱',
}: PayslipEditorProps) {
  const [earnings, setEarnings] = useState<PayslipRow[]>(initialEarnings);
  const [deductions, setDeductions] = useState<PayslipRow[]>(initialDeductions);

  const updateEarnings = (index: number, field: keyof PayslipRow, value: any) => {
    const updated = [...earnings];
    updated[index] = { ...updated[index], [field]: value };
    setEarnings(updated);
    onChange(updated, deductions);
  };

  const updateDeductions = (index: number, field: keyof PayslipRow, value: any) => {
    const updated = [...deductions];
    updated[index] = { ...updated[index], [field]: value };
    setDeductions(updated);
    onChange(earnings, updated);
  };

  const addRow = (type: 'earning' | 'deduction') => {
    const list = type === 'earning' ? earnings : deductions;
    const newRow: PayslipRow = {
      label: '',
      amount: 0,
      type,
      order: list.length + 1,
      editable: true,
    };
    if (type === 'earning') {
      setEarnings([...earnings, newRow]);
    } else {
      setDeductions([...deductions, newRow]);
    }
  };

  const removeRow = (type: 'earning' | 'deduction', index: number) => {
    if (type === 'earning') {
      const updated = earnings.filter((_, i) => i !== index);
      setEarnings(updated);
      onChange(updated, deductions);
    } else {
      const updated = deductions.filter((_, i) => i !== index);
      setDeductions(updated);
      onChange(earnings, updated);
    }
  };

  const removeEarning = (index: number) => removeRow('earning', index);
  const removeDeduction = (index: number) => removeRow('deduction', index);

  const moveRow = (type: 'earning' | 'deduction', index: number, direction: 'up' | 'down') => {
    if (type === 'earning') {
      const updated = [...earnings];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex >= 0 && targetIndex < updated.length) {
        [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
        updated.forEach((row, i) => { row.order = i + 1; });
        setEarnings(updated);
        onChange(updated, deductions);
      }
    } else {
      const updated = [...deductions];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex >= 0 && targetIndex < updated.length) {
        [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
        updated.forEach((row, i) => { row.order = i + 1; });
        setDeductions(updated);
        onChange(earnings, updated);
      }
    }
  };

  const totals = useMemo(() => {
    const grossEarnings = earnings.reduce((sum, r) => sum + r.amount, 0);
    const totalDeductions = deductions.reduce((sum, r) => sum + r.amount, 0);
    return { grossEarnings, totalDeductions, netPay: grossEarnings - totalDeductions };
  }, [earnings, deductions]);

  const formatCurrency = (amount: number) => {
    return `${currency}${(amount / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const renderRows = (
    rows: PayslipRow[],
    type: 'earning' | 'deduction',
    updateFn: (index: number, field: keyof PayslipRow, value: any) => void,
    removeFn: (index: number) => void,
  ) => (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div
          key={`${type}-${index}`}
          className="flex items-center gap-2 p-3 bg-neutral-50 rounded-lg border border-neutral-200"
        >
          <button
            type="button"
            className="text-neutral-400 hover:text-neutral-600 cursor-grab active:cursor-grabbing"
            onMouseDown={(e) => e.preventDefault()}
          >
            <GripVertical className="h-5 w-5" />
          </button>
          <Input
            value={row.label}
            onChange={(e) => updateFn(index, 'label', e.target.value)}
            placeholder="Label"
            className="flex-1 min-w-[150px]"
            disabled={!row.editable}
          />
          <div className="relative flex-1 max-w-[150px]">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">{currency}</span>
            <input
              type="number"
              value={(row.amount / 100).toFixed(2)}
              onChange={(e) => updateFn(index, 'amount', Math.round(parseFloat(e.target.value) * 100))}
              className="w-full pl-8 pr-4 py-2 border border-neutral-300 rounded-lg text-right focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              step="0.01"
              min="0"
              disabled={!row.editable}
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveRow(type, index, 'up')}
              disabled={index === 0}
              className="p-1.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Move up"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => moveRow(type, index, 'down')}
              disabled={index === rows.length - 1}
              className="p-1.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Move down"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            {row.editable && (
              <button
                type="button"
                onClick={() => removeFn(index)}
                className="p-1.5 text-red-400 hover:text-red-600"
                aria-label="Remove row"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-neutral-900">Earnings</h3>
          <Button variant="secondary" size="sm" onClick={() => addRow('earning')}>
            <Plus className="h-4 w-4 mr-1" />
            Add Earning
          </Button>
        </div>
        {renderRows(earnings, 'earning', updateEarnings, removeEarning)}
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-neutral-900">Deductions</h3>
          <Button variant="secondary" size="sm" onClick={() => addRow('deduction')}>
            <Plus className="h-4 w-4 mr-1" />
            Add Deduction
          </Button>
        </div>
        {renderRows(deductions, 'deduction', updateDeductions, removeDeduction)}
      </Card>

      <Card className="p-4 bg-neutral-50 border-neutral-200">
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2 text-right">
            <p className="text-sm text-neutral-500">Gross Earnings</p>
            <p className="text-2xl font-bold text-neutral-900">{formatCurrency(totals.grossEarnings)}</p>
          </div>
          <div className="text-right border-l border-neutral-200 pl-4">
            <p className="text-sm text-neutral-500">Total Deductions</p>
            <p className="text-2xl font-bold text-red-600">{formatCurrency(totals.totalDeductions)}</p>
          </div>
          <div className="col-span-2 text-right">
            <p className="text-sm text-neutral-500">Total Deductions</p>
            <p className="text-2xl font-bold text-red-600">{formatCurrency(totals.totalDeductions)}</p>
          </div>
          <div className="text-right border-l border-neutral-200 pl-4 pt-4 border-t border-neutral-200">
            <p className="text-sm text-neutral-500">Net Pay</p>
            <p className="text-2xl font-bold text-primary-600">{formatCurrency(totals.netPay)}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}