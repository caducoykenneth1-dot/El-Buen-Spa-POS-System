import { useState } from 'react';
import { Calendar, CreditCard, Eye, Receipt, Filter, ChevronDown, ChevronUp, Ban } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { PinApprovalModal } from '../../../components/auth/PinApprovalModal';
import { useVoidOrder } from '../hooks/useClients';
import type { Appointment, Order, AppointmentStatus, OrderStatus } from '../types';
import { clsx } from 'clsx';

interface VisitHistoryTabProps {
  clientId: string;
  appointments: Appointment[];
  orders: Order[];
}

const APPOINTMENT_STATUS_CONFIG: Record<AppointmentStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  BOOKED: { label: 'Booked', variant: 'info' },
  CONFIRMED: { label: 'Confirmed', variant: 'success' },
  ARRIVED: { label: 'Arrived', variant: 'warning' },
  IN_SERVICE: { label: 'In Service', variant: 'warning' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  NO_SHOW: { label: 'No Show', variant: 'danger' },
};

const ORDER_STATUS_CONFIG: Record<OrderStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  OPEN: { label: 'Open', variant: 'info' },
  PAID: { label: 'Paid', variant: 'success' },
  PARTIAL: { label: 'Partial', variant: 'warning' },
  REFUNDED: { label: 'Refunded', variant: 'danger' },
  VOIDED: { label: 'Voided', variant: 'danger' },
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  GCASH: 'GCash',
  PAYMAYA: 'PayMaya',
  BANK_TRANSFER: 'Bank Transfer',
  GIFT_CARD: 'Gift Card',
  PACKAGE_SESSION: 'Package Session',
  OTHER: 'Other',
};

export function VisitHistoryTab({ clientId, appointments, orders }: VisitHistoryTabProps) {
  const [activeTab, setActiveTab] = useState<'appointments' | 'orders'>('appointments');
  const [apptFilter, setApptFilter] = useState<AppointmentStatus | 'ALL'>('ALL');
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderToVoid, setOrderToVoid] = useState<Order | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [showVoidPin, setShowVoidPin] = useState(false);
  const [voidError, setVoidError] = useState('');
  const voidOrderMutation = useVoidOrder(clientId);

  const filteredAppointments = appointments.filter((apt) => {
    if (apptFilter !== 'ALL' && apt.status !== apptFilter) return false;
    if (dateFrom && new Date(apt.startTime) < new Date(dateFrom)) return false;
    if (dateTo && new Date(apt.startTime) > new Date(dateTo)) return false;
    return true;
  });

  const filteredOrders = orders.filter((order) => {
    if (orderFilter !== 'ALL' && order.status !== orderFilter) return false;
    if (dateFrom && new Date(order.createdAt) < new Date(dateFrom)) return false;
    if (dateTo && new Date(order.createdAt) > new Date(dateTo)) return false;
    return true;
  });

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
    }).format(amount / 100);
  };

  const getPrimaryService = (appointment: Appointment) => {
    return appointment.services?.[0]?.service?.name || 'Service';
  };

  const getPrimaryTherapist = (appointment: Appointment) => {
    return appointment.staff?.[0]?.staff?.fullName || '—';
  };

  const getPaymentMethods = (order: Order) => {
    return order.payments.map((p) => PAYMENT_METHOD_LABELS[p.method] || p.method).join(', ');
  };

  const submitVoidOrder = async (approvalId?: string) => {
    if (!orderToVoid || !voidReason.trim()) return;
    setVoidError('');
    try {
      await voidOrderMutation.mutateAsync({
        orderId: orderToVoid.id,
        reason: voidReason.trim(),
        ...(approvalId ? { approvalId } : {}),
      });
      setSelectedOrder(null);
      setOrderToVoid(null);
      setVoidReason('');
      setShowVoidPin(false);
    } catch (error: any) {
      setVoidError(error.response?.data?.message || 'Unable to void this order.');
      setShowVoidPin(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="flex border-b border-neutral-200">
        <Button
          variant={activeTab === 'appointments' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('appointments')}
          className="rounded-tl-lg rounded-tr-lg"
        >
          <Calendar className="h-4 w-4 mr-1" />
          Appointments ({appointments.length})
        </Button>
        <Button
          variant={activeTab === 'orders' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('orders')}
          className="rounded-tl-lg rounded-tr-lg"
        >
          <CreditCard className="h-4 w-4 mr-1" />
          Orders ({orders.length})
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-0">
          <div className="flex items-center justify-between py-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className={clsx(
                (apptFilter !== 'ALL' || orderFilter !== 'ALL' || dateFrom || dateTo) && 'text-primary-600'
              )}
            >
              <Filter className="h-4 w-4 mr-1" />
              Filters
              <span className="ml-1">
                {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </span>
            </Button>
            {(apptFilter !== 'ALL' || orderFilter !== 'ALL' || dateFrom || dateTo) && (
              <Button variant="ghost" size="sm" onClick={() => { setApptFilter('ALL'); setOrderFilter('ALL'); setDateFrom(''); setDateTo(''); }}>
                Clear
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="grid gap-4 md:grid-cols-4 pb-4 border-t border-neutral-200">
              {activeTab === 'appointments' && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Status</label>
                  <select
                    value={apptFilter}
                    onChange={(e) => setApptFilter(e.target.value as AppointmentStatus | 'ALL')}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  >
                    <option value="ALL">All Status</option>
                    {Object.entries(APPOINTMENT_STATUS_CONFIG).map(([key, config]) => (
                      <option key={key} value={key}>{config.label}</option>
                    ))}
                  </select>
                </div>
              )}
              {activeTab === 'orders' && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Status</label>
                  <select
                    value={orderFilter}
                    onChange={(e) => setOrderFilter(e.target.value as OrderStatus | 'ALL')}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  >
                    <option value="ALL">All Status</option>
                    {Object.entries(ORDER_STATUS_CONFIG).map(([key, config]) => (
                      <option key={key} value={key}>{config.label}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Date From</label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Date To</label>
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="text-sm" />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <Card>
          <CardContent className="p-0">
            {filteredAppointments.length === 0 ? (
              <div className="py-12 text-center text-neutral-500">
                <Calendar className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
                <p>No appointments found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200 bg-neutral-50">
                      <th className="px-6 py-3 font-medium">Date & Time</th>
                      <th className="px-6 py-3 font-medium">Service</th>
                      <th className="px-6 py-3 font-medium hidden md:table-cell">Therapist</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium hidden lg:table-cell">Duration</th>
                      <th className="px-6 py-3 font-medium hidden lg:table-cell">Price</th>
                      <th className="px-6 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredAppointments.map((apt) => (
                      <tr key={apt.id} className="hover:bg-neutral-50">
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium text-neutral-900">{formatDate(apt.startTime)}</p>
                            <p className="text-sm text-neutral-500">
                              {new Date(apt.startTime).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                              – {new Date(apt.endTime).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-neutral-900">{getPrimaryService(apt)}</p>
                          {apt.services && apt.services.length > 1 && (
                            <p className="text-sm text-neutral-500">+{apt.services.length - 1} more</p>
                          )}
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell text-sm text-neutral-600">
                          {getPrimaryTherapist(apt)}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={APPOINTMENT_STATUS_CONFIG[apt.status]?.variant || 'neutral'}>
                            {APPOINTMENT_STATUS_CONFIG[apt.status]?.label || apt.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-600">
                          {apt.totalDuration} min
                        </td>
                        <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-600">
                          {formatCurrency(apt.totalPrice)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedAppointment(apt)}
                              className="h-8 w-8 p-0"
                              aria-label="View appointment details"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <Card>
          <CardContent className="p-0">
            {filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-neutral-500">
                <CreditCard className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
                <p>No orders found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200 bg-neutral-50">
                      <th className="px-6 py-3 font-medium">Date</th>
                      <th className="px-6 py-3 font-medium">Order #</th>
                      <th className="px-6 py-3 font-medium">Type</th>
                      <th className="px-6 py-3 font-medium hidden md:table-cell">Items</th>
                      <th className="px-6 py-3 font-medium">Total</th>
                      <th className="px-6 py-3 font-medium">Payment</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-neutral-50">
                        <td className="px-6 py-4 text-sm text-neutral-600">{formatDate(order.createdAt)}</td>
                        <td className="px-6 py-4 font-mono text-sm text-neutral-900">{order.code}</td>
                        <td className="px-6 py-4">
                          <Badge variant={order.type === 'PACKAGE_PURCHASE' ? 'purple' : 'neutral'}>{order.type}</Badge>
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell text-sm text-neutral-600">
                          {order.items.map((item) => item.name).join(', ')}
                        </td>
                        <td className="px-6 py-4 font-medium text-neutral-900">{formatCurrency(order.total)}</td>
                        <td className="px-6 py-4 text-sm text-neutral-600">{getPaymentMethods(order)}</td>
                        <td className="px-6 py-4">
                          <Badge variant={ORDER_STATUS_CONFIG[order.status]?.variant || 'neutral'}>
                            {ORDER_STATUS_CONFIG[order.status]?.label || order.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedOrder(order)}
                              className="h-8 w-8 p-0"
                              aria-label="View receipt"
                            >
                              <Receipt className="h-4 w-4" />
                            </Button>
                            {order.status === 'PAID' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setOrderToVoid(order);
                                  setVoidReason('');
                                  setVoidError('');
                                }}
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                aria-label={`Void order ${order.code}`}
                              >
                                <Ban className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Appointment Detail Modal */}
      <Modal
        isOpen={!!selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
        title="Appointment Details"
        size="lg"
      >
        {selectedAppointment && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm text-neutral-500">Date & Time</label>
                <p className="text-neutral-900">{formatDateTime(selectedAppointment.startTime)} – {new Date(selectedAppointment.endTime).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Status</label>
                <Badge variant={APPOINTMENT_STATUS_CONFIG[selectedAppointment.status]?.variant || 'neutral'}>
                  {APPOINTMENT_STATUS_CONFIG[selectedAppointment.status]?.label || selectedAppointment.status}
                </Badge>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Duration</label>
                <p className="text-neutral-900">{selectedAppointment.totalDuration} minutes</p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Total Price</label>
                <p className="text-neutral-900">{formatCurrency(selectedAppointment.totalPrice)}</p>
              </div>
              <div className="md:col-span-2">
                <label className="text-sm text-neutral-500">Services</label>
                <div className="space-y-2 mt-1">
                  {selectedAppointment.services?.map((svc) => (
                    <div key={svc.id} className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg">
                      <div>
                        <p className="font-medium text-neutral-900">{svc.service.name}</p>
                        <p className="text-sm text-neutral-500">{svc.durationMin} min • {formatCurrency(svc.price)}</p>
                      </div>
                      <Badge variant="info">{svc.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="text-sm text-neutral-500">Therapists</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {selectedAppointment.staff?.map((s) => (
                    <Badge key={s.id} variant="neutral">
                      {s.staff.fullName} ({s.role})
                    </Badge>
                  ))}
                </div>
              </div>
              {selectedAppointment.notes && (
                <div className="md:col-span-2">
                  <label className="text-sm text-neutral-500">Notes</label>
                  <p className="text-neutral-900 mt-1">{selectedAppointment.notes}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Order Receipt Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title="Order Receipt"
        size="lg"
      >
        {selectedOrder && (
          <div className="space-y-4 font-mono text-sm">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="text-lg font-bold text-neutral-900">{selectedOrder.code}</p>
                <p className="text-neutral-500">{formatDateTime(selectedOrder.createdAt)}</p>
              </div>
              <Badge variant={ORDER_STATUS_CONFIG[selectedOrder.status]?.variant || 'neutral'}>
                {ORDER_STATUS_CONFIG[selectedOrder.status]?.label || selectedOrder.status}
              </Badge>
            </div>

            <div className="space-y-2">
              {selectedOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between py-2 border-b border-neutral-100">
                  <div>
                    <p className="text-neutral-900">{item.name}</p>
                    <p className="text-neutral-500">Qty: {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                  </div>
                  <p className="text-neutral-900 font-medium">{formatCurrency(item.lineTotal)}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-neutral-200 pt-4">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatCurrency(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discountTotal > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <span>Discount</span>
                  <span>−{formatCurrency(selectedOrder.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Tax</span>
                <span>{formatCurrency(selectedOrder.taxTotal)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold text-neutral-900 border-t border-neutral-200 pt-2">
                <span>Total</span>
                <span>{formatCurrency(selectedOrder.total)}</span>
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-4">
              <p className="text-sm font-medium text-neutral-700 mb-2">Payments</p>
              <div className="space-y-2">
                {selectedOrder.payments.map((payment) => (
                  <div key={payment.id} className="flex justify-between">
                    <span className="text-neutral-600">{PAYMENT_METHOD_LABELS[payment.method] || payment.method}</span>
                    <span className="text-neutral-900 font-medium">{formatCurrency(payment.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {selectedOrder.notes && (
              <div className="border-t border-neutral-200 pt-4">
                <p className="text-sm text-neutral-500">Notes: {selectedOrder.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!orderToVoid && !showVoidPin}
        onClose={() => {
          setOrderToVoid(null);
          setVoidError('');
        }}
        title="Void completed order"
        size="sm"
      >
        {orderToVoid && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setShowVoidPin(true);
            }}
          >
            <p className="text-sm text-neutral-600">
              This will void paid order <span className="font-medium">{orderToVoid.code}</span>. Enter a reason to continue.
            </p>
            <Input
              label="Reason"
              value={voidReason}
              onChange={(event) => setVoidReason(event.target.value)}
              required
              maxLength={500}
              error={voidError}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOrderToVoid(null)}>Cancel</Button>
              <Button type="submit" variant="danger" loading={voidOrderMutation.isPending} disabled={!voidReason.trim()}>
                Void order
              </Button>
            </div>
          </form>
        )}
      </Modal>
      {orderToVoid && showVoidPin && (
        <PinApprovalModal
          isOpen={showVoidPin}
          onClose={() => setShowVoidPin(false)}
          action="DELETE_COMPLETED_RECORD"
          entityId={orderToVoid.id}
          payload={{ reason: voidReason.trim() }}
          onApproved={(approval) => void submitVoidOrder(approval.approvalId)}
        />
      )}
    </div>
  );
}
