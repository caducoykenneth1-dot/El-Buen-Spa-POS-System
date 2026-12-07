import { useParams } from 'react-router-dom';
import { ArrowLeft, User, Mail, Phone, Calendar, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export function ClientDetailPage() {
  const { id } = useParams();

  const client = {
    id: '1',
    code: 'CLI-0001',
    name: 'Maria Santos',
    email: 'maria@email.com',
    phone: '+63 912 345 6789',
    birthDate: '1990-05-15',
    gender: 'Female',
    address: '123 Main St, Makati City',
    visits: 12,
    totalSpent: 45000,
    packages: [
      { id: '1', name: 'Massage Package 10 Sessions', sessionsUsed: 3, sessionsTotal: 10, expiresAt: '2024-12-31' },
      { id: '2', name: 'Facial Package 5 Sessions', sessionsUsed: 1, sessionsTotal: 5, expiresAt: '2024-06-30' },
    ],
    appointments: [
      { id: '1', date: '2024-01-15', service: 'Swedish Massage 60min', therapist: 'Anna', status: 'COMPLETED' },
      { id: '2', date: '2024-01-10', service: 'Deep Tissue Massage 90min', therapist: 'Maria', status: 'COMPLETED' },
      { id: '3', date: '2024-01-20', service: 'Basic Facial', therapist: 'Lisa', status: 'BOOKED' },
    ],
  };

  return (
    <div className="space-y-6">
      <Link to="/clients" className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" />
        Back to Clients
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-neutral-500">{client.code}</p>
          <h1 className="text-2xl font-bold text-neutral-900">{client.name}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">Edit</Button>
          <Button>New Appointment</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-primary-100 rounded-xl">
              <User className="h-6 w-6 text-primary-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Visits</p>
              <p className="text-2xl font-bold text-neutral-900">{client.visits}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Spent</p>
              <p className="text-2xl font-bold text-neutral-900">₱{client.totalSpent.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <Package className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Active Packages</p>
              <p className="text-2xl font-bold text-neutral-900">{client.packages.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm text-neutral-500">Email</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Mail className="h-4 w-4 text-neutral-400" /> {client.email}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Phone</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Phone className="h-4 w-4 text-neutral-400" /> {client.phone}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Birth Date</label>
                <p className="flex items-center gap-2 text-neutral-900">
                  <Calendar className="h-4 w-4 text-neutral-400" /> {client.birthDate}
                </p>
              </div>
              <div>
                <label className="text-sm text-neutral-500">Gender</label>
                <p className="text-neutral-900">{client.gender}</p>
              </div>
            </div>
            <div>
              <label className="text-sm text-neutral-500">Address</label>
              <p className="text-neutral-900">{client.address}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Packages</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {client.packages.map((pkg) => (
              <div key={pkg.id} className="p-3 bg-neutral-50 rounded-lg">
                <p className="font-medium text-neutral-900">{pkg.name}</p>
                <div className="flex items-center justify-between text-sm mt-1">
                  <span className="text-neutral-600">
                    {pkg.sessionsUsed} / {pkg.sessionsTotal} used
                  </span>
                  <Badge variant="info">Expires {pkg.expiresAt}</Badge>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-primary-600 rounded-full"
                    style={{ width: `${(pkg.sessionsUsed / pkg.sessionsTotal) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Appointments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium">Service</th>
                  <th className="pb-3 font-medium">Therapist</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {client.appointments.map((apt) => (
                  <tr key={apt.id}>
                    <td className="py-3 text-sm text-neutral-600">{apt.date}</td>
                    <td className="py-3 text-sm text-neutral-900">{apt.service}</td>
                    <td className="py-3 text-sm text-neutral-600">{apt.therapist}</td>
                    <td className="py-3">
                      <Badge
                        variant={
                          apt.status === 'COMPLETED' ? 'success' :
                          apt.status === 'BOOKED' ? 'info' :
                          'warning'
                        }
                      >
                        {apt.status}
                      </Badge>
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