import { useState } from 'react';
import { Package, Plus, CheckCircle, AlertTriangle, Eye, Clock, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import type { ClientPackage, PackageStatus } from '../types';
import { usePurchasePackage, useUsePackageSession } from '../hooks/usePackages';
import { PackagePurchaseModal } from './PackagePurchaseModal';
import { clsx } from 'clsx';

const PACKAGE_STATUS_CONFIG: Record<PackageStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  ACTIVE: { label: 'Active', variant: 'success' },
  EXPIRED: { label: 'Expired', variant: 'danger' },
  USED_UP: { label: 'Used Up', variant: 'neutral' },
  REFUNDED: { label: 'Refunded', variant: 'danger' },
  FROZEN: { label: 'Frozen', variant: 'warning' },
};

interface PackagesTabProps {
  clientId: string;
  clientPackages: ClientPackage[];
  onPackagesChange: () => void;
}

export function PackagesTab({ clientId, clientPackages, onPackagesChange }: PackagesTabProps) {
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showUsageHistory, setShowUsageHistory] = useState<ClientPackage | null>(null);

  const purchaseMutation = usePurchasePackage();
  const useSessionMutation = useUsePackageSession();

  const handlePurchase = async (data: { packageDefId: string; pricePaid: number; paymentMethod?: string; notes?: string; approvalId?: string }) => {
    await purchaseMutation.mutateAsync({
      clientId,
      packageDefId: data.packageDefId,
      pricePaid: data.pricePaid,
      paymentMethod: data.paymentMethod as any,
      notes: data.notes,
      approvalId: data.approvalId,
    });
    onPackagesChange();
    setShowPurchaseModal(false);
  };

  const handleUseSession = async (clientPackageId: string, appointmentId?: string) => {
    await useSessionMutation.mutateAsync({
      clientPackageId,
      data: { appointmentId },
    });
    onPackagesChange();
  };

  const isExpiringSoon = (expiresAt: string) => {
    const expiry = new Date(expiresAt);
    const now = new Date();
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= 30 && diffDays > 0;
  };

  const isExpired = (expiresAt: string) => {
    return new Date(expiresAt) < new Date();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-neutral-900">Packages</h3>
          <p className="text-sm text-neutral-500">
            {clientPackages.length} package{clientPackages.length !== 1 ? 's' : ''} purchased
          </p>
        </div>
        <Button onClick={() => setShowPurchaseModal(true)} disabled={purchaseMutation.isPending}>
          <Plus className="h-4 w-4 mr-1" />
          Purchase Package
        </Button>
      </div>

      {/* Package List */}
      {clientPackages.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
            <p className="text-neutral-500 mb-4">No packages purchased yet</p>
            <Button onClick={() => setShowPurchaseModal(true)} size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Purchase First Package
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {clientPackages.map((pkg) => {
            const statusConfig = PACKAGE_STATUS_CONFIG[pkg.status];
            const progress = (pkg.sessionsUsed / pkg.sessionsTotal) * 100;
            const expiringSoon = isExpiringSoon(pkg.expiresAt);
            const expired = isExpired(pkg.expiresAt);

            return (
              <Card key={pkg.id} className={clsx(expired && 'border-red-200 bg-red-50')}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="p-2 bg-primary-100 rounded-lg">
                          <Package className="h-5 w-5 text-primary-600" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-neutral-900 truncate">{pkg.packageDef.name}</h4>
                          <p className="text-sm text-neutral-500 font-mono">{pkg.code}</p>
                        </div>
                        <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                        {expiringSoon && !expired && (
                          <Badge variant="warning" className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Expires in {Math.ceil((new Date(pkg.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} days
                          </Badge>
                        )}
                        {expired && pkg.status === 'ACTIVE' && (
                          <Badge variant="danger" className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Expired
                          </Badge>
                        )}
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-neutral-600">
                            {pkg.sessionsUsed} / {pkg.sessionsTotal} sessions used
                          </span>
                          <span className="font-medium text-neutral-900">{pkg.sessionsRemaining} remaining</span>
                        </div>
                        <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${progress}%`,
                              backgroundColor:
                                pkg.status === 'USED_UP'
                                  ? '#6b7280'
                                  : pkg.status === 'EXPIRED'
                                  ? '#ef4444'
                                  : pkg.status === 'FROZEN'
                                  ? '#f59e0b'
                                  : '#22c55e',
                            }}
                          />
                        </div>
                      </div>

                      {/* Details */}
                      <div className="mt-3 grid gap-2 md:grid-cols-3 text-sm">
                        <div>
                          <span className="text-neutral-500">Purchased:</span>
                          <span className="text-neutral-900 ml-1">{formatDate(pkg.purchasedAt)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Expires:</span>
                          <span className="text-neutral-900 ml-1">{formatDate(pkg.expiresAt)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Price Paid:</span>
                          <span className="text-neutral-900 ml-1">{formatCurrency(pkg.pricePaid)}</span>
                        </div>
                      </div>

                      {pkg.notes && (
                        <p className="mt-2 text-sm text-neutral-600">{pkg.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowUsageHistory(pkg)}
                          className="h-8 w-8 p-0"
                          aria-label="View usage history"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {pkg.status === 'ACTIVE' && pkg.sessionsRemaining > 0 && !expired && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleUseSession(pkg.id)}
                            disabled={useSessionMutation.isPending}
                            className="whitespace-nowrap"
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Use Session
                          </Button>
                        )}
                        {pkg.status === 'FROZEN' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {}} // TODO: unfreeze
                            className="whitespace-nowrap"
                          >
                            <RotateCcw className="h-4 w-4 mr-1" />
                            Unfreeze
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Purchase Package Modal */}
      <PackagePurchaseModal
        isOpen={showPurchaseModal}
        onClose={() => setShowPurchaseModal(false)}
        onPurchase={handlePurchase}
        isLoading={purchaseMutation.isPending}
      />

      {/* Usage History Modal */}
      <Modal
        isOpen={!!showUsageHistory}
        onClose={() => setShowUsageHistory(null)}
        title="Package Usage History"
        size="lg"
      >
        {showUsageHistory && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-primary-50 rounded-lg">
              <Package className="h-6 w-6 text-primary-600" />
              <div>
                <p className="font-semibold text-neutral-900">{showUsageHistory.packageDef.name}</p>
                <p className="text-sm text-neutral-500">
                  {showUsageHistory.sessionsUsed} / {showUsageHistory.sessionsTotal} used
                </p>
              </div>
            </div>

            {showUsageHistory.usages && showUsageHistory.usages.length > 0 ? (
              <div className="space-y-3">
                {showUsageHistory.usages
                  .slice()
                  .sort((a, b) => new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime())
                  .map((usage) => (
                    <div key={usage.id} className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-100 rounded-lg">
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="font-medium text-neutral-900">Session #{usage.sessionNumber}</p>
                          <p className="text-sm text-neutral-500">
                            {formatDate(usage.usedAt)}
                            {usage.appointment && ` • Appointment`}
                            {usage.service && ` • ${usage.service.name}`}
                            {usage.staff && ` • ${usage.staff.fullName}`}
                          </p>
                        </div>
                      </div>
                      {usage.notes && (
                        <p className="text-sm text-neutral-600 max-w-xs truncate">{usage.notes}</p>
                      )}
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <Clock className="h-10 w-10 mx-auto text-neutral-300 mb-2" />
                <p>No sessions used yet</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
