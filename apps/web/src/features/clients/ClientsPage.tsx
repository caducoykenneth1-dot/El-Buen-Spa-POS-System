import { Users, Search, Plus } from 'lucide-react';
import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

const mockClients = [
  { id: '1', code: 'CLI-0001', name: 'Maria Santos', email: 'maria@email.com', phone: '+63 912 345 6789', visits: 12, lastVisit: '2024-01-15', packages: 2 },
  { id: '2', code: 'CLI-0002', name: 'Jennifer Cruz', email: 'jennifer@email.com', phone: '+63 917 876 5432', visits: 8, lastVisit: '2024-01-10', packages: 1 },
  { id: '3', code: 'CLI-0003', name: 'Ana Reyes', email: 'ana@email.com', phone: '+63 923 456 7890', visits: 5, lastVisit: '2024-01-08', packages: 0 },
];

export function ClientsPage() {
  const [search, setSearch] = useState('');

  const filteredClients = mockClients.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Users className="h-6 w-6" />
            Clients
          </h1>
          <p className="text-neutral-500">Manage client records and packages</p>
        </div>
        <Button>Add Client</Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>All Clients</CardTitle>
          <div className="flex gap-2">
            <Input
              placeholder="Search clients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Client</th>
                  <th className="pb-3 font-medium hidden md:table-cell">Contact</th>
                  <th className="pb-3 font-medium hidden lg:table-cell">Visits</th>
                  <th className="pb-3 font-medium hidden lg:table-cell">Last Visit</th>
                  <th className="pb-3 font-medium">Packages</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-neutral-50">
                    <td className="py-4">
                      <div>
                        <p className="font-medium text-neutral-900">{client.name}</p>
                        <p className="text-sm text-neutral-500">{client.code}</p>
                      </div>
                    </td>
                    <td className="py-4 hidden md:table-cell">
                      <p className="text-sm text-neutral-600">{client.email}</p>
                      <p className="text-sm text-neutral-500">{client.phone}</p>
                    </td>
                    <td className="py-4 hidden lg:table-cell text-sm text-neutral-600">{client.visits}</td>
                    <td className="py-4 hidden lg:table-cell text-sm text-neutral-500">{client.lastVisit}</td>
                    <td className="py-4">
                      <Badge variant={client.packages > 0 ? 'success' : 'neutral'}>
                        {client.packages} active
                      </Badge>
                    </td>
                    <td className="py-4">
                      <Button variant="ghost" size="sm">View</Button>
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