import { useState, useMemo, useCallback } from 'react';
import { CreditCard, Smartphone, Banknote, Building, Gift, Package, AlertCircle, CheckCircle, XCircle, Plus } from 'lucide-react';
import { useCartStore } from '../hooks/useCart';
import { useCurrentCashSession } from '../hooks/usePOS';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { clsx } from 'clsx';

interface PaymentMethod {
  id: string;
  label: string;
  icon: any;
  color: string;
  requiresReference: boolean;
  referenceLabel: string;
  placeholder: string;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'CASH',
    label: 'Cash',
    icon: Banknote,
    color: 'green',
    requiresReference: false,
    referenceLabel: '',
    placeholder: '',
  },
  {
    id: 'GCASH',
    label: 'GCash',
    icon: Smartphone,
    color: 'blue',
    requiresReference: true,
    referenceLabel: 'GCash Reference #',
    placeholder: 'Enter GCash reference number',
  },
  {
    id: 'PAYMAYA',
    label: 'PayMaya',
    icon: Smartphone,
    color: 'purple',
    requiresReference: true,
    referenceLabel: 'PayMaya Reference #',
    placeholder: 'Enter PayMaya reference number',
  },
  {
    id: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    icon: Building,
    color: 'indigo',
    requiresReference: true,
    referenceLabel: 'Transfer Reference #',
    placeholder: 'Enter bank transfer reference',
  },
  {
    id: 'GIFT_CARD',
    label: 'Gift Card',
    icon: Gift,
    color: 'pink',
    requiresReference: true,
    referenceLabel: 'Gift Card Code',
    placeholder: 'Enter gift card code',
  },
  {
    id: 'PACKAGE_SESSION',
    label: 'Package Session',
    icon: Package,
    color: 'amber',
    requiresReference: false,
    referenceLabel: '',
    placeholder: '',
  },
  {
    id: 'UNPAID',
    label: 'Unpaid / Pending',
    icon: AlertCircle,
    color: 'red',
    requiresReference: false,
    referenceLabel: '',
    placeholder: '',
  },
];

interface PaymentAllocation {
  id: string;
  method: string;
  amount: number;
  reference?: string;
  packageSessionId?: string;
}

interface PaymentPanelProps {
  onComplete: (allocations: PaymentAllocation[]) => Promise<void> | void;
  isOpen: boolean;
  onClose: () => void;
  isProcessing: boolean;
}

export function PaymentPanel({ onComplete, isOpen, onClose, isProcessing }: PaymentPanelProps) {
  const { getTotals, tipAmount } = useCartStore();
  const { data: cashSession } = useCurrentCashSession();

  const totals = getTotals();
  const grandTotal = totals.total + tipAmount;

  const [allocations, setAllocations] = useState<PaymentAllocation[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<string>('CASH');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [reference, setReference] = useState<string>('');
  const [packageSessionId, setPackageSessionId] = useState<string>('');
  const [showPackageSelector, setShowPackageSelector] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unpaidSelected, setUnpaidSelected] = useState(false);

  const selectedMethodConfig = PAYMENT_METHODS.find(m => m.id === selectedMethod);

  // Calculate allocated amount
  const allocatedAmount = useMemo(() =>
    allocations.reduce((sum, a) => sum + a.amount, 0), [allocations]
  );

  const remainingAmount = grandTotal - allocatedAmount;
  const isFullyPaid = allocatedAmount >= grandTotal;
  const changeAmount = selectedMethod === 'CASH' && cashReceived
    ? Math.round(parseFloat(cashReceived) * 100) - remainingAmount
    : 0;

  // Auto-select cash if there's an open cash session
  // (handled by default selectedMethod = 'CASH')

  const handleAddAllocation = useCallback(() => {
    setError(null);

    if (selectedMethod === 'UNPAID') {
      setUnpaidSelected(true);
      return;
    }

    if (remainingAmount <= 0) {
      setError('Order is already fully paid');
      return;
    }

    let amount = remainingAmount;
    let ref = reference;
    let pkgSessionId = packageSessionId;

    if (selectedMethod === 'CASH') {
      if (!cashReceived || parseFloat(cashReceived) * 100 < remainingAmount) {
        setError('Cash received must be at least the remaining amount');
        return;
      }
      amount = remainingAmount; // Only allocate what's needed
    } else if (selectedMethodConfig?.requiresReference) {
      if (!reference.trim()) {
        setError(`Please enter ${selectedMethodConfig.referenceLabel.toLowerCase()}`);
        return;
      }
    } else if (selectedMethod === 'PACKAGE_SESSION') {
      if (!packageSessionId) {
        setError('Please select a package session');
        return;
      }
    }

    const newAllocation: PaymentAllocation = {
      id: `alloc-${Date.now()}`,
      method: selectedMethod,
      amount,
      reference: ref?.trim() || undefined,
      packageSessionId: pkgSessionId || undefined,
    };

    setAllocations(prev => [...prev, newAllocation]);

    // Reset form
    setCashReceived('');
    setReference('');
    setPackageSessionId('');
    setShowPackageSelector(false);

    // Auto-select next logical method
    if (!isFullyPaid) {
      const remaining = grandTotal - allocatedAmount - amount;
      if (remaining > 0) {
        // Stay on current method for split payments, or switch to cash
        if (selectedMethod !== 'CASH' && cashSession) {
          setSelectedMethod('CASH');
        }
      }
    }
  }, [remainingAmount, selectedMethod, selectedMethodConfig, cashReceived, reference, packageSessionId,
      allocatedAmount, grandTotal, isFullyPaid, cashSession]);

  const handleRemoveAllocation = useCallback((id: string) => {
    setAllocations(prev => prev.filter(a => a.id !== id));
  }, []);

  const handleProcessPayment = useCallback(async () => {
    if (!isFullyPaid && allocations.length === 0 && !unpaidSelected) {
      setError('Add a payment or mark the balance as unpaid');
      return;
    }

    // Validate cash session for cash payments
    const cashAllocations = allocations.filter(a => a.method === 'CASH');
    if (cashAllocations.length > 0 && !cashSession) {
      setError('No open cash session. Please open a cash session first.');
      return;
    }

    try {
      await onComplete(allocations);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process payment. Please try again.');
    }
  }, [isFullyPaid, allocations, unpaidSelected, cashSession, onComplete, onClose]);

  const getMethodIcon = (methodId: string) => {
    const method = PAYMENT_METHODS.find(m => m.id === methodId);
    return method?.icon || CreditCard;
  };

  const getMethodColor = (methodId: string) => {
    const method = PAYMENT_METHODS.find(m => m.id === methodId);
    return method?.color || 'neutral';
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Payment" size="lg">
      <div className="space-y-6">
        {/* Order Summary */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between">
              Order Summary
              <Badge variant="success" className="text-sm">
                {grandTotal === 0 ? 'Free' : `Total: ₱${(grandTotal / 100).toLocaleString()}`}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Subtotal</span>
              <span>₱{(totals.subtotal / 100).toLocaleString()}</span>
            </div>
            {totals.discountTotal > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span>- ₱{(totals.discountTotal / 100).toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Tax</span>
              <span>₱{(totals.taxTotal / 100).toLocaleString()}</span>
            </div>
            {tipAmount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600">Tip</span>
                <span>₱{(tipAmount / 100).toLocaleString()}</span>
              </div>
            )}
            <div className="border-t border-neutral-200 pt-2 flex justify-between text-lg font-bold">
              <span>Grand Total</span>
              <span>₱{(grandTotal / 100).toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>

        {/* Allocated Payments */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Payments ({allocations.length})</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {allocations.length === 0 ? (
              <p className="text-center text-neutral-500 py-4">No payments added yet</p>
            ) : (
              <div className="space-y-2">
                {allocations.map((alloc) => {
                  const Icon = getMethodIcon(alloc.method);
                  const color = getMethodColor(alloc.method);

                  return (
                    <div key={alloc.id} className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className={clsx('p-2 rounded-lg', `bg-${color}-100`, `text-${color}-600`)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium text-neutral-900">{PAYMENT_METHODS.find(m => m.id === alloc.method)?.label}</p>
                          {alloc.reference && (
                            <p className="text-xs text-neutral-500">Ref: {alloc.reference}</p>
                          )}
                          {alloc.packageSessionId && (
                            <p className="text-xs text-neutral-500">Package Session</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-neutral-900">₱{(alloc.amount / 100).toLocaleString()}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-500 hover:bg-red-50"
                          onClick={() => handleRemoveAllocation(alloc.id)}
                          disabled={isProcessing}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}

                {/* Progress bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-neutral-600">Allocated</span>
                    <span className={clsx(isFullyPaid ? 'text-green-600' : 'text-neutral-900', 'font-medium')}>
                      ₱{(allocatedAmount / 100).toLocaleString()} / ₱{(grandTotal / 100).toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                    <div
                      className={clsx('h-full transition-all duration-300', isFullyPaid ? 'bg-green-500' : 'bg-primary-500')}
                      style={{ width: `${Math.min(100, (allocatedAmount / grandTotal) * 100)}%` }}
                    />
                  </div>
                  {allocatedAmount > grandTotal && (
                    <p className="text-xs text-yellow-600 mt-1">Overpaid by ₱{((allocatedAmount - grandTotal) / 100).toLocaleString()}</p>
                  )}
                </div>

                {remainingAmount > 0 && (
                  <div className="mt-3 p-3 bg-blue-50 rounded-lg flex items-center justify-between">
                    <span className="font-medium text-blue-800">Remaining: ₱{(remainingAmount / 100).toLocaleString()}</span>
                    <Badge variant="info" className="text-sm">Add payment</Badge>
                  </div>
                )}

                {isFullyPaid && (
                  <div className="mt-3 p-3 bg-green-50 rounded-lg flex items-center justify-between">
                    <span className="font-medium text-green-800 flex items-center gap-2">
                      <CheckCircle className="h-5 w-5" />
                      Fully Paid
                    </span>
                    {allocatedAmount > grandTotal && (
                      <span className="text-green-700">Change: ₱{((allocatedAmount - grandTotal) / 100).toLocaleString()}</span>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Payment Method */}
        {!isFullyPaid && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Add Payment</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-4">
              {/* Method Selector */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">Payment Method</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {PAYMENT_METHODS.map((method) => {
                    const Icon = method.icon;
                    const isDisabled = method.id === 'PACKAGE_SESSION' && !showPackageSelector;

                    return (
                      <Button
                        key={method.id}
                        variant={selectedMethod === method.id ? 'primary' : 'secondary'}
                        size="sm"
                        className={clsx('h-20 flex-col gap-2', method.id === 'UNPAID' && 'border-red-200 text-red-700 hover:bg-red-50')}
                        onClick={() => {
                          setSelectedMethod(method.id);
                          if (method.id !== 'UNPAID') setUnpaidSelected(false);
                          setShowPackageSelector(method.id === 'PACKAGE_SESSION');
                          setError(null);
                        }}
                        disabled={isDisabled}
                      >
                        <Icon className={clsx('h-6 w-6', `text-${method.color}-600`)} />
                        <span className="text-xs font-medium">{method.label}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Method-specific fields */}
              {selectedMethod === 'CASH' && (
                <div className="space-y-3 p-4 bg-green-50 rounded-lg border border-green-100">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1">Cash Received</label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      className="text-lg text-right font-mono"
                    />
                    {remainingAmount > 0 && (
                      <p className="text-xs text-neutral-500 mt-1">Minimum: ₱{(remainingAmount / 100).toLocaleString()}</p>
                    )}
                  </div>

                  {cashReceived && (
                    <div className={clsx('flex justify-between text-lg font-bold pt-2 border-t',
                      changeAmount >= 0 ? 'border-green-200' : 'border-red-200')}>
                      <span className={changeAmount >= 0 ? 'text-green-700' : 'text-red-700'}>
                        Change: ₱{(Math.abs(changeAmount) / 100).toLocaleString()}
                      </span>
                      <span className={changeAmount >= 0 ? 'text-green-700' : 'text-red-700'}>
                        {changeAmount >= 0 ? '✓ Sufficient' : '✗ Insufficient'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selectedMethodConfig?.requiresReference && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    {selectedMethodConfig.referenceLabel}
                  </label>
                  <Input
                    placeholder={selectedMethodConfig.placeholder}
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="text-sm"
                  />
                </div>
              )}

              {selectedMethod === 'PACKAGE_SESSION' && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Select Package Session</label>
                  <div className="p-3 border border-neutral-300 rounded-lg bg-white">
                    <p className="text-sm text-neutral-500 text-center py-4">
                      Package session selector would be implemented here
                      <br />
                      (Requires client selection first)
                    </p>
                  </div>
                </div>
              )}

              {selectedMethod === 'UNPAID' && (
                <p className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                  The remaining balance will be recorded as due. No payment will be recorded for it.
                </p>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              <Button
                className="w-full"
                onClick={handleAddAllocation}
                disabled={isProcessing}
                loading={isProcessing}
              >
                <Plus className="h-4 w-4" />
                {selectedMethod === 'UNPAID' ? 'Mark Balance Unpaid' : 'Add Payment'}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Quick Cash Button */}
        {cashSession && allocations.length === 0 && !isFullyPaid && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setAllocations([{
                id: `alloc-${Date.now()}`,
                method: 'CASH',
                amount: grandTotal,
              }]);
              setUnpaidSelected(false);
              setError(null);
            }}
            disabled={grandTotal <= 0}
          >
            <Banknote className="h-4 w-4 mr-2" />
            Quick Cash: ₱{(grandTotal / 100).toLocaleString()}
          </Button>
        )}

        {/* Process Button */}
        {isFullyPaid && (
          <Button
            className="w-full py-3 text-lg bg-green-600 hover:bg-green-700"
            onClick={handleProcessPayment}
            disabled={isProcessing}
            loading={isProcessing}
          >
            <CheckCircle className="h-5 w-5 mr-2" />
            Complete Payment
          </Button>
        )}

        {!isFullyPaid && (allocations.length > 0 || unpaidSelected) && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={handleProcessPayment}
            disabled={isProcessing}
            loading={isProcessing}
          >
            {allocations.length > 0 ? 'Process Partial Payment' : 'Create Unpaid Order'}
          </Button>
        )}
      </div>
    </Modal>
  );
}