import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import type { Member } from '../types';
import { LayoutDashboard, Calendar, DollarSign, Users, BookOpen, Bell, Settings, LogOut, Church, ClipboardCheck, TrendingUp, CircleUser as UserCircle, UserCog, Mail, FileText } from 'lucide-react';
import { AttendancePage } from './AttendancePage';
import { ContributionsPage } from './ContributionsPage';
import { EventsPage } from './EventsPage';
import { SermonsPage } from './SermonsPage';
import { MembersPage } from './MembersPage';
import { ProfilePage } from './ProfilePage';
import { BranchLeadersPage } from './BranchLeadersPage';
import { CommunicationsPage } from './CommunicationsPage';
import { FinancialRecordsPage } from './FinancialRecordsPage';
import { DashboardHome } from '../components/DashboardHome';
import { ChurchBranding } from '../components/ChurchBranding';

interface DashboardPageProps {
  user: User;
}

type Page = 'home' | 'attendance' | 'contributions' | 'events' | 'sermons' | 'members' | 'profile' | 'leaders' | 'communications' | 'financial-records';

export function DashboardPage({ user }: DashboardPageProps) {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMember();
  }, [user]);

  const loadMember = async () => {
    const { data } = await supabase
      .from('members')
      .select('*, branches:branch_id (name)')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setMember(data as Member);
    }
    setLoading(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-amber-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="max-w-lg w-full">
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-amber-100 text-center">
            <div className="flex justify-center mb-6">
              <ChurchBranding size="medium" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-3">No Member Record Found</h2>
            <p className="text-slate-600 mb-6">
              Your account was created but is not linked to a member record. This can happen if you registered
              without completing the membership form, or if an administrator added you as a record-only member.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6 text-left text-sm text-slate-700">
              <p className="font-medium text-amber-900 mb-1">What to do:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>If an admin added you to the system, ask them for your <strong>claim token</strong> and sign out to use "Already in the records? Link your account".</li>
                <li>Otherwise, contact your church administrator to set up your membership profile.</li>
              </ul>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-medium py-2 rounded-lg transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (member.status !== 'approved') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="max-w-3xl w-full">
          <div className="bg-white rounded-2xl shadow-xl p-8 border border-amber-100 text-center">
            <div className="flex justify-center mb-6">
              <ChurchBranding size="medium" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">Account Pending Approval</h2>
            <p className="text-slate-600 mb-6">
              Your registration has been submitted and is awaiting approval from church administrators.
              You will receive access once your account is approved.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-slate-700">
                <strong>Status:</strong> {member.status === 'pending' ? 'Pending Review' : 'Not Approved'}
              </p>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-medium py-2 rounded-lg transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = member.role === 'Super Admin';
  const isBranchAdmin = member.role === 'Branch Admin';

  const menuItems = [
    { id: 'home' as Page, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance' as Page, label: 'Attendance', icon: ClipboardCheck },
    { id: 'contributions' as Page, label: 'Contributions', icon: DollarSign },
    { id: 'events' as Page, label: 'Events', icon: Calendar },
    { id: 'sermons' as Page, label: 'Sermons', icon: BookOpen },
    ...(member.role !== 'Member' ? [{ id: 'members' as Page, label: 'Members', icon: Users }] : []),
    // Branch Admins get financial records for their branch
    ...(isBranchAdmin ? [
      { id: 'financial-records' as Page, label: 'Financial Records', icon: FileText }
    ] : []),
    // Super Admin gets everything
    ...(isSuperAdmin ? [
      { id: 'leaders' as Page, label: 'Branch Leaders', icon: UserCog },
      { id: 'communications' as Page, label: 'Communications', icon: Mail },
      { id: 'financial-records' as Page, label: 'Financial Records', icon: FileText }
    ] : []),
    { id: 'profile' as Page, label: 'My Profile', icon: UserCircle },
  ];

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <DashboardHome member={member} />;
      case 'attendance':
        return <AttendancePage member={member} />;
      case 'contributions':
        return <ContributionsPage member={member} />;
      case 'events':
        return <EventsPage member={member} />;
      case 'sermons':
        return <SermonsPage member={member} />;
      case 'members':
        return <MembersPage member={member} />;
      case 'profile':
        return <ProfilePage member={member} onUpdate={loadMember} />;
      case 'leaders':
        return <BranchLeadersPage member={member} />;
      case 'communications':
        return <CommunicationsPage member={member} />;
      case 'financial-records':
        return <FinancialRecordsPage member={member} />;
      default:
        return <DashboardHome member={member} />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-amber-50">
      <div className="flex">
        <aside className="w-80 min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 border-r border-slate-700 shadow-2xl">
          <div className="p-6">
            <div className="flex items-center justify-center mb-6">
              <ChurchBranding size="small" />
            </div>
            <div className="border-t border-slate-700 pt-4">
              <div className="text-center mb-2">
                {(member.profile_picture || member.profile_photo_url) ? (
                  <img
                    src={member.profile_picture || member.profile_photo_url}
                    alt={member.name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-yellow-500 mx-auto mb-2"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-500 to-purple-600 flex items-center justify-center mx-auto mb-2">
                    <span className="text-white font-bold text-2xl">{member.name.charAt(0)}</span>
                  </div>
                )}
                <h3 className="font-bold text-white">{member.name}</h3>
                <p className="text-sm text-yellow-400 font-medium">{member.role}</p>
                {member.branches && (
                  <p className="text-xs text-slate-400 mt-1">{(member.branches as any).name}</p>
                )}
              </div>
            </div>
          </div>

          <nav className="px-4 space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentPage(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-yellow-500 to-purple-600 text-white font-bold shadow-lg'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="absolute bottom-0 w-80 p-4 border-t border-slate-700">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-400 hover:bg-red-900 hover:text-white transition-colors font-medium"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 p-8">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
