import { useState, useMemo } from 'react';
import { Search, Filter, ChevronDown, ChevronUp, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { SkeletonRows } from '../../../components/ui/Skeleton';
import type { Client, ClientQueryParams, PackageStatus } from '../types';
import { useClients } from '../hooks/useClients';
import { clsx } from 'clsx';

interface ClientListProps {
  onClientClick: (client: Client) => void;
  onAddClient: () => void;
}

const PACKAGE_STATUS_OPTIONS: { value: PackageStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All Status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'USED_UP', label: 'Used Up' },
  { value: 'FROZEN', label: 'Frozen' },
];

export function ClientList({ onClientClick, onAddClient }: ClientListProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [packageStatus, setPackageStatus] = useState<PackageStatus | 'ALL'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sortField, setSortField] = useState<keyof Client>('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const params: ClientQueryParams = useMemo(
    () => ({
      search: search || undefined,
      page,
      limit,
      packageStatus: packageStatus !== 'ALL' ? packageStatus : undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    }),
    [search, page, limit, packageStatus, dateFrom, dateTo]
  );

  const { data, isLoading, isFetching, error, refetch } = useClients(params);

  const clients = data?.data || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const handleSort = (field: keyof Client) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal === undefined || bVal === undefined) return 0;
      const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [clients, sortField, sortDirection]);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setPackageStatus('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasActiveFilters = search || packageStatus !== 'ALL' || dateFrom || dateTo;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-5 py-6">
          <div className="flex gap-3">
            <div className="h-10 flex-1 animate-pulse rounded-md bg-neutral-200/80" />
            <div className="h-10 w-24 animate-pulse rounded-md bg-neutral-200/80" />
          </div>
          <SkeletonRows rows={6} />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 flex items-center justify-center gap-3 text-neutral-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load clients. Please try again.</span>
          <Button variant="ghost" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with search and add button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Clients</h2>
          <p className="text-sm text-neutral-500">
            {total} client{total !== 1 ? 's' : ''} total
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              placeholder="Search by name, phone, email, code..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button onClick={onAddClient} className="w-full sm:w-auto">
            Add Client
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-0">
          <div className="flex items-center justify-between py-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className={clsx(hasActiveFilters && 'text-primary-600')}
            >
              <Filter className="h-4 w-4 mr-1" />
              Filters {hasActiveFilters && <span className="ml-1 font-medium">({[search && 1, packageStatus !== 'ALL' && 1, dateFrom && 1, dateTo && 1].filter(Boolean).length})</span>}
              <span className="ml-1">
                {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </span>
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear all
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="grid gap-4 md:grid-cols-4 pb-4 border-t border-neutral-200">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Package Status</label>
                <select
                  value={packageStatus}
                  onChange={(e) => setPackageStatus(e.target.value as PackageStatus | 'ALL')}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                >
                  {PACKAGE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Created From</label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Created To</label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="text-sm"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Client Table */}
      <Card>
        <CardContent className="min-w-0 overflow-hidden p-0">
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200 bg-neutral-50">
                  <th className="px-6 py-3 font-medium cursor-pointer hover:bg-neutral-100" onClick={() => handleSort('code')}>
                    Code {sortField === 'code' && (sortDirection === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                  </th>
                  <th className="px-6 py-3 font-medium cursor-pointer hover:bg-neutral-100" onClick={() => handleSort('firstName')}>
                    Name {sortField === 'firstName' && (sortDirection === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                  </th>
                  <th className="px-6 py-3 font-medium hidden md:table-cell cursor-pointer hover:bg-neutral-100" onClick={() => handleSort('phone')}>
                    Phone {sortField === 'phone' && (sortDirection === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                  </th>
                  <th className="px-6 py-3 font-medium hidden lg:table-cell cursor-pointer hover:bg-neutral-100" onClick={() => handleSort('email')}>
                    Email {sortField === 'email' && (sortDirection === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                  </th>
                  <th className="px-6 py-3 font-medium hidden lg:table-cell">
                    Visits
                  </th>
                  <th className="px-6 py-3 font-medium hidden lg:table-cell cursor-pointer hover:bg-neutral-100" onClick={() => handleSort('createdAt')}>
                    Last Visit {sortField === 'createdAt' && (sortDirection === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                  </th>
                  <th className="px-6 py-3 font-medium">
                    Packages
                  </th>
                  <th className="px-6 py-3 font-medium">
                    Status
                  </th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {sortedClients.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-neutral-500">
                      {isFetching ? (
                        <div className="space-y-3 px-6" role="status" aria-label="Loading clients">
                          {[0, 1, 2].map(i => <Skeleton key={i} className="h-8 w-full" />)}
                        </div>
                      ) : (
                        'No clients found'
                      )}
                    </td>
                  </tr>
                ) : (
                  sortedClients.map((client) => (
                    <tr
                      key={client.id}
                      className="hover:bg-neutral-50 cursor-pointer transition-colors"
                      onClick={() => onClientClick(client)}
                    >
                      <td className="px-6 py-4 font-mono text-sm text-neutral-600">{client.code}</td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-neutral-900">
                            {client.firstName} {client.lastName}
                          </p>
                          {client.marketingOptIn && (
                            <span className="inline-flex items-center gap-1 text-xs text-green-600 mt-0.5">
                              <CheckCircle className="h-3 w-3" />
                              Marketing opt-in
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell text-sm text-neutral-600">{client.phone || '—'}</td>
                      <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-600">{client.email || '—'}</td>
                      <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-600">
                        {client._count?.appointments || 0}
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-500">
                        {client.updatedAt ? new Date(client.updatedAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-6 py-4">
                        {client.packages && client.packages.length > 0 ? (
                          <Badge variant="success">
                            {client.packages.length} active
                          </Badge>
                        ) : (
                          <Badge variant="neutral">No packages</Badge>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={clsx(
                              'h-2 w-2 rounded-full',
                              client.marketingOptIn ? 'bg-green-500' : 'bg-neutral-300'
                            )}
                          />
                          <span className="text-sm text-neutral-600 capitalize">
                            {client.marketingOptIn ? 'Opted in' : 'Opted out'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onClientClick(client); }}>
                          View
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-neutral-200 flex items-center justify-between">
              <p className="text-sm text-neutral-500">
                Page {page} of {totalPages} ({total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
