import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogOut, LogInIcon, Clock, DollarSign } from 'lucide-react';
import { CheckinForm } from '../components/CheckinForm';
import { ContributionForm } from '../components/ContributionForm';
import { AttendanceHistory } from '../components/AttendanceHistory';
import type { User } from '@supabase/supabase-js';

interface Member {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  joined_date: string;
}

interface Attendance {
  id: string;
  check_in_time: string;
  check_out_time: string | null;
  date: string;
}

interface Contribution {
  id: string;
  amount: number;
  type: 'tithe' | 'offering' | 'donation';
  date: string;
}

export function TasksPage({ user }: { user: User }) {
  const [member, setMember] = useState<Member | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [activeTab, setActiveTab] = useState<'checkin' | 'history' | 'contributions'>('checkin');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: memberData } = await supabase
        .from('members')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (memberData) {
        setMember(memberData);

        const { data: attendanceData } = await supabase
          .from('attendance')
          .select('*')
          .eq('member_id', memberData.id)
          .order('date', { ascending: false });

        const { data: contributionData } = await supabase
          .from('contributions')
          .select('*')
          .eq('member_id', memberData.id)
          .order('date', { ascending: false });

        setAttendance(attendanceData || []);
        setContributions(contributionData || []);
      }
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckinSuccess = (newCheckin: Attendance) => {
    setAttendance([newCheckin, ...attendance]);
  };

  const handleContributionSuccess = (newContribution: Contribution) => {
    setContributions([newContribution, ...contributions]);
  };

  const stats = {
    thisMonth: attendance.filter(a => {
      const date = new Date(a.date);
      const now = new Date();
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }).length,
    totalContributed: contributions.reduce((sum, c) => sum + parseFloat(c.amount.toString()), 0),
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-slate-200 border-t-emerald-500 animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-slate-100">
        <header className="bg-white border-b border-slate-200 shadow-sm">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-slate-900">LY7DSA</h1>
            <button
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 py-8">
          <CheckinForm userId={user.id} onSuccess={setMember} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-slate-100">
      <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">LY7DSA</h1>
            <p className="text-sm text-slate-500">{member.name}</p>
          </div>
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium mb-1">This Month</p>
                <p className="text-3xl font-bold text-slate-900">{stats.thisMonth}</p>
                <p className="text-xs text-slate-500 mt-1">attendance days</p>
              </div>
              <Clock className="w-10 h-10 text-emerald-100" />
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium mb-1">Total Attended</p>
                <p className="text-3xl font-bold text-slate-900">{attendance.length}</p>
                <p className="text-xs text-slate-500 mt-1">all time</p>
              </div>
              <LogInIcon className="w-10 h-10 text-blue-100" />
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-600 text-sm font-medium mb-1">Contributed</p>
                <p className="text-3xl font-bold text-slate-900">${stats.totalContributed.toFixed(2)}</p>
                <p className="text-xs text-slate-500 mt-1">all time</p>
              </div>
              <DollarSign className="w-10 h-10 text-green-100" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 shadow-sm">
          <div className="flex border-b border-slate-200">
            {(['checkin', 'history', 'contributions'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 px-4 py-3 font-medium text-sm transition-colors ${
                  activeTab === tab
                    ? 'text-emerald-600 border-b-2 border-emerald-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'checkin' && 'Check In'}
                {tab === 'history' && 'History'}
                {tab === 'contributions' && 'Contributions'}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === 'checkin' && member && (
              <CheckinForm memberId={member.id} onSuccess={handleCheckinSuccess} />
            )}

            {activeTab === 'history' && (
              <AttendanceHistory attendance={attendance} />
            )}

            {activeTab === 'contributions' && member && (
              <ContributionForm memberId={member.id} onSuccess={handleContributionSuccess} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
