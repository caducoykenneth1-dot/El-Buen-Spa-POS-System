import { BarChart, Download, Calendar, DollarSign, Users, TrendingUp, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { format, subDays } from 'date-fns';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockSalesData = [
  { date: '2024-01-15', sales: 125000, orders: 18, cash: 85000, card: 40000 },
  { date: '2024-01-14', sales: 98000, orders: 14, cash: 60000, card: 38000 },
  { date: '2024-01-13', sales: 156000, orders: 22, cash: 95000, card: 61000 },
  { date: '2024-01-12', sales: 87000, orders: 11, cash: 50000, card: 37000 },
  { date: '2024-01-11', sales: 134000, orders: 19, cash: 78000, card: 56000 },
  { date: '2024-01-10', sales: 112000, orders: 16, cash: 65000, card: 47000 },
  { date: '2024-01-09', sales: 95000, orders: 13, cash: 55000, card: 40000 },
];

const mockTopServices = [
  { name: 'Swedish Massage 60min', revenue: 450000, count: 52 },
  { name: 'Deep Tissue Massage 90min', revenue: 380000, count: 28 },
  { name: 'Basic Facial', revenue: 280000, count: 45 },
  { name: 'Hot Stone Massage 60min', revenue: 220000, count: 20 },
  { name: 'Aromatherapy Massage 60min', revenue: 180000, count: 18 },
];

export function ReportsPage() {
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd'),
  });

  const totalSales = mockSalesData.reduce((sum, d) => sum + d.sales, 0);
  const totalOrders = mockSalesData.reduce((sum, d) => sum + d.orders, 0);
  const avgOrder = totalOrders > 0 ? totalSales / totalOrders : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <BarChart className="h-6 w-6" />
            Reports & Analytics
          </h1>
          <p className="text-neutral-500">Business insights and performance metrics</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">
            <Download className="h-4 w-4 mr-1" />
            Export
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Sales</p>
              <p className="text-2xl font-bold text-neutral-900">₱{(totalSales / 100).toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <ShoppingCart className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Orders</p>
              <p className="text-2xl font-bold text-neutral-900">{totalOrders}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <TrendingUp className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Avg Order Value</p>
              <p className="text-2xl font-bold text-neutral-900">₱{(avgOrder / 100).toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-orange-100 rounded-xl">
              <Users className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Unique Clients</p>
              <p className="text-2xl font-bold text-neutral-900">156</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Sales Overview</CardTitle>
            <div className="flex gap-2">
              <Input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                className="w-40"
              />
              <span className="text-neutral-400">to</span>
              <Input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                className="w-40"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {mockSalesData.map((day) => (
                <div key={day.date} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-neutral-600 w-24">{format(new Date(day.date), 'MMM d')}</span>
                    <div className="h-8 bg-green-100 rounded" style={{ width: `${(day.sales / 156000) * 100}%` }} />
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-neutral-900">₱{(day.sales / 100).toLocaleString()}</p>
                    <p className="text-xs text-neutral-500">{day.orders} orders</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Methods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Cash</span>
                  <span className="font-medium">₱{(mockSalesData.reduce((s, d) => s + d.cash, 0) / 100).toLocaleString()}</span>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div className="h-full bg-green-600 rounded-full" style={{ width: '58%' }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-neutral-600">Card / Digital</span>
                  <span className="font-medium">₱{(mockSalesData.reduce((s, d) => s + d.card, 0) / 100).toLocaleString()}</span>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: '42%' }} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top Services by Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Rank</th>
                  <th className="pb-3 font-medium">Service</th>
                  <th className="pb-3 font-medium">Revenue</th>
                  <th className="pb-3 font-medium">Orders</th>
                  <th className="pb-3 font-medium">Avg Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {mockTopServices.map((service, index) => (
                  <tr key={service.name}>
                    <td className="py-3">
                      <Badge variant={index < 3 ? 'warning' : 'neutral'}>{index + 1}</Badge>
                    </td>
                    <td className="py-3 font-medium text-neutral-900">{service.name}</td>
                    <td className="py-3 font-medium text-green-600">₱{(service.revenue / 100).toLocaleString()}</td>
                    <td className="py-3 text-neutral-600">{service.count}</td>
                    <td className="py-3 text-neutral-600">₱{(service.revenue / service.count / 100).toLocaleString()}</td>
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
