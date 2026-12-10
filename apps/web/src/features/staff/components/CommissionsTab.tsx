import { useState, useMemo, useEffect } from 'react';
import { DollarSign, Clock, CheckCircle, XCircle, Download } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { PinApprovalModal, type PinProtectedAction } from '../../../components/auth/PinApprovalModal';
import { useStaffCommissions, useCommissionSummary, useCommissionRules, useCreateCommissionRule, useUpdateCommissionRule } from '../hooks/useStaff';
import type { CommissionStatus, CommissionRule } from '../types';
import { SkeletonRows } from '../../../components/ui/Skeleton';

interface CommissionsTabProps {
  staffId: string;
  staffName?: string;
}

const STATUS_LABELS: Record<CommissionStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  PAID: 'Paid',
  VOIDED: 'Voided',
};

const STATUS_COLORS: Record<CommissionStatus, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  PAID: 'info',
  VOIDED: 'danger',
};

const STATUS_ICONS: Record<CommissionStatus, React.ReactNode> = {
  PENDING: <Clock className="h-3 w-3" />,
  APPROVED: <CheckCircle className="h-3 w-3" />,
  PAID: <DollarSign className="h-3 w-3" />,
  VOIDED: <XCircle className="h-3 w-3" />,
};

interface PendingCommissionChange {
  action: PinProtectedAction;
  entityId: string;
  kind: 'create' | 'update';
  payload: Partial<CommissionRule>;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function CommissionsTab({ staffId }: CommissionsTabProps) {
  const [period, setPeriod] = useState<'week' | 'month' | 'custom'>('month');
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState<CommissionRule | null>(null);
  const [pendingPinChange, setPendingPinChange] = useState<PendingCommissionChange | null>(null);
  const [showCommissionPin, setShowCommissionPin] = useState(false);
  const limit = 20;

  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(today.getDate() - 7);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const dateFrom = period === 'week'
    ? weekAgo.toISOString().split('T')[0]
    : period === 'month'
      ? monthStart.toISOString().split('T')[0]
      : customDateFrom || undefined;

  const dateTo = period === 'custom'
    ? customDateTo || undefined
    : undefined;

  const { data: commissionsData, isLoading: commissionsLoading } = useStaffCommissions(staffId, {
    dateFrom,
    dateTo,
    page,
    limit,
  });

  const { data: summary, isLoading: summaryLoading } = useCommissionSummary(staffId, { dateFrom, dateTo });
  const { data: rules = [] } = useCommissionRules();

  const createRuleMutation = useCreateCommissionRule();
  const updateRuleMutation = useUpdateCommissionRule();

  const staffRule = useMemo(() => rules.find(r => r.staffIds?.includes(staffId)), [rules, staffId]);

  const saveCommissionChange = async (change: PendingCommissionChange, approvalId?: string) => {
    try {
      const data = { ...change.payload, ...(approvalId ? { approvalId } : {}) };
      if (change.kind === 'create') {
        await createRuleMutation.mutateAsync(data);
      } else {
        await updateRuleMutation.mutateAsync({ id: change.entityId, data });
      }
      setShowRuleModal(false);
      setEditingRule(null);
      setShowCommissionPin(false);
      setPendingPinChange(null);
    } catch (err) {
      console.error('Failed to save commission rule:', err);
      alert('Failed to save commission rule');
    }
  };

  const handleCreateRule = async (data: Partial<CommissionRule>) => {
    const change: PendingCommissionChange = {
      action: 'COMMISSION_RATE_CHANGE',
      entityId: 'new',
      kind: 'create',
      payload: {
        ...data,
        staffIds: [staffId],
        type: 'SERVICE',
        appliesToAll: false,
        rate: data.rate || 0,
        priority: 10,
        validFrom: new Date().toISOString().split('T')[0],
        isActive: true,
      },
    };
    setPendingPinChange(change);
    setShowCommissionPin(true);
  };

  const handleUpdateRule = async (data: Partial<CommissionRule>) => {
    const change: PendingCommissionChange = {
      action: 'COMMISSION_RATE_CHANGE',
      entityId: editingRule!.id,
      kind: 'update',
      payload: data,
    };
    setPendingPinChange(change);
    setShowCommissionPin(true);
  };

  const openCreateRuleModal = () => {
    setEditingRule(null);
    setShowRuleModal(true);
  };

  const openEditRuleModal = (rule: CommissionRule) => {
    setEditingRule(rule);
    setShowRuleModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Commission Rate Overview */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Commission Rate
          </CardTitle>
          {staffRule && (
            <Button variant="secondary" size="sm" onClick={() => openEditRuleModal(staffRule)}>
              Edit Override
            </Button>
          )}
          {!staffRule && (
            <Button size="sm" onClick={openCreateRuleModal}>
              Set Override
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="p-4 bg-neutral-50 rounded-lg">
              <p className="text-sm text-neutral-500">Global Default Rate</p>
              <p className="text-3xl font-bold text-neutral-900">20%</p>
              <p className="text-xs text-neutral-500 mt-1">Applies to all therapists</p>
            </div>
            <div className={`p-4 rounded-lg ${staffRule ? 'bg-primary-50 border border-primary-200' : 'bg-neutral-50'}`}>
              <p className="text-sm text-neutral-500">{staffRule ? 'Therapist Override' : 'No Override Set'}</p>
              <p className="text-3xl font-bold text-neutral-900">
                {staffRule ? `${(staffRule.rate * 100).toFixed(1)}%` : '—'}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {staffRule ? `Effective: ${formatDate(staffRule.validFrom)}` : 'Uses global default rate'}
              </p>
            </div>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-neutral-500">Effective Rate</p>
              <p className="text-3xl font-bold text-green-700">
                {(staffRule?.rate || 0.20) * 100}%
              </p>
              <p className="text-xs text-neutral-500 mt-1">Applied to new commissions</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Period Filter & Summary */}
      <Card>
        <CardContent className="px-6 py-4">
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="flex gap-2">
              {(['week', 'month', 'custom'] as const).map((p) => (
                <Button
                  key={p}
                  variant={period === p ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => { setPeriod(p); setPage(1); }}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Button>
              ))}
            </div>
            {period === 'custom' && (
              <div className="flex gap-2 items-end">
                <Input
                  label="From"
                  type="date"
                  value={customDateFrom}
                  onChange={(e) => setCustomDateFrom(e.target.value)}
                  className="w-48"
                />
                <Input
                  label="To"
                  type="date"
                  value={customDateTo}
                  onChange={(e) => setCustomDateTo(e.target.value)}
                  className="w-48"
                />
                <Button size="sm" onClick={() => setPage(1)}>Apply</Button>
              </div>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
              <p className="text-sm text-neutral-500">Pending</p>
              <p className="text-2xl font-bold text-yellow-700">{formatCurrency(summary?.totalPending || 0)}</p>
              <p className="text-xs text-neutral-500">{summary?.countPending || 0} entries</p>
            </div>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-neutral-500">Approved</p>
              <p className="text-2xl font-bold text-green-700">{formatCurrency(summary?.totalApproved || 0)}</p>
              <p className="text-xs text-neutral-500">{summary?.countApproved || 0} entries</p>
            </div>
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-neutral-500">Paid</p>
              <p className="text-2xl font-bold text-blue-700">{formatCurrency(summary?.totalPaid || 0)}</p>
              <p className="text-xs text-neutral-500">{summary?.countPaid || 0} entries</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Commission Entries Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Commission Entries</CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm">
              <Download className="h-4 w-4 mr-1" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {(commissionsLoading || summaryLoading) ? (
            <div className="py-4" role="status" aria-label="Loading commissions">
              <SkeletonRows rows={5} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Service / Product</th>
                    <th className="pb-3 font-medium">Base Amount</th>
                    <th className="pb-3 font-medium">Rate</th>
                    <th className="pb-3 font-medium">Commission</th>
                    <th className="pb-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {commissionsData?.data?.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-neutral-500">
                        No commission entries for this period
                      </td>
                    </tr>
                  ) : (
                    commissionsData!.data.map((entry) => (
                      <tr key={entry.id} className="hover:bg-neutral-50">
                        <td className="px-6 py-4 font-medium text-neutral-900">{formatDate(entry.date)}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">
                          {entry.service?.name || entry.product?.name || 'Service/Product'}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{formatCurrency(entry.baseAmount)}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{(entry.rate * 100).toFixed(1)}%</td>
                        <td className="px-6 py-4 font-medium text-neutral-900">{formatCurrency(entry.commissionAmount)}</td>
                        <td className="px-6 py-4">
                          <Badge variant={STATUS_COLORS[entry.status]}>
                            {STATUS_ICONS[entry.status]}
                            {STATUS_LABELS[entry.status]}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {commissionsData && commissionsData.totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-200">
              <p className="text-sm text-neutral-500">
                Page {page} of {commissionsData.totalPages} ({commissionsData.total} total)
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.min(commissionsData.totalPages, p + 1))} disabled={page === commissionsData.totalPages}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Commission Rule Modal */}
      <CommissionRuleModal
        isOpen={showRuleModal}
        onClose={() => { setShowRuleModal(false); setEditingRule(null); }}
        onSubmit={editingRule ? handleUpdateRule : handleCreateRule}
        initialData={editingRule || undefined}
        isLoading={editingRule ? updateRuleMutation.isPending : createRuleMutation.isPending}
      />
      {pendingPinChange && (
        <PinApprovalModal
          isOpen={showCommissionPin}
          onClose={() => {
            setShowCommissionPin(false);
            setPendingPinChange(null);
          }}
          action={pendingPinChange.action}
          entityId={pendingPinChange.entityId}
          payload={pendingPinChange.payload}
          onApproved={(approval) => void saveCommissionChange(pendingPinChange, approval.approvalId)}
        />
      )}
    </div>
  );
}

function CommissionRuleModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Partial<CommissionRule>) => Promise<void>;
  initialData?: CommissionRule;
  isLoading: boolean;
}) {
  const [formData, setFormData] = useState<Partial<CommissionRule>>({
    name: '',
    rate: 0,
    description: '',
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({
          name: initialData.name,
          rate: initialData.rate,
          description: initialData.description || '',
        });
      } else {
        setFormData({
          name: `${initialData ? 'Edit' : 'New'} Commission Override`,
          rate: 0.25,
          description: '',
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData]);

  const validate = () => {
    const newErrors: Partial<Record<string, string>> = {};
    if (!formData.name?.trim()) newErrors.name = 'Name is required';
    if (formData.rate === undefined || formData.rate < 0 || formData.rate > 1) {
      newErrors.rate = 'Rate must be between 0% and 100%';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit(formData);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? 'Edit Commission Override' : 'Create Commission Override'} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Rule Name *"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          error={errors.name}
          placeholder="e.g., Senior Therapist Override"
        />
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">Commission Rate (%) *</label>
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={formData.rate ? (formData.rate * 100).toFixed(1) : ''}
            onChange={(e) => setFormData(prev => ({ ...prev, rate: e.target.value ? parseFloat(e.target.value) / 100 : 0 }))}
            className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="e.g., 25 for 25%"
          />
          {errors.rate && <p className="mt-1 text-sm text-red-600">{errors.rate}</p>}
        </div>
        <Input
          label="Description"
          value={formData.description || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          placeholder="Optional description"
        />
        <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isLoading}>
            {initialData ? 'Save Changes' : 'Create Rule'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
