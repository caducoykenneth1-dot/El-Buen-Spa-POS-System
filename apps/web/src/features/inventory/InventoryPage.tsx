import { Package, Plus, AlertTriangle, TrendingDown } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const mockProducts = [
  { id: '1', sku: 'OIL-LAV-100', name: 'Lavender Massage Oil 100ml', category: 'Consumable', stock: 25, minStock: 10, price: 45000, cost: 20000, status: 'OK' },
  { id: '2', sku: 'GEL-ALOE-200', name: 'Aloe Vera Gel 200ml', category: 'Retail', stock: 5, minStock: 10, price: 35000, cost: 15000, status: 'LOW' },
  { id: '3', sku: 'CREAM-SHEA-50', name: 'Shea Butter Cream 50g', category: 'Retail', stock: 30, minStock: 5, price: 28000, cost: 12000, status: 'OK' },
  { id: '4', sku: 'TOWEL-MIC-SET', name: 'Microfiber Towel Set (3pcs)', category: 'Supplies', stock: 2, minStock: 10, price: 65000, cost: 30000, status: 'LOW' },
  { id: '5', sku: 'OIL-COC-500', name: 'Coconut Oil 500ml', category: 'Consumable', stock: 0, minStock: 5, price: 55000, cost: 25000, status: 'OUT' },
];

export function InventoryPage() {
  const lowStockCount = mockProducts.filter(p => p.status === 'LOW' || p.status === 'OUT').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Package className="h-6 w-6" />
            Inventory
          </h1>
          <p className="text-neutral-500">Manage products, stock levels, and supplies</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">Stock Adjustment</Button>
          <Button>Add Product</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Package className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Products</p>
              <p className="text-2xl font-bold text-neutral-900">{mockProducts.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-yellow-100 rounded-xl">
              <AlertTriangle className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Low Stock</p>
              <p className="text-2xl font-bold text-neutral-900">{lowStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-xl">
              <TrendingDown className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Out of Stock</p>
              <p className="text-2xl font-bold text-neutral-900">
                {mockProducts.filter(p => p.status === 'OUT').length}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Value</p>
              <p className="text-2xl font-bold text-neutral-900">
                ₱{mockProducts.reduce((sum, p) => sum + p.stock * p.cost, 0).toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Products</CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary">Export</Button>
            <Button variant="secondary">Receive Stock</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Product</th>
                  <th className="pb-3 font-medium">SKU</th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium">Stock</th>
                  <th className="pb-3 font-medium">Min Level</th>
                  <th className="pb-3 fontmedium">Cost</th>
                  <th className="pb-3 font-medium">Price</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {mockProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-neutral-50">
                    <td className="py-4">
                      <p className="font-medium text-neutral-900">{product.name}</p>
                    </td>
                    <td className="py-4 text-sm text-neutral-500 font-mono">{product.sku}</td>
                    <td className="py-4">
                      <Badge variant="neutral">{product.category}</Badge>
                    </td>
                    <td className="py-4 font-medium">{product.stock}</td>
                    <td className="py-4 text-sm text-neutral-500">{product.minStock}</td>
                    <td className="py-4 text-sm text-neutral-600">₱{(product.cost / 100).toLocaleString()}</td>
                    <td className="py-4 text-sm font-medium">₱{(product.price / 100).toLocaleString()}</td>
                    <td className="py-4">
                      <Badge
                        variant={
                          product.status === 'OK' ? 'success' :
                          product.status === 'LOW' ? 'warning' :
                          'danger'
                        }
                      >
                        {product.status}
                      </Badge>
                    </td>
                    <td className="py-4">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm">Adjust</Button>
                        <Button variant="ghost" size="sm">Receive</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { DollarSign } from 'lucide-react';