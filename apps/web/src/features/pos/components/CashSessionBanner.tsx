import { useState } from 'react';
import { AlertCircle, CheckCircle, XCircle, LogOut, DollarSign, Landmark } from 'lucide-react';
import { useCurrentCashSession, useOpenCashSession, useCloseCashSession } from '../hooks/usePOS';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { clsx } from 'clsx';

interface CashSessionBannerProps {
  className?: string;
}

export function CashSessionBanner({ className }: CashSessionBannerProps) {
  const { data: cashSession, isLoading } = useCurrentCashSession();

  if (isLoading) {
    return (
      <div className={clsx('h-12 animate-pulse bg-neutral-100 rounded-lg', className)} />
    );
  }

  if (!cashSession) {
    return (
      <Card className={clsx('border-amber-200 bg-amber-50', className)}>
        <CardContent className="p-2 sm:p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Landmark className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="font-medium text-amber-900">No Active Cash Session</p>
                <p className="hidden text-sm text-amber-700 sm:block">Open a cash session to start accepting cash payments</p>
              </div>
            </div>
            <span className="hidden text-sm text-amber-600 sm:block">Use POS Settings to open session</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const statusConfig = {
    OPEN: {
      icon: CheckCircle,
      color: 'green',
      label: 'Open',
      bg: 'bg-green-50',
      border: 'border-green-200',
      text: 'text-green-800'
    },
    CLOSED: {
      icon: XCircle,
      color: 'neutral',
      label: 'Closed',
      bg: 'bg-neutral-50',
      border: 'border-neutral-200',
      text: 'text-neutral-600'
    },
    DISCREPANCY: {
      icon: AlertCircle,
      color: 'red',
      label: 'Discrepancy',
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-800'
    },
  };

  const config = statusConfig[cashSession.status as keyof typeof statusConfig] || statusConfig.OPEN;
  const StatusIcon = config.icon;

  const discrepancy = cashSession.actualCash !== undefined
    ? cashSession.actualCash - cashSession.expectedCash
    : 0;

  const formatAmount = (centavos: number) => `₱${(centavos / 100).toLocaleString()}`;

  return (
    <Card className={clsx(config.bg, config.border, className)}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          {/* Status */}
          <div className="flex items-center gap-3">
            <div className={clsx('p-2 rounded-lg', `bg-${config.color}-100`, `text-${config.color}-600`)}>
              <StatusIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={clsx('font-medium', config.text)}>Cash Session {config.label}</span>
                <Badge variant="neutral" className={clsx(`bg-${config.color}-100`, `text-${config.color}-800`)}>{cashSession.code}</Badge>
              </div>
              <p className="text-sm text-neutral-500">Opened by {cashSession.openedBy?.name || 'Staff'}</p>
            </div>
          </div>

          {/* Amounts */}
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-neutral-400" />
              <div>
                <p className="text-neutral-500">Opening Float</p>
                <p className="font-medium text-neutral-900">{formatAmount(cashSession.openingFloat)}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-neutral-400" />
              <div>
                <p className="text-neutral-500">Expected Cash</p>
                <p className="font-medium text-neutral-900">{formatAmount(cashSession.expectedCash)}</p>
              </div>
            </div>

            {cashSession.actualCash !== undefined && (
              <div className={clsx('flex items-center gap-2', discrepancy === 0 ? 'text-green-600' : 'text-red-600')}>
                <DollarSign className="h-4 w-4" />
                <div>
                  <p className="text-neutral-500">Actual Cash</p>
                  <p className="font-medium">{formatAmount(cashSession.actualCash)}</p>
                </div>
              </div>
            )}

            {cashSession.actualCash !== undefined && discrepancy !== 0 && (
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                <div>
                  <p className="text-neutral-500">Discrepancy</p>
                  <p className="font-medium text-red-600">
                    {discrepancy > 0 ? '+' : ''}{formatAmount(discrepancy)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 ml-auto">
            {cashSession.status === 'OPEN' && (
              <span className="text-sm text-neutral-500">Session active</span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Separate modals component for open/close
export function CashSessionModals() {
  const { data: cashSession } = useCurrentCashSession();
  const openCashSession = useOpenCashSession();
  const closeCashSession = useCloseCashSession();

  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [openingFloat, setOpeningFloat] = useState('');
  const [closingActualCash, setClosingActualCash] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleOpenSession = async () => {
    if (!openingFloat || parseFloat(openingFloat) < 0) {
      setError('Please enter a valid opening float amount');
      return;
    }

    try {
      setError(null);
      await openCashSession.mutateAsync(parseFloat(openingFloat) * 100);
      setOpeningFloat('');
      setShowOpenModal(false);
    } catch (err) {
      setError('Failed to open cash session');
    }
  };

  const handleCloseSession = async () => {
    if (!cashSession) return;

    const expected = cashSession.expectedCash;
    const actual = closingActualCash ? parseFloat(closingActualCash) * 100 : expected;

    try {
      setError(null);
      await closeCashSession.mutateAsync({ sessionId: cashSession.id, actualCash: actual });
      setClosingActualCash('');
      setShowCloseModal(false);
    } catch (err) {
      setError('Failed to close cash session');
    }
  };

  const formatAmount = (centavos: number) => `₱${(centavos / 100).toLocaleString()}`;

  return (
    <>
      {/* Open Cash Session Modal */}
      <Modal
        isOpen={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        title="Open Cash Session"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-neutral-600">
            Enter the opening float amount (starting cash in the register).
          </p>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Opening Float</label>
            <Input
              type="number"
              step="0.01"
              placeholder="0.00"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              className="text-lg text-right"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="secondary" onClick={() => setShowOpenModal(false)}>Cancel</Button>
            <Button onClick={handleOpenSession} disabled={openCashSession.isPending} loading={openCashSession.isPending}>
              <Landmark className="h-4 w-4 mr-1" />
              Open Session
            </Button>
          </div>
        </div>
      </Modal>

      {/* Close Cash Session Modal */}
      <Modal
        isOpen={showCloseModal}
        onClose={() => setShowCloseModal(false)}
        title="Close Cash Session"
        size="sm"
      >
        <div className="space-y-4">
          {cashSession && (
            <>
              <div className="grid grid-cols-2 gap-4 p-4 bg-neutral-50 rounded-lg">
                <div>
                  <p className="text-sm text-neutral-500">Expected Cash</p>
                  <p className="text-xl font-bold text-neutral-900">{formatAmount(cashSession.expectedCash)}</p>
                </div>
                <div>
                  <p className="text-sm text-neutral-500">Opening Float</p>
                  <p className="text-xl font-bold text-neutral-900">{formatAmount(cashSession.openingFloat)}</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Actual Cash Counted</label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={closingActualCash}
                  onChange={(e) => setClosingActualCash(e.target.value)}
                  className="text-lg text-right"
                />
                <p className="text-xs text-neutral-500 mt-1">
                  Leave blank to use expected amount: {formatAmount(cashSession.expectedCash)}
                </p>
              </div>

              {closingActualCash && cashSession && (
                <div className="p-3 rounded-lg bg-neutral-50">
                  <p className="text-sm font-medium">
                    Discrepancy:
                    <span className={parseFloat(closingActualCash) * 100 - cashSession.expectedCash === 0 ? 'text-green-600' : 'text-red-600'}>
                      {formatAmount(Math.round(parseFloat(closingActualCash) * 100) - cashSession.expectedCash)}
                    </span>
                  </p>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="secondary" onClick={() => setShowCloseModal(false)}>Cancel</Button>
            <Button onClick={handleCloseSession} disabled={closeCashSession.isPending} loading={closeCashSession.isPending}>
              <LogOut className="h-4 w-4 mr-1" />
              Close Session
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}