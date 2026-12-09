import { BarChart, Download, DollarSign, Users, TrendingUp, ShoppingCart, ArrowUpRight, Calendar } from 'lucide-react';
import { useState } from 'react';
import { format, subDays } from 'date-fns';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { useDashboardReport, useSalesReport } from '../pos/hooks/usePOS';

export function ReportsPage() {
  const [dateRange, setDateRange] = useState({
    from: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd'),
  });
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Fetch today's dashboard report
  const { data: dashboardData, isLoading: dashboardLoading, refetch: refetchDashboard } = useDashboardReport(selectedDate);
  // Fetch sales report for the selected date range
  const { data: salesData, isLoading: salesLoading } = useSalesReport(dateRange.from, dateRange.to);

  const handleDateChange = () => {
    setSelectedDate(dateRange.to);
    refetchDashboard();
  };

  const totalSales = salesData?.totalSales || 0;
  const cashPayments = salesData?.byPaymentMethod.find(p => p.method === 'CASH')?.amount || 0;
  const cardPayments = salesData?.byPaymentMethod.filter(p => ['CARD', 'GCASH', 'PAYMAYA'].includes(p.method)).reduce((sum, p) => sum + p.amount, 0) || 0;
  const totalPayments = cashPayments + cardPayments;
  const cashPercent = totalPayments > 0 ? (cashPayments / totalPayments) * 100 : 0;
  const cardPercent = totalPayments > 0 ? (cardPayments / totalPayments) * 100 : 0;

  // Generate daily breakdown from sales report (if we had daily data)
  // For now, we'll show a summary based on the sales report data

  if (dashboardLoading) {
    return (
      <div className="space-y-6">
        <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
              <BarChart className="h-6 w-6" />
              Reports & Analytics
            </h1>
            <p className="text-neutral-500">Business insights and performance metrics</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="flex items-center gap-4">
                <div className="p-3 bg-neutral-100 rounded-xl animate-pulse">
                  <div className="h-6 w-6 bg-neutral-200 rounded" />
                </div>
                <div className="space-y-1">
                  <div className="h-4 w-24 bg-neutral-200 rounded animate-pulse" />
                  <div className="h-6 w-32 bg-neutral-200 rounded animate-pulse" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="responsive-page-header flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <BarChart className="h-6 w-6" />
            Reports & Analytics
          </h1>
          <p className="text-neutral-500">Business insights and performance metrics</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" disabled={salesLoading}>
            <Download className="h-4 w-4 mr-1" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Dashboard Stats Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Sales</p>
              <p className="text-2xl font-bold text-neutral-900">
                ₱{(dashboardData?.totalSales || 0).toLocaleString()}
              </p>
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
              <p className="text-2xl font-bold text-neutral-900">{dashboardData?.orders || 0}</p>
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
              <p className="text-2xl font-bold text-neutral-900">
                ₱{dashboardData?.orders ? Math.round((dashboardData.totalSales || 0) / dashboardData.orders) : 0}
              </p>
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
              <p className="text-2xl font-bold text-neutral-900">{dashboardData?.clientCount || 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Date Range Selector + Daily Dashboard Stats */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Daily Dashboard ({selectedDate})</CardTitle>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-neutral-400" />
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-40"
                onBlur={handleDateChange}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="p-3 bg-neutral-50 rounded-lg">
                <p className="text-xs text-neutral-500">Appointments</p>
                <p className="text-xl font-bold text-neutral-900">{dashboardData?.appointments || 0}</p>
              </div>
              <div className="p-3 bg-neutral-50 rounded-lg">
                <p className="text-xs text-neutral-500">Completed</p>
                <p className="text-xl font-bold text-green-600">{dashboardData?.completedAppointments || 0}</p>
              </div>
              <div className="p-3 bg-neutral-50 rounded-lg">
                <p className="text-xs text-neutral-500">No Shows</p>
                <p className="text-xl font-bold text-red-600">{dashboardData?.noShows || 0}</p>
              </div>
              <div className="p-3 bg-neutral-50 rounded-lg">
                <p className="text-xs text-neutral-500">Staff on Duty</p>
                <p className="text-xl font-bold text-neutral-900">{dashboardData?.staffCount || 0}</p>
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">Paid Sales</span>
                <span className="font-medium text-green-600">₱{(dashboardData?.paidSales || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-600">Outstanding</span>
                <span className="font-medium text-amber-600">₱{(dashboardData?.outstanding || 0).toLocaleString()}</span>
              </div>
              {dashboardData?.cashSession && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-600">Cash Variance</span>
                  <span className={`font-medium ${(dashboardData.cashSession.variance || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ₱{(dashboardData.cashSession.variance || 0).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Payment Methods (Period)</CardTitle>
            <div className="grid grid-cols-1 gap-2 sm:flex">
              <Input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                className="w-full sm:w-40"
              />
              <span className="text-neutral-400">to</span>
              <Input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                className="w-full sm:w-40"
              />
            </div>
          </CardHeader>
          <CardContent>
            {salesLoading ? (
              <div className="space-y-4">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="animate-pulse space-y-1">
                    <div className="h-4 w-24 bg-neutral-200 rounded" />
                    <div className="h-2 bg-neutral-200 rounded-full" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="flex items-center gap-1 text-neutral-600">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      Cash
                    </span>
                    <span className="font-medium">₱{cashPayments.toLocaleString()}</span>
                  </div>
                  <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                    <div className="h-full bg-green-600 rounded-full transition-all" style={{ width: `${cashPercent}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="flex items-center gap-1 text-neutral-600">
                      <ArrowUpRight className="h-4 w-4 text-blue-600" />
                      Card / Digital
                    </span>
                    <span className="font-medium">₱{cardPayments.toLocaleString()}</span>
                  </div>
                  <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${cardPercent}%` }} />
                  </div>
                </div>
                {salesData?.byPaymentMethod.filter(p => !['CASH', 'CARD', 'GCASH', 'PAYMAYA'].includes(p.method)).map((method) => (
                  <div key={method.method}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-neutral-600">{method.method}</span>
                      <span className="font-medium">₱{method.amount.toLocaleString()}</span>
                    </div>
                    <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-600 rounded-full" style={{ width: totalPayments > 0 ? `${(method.amount / totalPayments) * 100}%` : '0%' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sales Report - Top Services & Products */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Services by Revenue</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0 overflow-hidden">
            {salesLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse flex items-center justify-between py-2 border-b border-neutral-100">
                    <div className="h-4 w-40 bg-neutral-200 rounded" />
                    <div className="h-4 w-24 bg-neutral-200 rounded" />
                  </div>
                ))}
              </div>
            ) : salesData?.byService.length ? (
              <div className="max-w-full overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                      <th className="pb-3 font-medium">Rank</th>
                      <th className="pb-3 font-medium">Service</th>
                      <th className="pb-3 font-medium">Revenue</th>
                      <th className="pb-3 font-medium">% of Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {salesData.byService.slice(0, 10).map((service, index) => (
                      <tr key={service.name}>
                        <td className="py-3">
                          <Badge variant={index < 3 ? 'warning' : 'neutral'}>{index + 1}</Badge>
                        </td>
                        <td className="py-3 font-medium text-neutral-900">{service.name}</td>
                        <td className="py-3 font-medium text-green-600">₱{service.amount.toLocaleString()}</td>
                        <td className="py-3 text-neutral-600">
                          {totalSales > 0 ? `${((service.amount / totalSales) * 100).toFixed(1)}%` : '0%'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <BarChart className="mx-auto h-12 w-12 text-neutral-300 mb-2" />
                <p>No service sales data for this period</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Products by Revenue</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0 overflow-hidden">
            {salesLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse flex items-center justify-between py-2 border-b border-neutral-100">
                    <div className="h-4 w-40 bg-neutral-200 rounded" />
                    <div className="h-4 w-24 bg-neutral-200 rounded" />
                  </div>
                ))}
              </div>
            ) : salesData?.byProduct.length ? (
              <div className="max-w-full overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                      <th className="pb-3 font-medium">Rank</th>
                      <th className="pb-3 font-medium">Product</th>
                      <th className="pb-3 font-medium">Revenue</th>
                      <th className="pb-3 font-medium">% of Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {salesData.byProduct.slice(0, 10).map((product, index) => (
                      <tr key={product.name}>
                        <td className="py-3">
                          <Badge variant={index < 3 ? 'warning' : 'neutral'}>{index + 1}</Badge>
                        </td>
                        <td className="py-3 font-medium text-neutral-900">{product.name}</td>
                        <td className="py-3 font-medium text-green-600">₱{product.amount.toLocaleString()}</td>
                        <td className="py-3 text-neutral-600">
                          {totalSales > 0 ? `${((product.amount / totalSales) * 100).toFixed(1)}%` : '0%'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-neutral-500">
                <ShoppingCart className="mx-auto h-12 w-12 text-neutral-300 mb-2" />
                <p>No product sales data for this period</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Financial Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-neutral-500">Gross Sales</p>
              <p className="text-2xl font-bold text-green-600">₱{totalSales.toLocaleString()}</p>
            </div>
            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-neutral-500">Tax Collected</p>
              <p className="text-2xl font-bold text-blue-600">₱{(salesData?.totalTax || 0).toLocaleString()}</p>
            </div>
            <div className="p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-neutral-500">Net Sales (excl. tax)</p>
              <p className="text-2xl font-bold text-purple-600">₱{(totalSales - (salesData?.totalTax || 0)).toLocaleString()}</p>
            </div>
            <div className="p-4 bg-orange-50 rounded-lg">
              <p className="text-sm text-neutral-500">Outstanding</p>
              <p className="text-2xl font-bold text-amber-600">₱{(dashboardData?.outstanding || 0).toLocaleString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}