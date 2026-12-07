import { UserCog, Plus, Clock, DollarSign, Calendar } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

const mockStaff = [
  { id: '1', name: 'Anna Reyes', role: 'Therapist', email: 'anna@spa.com', phone: '+63 912 345 6789', hireDate: '2023-01-15', status: 'Active' },
  { id: '2', name: 'Maria Santos', role: 'Therapist', email: 'maria@spa.com', phone: '+63 917 876 5432', hireDate: '2023-03-22', status: 'Active' },
  { id: '3', name: 'Lisa Cruz', role: 'Therapist', email: 'lisa@spa.com', phone: '+63 923 456 7890', hireDate: '2023-06-10', status: 'On Leave' },
  { id: '4', name: 'John Doe', role: 'Receptionist', email: 'john@spa.com', phone: '+63 932 567 8901', hireDate: '2022-11-05', status: 'Active' },
];

export function StaffPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <UserCog className="h-6 w-6" />
            Staff Management
          </h1>
          <p className="text-neutral-500">Manage staff, attendance, and commissions</p>
        </div>
        <Button>Add Staff</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <UserCog className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Total Staff</p>
              <p className="text-2xl font-bold text-neutral-900">{mockStaff.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-xl">
              <Clock className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">On Duty Today</p>
              <p className="text-2xl font-bold text-neutral-900">3</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-xl">
              <DollarSign className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-neutral-500">Pending Commissions</p>
              <p className="text-2xl font-bold text-neutral-900">₱45,000</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Staff List</CardTitle>
          <div className="flex gap-2">
            <Button variant="secondary">Attendance</Button>
            <Button variant="secondary">Commissions</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 font-medium">Staff</th>
                  <th className="pb-3 font-medium">Role</th>
                  <th className="pb-3 font-medium hidden md:table-cell">Contact</th>
                  <th className="pb-3 font-medium hidden lg:table-cell">Hire Date</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {mockStaff.map((staff) => (
                  <tr key={staff.id} className="hover:bg-neutral-50">
                    <td className="py-4">
                      <div>
                        <p className="font-medium text-neutral-900">{staff.name}</p>
                      </div>
                    </td>
                    <td className="py-4">
                      <Badge variant="neutral">{staff.role}</Badge>
                    </td>
                    <td className="py-4 hidden md:table-cell text-sm text-neutral-600">
                      <p>{staff.email}</p>
                      <p className="text-neutral-500">{staff.phone}</p>
                    </td>
                    <td className="py-4 hidden lg:table-cell text-sm text-neutral-500">{staff.hireDate}</td>
                    <td className="py-4">
                      <Badge variant={staff.status === 'Active' ? 'success' : 'warning'}>
                        {staff.status}
                      </Badge>
                    </td>
                    <td className="py-4">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm">View</Button>
                        <Button variant="ghost" size="sm">Edit</Button>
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