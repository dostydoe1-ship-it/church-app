import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import {
  Users,
  DollarSign,
  Calendar,
  TrendingUp,
  ClipboardCheck,
  Bell,
  UserCheck,
  CheckCircle
} from 'lucide-react';

interface DashboardHomeProps {
  member: Member;
}

interface Stats {
  totalMembers: number;
  totalContributions: number;
  upcomingEvents: number;
  todayAttendance: number;
}

export function DashboardHome({ member }: DashboardHomeProps) {
  const [stats, setStats] = useState<Stats>({
    totalMembers: 0,
    totalContributions: 0,
    upcomingEvents: 0,
    todayAttendance: 0
  });
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);

  useEffect(() => {
    loadDashboardData();
    checkTodayCheckIn();
  }, [member]);

  const checkTodayCheckIn = async () => {
    const today = new Date().toISOString().split('T')[0];

    const { data: attendance } = await supabase
      .from('attendance')
      .select('id, status')
      .eq('member_id', member.id)
      .eq('date', today)
      .maybeSingle();

    setHasCheckedInToday(!!attendance);
  };

  const getServiceType = () => {
    const day = new Date().getDay();
    if (day === 6) return 'Sabbath';
    if (day === 3) return 'Midweek';
    return 'Special';
  };

  const handleSelfCheckIn = async () => {
    setCheckingIn(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const serviceType = getServiceType();

      const { error } = await supabase
        .from('attendance')
        .insert({
          member_id: member.id,
          branch_id: member.branch_id,
          date: today,
          service_type: serviceType,
          status: 'present',
          check_in_time: new Date().toISOString(),
          recorded_by: member.user_id
        });

      if (error) throw error;

      setHasCheckedInToday(true);
      await loadDashboardData();
    } catch (error) {
      console.error('Error checking in:', error);
      alert('Failed to check in. Please try again.');
    } finally {
      setCheckingIn(false);
    }
  };

  const isSuperAdmin = member.role === 'Super Admin';

  const loadDashboardData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];

      let membersQuery = supabase.from('members').select('id', { count: 'exact', head: true }).eq('status', 'approved');
      let contribQuery = supabase.from('contributions').select('amount').gte('date', today);
      let attendanceQuery = supabase.from('attendance').select('id', { count: 'exact', head: true }).eq('date', today);

      if (!isSuperAdmin && member.branch_id) {
        membersQuery = membersQuery.eq('branch_id', member.branch_id);
        contribQuery = contribQuery.eq('branch_id', member.branch_id);
        attendanceQuery = attendanceQuery.eq('branch_id', member.branch_id);
      }

      // Events: global + own branch
      let eventsQuery = supabase.from('events').select('id', { count: 'exact', head: true }).gte('start_date', new Date().toISOString());

      const [membersRes, contributionsRes, eventsRes, attendanceRes, notificationsRes] = await Promise.all([
        membersQuery,
        contribQuery,
        eventsQuery,
        attendanceQuery,
        supabase.from('notifications').select('*').eq('member_id', member.id).eq('is_read', false).order('created_at', { ascending: false }).limit(5)
      ]);

      const totalContributions = contributionsRes.data?.reduce((sum, c) => sum + Number(c.amount), 0) || 0;

      setStats({
        totalMembers: membersRes.count || 0,
        totalContributions,
        upcomingEvents: eventsRes.count || 0,
        todayAttendance: attendanceRes.count || 0
      });

      setNotifications(notificationsRes.data || []);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Members',
      value: stats.totalMembers,
      icon: Users,
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-700'
    },
    {
      title: "Today's Contributions",
      value: `€${stats.totalContributions.toFixed(2)}`,
      icon: DollarSign,
      color: 'bg-green-500',
      bgColor: 'bg-green-50',
      textColor: 'text-green-700'
    },
    {
      title: 'Upcoming Events',
      value: stats.upcomingEvents,
      icon: Calendar,
      color: 'bg-amber-500',
      bgColor: 'bg-amber-50',
      textColor: 'text-amber-700'
    },
    {
      title: "Today's Attendance",
      value: stats.todayAttendance,
      icon: ClipboardCheck,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-700'
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome, {member.name}</h1>
        <p className="text-slate-600">Here's what's happening in your church today</p>
      </div>

      {!hasCheckedInToday && (
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-200 rounded-xl shadow-lg p-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex-shrink-0 w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg">
                <UserCheck className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 mb-1">Ready to Check In?</h3>
                <p className="text-slate-600">Mark your attendance for today's {getServiceType()} service</p>
              </div>
            </div>
            <button
              onClick={handleSelfCheckIn}
              disabled={checkingIn}
              className="flex items-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-xl transition-all shadow-lg hover:shadow-xl font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
            >
              <UserCheck className="w-6 h-6" />
              {checkingIn ? 'Checking In...' : 'Check In Now'}
            </button>
          </div>
        </div>
      )}

      {hasCheckedInToday && (
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-xl shadow-lg p-8">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0 w-16 h-16 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-slate-900 mb-1">All Set!</h3>
              <p className="text-slate-600 text-lg">
                You've successfully checked in for today's service. See you there!
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="bg-white rounded-xl shadow-md border border-slate-100 p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`${stat.bgColor} p-3 rounded-lg`}>
                  <Icon className={`w-6 h-6 ${stat.textColor}`} />
                </div>
              </div>
              <h3 className="text-slate-600 text-sm font-medium mb-1">{stat.title}</h3>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-amber-600" />
            <h2 className="text-xl font-bold text-slate-900">Notifications</h2>
          </div>
          {notifications.length > 0 ? (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className="p-4 bg-amber-50 border border-amber-100 rounded-lg"
                >
                  <h3 className="font-semibold text-slate-900 mb-1">{notification.title}</h3>
                  <p className="text-sm text-slate-600">{notification.message}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {new Date(notification.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-center py-8">No new notifications</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-amber-600" />
            <h2 className="text-xl font-bold text-slate-900">Quick Stats</h2>
          </div>
          <div className="space-y-4">
            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Your Role</span>
              <span className="font-semibold text-amber-700">{member.role}</span>
            </div>
            {(member as any).branches?.name && (
              <div className="flex justify-between items-center py-3 border-b border-slate-100">
                <span className="text-slate-600">Branch</span>
                <span className="font-semibold text-slate-900">{(member as any).branches.name}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-3 border-b border-slate-100">
              <span className="text-slate-600">Member Since</span>
              <span className="font-semibold text-slate-900">
                {new Date(member.joined_date).toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between items-center py-3">
              <span className="text-slate-600">Status</span>
              <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                Active
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
