import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { Calendar, Check, X, UserCheck, Users, LogIn, Clock, CheckCircle, XCircle, Filter, RefreshCw, Search } from 'lucide-react';

interface AttendancePageProps {
  member: Member;
}

export function AttendancePage({ member }: AttendancePageProps) {
  const [todayAttendance, setTodayAttendance] = useState<any[]>([]);
  const [allAttendance, setAllAttendance] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedServiceType, setSelectedServiceType] = useState<'Sabbath' | 'Midweek' | 'Special'>('Sabbath');
  const [searchTerm, setSearchTerm] = useState('');
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [checkInHistory, setCheckInHistory] = useState<any[]>([]);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);
  const [dateRange, setDateRange] = useState<string>('today');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [serviceTypeFilter, setServiceTypeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('date-desc');

  const canRecordAttendance = ['Super Admin', 'Branch Admin', 'Secretary'].includes(member.role);

  useEffect(() => {
    loadData();
  }, [member, selectedDate]);

  const getServiceType = () => {
    const day = new Date(selectedDate).getDay();
    if (day === 6) return 'Sabbath';
    if (day === 3) return 'Midweek';
    return 'Special';
  };

  const isSuperAdmin = member.role === 'Super Admin';

  const loadData = async () => {
    try {
      if (canRecordAttendance) {
        let membersQuery = supabase
          .from('members')
          .select('id, name, branch_id')
          .eq('status', 'approved')
          .order('name');

        // Non-super admins only see their own branch members
        if (!isSuperAdmin) {
          membersQuery = membersQuery.eq('branch_id', member.branch_id);
        }

        let attendanceQuery = supabase
          .from('attendance')
          .select('id, member_id, status, branch_id')
          .eq('date', selectedDate);

        if (!isSuperAdmin) {
          attendanceQuery = attendanceQuery.eq('branch_id', member.branch_id);
        }

        let allAttendanceQuery = supabase
          .from('attendance')
          .select(`*, members:member_id (name, branches:branch_id (name))`)
          .order('date', { ascending: false });

        if (!isSuperAdmin) {
          allAttendanceQuery = allAttendanceQuery.eq('branch_id', member.branch_id);
        }

        const [membersRes, attendanceRes, allAttendanceRes] = await Promise.all([
          membersQuery,
          attendanceQuery,
          allAttendanceQuery,
        ]);

        setMembers(membersRes.data || []);
        setTodayAttendance(attendanceRes.data || []);
        setAllAttendance(allAttendanceRes.data || []);
      } else {
        const { data: memberData } = await supabase
          .from('members')
          .select('id')
          .eq('user_id', member.user_id)
          .single();

        if (memberData) {
          const [attendanceRes, historyRes] = await Promise.all([
            supabase
              .from('attendance')
              .select('*')
              .eq('member_id', memberData.id)
              .eq('date', new Date().toISOString().split('T')[0])
              .maybeSingle(),
            supabase
              .from('attendance')
              .select('*')
              .eq('member_id', memberData.id)
              .order('date', { ascending: false })
              .limit(10)
          ]);

          setHasCheckedInToday(!!attendanceRes.data);
          setCheckInHistory(historyRes.data || []);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelfCheckIn = async () => {
    setCheckinLoading(true);
    try {
      const { data: memberData } = await supabase
        .from('members')
        .select('id, branch_id')
        .eq('user_id', member.user_id)
        .single();

      if (!memberData) {
        alert('Member record not found');
        return;
      }

      const { error } = await supabase.from('attendance').insert({
        member_id: memberData.id,
        branch_id: memberData.branch_id,
        date: new Date().toISOString().split('T')[0],
        service_type: getServiceType(),
        status: 'present',
        check_in_time: new Date().toISOString()
      });

      if (error) throw error;

      setHasCheckedInToday(true);
      await loadData();
      alert('Successfully checked in!');
    } catch (error) {
      console.error('Error checking in:', error);
      alert('Failed to check in. Please try again.');
    } finally {
      setCheckinLoading(false);
    }
  };

  const quickMark = async (memberId: string, status: 'present' | 'absent') => {
    try {
      const existing = todayAttendance.find(a => a.member_id === memberId);

      if (existing) {
        const { error } = await supabase
          .from('attendance')
          .update({ status })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('attendance')
          .insert({
            member_id: memberId,
            branch_id: member.branch_id,
            date: selectedDate,
            service_type: selectedServiceType || getServiceType(),
            status,
            check_in_time: new Date().toISOString(),
            recorded_by: member.user_id
          });
        if (error) throw error;
      }

      await loadData();
    } catch (error) {
      console.error('Error marking attendance:', error);
    }
  };

  const markAllPresent = async () => {
    if (!confirm('Mark all members as present?')) return;

    try {
      const records = members
        .filter(m => !todayAttendance.find(a => a.member_id === m.id))
        .map(m => ({
          member_id: m.id,
          branch_id: member.branch_id,
          date: selectedDate,
          service_type: selectedServiceType || getServiceType(),
          status: 'present',
          check_in_time: new Date().toISOString(),
          recorded_by: member.user_id
        }));

      if (records.length > 0) {
        const { error } = await supabase.from('attendance').insert(records);
        if (error) throw error;
        await loadData();
      }
    } catch (error) {
      console.error('Error marking bulk attendance:', error);
    }
  };

  const getAttendanceStatus = (memberId: string) => {
    return todayAttendance.find(a => a.member_id === memberId)?.status;
  };

  const getDateRangeDates = () => {
    const today = new Date();
    let startDate = new Date();
    let endDate = new Date();

    switch (dateRange) {
      case 'today':
        startDate = new Date(today.setHours(0, 0, 0, 0));
        endDate = new Date(today.setHours(23, 59, 59, 999));
        break;
      case 'week':
        startDate = new Date(today.setDate(today.getDate() - today.getDay()));
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(today.setDate(today.getDate() - today.getDay() + 6));
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'month':
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
        break;
      case 'year':
        startDate = new Date(today.getFullYear(), 0, 1);
        endDate = new Date(today.getFullYear(), 11, 31, 23, 59, 59, 999);
        break;
      case 'custom':
        if (customStartDate) startDate = new Date(customStartDate);
        if (customEndDate) {
          endDate = new Date(customEndDate);
          endDate.setHours(23, 59, 59, 999);
        }
        break;
      default:
        return null;
    }

    return { startDate, endDate };
  };

  const getFilteredAttendance = () => {
    let filtered = allAttendance;

    if (dateRange !== 'all') {
      const dates = getDateRangeDates();
      if (dates) {
        filtered = filtered.filter(a => {
          const attendanceDate = new Date(a.date);
          return attendanceDate >= dates.startDate && attendanceDate <= dates.endDate;
        });
      }
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(a => a.status === statusFilter);
    }

    if (serviceTypeFilter !== 'all') {
      filtered = filtered.filter(a => a.service_type === serviceTypeFilter);
    }

    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(a => {
        const memberName = a.members?.name?.toLowerCase() || '';
        const serviceType = a.service_type?.toLowerCase() || '';
        const status = a.status?.toLowerCase() || '';
        const date = new Date(a.date).toLocaleDateString().toLowerCase();

        return memberName.includes(query) ||
               serviceType.includes(query) ||
               status.includes(query) ||
               date.includes(query);
      });
    }

    const [sortField, sortOrder] = sortBy.split('-');
    filtered.sort((a, b) => {
      let aVal, bVal;

      switch (sortField) {
        case 'date':
          aVal = new Date(a.date).getTime();
          bVal = new Date(b.date).getTime();
          break;
        case 'name':
          aVal = a.members?.name?.toLowerCase() || '';
          bVal = b.members?.name?.toLowerCase() || '';
          break;
        case 'status':
          aVal = a.status.toLowerCase();
          bVal = b.status.toLowerCase();
          break;
        case 'service':
          aVal = a.service_type.toLowerCase();
          bVal = b.service_type.toLowerCase();
          break;
        default:
          return 0;
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    return filtered;
  };

  const resetFilters = () => {
    setDateRange('today');
    setCustomStartDate('');
    setCustomEndDate('');
    setStatusFilter('all');
    setServiceTypeFilter('all');
    setSearchTerm('');
    setSortBy('date-desc');
  };

  const filteredMembers = members.filter(m =>
    m.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const presentCount = todayAttendance.filter(a => a.status === 'present').length;
  const absentCount = todayAttendance.filter(a => a.status === 'absent').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin"></div>
      </div>
    );
  }

  if (!canRecordAttendance) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Self Check-In</h1>
          <p className="text-slate-600">Mark your attendance for today's service</p>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl shadow-lg border border-green-200 p-8">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <LogIn className="w-10 h-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </h2>
            <p className="text-slate-600 flex items-center justify-center gap-2">
              <Clock className="w-4 h-4" />
              Service Type: <span className="font-semibold">{getServiceType()}</span>
            </p>
          </div>

          {hasCheckedInToday ? (
            <div className="bg-white rounded-lg p-6 text-center border-2 border-green-500">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-green-700 mb-2">You're Checked In!</h3>
              <p className="text-slate-600">Your attendance has been recorded for today.</p>
            </div>
          ) : (
            <button
              onClick={handleSelfCheckIn}
              disabled={checkinLoading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 text-lg shadow-lg hover:shadow-xl"
            >
              <LogIn className="w-6 h-6" />
              {checkinLoading ? 'Checking In...' : 'Check In Now'}
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-600" />
            Recent Attendance History
          </h3>

          {checkInHistory.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p>No attendance records yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {checkInHistory.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      record.status === 'present' ? 'bg-green-100' : 'bg-red-100'
                    }`}>
                      {record.status === 'present' ? (
                        <CheckCircle className="w-6 h-6 text-green-600" />
                      ) : (
                        <XCircle className="w-6 h-6 text-red-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">
                        {new Date(record.date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                      <p className="text-sm text-slate-600">{record.service_type}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    record.status === 'present'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {record.status === 'present' ? 'Present' : 'Absent'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Attendance Tracking</h1>
        <p className="text-slate-600">Quick and easy attendance management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="text-sm font-medium text-slate-600">Present</h3>
          </div>
          <p className="text-3xl font-bold text-slate-900">{presentCount}</p>
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
              <X className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-sm font-medium text-slate-600">Absent</h3>
          </div>
          <p className="text-3xl font-bold text-slate-900">{absentCount}</p>
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-sm font-medium text-slate-600">Total Members</h3>
          </div>
          <p className="text-3xl font-bold text-slate-900">{members.length}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-amber-600" />
            <h2 className="text-lg font-bold text-slate-900">Advanced Filters</h2>
          </div>
          <button
            onClick={resetFilters}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-amber-600 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Reset All
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="relative">
            <label className="block text-sm font-medium text-slate-700 mb-2">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by name, status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Date Range</label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {dateRange === 'custom' && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Start Date</label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">End Date</label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">All Statuses</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Service Type</label>
            <select
              value={serviceTypeFilter}
              onChange={(e) => setServiceTypeFilter(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">All Services</option>
              <option value="Sabbath">Sabbath</option>
              <option value="Midweek">Midweek</option>
              <option value="Special">Special</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="date-desc">Date (Newest First)</option>
              <option value="date-asc">Date (Oldest First)</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="status-asc">Status (A-Z)</option>
              <option value="status-desc">Status (Z-A)</option>
              <option value="service-asc">Service Type (A-Z)</option>
              <option value="service-desc">Service Type (Z-A)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200">
          <p className="text-sm text-slate-600">
            Showing <span className="font-bold text-amber-600">{getFilteredAttendance().length}</span> of{' '}
            <span className="font-bold">{allAttendance.length}</span> attendance records
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-xl font-bold text-slate-900 mb-4">Filtered Attendance Records</h3>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            {getFilteredAttendance().length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500">No attendance records found for the selected filters</p>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-amber-50 border-b border-amber-100 sticky top-0">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Member</th>
                    {isSuperAdmin && <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Branch</th>}
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Date</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Service Type</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Check-in Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {getFilteredAttendance().map((record) => (
                    <tr key={record.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 text-slate-900">{record.members?.name || 'N/A'}</td>
                      {isSuperAdmin && (
                        <td className="px-6 py-4">
                          <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-xs font-medium">
                            {record.members?.branches?.name || 'N/A'}
                          </span>
                        </td>
                      )}
                      <td className="px-6 py-4 text-slate-600">
                        {new Date(record.date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">
                          {record.service_type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          record.status === 'present'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {record.check_in_time
                          ? new Date(record.check_in_time).toLocaleTimeString()
                          : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
        <h3 className="text-xl font-bold text-slate-900 mb-4">Quick Attendance Marking</h3>
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-2">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-2">Service Type</label>
            <select
              value={selectedServiceType}
              onChange={(e) => setSelectedServiceType(e.target.value as any)}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="Sabbath">Sabbath</option>
              <option value="Midweek">Midweek</option>
              <option value="Special">Special</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={markAllPresent}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors font-medium shadow-md"
            >
              Mark All Present
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {filteredMembers.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No members found</p>
            </div>
          ) : (
            filteredMembers.map((m) => {
              const status = getAttendanceStatus(m.id);
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                      status === 'present' ? 'bg-green-500' :
                      status === 'absent' ? 'bg-red-500' :
                      'bg-slate-400'
                    }`}>
                      {status === 'present' ? <Check className="w-6 h-6" /> :
                       status === 'absent' ? <X className="w-6 h-6" /> :
                       <UserCheck className="w-6 h-6" />}
                    </div>
                    <span className="font-medium text-slate-900">{m.name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => quickMark(m.id, 'present')}
                      disabled={status === 'present'}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        status === 'present'
                          ? 'bg-green-100 text-green-700 cursor-not-allowed'
                          : 'bg-green-600 hover:bg-green-700 text-white shadow-md hover:shadow-lg'
                      }`}
                    >
                      Present
                    </button>
                    <button
                      onClick={() => quickMark(m.id, 'absent')}
                      disabled={status === 'absent'}
                      className={`px-4 py-2 rounded-lg font-medium transition-all ${
                        status === 'absent'
                          ? 'bg-red-100 text-red-700 cursor-not-allowed'
                          : 'bg-red-600 hover:bg-red-700 text-white shadow-md hover:shadow-lg'
                      }`}
                    >
                      Absent
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
