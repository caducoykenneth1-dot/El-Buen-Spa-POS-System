import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, Tag, Percent, Tag as TagIcon, X, ShoppingBag } from 'lucide-react';
import { useCartStore } from '../hooks/useCart';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { clsx } from 'clsx';

interface CartPanelProps {
  onCheckout: () => void;
  onBrowseCatalog: () => void;
  isProcessing: boolean;
  className?: string;
}

export function CartPanel({ onCheckout, onBrowseCatalog, isProcessing, className }: CartPanelProps) {
  const {
    items,
    clientName,
    clientPhone,
    appointmentId,
    tipAmount,
    setTipAmount,
    notes,
    setNotes,
    removeItem,
    updateQuantity,
    updateDiscount,
    updateVariant,
    updateNotes,
    getTotals,
    getItemCount,
    clearCart,
  } = useCartStore();

  const totals = getTotals();
  const itemCount = getItemCount();
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingDiscount, setEditingDiscount] = useState<string | null>(null);
  const [discountTypeDraft, setDiscountTypeDraft] = useState<'fixed' | 'percent'>('fixed');
  const [discountValueDraft, setDiscountValueDraft] = useState('');
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [tipDraft, setTipDraft] = useState((tipAmount / 100).toFixed(2));

  useEffect(() => {
    setTipDraft((tipAmount / 100).toFixed(2));
  }, [tipAmount]);

  const isExpanded = (id: string) => expandedItems.has(id);
  const toggleExpand = (id: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const formatPrice = (centavos: number) => {
    return `₱${(centavos / 100).toLocaleString()}`;
  };

  const startEditingDiscount = (itemId: string, type: 'fixed' | 'percent', value: number) => {
    setEditingDiscount(itemId);
    setDiscountTypeDraft(type);
    setDiscountValueDraft(type === 'fixed' ? (value / 100).toFixed(2) : String(value));
  };

  const saveDiscount = (itemId: string) => {
    const parsedValue = Number.parseFloat(discountValueDraft);
    const value = Number.isFinite(parsedValue)
      ? discountTypeDraft === 'fixed'
        ? Math.round(parsedValue * 100)
        : Math.round(parsedValue)
      : 0;
    updateDiscount(itemId, discountTypeDraft, value);
    setEditingDiscount(null);
  };

  const commitTip = () => {
    const parsedTip = Number.parseFloat(tipDraft);
    setTipAmount(Number.isFinite(parsedTip) ? Math.max(0, Math.round(parsedTip * 100)) : 0);
  };

  const setTipPercent = (percent: number) => {
    const tipBase = Math.max(0, totals.subtotal - totals.discountTotal);
    setTipAmount(Math.round(tipBase * percent / 100));
  };

  if (items.length === 0) {
    return (
      <div className={clsx('w-full flex flex-col bg-white border-l border-neutral-200', className)}>
        <div className="p-4 border-b border-neutral-200">
          <h2 className="font-semibold text-neutral-900 flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Cart (0)
          </h2>
        </div>

        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <Tag className="mx-auto h-16 w-16 text-neutral-300 mb-4" />
            <p className="text-lg font-medium text-neutral-900">Cart is empty</p>
            <p className="text-neutral-500 mt-1">Choose a service or in-stock product to start a sale.</p>
            <Button className="mt-4" onClick={onBrowseCatalog}>
              <ShoppingBag className="h-4 w-4" />
              Browse catalog
            </Button>
          </div>
        </div>

        {appointmentId && (
          <div className="p-4 border-t border-neutral-200 bg-neutral-50">
            <p className="text-sm text-neutral-600">
              This cart is linked to appointment <span className="font-mono">{appointmentId}</span>
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={clsx('w-full flex flex-col bg-white border-l border-neutral-200', className)}>
      {/* Header */}
      <div className="p-4 border-b border-neutral-200 bg-white">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-neutral-900 flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Cart ({itemCount} {itemCount === 1 ? 'unit' : 'units'})
          </h2>
          {appointmentId && (
            <Badge variant="info" className="text-xs">
              Appointment
            </Badge>
          )}
        </div>

        {/* Client Info */}
        {(clientName || clientPhone) && (
          <div className="p-3 bg-blue-50 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <div>
                <p className="text-sm font-medium text-neutral-900">{clientName || 'Walk-in Client'}</p>
                {clientPhone && <p className="text-xs text-neutral-500">{clientPhone}</p>}
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => useCartStore.getState().setClient(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="p-4 space-y-3">
        {items.map((item) => {
          const basePrice = item.unitPrice * item.quantity;
          const discount = item.discountType === 'fixed'
            ? Math.min(item.discountValue, basePrice)
            : Math.round(basePrice * (item.discountValue / 100));
          const discountedPrice = basePrice - discount;
          const taxAmount = Math.round(discountedPrice * item.taxRate);
          const lineTotal = discountedPrice + taxAmount;

          const isLowStock = item.type === 'PRODUCT' &&
            item.stockQuantity !== undefined &&
            item.stockQuantity <= (item.quantity + 5);
          const isOutOfStock = item.type === 'PRODUCT' && item.stockQuantity === 0;
          const isPackageSession = item.type === 'PACKAGE_SESSION';

          return (
            <Card
              key={item.id}
              className={clsx(
                'transition-all duration-200',
                isOutOfStock && 'opacity-50 ring-1 ring-red-300',
                isExpanded(item.id) && 'shadow-md'
              )}
            >
              <CardContent className="p-3 pt-2 pb-2">
                {/* Main row */}
                <div className="flex items-start gap-3">
                  {/* Item info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-neutral-900 truncate">{item.name}</h4>

                      {item.type === 'SERVICE' && item.durationMin && (
                        <Badge variant="neutral" className="bg-blue-100 text-blue-800 text-xs">
                          {item.durationMin} min
                        </Badge>
                      )}

                      {item.type === 'PRODUCT' && (
                        <Badge variant="neutral" className="bg-purple-100 text-purple-800 text-xs">
                          Retail
                        </Badge>
                      )}

                      {isPackageSession && (
                        <Badge variant="info" className="text-xs">
                          Package Session
                        </Badge>
                      )}

                      {item.type === 'ADD_ON' && (
                        <Badge variant="warning" className="text-xs">
                          Add-on
                        </Badge>
                      )}

                      {isOutOfStock && (
                        <Badge variant="danger" className="text-xs">
                          Out of Stock
                        </Badge>
                      )}

                      {isLowStock && !isOutOfStock && item.stockQuantity !== undefined && (
                        <Badge variant="warning" className="text-xs">
                          Low Stock ({item.stockQuantity})
                        </Badge>
                      )}
                    </div>

                    {item.variant && (
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Variant: {item.variant.name}
                      </p>
                    )}

                    {item.selectedProductVariantId && item.productVariants && (
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Variant: {item.productVariants.find(v => v.id === item.selectedProductVariantId)?.name}
                      </p>
                    )}

                    <p className="text-sm text-neutral-500 mt-1">
                      {formatPrice(item.unitPrice)} each × {item.quantity}
                    </p>
                  </div>

                  {/* Price & controls */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Quantity controls */}
                    <div className="flex items-center gap-1 bg-neutral-100 rounded-lg">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1 || isProcessing}
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-10 text-center text-sm font-medium">{item.quantity}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => {
                          const maxQty = item.type === 'PRODUCT' && item.stockQuantity !== undefined
                            ? item.stockQuantity
                            : item.type === 'PACKAGE_SESSION' && item.sessionsRemaining !== undefined
                              ? item.sessionsRemaining
                              : 99;
                          updateQuantity(item.id, Math.min(item.quantity + 1, maxQty));
                        }}
                        disabled={isProcessing ||
                          (item.type === 'PRODUCT' && item.stockQuantity !== undefined && item.quantity >= item.stockQuantity) ||
                          (item.type === 'PACKAGE_SESSION' && item.sessionsRemaining !== undefined && item.quantity >= item.sessionsRemaining)
                        }
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Line total */}
                    <div className="text-right min-w-[80px]">
                      <p className="font-semibold text-neutral-900">{formatPrice(lineTotal)}</p>
                      <p className="text-xs text-neutral-500">Subtotal: {formatPrice(basePrice)}</p>
                    </div>

                    {/* Delete */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-red-500 hover:bg-red-50"
                      onClick={() => removeItem(item.id)}
                      disabled={isProcessing}
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Expanded details */}
                {isExpanded(item.id) && (
                  <div className="mt-3 pt-3 border-t border-neutral-200 space-y-3 animate-slide-down">
                    {/* Variant selector for services */}
                    {(item.type === 'SERVICE' && item.variants && item.variants.length > 1) && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Variant</label>
                        <div className="flex flex-wrap gap-2">
                          {item.variants.map((variant: any) => (
                            <Button
                              key={variant.id}
                              variant={item.variantId === variant.id ? 'primary' : 'secondary'}
                              size="sm"
                              className="min-w-[140px] justify-start text-left"
                              onClick={() => updateVariant(item.id, variant.id)}
                            >
                              {variant.name}
                              <span className="ml-2 text-xs text-neutral-500">
                                {variant.durationMin}min • {formatPrice(variant.price)}
                              </span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Variant selector for products */}
                    {(item.type === 'PRODUCT' && item.productVariants && item.productVariants.length > 1) && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 mb-1">Variant</label>
                        <div className="flex flex-wrap gap-2">
                          {item.productVariants.map((variant: any) => (
                            <Button
                              key={variant.id}
                              variant={item.selectedProductVariantId === variant.id ? 'primary' : 'secondary'}
                              size="sm"
                              className="min-w-[140px] justify-start text-left"
                              disabled={variant.stockQuantity === 0}
                              onClick={() => updateVariant(item.id, variant.id)}
                            >
                              {variant.name}
                              <span className="ml-2 text-xs text-neutral-500">
                                {formatPrice(variant.price)}
                                {variant.stockQuantity !== undefined && ` • Stock: ${variant.stockQuantity}`}
                              </span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Discount */}
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Discount</label>
                      {editingDiscount === item.id ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={discountTypeDraft}
                            onChange={(e) => {
                              const nextType = e.target.value as 'fixed' | 'percent';
                              const lineSubtotal = item.unitPrice * item.quantity;
                              const draftValue = Number.parseFloat(discountValueDraft);
                              const currentDiscount = Number.isFinite(draftValue)
                                ? discountTypeDraft === 'fixed'
                                  ? Math.min(Math.round(draftValue * 100), lineSubtotal)
                                  : Math.round(lineSubtotal * draftValue / 100)
                                : 0;
                              setDiscountTypeDraft(nextType);
                              setDiscountValueDraft(nextType === 'fixed'
                                ? (currentDiscount / 100).toFixed(2)
                                : lineSubtotal > 0
                                  ? String(Math.round(currentDiscount / lineSubtotal * 100))
                                  : '0');
                            }}
                            className="px-2 py-1 border border-neutral-300 rounded text-sm focus:ring-2 focus:ring-primary-500"
                          >
                            <option value="fixed">₱ Fixed</option>
                            <option value="percent">% Percent</option>
                          </select>
                          <Input
                            type="number"
                            min="0"
                            max={discountTypeDraft === 'percent' ? '100' : undefined}
                            step={discountTypeDraft === 'fixed' ? '0.01' : '1'}
                            placeholder={discountTypeDraft === 'fixed' ? 'Amount' : 'Percent'}
                            value={discountValueDraft}
                            onChange={(e) => setDiscountValueDraft(e.target.value)}
                            className="w-24 text-sm"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveDiscount(item.id);
                              if (e.key === 'Escape') setEditingDiscount(null);
                            }}
                            autoFocus
                          />
                          <Button variant="secondary" size="sm" onClick={() => saveDiscount(item.id)}>
                            Apply
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Cancel discount edit"
                            onClick={() => setEditingDiscount(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="justify-start gap-1"
                          onClick={() => startEditingDiscount(item.id, item.discountType, item.discountValue)}
                        >
                          {item.discountValue > 0 ? (
                            <>
                              {item.discountType === 'fixed' ? <TagIcon className="h-3 w-3" /> : <Percent className="h-3 w-3" />}
                              <span className="text-sm">
                                {item.discountType === 'fixed'
                                  ? formatPrice(item.discountValue)
                                  : `${item.discountValue}%`}
                              </span>
                            </>
                          ) : (
                            <span className="text-neutral-400">Add discount</span>
                          )}
                          <span className="text-xs text-neutral-400">({formatPrice(discount)})</span>
                        </Button>
                      )}
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">Notes</label>
                      {editingNotes === item.id ? (
                        <Input
                          value={item.notes || ''}
                          onChange={(e) => updateNotes(item.id, e.target.value)}
                          onBlur={() => setEditingNotes(null)}
                          onKeyDown={(e) => e.key === 'Enter' && setEditingNotes(null)}
                          placeholder="Add notes..."
                          className="text-sm"
                          autoFocus
                        />
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start gap-1 h-auto p-2"
                          onClick={() => setEditingNotes(item.id)}
                        >
                          {item.notes ? (
                            <>
                              <p className="text-sm text-neutral-900 text-left w-full">{item.notes}</p>
                            </>
                          ) : (
                            <span className="text-neutral-400">Add notes</span>
                          )}
                        </Button>
                      )}
                    </div>

                    {/* Tax info */}
                    <div className="flex justify-between text-xs text-neutral-500">
                      <span>Tax ({Math.round(item.taxRate * 100)}%)</span>
                      <span>{formatPrice(taxAmount)}</span>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-center"
                      onClick={() => toggleExpand(item.id)}
                    >
                      <X className="h-4 w-4" />
                      Collapse
                    </Button>
                  </div>
                )}

                {/* Expand button */}
                {!isExpanded(item.id) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-center text-neutral-500 hover:text-neutral-700 mt-2"
                    onClick={() => toggleExpand(item.id)}
                  >
                    Show details
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Totals & Checkout */}
      <div className="p-4 border-t border-neutral-200 bg-white">
        <Card className="mb-4">
          <CardContent className="space-y-3 pt-0">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Subtotal</span>
              <span className="font-medium">{formatPrice(totals.subtotal)}</span>
            </div>

            {totals.discountTotal > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span className="font-medium">- {formatPrice(totals.discountTotal)}</span>
              </div>
            )}

            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Tax</span>
              <span className="font-medium">{formatPrice(totals.taxTotal)}</span>
            </div>

            {/* Tip */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-sm text-neutral-600 w-24">Tip</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  value={tipDraft}
                  onChange={(e) => setTipDraft(e.target.value)}
                  onBlur={commitTip}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  className="w-32 text-right"
                  aria-label="Tip amount in pesos"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {[5, 10, 15].map((percent) => (
                  <Button
                    key={percent}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setTipPercent(percent)}
                    aria-label={`Set ${percent}% tip`}
                  >
                    {percent}%
                  </Button>
                ))}
                {tipAmount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setTipAmount(0)}
                    aria-label="Remove tip"
                  >
                    No tip
                  </Button>
                )}
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-2 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{formatPrice(totals.total + tipAmount)}</span>
            </div>

            {totals.itemCount > 0 && (
              <div className="text-xs text-neutral-500 text-center">
                {totals.itemCount} item{totals.itemCount !== 1 ? 's' : ''} • {items.reduce((sum, i) => sum + i.quantity, 0)} units
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Notes */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-neutral-700 mb-1">Order Notes</label>
          <textarea
            value={notes || ''}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Optional notes for this order..."
            className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Checkout Button */}
        <Button
          className="w-full py-4 text-lg"
          onClick={onCheckout}
          disabled={isProcessing || items.length === 0}
          loading={isProcessing}
        >
          Checkout - {formatPrice(totals.total + tipAmount)}
        </Button>

        {items.length > 0 && (
          <Button
            variant="ghost"
            className="w-full mt-2 text-sm text-neutral-500 hover:text-red-600"
            onClick={() => {
              if (window.confirm('Clear all items from cart?')) {
                clearCart();
              }
            }}
          >
            Clear Cart
          </Button>
        )}
      </div>
    </div>
  );
}
