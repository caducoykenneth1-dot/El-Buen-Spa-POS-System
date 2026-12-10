import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Package, Calendar, CreditCard, Info, CheckCircle, AlertTriangle } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import type { PackageDefinition, PaymentMethod, PackagePurchaseData } from '../types';
import { usePackageDefinitions } from '../hooks/usePackages';
import { clsx } from 'clsx';
import { PinApprovalModal } from '../../../components/auth/PinApprovalModal';
import { useAuthStore } from '../../../stores/authStore';

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CARD', label: 'Card' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'PAYMAYA', label: 'PayMaya' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'GIFT_CARD', label: 'Gift Card' },
  { value: 'OTHER', label: 'Other' },
];

interface PackagePurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPurchase: (data: PackagePurchaseData & { approvalId?: string }) => Promise<void>;
  isLoading?: boolean;
}

export function PackagePurchaseModal({ isOpen, onClose, onPurchase, isLoading = false }: PackagePurchaseModalProps) {
  const { data: packageDefinitions, isLoading: packagesLoading } = usePackageDefinitions();
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [showPackageDetails, setShowPackageDetails] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState<PackagePurchaseData | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinError, setPinError] = useState('');
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles.some((role) => ['owner', 'manager', 'admin'].includes(role.toLowerCase())) ?? false;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PackagePurchaseData>({
    defaultValues: {
      clientId: '',
      packageDefId: '',
      pricePaid: 0,
      paymentMethod: 'CASH',
      notes: '',
    },
  });

  const selectedPackage = packageDefinitions?.find((p) => p.id === selectedPackageId);
  const pricePaid = watch('pricePaid');

  // Update form when package selection changes
  useEffect(() => {
    if (selectedPackage) {
      setValue('packageDefId', selectedPackage.id);
      setValue('pricePaid', selectedPackage.price);
    } else {
      setValue('packageDefId', '');
      setValue('pricePaid', 0);
    }
  }, [selectedPackage, setValue]);

  const validate = (data: PackagePurchaseData): boolean => {
    if (!data.packageDefId) {
      // We can't set field errors easily with react-hook-form here, so we'll use HTML5 validation
      return false;
    }
    if (!data.pricePaid || data.pricePaid <= 0) {
      return false;
    }
    return true;
  };

  const handleFormSubmit = async (data: PackagePurchaseData) => {
    if (validate(data)) {
      if (selectedPackage && data.pricePaid !== selectedPackage.price && !isAdmin) {
        if (!navigator.onLine) {
          setPinError('An Owner/Manager PIN approval requires an internet connection. This purchase was not queued.');
          return;
        }
        setPinError('');
        setPendingPurchase(data);
        setPinOpen(true);
        return;
      }
      await onPurchase(data);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Purchase Package"
      size="lg"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
        {pinError && <p className="text-sm text-red-700" role="alert">{pinError}</p>}
        {/* Package Selection */}
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-2">
            Select Package <span className="text-red-500">*</span>
          </label>

          {packagesLoading ? (
            <div className="grid gap-3 py-2 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading packages">
              {[0, 1, 2].map(i => <div key={i} className="space-y-3 rounded-lg border border-neutral-200 p-4"><div className="h-5 w-2/3 animate-pulse rounded bg-neutral-200/80" /><div className="h-4 w-1/2 animate-pulse rounded bg-neutral-200/80" /><div className="h-8 w-full animate-pulse rounded bg-neutral-200/80" /></div>)}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 max-h-60 overflow-y-auto">
              {packageDefinitions?.map((pkg: PackageDefinition) => (
                <Button
                  key={pkg.id}
                  type="button"
                  variant={selectedPackageId === pkg.id ? 'primary' : 'secondary'}
                  className={clsx(
                    'h-auto p-4 text-left justify-start gap-3',
                    selectedPackageId === pkg.id && 'border-primary-500 bg-primary-50'
                  )}
                  onClick={() => setSelectedPackageId(selectedPackageId === pkg.id ? '' : pkg.id)}
                  disabled={!pkg.isActive}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-neutral-900 truncate">{pkg.name}</p>
                      {selectedPackageId === pkg.id && <CheckCircle className="h-4 w-4 text-primary-600 flex-shrink-0" />}
                    </div>
                    <p className="text-sm text-neutral-500 mt-1">{pkg.sessionCount} sessions</p>
                    <div className="flex items-center gap-2 mt-2 text-sm">
                      <span className="font-semibold text-primary-600">{formatCurrency(pkg.price)}</span>
                      <Badge variant="neutral">{pkg.validityDays} days</Badge>
                    </div>
                  </div>
                </Button>
              ))}
            </div>
          )}

          {errors.packageDefId && (
            <p className="mt-1 text-sm text-red-600" role="alert">Please select a package</p>
          )}
        </div>

        {/* Package Details Panel */}
        {selectedPackage && (
          <Card className="border-primary-200 bg-primary-50">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Package className="h-6 w-6 text-primary-600" />
                  <div>
                    <h4 className="font-semibold text-primary-900">{selectedPackage.name}</h4>
                    <p className="text-sm text-primary-700">{selectedPackage.description || 'No description'}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPackageDetails(!showPackageDetails)}
                >
                  <Info className="h-4 w-4 mr-1" />
                  {showPackageDetails ? 'Hide Details' : 'Show Details'}
                </Button>
              </div>

              {showPackageDetails && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                  <div className="flex items-center gap-2 text-primary-700">
                    <Calendar className="h-4 w-4" />
                    <span>{selectedPackage.validityDays} days validity</span>
                  </div>
                  <div className="flex items-center gap-2 text-primary-700">
                    <Package className="h-4 w-4" />
                    <span>{selectedPackage.sessionCount} sessions</span>
                  </div>
                  <div className="flex items-center gap-2 text-primary-700">
                    <CreditCard className="h-4 w-4" />
                    <span>Regular price: {formatCurrency(selectedPackage.price)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-primary-700">
                    <CheckCircle className="h-4 w-4" />
                    <span>{selectedPackage.isActive ? 'Active' : 'Inactive'}</span>
                  </div>

                  {selectedPackage.services.length > 0 && (
                    <div className="sm:col-span-2 lg:col-span-4">
                      <p className="text-primary-800 font-medium mb-1">Included Services:</p>
                      <div className="flex flex-wrap gap-1">
                        {selectedPackage.services.map((svc: string) => (
                          <Badge key={svc} variant="blue" className="text-xs">
                            {svc}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedPackage.allowSharing && (
                    <div className="flex items-center gap-2 text-primary-700">
                      <AlertTriangle className="h-4 w-4" />
                      <span>Sharing allowed</span>
                    </div>
                  )}

                  {selectedPackage.maxPerClient && (
                    <div className="flex items-center gap-2 text-primary-700">
                      <AlertTriangle className="h-4 w-4" />
                      <span>Max {selectedPackage.maxPerClient} per client</span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Payment Details */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Price Paid <span className="text-red-500">*</span></label>
            <div className="relative">
              <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                {...register('pricePaid', { valueAsNumber: true })}
                type="number"
                step="1"
                min="0"
                className={clsx(
                  'w-full pl-10 pr-3 py-2 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors',
                  errors.pricePaid
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-neutral-300 focus:border-primary-500'
                )}
                placeholder="0.00"
                aria-invalid={errors.pricePaid ? 'true' : 'false'}
                disabled={isLoading || isSubmitting}
              />
              {errors.pricePaid && (
                <p className="mt-1 text-sm text-red-600" role="alert">{errors.pricePaid.message}</p>
              )}
            </div>
            {selectedPackage && pricePaid !== selectedPackage.price && (
              <p className="mt-1 text-sm text-amber-600 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Price differs from regular price ({formatCurrency(selectedPackage.price)})
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">
              Payment Method <span className="text-red-500">*</span>
            </label>
            <select
              {...register('paymentMethod')}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isLoading || isSubmitting}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-neutral-700 mb-1">Notes</label>
            <textarea
              {...register('notes')}
              rows={2}
              className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              placeholder="Optional notes about this purchase..."
              disabled={isLoading || isSubmitting}
            />
          </div>
        </div>

        {/* Summary */}
        <Card className="bg-neutral-50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <span className="text-neutral-600">Total to Pay</span>
              <span className="text-2xl font-bold text-primary-600">{formatCurrency(pricePaid || 0)}</span>
            </div>
            <p className="text-sm text-neutral-500 mt-1">
              {selectedPackage
                ? `Client will receive ${selectedPackage.sessionCount} sessions valid for ${selectedPackage.validityDays} days`
                : 'Select a package to see details'}
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isLoading || isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={isLoading || isSubmitting}
            disabled={!selectedPackageId || !pricePaid || pricePaid <= 0 || isLoading || isSubmitting}
          >
            <Package className="h-4 w-4 mr-1" />
            Purchase Package
          </Button>
        </div>
      </form>
      <PinApprovalModal
        isOpen={pinOpen}
        onClose={() => setPinOpen(false)}
        action="PRICE_OVERRIDE"
        entityId="new"
        payload={pendingPurchase ?? {}}
        onApproved={(approval) => {
          const purchase = pendingPurchase;
          setPendingPurchase(null);
          if (purchase) void onPurchase({ ...purchase, approvalId: approval.approvalId });
        }}
      />
    </Modal>
  );
}
