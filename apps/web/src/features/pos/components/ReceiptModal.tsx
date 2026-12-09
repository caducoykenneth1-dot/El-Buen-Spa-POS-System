import { useState, useRef } from 'react';
import { Printer, X, Download, Copy } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';

interface ReceiptData {
  order: {
    id: string;
    code: string;
    createdAt: string;
    clientName?: string;
    clientPhone?: string;
    items: Array<{
      id?: string;
      name: string;
      quantity: number;
      unitPrice: number;
      discount: number;
      taxRate: number;
      taxAmount: number;
      lineTotal: number;
      type: string;
      durationMin?: number;
      variantName?: string;
    }>;
    subtotal: number;
    discountTotal: number;
    taxTotal: number;
    total: number;
    tipAmount?: number;
    payments: Array<{
      method: string;
      amount: number;
      reference?: string;
    }>;
    status: string;
  };
  branch: {
    name: string;
    address?: string;
    phone?: string;
  };
  staff: {
    name: string;
    employeeCode: string;
  };
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: ReceiptData | null;
}

export function ReceiptModal({ isOpen, onClose, data }: ReceiptModalProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const formatPrice = (centavos: number) => `₱${(centavos / 100).toLocaleString()}`;
  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      CASH: 'Cash',
      GCASH: 'GCash',
      PAYMAYA: 'PayMaya',
      BANK_TRANSFER: 'Bank Transfer',
      GIFT_CARD: 'Gift Card',
      PACKAGE_SESSION: 'Package Session',
      UNPAID: 'Unpaid',
    };
    return labels[method] || method;
  };

  const handlePrint = () => {
    if (!printRef.current) return;

    setIsPrinting(true);

    // Create a print-specific window
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (!printWindow) {
      setIsPrinting(false);
      return;
    }

    const receiptHtml = printRef.current.outerHTML;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt - ${data?.order.code}</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @media print {
              @page { margin: 0; size: auto; }
              body { margin: 0; padding: 20px; }
              .no-print { display: none !important; }
            }
            .receipt-container { max-width: 320px; margin: 0 auto; font-family: monospace; font-size: 12px; }
            .receipt-container * { box-sizing: border-box; }
          </style>
        </head>
        <body>
          <div class="receipt-container">${receiptHtml}</div>
        </body>
      </html>
    `);

    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        setIsPrinting(false);
        // Close after print (optional - user can close manually)
        // setTimeout(() => printWindow.close(), 1000);
      }, 250);
    };
  };

  const handleCopy = () => {
    if (!data) return;

    const text = generateReceiptText(data);
    navigator.clipboard.writeText(text).then(() => {
      // Could show toast here
      console.log('Receipt copied to clipboard');
    });
  };

  const handleDownload = () => {
    if (!data) return;

    const text = generateReceiptText(data);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${data.order.code}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateReceiptText = (d: ReceiptData) => {
    let text = '';
    text += `${d.branch.name}\n`;
    if (d.branch.address) text += `${d.branch.address}\n`;
    if (d.branch.phone) text += `Tel: ${d.branch.phone}\n`;
    text += '\n';
    text += `RECEIPT\n`;
    text += `Order: ${d.order.code}\n`;
    text += `Date: ${formatDate(d.order.createdAt)}\n`;
    text += `Staff: ${d.staff.name} (${d.staff.employeeCode})\n`;
    if (d.order.clientName) text += `Client: ${d.order.clientName}\n`;
    if (d.order.clientPhone) text += `Phone: ${d.order.clientPhone}\n`;
    text += `\n${'='.repeat(38)}\n\n`;

    d.order.items.forEach((item, i) => {
      text += `${i + 1}. ${item.name}\n`;
      if (item.variantName) text += `   ${item.variantName}\n`;
      if (item.durationMin) text += `   ${item.durationMin} min\n`;
      text += `   ${item.quantity} x ${formatPrice(item.unitPrice)} = ${formatPrice(item.unitPrice * item.quantity)}\n`;
      if (item.discount > 0) text += `   Discount: -${formatPrice(item.discount)}\n`;
      text += `   Tax: ${formatPrice(item.taxAmount)}\n`;
      text += `   Line Total: ${formatPrice(item.lineTotal)}\n\n`;
    });

    text += `${'='.repeat(38)}\n`;
    text += `Subtotal: ${formatPrice(d.order.subtotal)}\n`;
    if (d.order.discountTotal > 0) text += `Discount: -${formatPrice(d.order.discountTotal)}\n`;
    text += `Tax: ${formatPrice(d.order.taxTotal)}\n`;
    if (d.order.tipAmount) text += `Tip: ${formatPrice(d.order.tipAmount)}\n`;
    text += `Total: ${formatPrice(d.order.total + (d.order.tipAmount || 0))}\n\n`;

    text += `PAYMENTS:\n`;
    d.order.payments.forEach(p => {
      text += `${getMethodLabel(p.method)}: ${formatPrice(p.amount)}`;
      if (p.reference) text += ` (${p.reference})`;
      text += '\n';
    });
    text += `\n${'='.repeat(38)}\n`;
    text += `Status: ${d.order.status}\n`;
    text += `Thank you for your visit!\n`;

    return text;
  };

  if (!isOpen || !data) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Receipt" size="xl">
      <div ref={printRef} className="space-y-6">
        {/* Print Header */}
        <div className="flex items-center justify-between no-print p-4 bg-neutral-50 rounded-lg">
          <h3 className="font-semibold text-neutral-900">Receipt Preview</h3>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleCopy}>
              <Copy className="h-4 w-4 mr-1" />
              Copy Text
            </Button>
            <Button variant="secondary" size="sm" onClick={handleDownload}>
              <Download className="h-4 w-4 mr-1" />
              Download
            </Button>
            <Button variant="primary" size="sm" onClick={handlePrint} disabled={isPrinting} loading={isPrinting}>
              <Printer className="h-4 w-4 mr-1" />
              Print
            </Button>
          </div>
        </div>

        {/* Receipt Content */}
        <div className="receipt-container bg-white p-6 border border-neutral-200 rounded-lg shadow-sm">
          {/* Header */}
          <div className="text-center border-b border-neutral-200 pb-4 mb-4">
            <h1 className="text-lg font-bold text-neutral-900 mb-1">{data.branch.name}</h1>
            {data.branch.address && (
              <p className="text-xs text-neutral-500">{data.branch.address}</p>
            )}
            {data.branch.phone && (
              <p className="text-xs text-neutral-500">Tel: {data.branch.phone}</p>
            )}
          </div>

          {/* Order Info */}
          <div className="mb-4 text-xs">
            <div className="flex justify-between">
              <span>Order:</span>
              <span className="font-mono font-bold">{data.order.code}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{formatDate(data.order.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>Staff:</span>
              <span>{data.staff.name}</span>
            </div>
            {data.order.clientName && (
              <div className="flex justify-between">
                <span>Client:</span>
                <span>{data.order.clientName}</span>
              </div>
            )}
            {data.order.clientPhone && (
              <div className="flex justify-between">
                <span>Phone:</span>
                <span>{data.order.clientPhone}</span>
              </div>
            )}
          </div>

          <hr className="border-neutral-200 my-3" />

          {/* Items */}
          <div className="mb-4">
            {data.order.items.map((item, i) => (
              <div key={item.id || i} className="mb-3">
                <div className="flex justify-between">
                  <span className="font-medium">{item.name}</span>
                  <span className="font-mono">{formatPrice(item.lineTotal)}</span>
                </div>
                {item.variantName && (
                  <div className="text-xs text-neutral-500 ml-4">{item.variantName}</div>
                )}
                {item.durationMin && (
                  <div className="text-xs text-neutral-500 ml-4">{item.durationMin} min</div>
                )}
                <div className="text-xs text-neutral-500 ml-4">
                  {item.quantity} x {formatPrice(item.unitPrice)} = {formatPrice(item.unitPrice * item.quantity)}
                </div>
                {item.discount > 0 && (
                  <div className="text-xs text-green-600 ml-4">Discount: -{formatPrice(item.discount)}</div>
                )}
                <div className="text-xs text-neutral-500 ml-4">Tax: {formatPrice(item.taxAmount)}</div>
              </div>
            ))}
          </div>

          <hr className="border-neutral-200 my-3" />

          {/* Totals */}
          <div className="space-y-1 text-xs mb-4">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(data.order.subtotal)}</span>
            </div>
            {data.order.discountTotal > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-{formatPrice(data.order.discountTotal)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Tax</span>
              <span>{formatPrice(data.order.taxTotal)}</span>
            </div>
            {data.order.tipAmount && (
              <div className="flex justify-between">
                <span>Tip</span>
                <span>{formatPrice(data.order.tipAmount)}</span>
              </div>
            )}
            <div className="border-t border-neutral-200 pt-1 flex justify-between text-base font-bold">
              <span>TOTAL</span>
              <span>{formatPrice(data.order.total + (data.order.tipAmount || 0))}</span>
            </div>
          </div>

          <hr className="border-neutral-200 my-3" />

          {/* Payments */}
          <div className="mb-4">
            <div className="font-medium text-xs mb-2">PAYMENTS</div>
            {data.order.payments.map((p, i) => (
              <div key={i} className="flex justify-between text-xs">
                <span>{getMethodLabel(p.method)}</span>
                <span>{formatPrice(p.amount)}</span>
              </div>
            ))}
          </div>

          {/* Status */}
          <div className="text-center text-xs text-neutral-500 border-t border-neutral-200 pt-3">
            <p>Status: <span className="font-medium capitalize">{data.order.status.toLowerCase()}</span></p>
            <p className="mt-2">Thank you for your visit!</p>
          </div>
        </div>

        {/* Close Button */}
        <div className="no-print">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            <X className="h-4 w-4 mr-2" />
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}