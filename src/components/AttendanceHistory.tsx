import { Calendar, Clock } from 'lucide-react';

interface Attendance {
  id: string;
  check_in_time: string;
  check_out_time: string | null;
  date: string;
}

interface AttendanceHistoryProps {
  attendance: Attendance[];
}

export function AttendanceHistory({ attendance }: AttendanceHistoryProps) {
  if (attendance.length === 0) {
    return (
      <div className="text-center py-12">
        <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-500 mb-1">No attendance records yet</p>
        <p className="text-slate-400 text-sm">Check in during service to see your history</p>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-2">
      {attendance.map(record => (
        <div
          key={record.id}
          className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
              <Clock className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-medium text-slate-900">{formatDate(record.date)}</p>
              <p className="text-sm text-slate-600">Check-in: {formatTime(record.check_in_time)}</p>
              {record.check_out_time && (
                <p className="text-sm text-slate-600">Check-out: {formatTime(record.check_out_time)}</p>
              )}
            </div>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
              Present
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
