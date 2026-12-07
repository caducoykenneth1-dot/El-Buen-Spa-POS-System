import { Calendar } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export function CalendarPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Calendar className="h-6 w-6" />
            Calendar
          </h1>
          <p className="text-neutral-500">Manage appointments and schedule</p>
        </div>
        <Button>New Appointment</Button>
      </div>
      <Card>
        <CardContent className="py-12 text-center text-neutral-500">
          <Calendar className="mx-auto h-12 w-12 text-neutral-300 mb-4" />
          <p className="text-lg">Calendar view coming soon</p>
          <p className="text-sm mt-1">Week/Day view with drag-and-drop scheduling</p>
        </CardContent>
      </Card>
    </div>
  );
}