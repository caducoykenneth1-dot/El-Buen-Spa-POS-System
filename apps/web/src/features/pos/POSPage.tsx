import { useState, useCallback, useEffect, useRef } from 'react';
import { ShoppingCart, User, AlertCircle, Loader2, X, UserPlus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useCartStore } from './hooks/useCart';
import { useCurrentCashSession, useServices } from './hooks/usePOS';
import { ServiceProductCatalog } from './components/ServiceProductCatalog';
import { CartPanel } from './components/CartPanel';
import { PaymentPanel } from './components/PaymentPanel';
import { ClientSelector } from './components/ClientSelector';
import { CashSessionBanner, CashSessionModals } from './components/CashSessionBanner';
import { ReceiptModal } from './components/ReceiptModal';
import { WalkInModal } from './components/WalkInModal';
import { HybridSessionTimer } from '../../components/timer/HybridSessionTimer';
import { useActiveSessions } from './hooks/useSessions';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { offlineMutation, api } from '../../lib/api';
import { db } from '../../lib/db';
import { PinApprovalModal } from '../../components/auth/PinApprovalModal';
import { useAuthStore } from '../../stores/authStore';

interface AppointmentFromCheckIn {
  id: string;
  code: string;
  clientId: string;
  client: {
    id: string;
    name: string;
    phone?: string;
  };
  services: Array<{
    id: string;
    serviceId: string;
    variantId?: string;
    service: {
      id: string;
      name: string;
      category: string;
      durationMin: number;
      basePrice: number;
      taxRate: number;
      variants: Array<{ id: string; name: string; durationMin: number; price: number }>;
    };
    variant?: {
      id: string;
      name: string;
      durationMin: number;
      price: number;
    };
    durationMin: number;
    price: number;
  }>;
  status: string;
}

export function POSPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isOnline } = useOnlineStatus();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.roles.some((role) => ['owner', 'manager', 'admin'].includes(role.toLowerCase())) ?? false;

  // Cart state
  const {
    items,
    clientId,
    clientName,
    clientPhone,
    appointmentId,
    tipAmount,
    notes,
    addService,
    addProduct,
    clearCart,
    setClient,
    setAppointment,
    loadFromAppointment,
    getTotals,
  } = useCartStore();

  // API hooks
  const { data: cashSession } = useCurrentCashSession();
  const { data: services = [] } = useServices(undefined, true);
  const { data: activeSessions = [], refetch: refetchSessions } = useActiveSessions();
  const quickAddOnServices = services.filter((service) => service.category.toLocaleLowerCase() === 'add-on');

  // UI state
  const [showPayment, setShowPayment] = useState(false);
  const [showClientSelector, setShowClientSelector] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [receiptData, setReceiptData] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [showPricePin, setShowPricePin] = useState(false);
  const [pendingPinAllocations, setPendingPinAllocations] = useState<any[] | null>(null);
  const [pendingPinPayload, setPendingPinPayload] = useState<Record<string, unknown>>({});

  // Check for appointment from check-in flow
  const appointmentFromCheckIn = useRef<AppointmentFromCheckIn | null>(null);

  useEffect(() => {
    // Check if we came from appointment check-in
    const state = location.state as { appointment?: AppointmentFromCheckIn } | undefined;
    if (state?.appointment) {
      appointmentFromCheckIn.current = state.appointment;
      loadFromAppointment(state.appointment);
      setAppointment(state.appointment.id);
      setClient({
        id: state.appointment.clientId,
        name: state.appointment.client.name,
        phone: state.appointment.client.phone,
      });
    }
  }, [location, loadFromAppointment, setAppointment, setClient]);

  // Check pending sync count
  useEffect(() => {
    const checkPendingSync = async () => {
      const unsyncedOrders = await db.orders.filter(o => !o.synced).toArray();
      const unsyncedAppointments = await db.appointments.filter(a => !a.synced).toArray();
      const unsyncedCashSessions = await db.cashSessions.filter(c => !c.synced).toArray();
      setPendingSyncCount(unsyncedOrders.length + unsyncedAppointments.length + unsyncedCashSessions.length);
    };
    checkPendingSync();
    const interval = setInterval(checkPendingSync, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleWalkInSuccess = useCallback((_data: { appointmentId: string; orderId: string; sessionId: string }) => {
    refetchSessions();
  }, [refetchSessions]);

  const totals = getTotals();
  const grandTotal = totals.total + tipAmount;

  const handleAddService = useCallback((service: any, variantId?: string) => {
    addService(service, variantId);
  }, [addService]);

  const handleAddProduct = useCallback((product: any, variantId?: string) => {
    addProduct(product, variantId);
  }, [addProduct]);

  const handleCheckout = useCallback(() => {
    if (items.length === 0) return;
    setShowPayment(true);
  }, [items.length]);

  const handlePaymentComplete = useCallback(async (allocations: any[], approvalId?: string) => {
    setIsProcessing(true);
    setError(null);

    try {
      // Prepare order data
      const orderItems = items.map((item) => {
        const basePrice = item.unitPrice * item.quantity;
        const discount = item.discountType === 'fixed'
          ? Math.min(item.discountValue, basePrice)
          : Math.round(basePrice * (item.discountValue / 100));
        const discountedPrice = basePrice - discount;
        const taxAmount = Math.round(discountedPrice * item.taxRate);
        const lineTotal = discountedPrice + taxAmount;

        return {
          type: item.type === 'ADD_ON' ? 'SERVICE' : item.type === 'PACKAGE_SESSION' ? 'PACKAGE' : item.type,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: discount,
          taxRate: item.taxRate,
          taxAmount,
          lineTotal,
          notes: item.notes,
          serviceId: item.type === 'SERVICE' ? item.sourceId : undefined,
          productId: item.type === 'PRODUCT' ? item.sourceId : undefined,
          packageDefId: item.type === 'PACKAGE_SESSION' ? item.packageDefId : undefined,
          variantId: item.variantId || item.selectedProductVariantId,
        };
      });
      if (tipAmount > 0) {
        orderItems.push({
          type: 'TIP',
          name: 'Tip',
          quantity: 1,
          unitPrice: tipAmount,
          discount: 0,
          taxRate: 0,
          taxAmount: 0,
          lineTotal: tipAmount,
          notes: undefined,
          serviceId: undefined,
          productId: undefined,
          packageDefId: undefined,
          variantId: undefined,
        });
      }

      const requiresPin = items.some((item) => {
        const isCatalogItem = item.type === 'SERVICE' || item.type === 'PRODUCT';
        return !isCatalogItem || item.sourceId.startsWith('addon-') || item.catalogPrice === undefined || item.unitPrice !== item.catalogPrice || item.discountValue !== 0;
      });

      const payments = allocations.map(alloc => ({
        method: alloc.method,
        amount: alloc.amount,
        reference: alloc.reference,
        metadata: alloc.packageSessionId ? { packageSessionId: alloc.packageSessionId } : undefined,
      }));
      const paidAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);

      // Create order
      const savedIdempotencyKey = pendingPinPayload.idempotencyKey;
      const idempotencyKey = approvalId && typeof savedIdempotencyKey === 'string'
        ? savedIdempotencyKey
        : crypto.randomUUID();
      const orderData = {
        clientId,
        clientName,
        clientPhone,
        items: orderItems,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        total: grandTotal,
        tipAmount,
        notes,
        status: paidAmount >= grandTotal ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'OPEN',
        cashSessionId: cashSession?.id,
        appointmentId,
        payments,
        idempotencyKey,
        ...(approvalId ? { approvalId } : {}),
      };

      if (requiresPin && !isAdmin && !approvalId) {
        if (!isOnline) {
          setError('An Owner/Manager PIN approval requires an internet connection. This protected order was not queued.');
          return;
        }
        setPendingPinAllocations(allocations);
        setPendingPinPayload(orderData);
        setShowPricePin(true);
        return;
      }

      // Use offline mutation for order creation
      const result = await offlineMutation({
        entity: 'orders',
        operation: 'create',
        entityId: `temp-${idempotencyKey}`,
        data: orderData,
        apiCall: () => api.post('/orders', orderData),
        onSuccess: (serverData) => {
          // Show receipt with server data
          setReceiptData({
            order: {
              ...orderData,
              id: serverData.id,
              code: serverData.code,
              createdAt: serverData.createdAt,
              status: serverData.status,
            },
            branch: { name: 'El Buen Spa', address: '123 Main St', phone: '+63 9XX XXX XXXX' },
            staff: { name: 'Staff', employeeCode: 'STF001' },
          });
          setShowReceipt(true);
        },
      });

      if (result.offline) {
        // Offline - use local data
        setReceiptData({
          order: {
            ...orderData,
            id: result.data.id,
            code: result.data.code || `ORD-${Date.now()}`,
            createdAt: result.data.createdAt,
            status: result.data.status,
          },
          branch: { name: 'El Buen Spa', address: '123 Main St', phone: '+63 9XX XXX XXXX' },
          staff: { name: 'Staff', employeeCode: 'STF001' },
        });
        setShowReceipt(true);
      }

    } catch (err: any) {
      console.error('Payment failed:', err);
      setError(err.message || 'Failed to process payment. Please try again.');
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [items, clientId, clientName, clientPhone, totals, tipAmount, notes, appointmentId, cashSession, isAdmin, isOnline, pendingPinPayload]);

  const handleReceiptClose = useCallback(() => {
    setShowReceipt(false);
    setReceiptData(null);
    clearCart();
    setAppointment(undefined);
    // Navigate back to calendar if we came from check-in
    if (appointmentFromCheckIn.current) {
      navigate('/calendar');
    }
  }, [clearCart, setAppointment, navigate]);

  const handleErrorDismiss = useCallback(() => {
    setError(null);
  }, []);

  const handleNewTransaction = useCallback(() => {
    clearCart();
    setAppointment(undefined);
  }, [clearCart, setAppointment]);

  return (
    <div className="min-h-[calc(100dvh-4rem)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-white p-2 sm:flex-row sm:p-4">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-primary-600" />
            Point of Sale
          </h1>

          {/* Appointment indicator */}
          {appointmentId && (
            <Badge variant="info" className="text-xs flex items-center gap-1">
              <span className="relative">Appt: {appointmentId.slice(0, 8)}</span>
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Walk-In Button */}
          <Button variant="primary" size="sm" onClick={() => setShowWalkIn(true)}>
            <UserPlus className="h-4 w-4 mr-1" />
            Walk-In
          </Button>

          {/* Online/Offline status */}
          {!isOnline && (
            <Badge variant="warning" className="flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Offline
            </Badge>
          )}

          {/* Pending sync indicator */}
          {pendingSyncCount > 0 && (
            <Button variant="secondary" size="sm" className="relative">
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              <span>Syncing</span>
              <Badge variant="danger" className="absolute -top-1 -right-1 h-5 w-5 min-w-0 p-0 flex items-center justify-center text-xs">
                {pendingSyncCount}
              </Badge>
            </Button>
          )}

          {/* Active Sessions indicator */}
          {activeSessions.length > 0 && (
            <Badge variant="info" className="flex items-center gap-1">
              <span className="relative flex items-center gap-1">
                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                </svg>
                {activeSessions.length}
              </span>
            </Badge>
          )}

          {/* New Transaction */}
          {items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={handleNewTransaction}>
              <X className="h-4 w-4 mr-1" />
              New Transaction
            </Button>
          )}
        </div>
      </header>

      {/* Cash Session Banner */}
      <CashSessionBanner className="mx-3 mt-2 sm:mx-4 sm:mt-3" />

      {/* Error Toast */}
      {error && (
        <div className="mx-4 mt-3 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between animate-slide-down">
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleErrorDismiss}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Main Content */}
      <div className="min-h-[24rem] flex-1 flex flex-col md:flex-row">
        {/* Left Panel - Catalog */}
        <div className="hidden min-w-0 flex-1 flex-col gap-3 md:flex">
          <div className="h-[70dvh] min-h-[24rem] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
            <ServiceProductCatalog
              onAddService={handleAddService}
              onAddProduct={handleAddProduct}
              className="h-full min-h-0"
            />
          </div>

          {/* Quick Add-ons */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Quick Add-ons</h3>
            <div className="flex flex-wrap gap-2">
              {quickAddOnServices.map((service) => (
                <Button
                  key={service.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => handleAddService(service)}
                  className="flex-1 min-w-[140px]"
                >
                  {service.name} (₱{(service.basePrice / 100).toLocaleString('en-PH')})
                </Button>
              ))}
              <Button
                variant="secondary"
                size="sm"
                className="flex-1 min-w-[140px]"
                onClick={() => setShowClientSelector(true)}
              >
                <User className="h-4 w-4 mr-1" />
                Select Client
              </Button>
            </div>
          </div>
        </div>

        {/* Right Panel - Cart & Active Sessions */}
        <div className="w-full flex flex-col md:w-[22rem] md:flex-none lg:w-96">
          {/* Active Sessions Panel */}
          {activeSessions.length > 0 && (
            <Card className="mb-3 overflow-hidden">
              <div className="flex items-center justify-between p-3 border-b border-neutral-200 bg-neutral-50">
                <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                  <svg className="h-4 w-4 text-primary-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                  </svg>
                  Active Sessions ({activeSessions.length})
                </h3>
              </div>
              <div className="p-3 space-y-2 max-h-48 overflow-y-auto">
                {activeSessions.map((session: any) => (
                  <div key={session.id} className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-neutral-900">
                        {session.appointment?.code || session.code}
                      </span>
                      <Badge
                        variant={
                          session.status === 'OVERTIME' ? 'warning' :
                          session.status === 'ACTIVE' ? 'success' :
                          session.status === 'PAUSED' ? 'neutral' : 'success'
                        }
                        className="text-xs"
                      >
                        {session.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-neutral-500 flex items-center gap-2">
                      <span>{session.staff?.fullName || 'Unknown'}</span>
                      <span>•</span>
                      <span>{session.appointment?.services[0]?.service?.name || 'Service'}</span>
                    </div>
                    <HybridSessionTimer
                      compact
                      durationMin={session.durationMin}
                      status={session.status}
                      initialElapsedSeconds={session.elapsedSeconds}
                      initialOvertimeSeconds={session.overtimeSeconds}
                      themeColor="#1a5c2e"
                    />
                  </div>
                ))}
              </div>
            </Card>
          )}

          <CartPanel
            onCheckout={handleCheckout}
            onBrowseCatalog={() => setShowCatalog(true)}
            isProcessing={isProcessing}
            className="flex-1"
          />
        </div>
      </div>

      {/* Mobile Catalog Toggle */}
      <div className="md:hidden border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="p-3 flex items-center justify-between">
          <Button variant="secondary" size="sm" onClick={() => setShowCatalog(true)}>
            <ShoppingCart className="h-4 w-4 mr-1" />
            Browse Catalog
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowClientSelector(true)}>
            <User className="h-4 w-4 mr-1" />
            Client
          </Button>
        </div>
      </div>

      {showCatalog && (
        <div className="fixed inset-0 z-[60]">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close catalog"
            onClick={() => setShowCatalog(false)}
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] md:inset-8 md:max-h-none md:rounded-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
              <h2 className="text-lg font-semibold text-neutral-900">Catalog</h2>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-neutral-100"
                aria-label="Close catalog"
                onClick={() => setShowCatalog(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ServiceProductCatalog
                onAddService={(service, variantId) => {
                  handleAddService(service, variantId);
                  setShowCatalog(false);
                }}
                onAddProduct={(product, variantId) => {
                  handleAddProduct(product, variantId);
                  setShowCatalog(false);
                }}
                className="h-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <ClientSelector
        isOpen={showClientSelector}
        onClose={() => setShowClientSelector(false)}
      />

      <PaymentPanel
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        onComplete={handlePaymentComplete}
        isProcessing={isProcessing}
      />

      <ReceiptModal
        isOpen={showReceipt}
        onClose={handleReceiptClose}
        data={receiptData}
      />

      <WalkInModal
        isOpen={showWalkIn}
        onClose={() => setShowWalkIn(false)}
        onSuccess={handleWalkInSuccess}
      />

      <CashSessionModals />
      <PinApprovalModal
        isOpen={showPricePin}
        onClose={() => setShowPricePin(false)}
        action="PRICE_OVERRIDE"
        entityId="new"
        payload={pendingPinPayload}
        onApproved={(approval) => {
          const allocations = pendingPinAllocations;
          setPendingPinAllocations(null);
          setPendingPinPayload({});
          if (allocations) void handlePaymentComplete(allocations, approval.approvalId);
        }}
      />
    </div>
  );
}
