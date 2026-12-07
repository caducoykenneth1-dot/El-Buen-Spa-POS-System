import { ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, Search } from 'lucide-react';
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockServices = [
  { id: '1', name: 'Swedish Massage 60min', price: 80000, category: 'Massage' },
  { id: '2', name: 'Deep Tissue Massage 90min', price: 120000, category: 'Massage' },
  { id: '3', name: 'Basic Facial', price: 60000, category: 'Facial' },
  { id: '4', name: 'Hot Stone Massage 60min', price: 100000, category: 'Massage' },
];

const mockProducts = [
  { id: '5', name: 'Lavender Massage Oil 100ml', price: 45000, category: 'Retail' },
  { id: '6', name: 'Aloe Vera Gel 200ml', price: 35000, category: 'Retail' },
];

const allItems = [...mockServices, ...mockProducts];

export function POSPage() {
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Array<{ item: typeof allItems[0]; quantity: number }>>([]);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [cashReceived, setCashReceived] = useState(0);

  const filteredItems = allItems.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase())
  );

  const subtotal = cart.reduce((sum, { item, quantity }) => sum + item.price * quantity, 0);
  const tax = Math.round(subtotal * 0.12);
  const total = subtotal + tax;
  const change = cashReceived - total;

  const addToCart = (item: typeof allItems[0]) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => c.item.id !== itemId));
    } else {
      setCart((prev) =>
        prev.map((c) => (c.item.id === itemId ? { ...c, quantity } : c))
      );
    }
  };

  const handlePayment = () => {
    if (total === 0) return;
    if (paymentMethod === 'cash' && cashReceived < total) return;
    alert(`Payment of ₱${(total / 100).toLocaleString()} processed via ${paymentMethod}`);
    setCart([]);
    setCashReceived(0);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex gap-4 overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between p-4 border-b border-neutral-200">
          <h1 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Point of Sale
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <Input
            placeholder="Search services & products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-4"
          />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <Button
                key={item.id}
                variant="secondary"
                className="h-24 flex-col gap-1 text-left"
                onClick={() => addToCart(item)}
              >
                <span className="font-medium">{item.name}</span>
                <span className="text-sm text-neutral-500">₱{(item.price / 100).toLocaleString()}</span>
                <Badge variant="neutral" className="text-xs">{item.category}</Badge>
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="w-80 flex flex-col border-l border-neutral-200 bg-white">
        <div className="p-4 border-b border-neutral-200">
          <h2 className="font-semibold text-neutral-900">Cart ({cart.length})</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {cart.length === 0 ? (
            <div className="text-center py-12 text-neutral-500">
              <ShoppingCart className="mx-auto h-12 w-12 text-neutral-300 mb-2" />
              <p>Cart is empty</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map(({ item, quantity }) => (
                <div key={item.id} className="flex items-center gap-3 p-2 bg-neutral-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.name}</p>
                    <p className="text-xs text-neutral-500">₱{(item.price / 100).toLocaleString()} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => updateQuantity(item.id, quantity - 1)}>
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-8 text-center text-sm font-medium">{quantity}</span>
                    <Button variant="ghost" size="sm" onClick={() => updateQuantity(item.id, quantity + 1)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => updateQuantity(item.id, 0)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                  <p className="text-right font-medium w-24">₱{((item.price * quantity) / 100).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <Card className="m-4">
          <CardContent className="space-y-3 pt-0">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Subtotal</span>
              <span className="font-medium">₱{(subtotal / 100).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-600">Tax (12%)</span>
              <span className="font-medium">₱{(tax / 100).toLocaleString()}</span>
            </div>
            <div className="border-t border-neutral-200 pt-2 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>₱{(total / 100).toLocaleString()}</span>
            </div>

            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex gap-2">
                <Button
                  variant={paymentMethod === 'cash' ? 'primary' : 'secondary'}
                  className="flex-1"
                  onClick={() => setPaymentMethod('cash')}
                >
                  <Banknote className="h-4 w-4" /> Cash
                </Button>
                <Button
                  variant={paymentMethod === 'card' ? 'primary' : 'secondary'}
                  className="flex-1"
                  onClick={() => setPaymentMethod('card')}
                >
                  <CreditCard className="h-4 w-4" /> Card
                </Button>
              </div>

              {paymentMethod === 'cash' && (
                <Input
                  label="Cash Received"
                  type="number"
                  placeholder="0.00"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(Number(e.target.value) * 100)}
                  className="text-lg"
                />
              )}

              <div className="flex justify-between text-lg font-bold pt-2 border-t border-neutral-200">
                <span>Change</span>
                <span className={change >= 0 ? 'text-green-600' : 'text-red-600'}>
                  ₱{(change / 100).toLocaleString()}
                </span>
              </div>

              <Button
                className="w-full py-3 text-lg"
                onClick={handlePayment}
                disabled={cart.length === 0 || (paymentMethod === 'cash' && cashReceived < total)}
              >
                Pay ₱{(total / 100).toLocaleString()}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}