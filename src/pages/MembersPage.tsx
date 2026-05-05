import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { Users, Check, X, Search, Mail, Phone, MapPin, UserPlus, Camera, Calendar, Printer, FileText, Lock, Eye, EyeOff, BookUser, MonitorOff, Link2 } from 'lucide-react';

interface MembersPageProps {
  member: Member;
}

interface MemberFinancialRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  profile_picture: string | null;
  profile_photo_url: string | null;
  branch_name?: string;
  total_contributions: number;
  contribution_count: number;
  last_contribution_date: string | null;
  contributions: Array<{
    id: string;
    amount: number;
    type: string;
    date: string;
    payment_method: string;
    reference_number: string | null;
  }>;
}

export function MembersPage({ member }: MembersPageProps) {
  const [members, setMembers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberForm, setNewMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    dateOfBirth: '',
    gender: '' as 'Male' | 'Female' | '',
    branchId: '',
    role: 'Member' as Member['role'],
    autoApprove: true
  });
  const [newMemberPassword, setNewMemberPassword] = useState('');
  const [newMemberConfirmPassword, setNewMemberConfirmPassword] = useState('');
  const [showNewMemberPassword, setShowNewMemberPassword] = useState(false);
  const [showNewMemberConfirmPassword, setShowNewMemberConfirmPassword] = useState(false);
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState<string>('');
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [registrationMode, setRegistrationMode] = useState<'account' | 'record'>('account');
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);
  const [selectedMemberForPrint, setSelectedMemberForPrint] = useState<MemberFinancialRecord | null>(null);
  const [loadingFinancials, setLoadingFinancials] = useState(false);
  const [showFinancialModal, setShowFinancialModal] = useState(false);
  const [selectedContributionType, setSelectedContributionType] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [contributionTypes, setContributionTypes] = useState<string[]>([]);

  useEffect(() => {
    loadMembers();
    loadBranches();
  }, [member]);

  const isSuperAdmin = member.role === 'Super Admin';

  const loadMembers = async () => {
    try {
      // RLS already restricts rows — the branch filter here mirrors it for explicit clarity
      // and ensures the UI only tries to show rows the user is allowed to see.
      let query = supabase
        .from('members')
        .select(`*, branches:branch_id (name, location)`)
        .order('created_at', { ascending: false });

      if (!isSuperAdmin) {
        query = query.eq('branch_id', member.branch_id);
      }

      const { data } = await query;
      setMembers(data || []);
    } catch (error) {
      console.error('Error loading members:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBranches = async () => {
    const { data } = await supabase.from('branches').select('*').order('name');
    setBranches(data || []);
  };

  const approveMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from('members')
        .update({
          status: 'approved',
          approved_by: member.user_id,
          approved_at: new Date().toISOString()
        })
        .eq('id', memberId);

      if (error) throw error;

      loadMembers();
      alert('Member approved successfully!');
    } catch (error) {
      console.error('Error approving member:', error);
      alert('Failed to approve member');
    }
  };

  const rejectMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from('members')
        .update({
          status: 'rejected'
        })
        .eq('id', memberId);

      if (error) throw error;

      loadMembers();
      alert('Member rejected');
    } catch (error) {
      console.error('Error rejecting member:', error);
      alert('Failed to reject member');
    }
  };

  const updateMemberRole = async (memberId: string, newRole: Member['role']) => {
    try {
      const { error } = await supabase
        .from('members')
        .update({ role: newRole })
        .eq('id', memberId);

      if (error) throw error;

      loadMembers();
      alert('Member role updated successfully!');
    } catch (error) {
      console.error('Error updating member role:', error);
      alert('Failed to update member role');
    }
  };

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5242880) {
        alert('Profile picture must be less than 5MB');
        return;
      }
      setProfilePicture(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePicturePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newMemberPassword && newMemberPassword !== newMemberConfirmPassword) {
      alert('Passwords do not match');
      return;
    }
    if (newMemberPassword && newMemberPassword.length < 6) {
      alert('Password must be at least 6 characters');
      return;
    }

    setAddMemberLoading(true);

    try {
      // Use provided email or generate a placeholder so auth account can always be created
      const emailValue = newMemberForm.email.trim();
      const authEmail = emailValue
        ? emailValue
        : `noemail-${Date.now()}-${Math.random().toString(36).slice(2)}@noemail.local`;

      const password = newMemberPassword || Math.random().toString(36).slice(-16) + Math.random().toString(36).slice(-16);

      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: authEmail,
        password,
        email_confirm: true,
      });

      if (authError) throw authError;

      if (authData.user) {
        let profilePictureUrl = null;

        if (profilePicture) {
          const fileExt = profilePicture.name.split('.').pop();
          const fileName = `${authData.user.id}/${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage
            .from('profile-pictures')
            .upload(fileName, profilePicture);
          if (!uploadError) {
            const { data: { publicUrl } } = supabase.storage.from('profile-pictures').getPublicUrl(fileName);
            profilePictureUrl = publicUrl;
          }
        }

        const memberData: any = {
          user_id: authData.user.id,
          name: newMemberForm.name,
          email: emailValue || null,
          phone: newMemberForm.phone || null,
          address: newMemberForm.address || null,
          date_of_birth: newMemberForm.dateOfBirth || null,
          gender: newMemberForm.gender || null,
          branch_id: newMemberForm.branchId,
          role: newMemberForm.role,
          profile_picture: profilePictureUrl,
          status: newMemberForm.autoApprove ? 'approved' : 'pending',
          has_set_password: !!newMemberPassword,
        };

        if (newMemberForm.autoApprove) {
          memberData.approved_by = member.user_id;
          memberData.approved_at = new Date().toISOString();
        }

        const { error: memberError } = await supabase.from('members').insert(memberData);
        if (memberError) throw memberError;

        if (newMemberPassword) {
          alert(`Member registered successfully!\n\nPassword: ${newMemberPassword}\n\nShare this with the member so they can sign in.`);
        } else {
          alert(`Member registered successfully!\n\nThe member does not yet have a password. They should use "First time? Set up your password" on the login page to create one.`);
        }

        setShowAddMemberModal(false);
        setNewMemberForm({ name: '', email: '', phone: '', address: '', dateOfBirth: '', gender: '', branchId: '', role: 'Member', autoApprove: true });
        setNewMemberPassword('');
        setNewMemberConfirmPassword('');
        setProfilePicture(null);
        setProfilePicturePreview('');
        loadMembers();
      }
    } catch (error) {
      console.error('Error adding member:', error);
      alert('Failed to add member: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleAddRecordOnlyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddMemberLoading(true);

    try {
      let profilePictureUrl = null;
      if (profilePicture) {
        const fileExt = profilePicture.name.split('.').pop();
        const tempId = `record-${Date.now()}`;
        const fileName = `${tempId}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('profile-pictures')
          .upload(fileName, profilePicture);
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('profile-pictures').getPublicUrl(fileName);
          profilePictureUrl = publicUrl;
        }
      }

      const branchId = isSuperAdmin ? newMemberForm.branchId : member.branch_id;

      const memberData: any = {
        user_id: null,
        record_only: true,
        name: newMemberForm.name,
        email: newMemberForm.email.trim() || null,
        phone: newMemberForm.phone || null,
        address: newMemberForm.address || null,
        date_of_birth: newMemberForm.dateOfBirth || null,
        gender: newMemberForm.gender || null,
        branch_id: branchId,
        role: newMemberForm.role,
        profile_picture: profilePictureUrl,
        status: 'approved',
        approved_by: member.user_id,
        approved_at: new Date().toISOString(),
        has_set_password: false,
      };

      const { error: memberError } = await supabase.from('members').insert(memberData);
      if (memberError) throw memberError;

      alert(`Record added successfully!\n\n"${newMemberForm.name}" has been added as a record-only member. They will not be able to log into the system.`);

      setShowAddMemberModal(false);
      setNewMemberForm({ name: '', email: '', phone: '', address: '', dateOfBirth: '', gender: '', branchId: '', role: 'Member', autoApprove: true });
      setProfilePicture(null);
      setProfilePicturePreview('');
      loadMembers();
    } catch (error) {
      console.error('Error adding record-only member:', error);
      alert('Failed to add member: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setAddMemberLoading(false);
    }
  };

  const removeMember = async () => {
    if (!memberToRemove) return;
    try {
      const { error } = await supabase.from('members').delete().eq('id', memberToRemove.id);
      if (error) throw error;
      setMemberToRemove(null);
      loadMembers();
    } catch (error) {
      console.error('Error removing member:', error);
      alert('Failed to remove member: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const generateClaimToken = async (memberId: string, memberName: string) => {
    try {
      const token = Math.random().toString(36).slice(2, 8).toUpperCase();
      const { error } = await supabase
        .from('members')
        .update({ claim_token: token })
        .eq('id', memberId);
      if (error) throw error;
      loadMembers();
      alert(
        `Claim token generated for ${memberName}!\n\n` +
        `Token: ${token}\n\n` +
        `Share this token with the member. They can use it on the login page by clicking "Already in the records? Link your account".`
      );
    } catch (error) {
      console.error('Error generating claim token:', error);
      alert('Failed to generate token: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const revokeClaimToken = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from('members')
        .update({ claim_token: null })
        .eq('id', memberId);
      if (error) throw error;
      loadMembers();
    } catch (error) {
      alert('Failed to revoke token');
    }
  };

  const canViewFinancials = member.role === 'Super Admin' || member.role === 'Branch Admin';

  const loadMemberFinancials = async (memberId: string) => {
    if (!canViewFinancials) return;

    setLoadingFinancials(true);
    try {
      const { data: memberData } = await supabase
        .from('members')
        .select('id, name, email, phone, address, profile_picture, profile_photo_url, branches(name)')
        .eq('id', memberId)
        .maybeSingle();

      if (memberData) {
        const { data: contributions } = await supabase
          .from('contributions')
          .select('id, amount, type, date, payment_method, reference_number')
          .eq('member_id', memberId)
          .order('date', { ascending: false });

        const total = contributions?.reduce((sum, c) => sum + c.amount, 0) || 0;
        const lastDate = contributions && contributions.length > 0 ? contributions[0].date : null;

        const financialRecord: MemberFinancialRecord = {
          id: memberData.id,
          name: memberData.name,
          email: memberData.email,
          phone: memberData.phone || '',
          address: memberData.address || '',
          profile_picture: memberData.profile_picture,
          profile_photo_url: memberData.profile_photo_url,
          branch_name: (memberData.branches as any)?.name,
          total_contributions: total,
          contribution_count: contributions?.length || 0,
          last_contribution_date: lastDate,
          contributions: contributions || [],
        };

        const uniqueTypes = [...new Set(contributions?.map(c => c.type) || [])];
        setContributionTypes(uniqueTypes);
        setSelectedMemberForPrint(financialRecord);
        setSelectedContributionType('all');
        setSelectedYear('all');
        setShowFinancialModal(true);
      }
    } catch (error) {
      console.error('Error loading financial records:', error);
      alert('Failed to load financial records');
    } finally {
      setLoadingFinancials(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getFilteredContributions = () => {
    if (!selectedMemberForPrint) return [];

    let filtered = selectedMemberForPrint.contributions;

    if (selectedContributionType !== 'all') {
      filtered = filtered.filter(c => c.type === selectedContributionType);
    }

    if (selectedYear !== 'all') {
      filtered = filtered.filter(c => new Date(c.date).getFullYear().toString() === selectedYear);
    }

    return filtered;
  };

  const getAvailableYears = () => {
    if (!selectedMemberForPrint) return [];
    const years = selectedMemberForPrint.contributions.map(c => new Date(c.date).getFullYear().toString());
    return [...new Set(years)].sort((a, b) => b.localeCompare(a));
  };

  const getFilteredTotal = () => {
    const filtered = getFilteredContributions();
    return filtered.reduce((sum, c) => sum + c.amount, 0);
  };

  const getContributionsByType = () => {
    const filtered = getFilteredContributions();
    const grouped: { [key: string]: { amount: number; count: number } } = {};

    filtered.forEach(c => {
      if (!grouped[c.type]) {
        grouped[c.type] = { amount: 0, count: 0 };
      }
      grouped[c.type].amount += c.amount;
      grouped[c.type].count += 1;
    });

    return grouped;
  };

  const filteredMembers = members.filter((m) => {
    const matchesFilter = filter === 'all' || m.status === filter;
    const matchesSearch =
      searchTerm === '' ||
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = !isSuperAdmin || branchFilter === 'all' || m.branch_id === branchFilter;
    return matchesFilter && matchesSearch && matchesBranch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin"></div>
      </div>
    );
  }

  return (
    <>
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            #printable-area, #printable-area * {
              visibility: visible;
            }
            #printable-area {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
            .no-print {
              display: none !important;
            }
          }
        `}
      </style>

      <div className="space-y-6 no-print">
        <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Member Management</h1>
          <p className="text-slate-600">Manage member registrations and permissions</p>
        </div>
        {(member.role === 'Super Admin' || member.role === 'Branch Admin') && (
          <button
            onClick={() => {
              setNewMemberForm(f => ({ ...f, branchId: isSuperAdmin ? '' : (member.branch_id || '') }));
              setRegistrationMode('account');
              setShowAddMemberModal(true);
            }}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            <UserPlus className="w-5 h-5" />
            Register Member
          </button>
        )}
      </div>

      {showAddMemberModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-slate-900">Register New Member</h2>
              <button
                onClick={() => setShowAddMemberModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Mode tabs */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                type="button"
                onClick={() => setRegistrationMode('account')}
                className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                  registrationMode === 'account'
                    ? 'border-amber-500 bg-amber-50 text-amber-800'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <div className={`p-2 rounded-lg ${registrationMode === 'account' ? 'bg-amber-100' : 'bg-slate-100'}`}>
                  <BookUser className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm">With Login Account</p>
                  <p className="text-xs opacity-70 mt-0.5">Member can sign into the system</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setRegistrationMode('record')}
                className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                  registrationMode === 'record'
                    ? 'border-slate-700 bg-slate-50 text-slate-800'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <div className={`p-2 rounded-lg ${registrationMode === 'record' ? 'bg-slate-200' : 'bg-slate-100'}`}>
                  <MonitorOff className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm">Record Only</p>
                  <p className="text-xs opacity-70 mt-0.5">For members who don't use computers</p>
                </div>
              </button>
            </div>

            {registrationMode === 'record' && (
              <div className="mb-5 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                This member will be added to the records for attendance and contribution tracking but will <strong>not</strong> have a login account. No email is required.
              </div>
            )}

            <form onSubmit={registrationMode === 'account' ? handleAddMember : handleAddRecordOnlyMember} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Full Name *</label>
                <input
                  type="text"
                  value={newMemberForm.name}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-600" />
                  Profile Picture (Optional)
                </label>
                <div className="flex items-center gap-4">
                  {profilePicturePreview ? (
                    <div className="relative">
                      <img
                        src={profilePicturePreview}
                        alt="Profile preview"
                        className="w-20 h-20 rounded-full object-cover border-2 border-amber-200"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setProfilePicture(null);
                          setProfilePicturePreview('');
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center border-2 border-slate-200">
                      <Camera className="w-8 h-8 text-slate-400" />
                    </div>
                  )}
                  <label className="flex-1 cursor-pointer">
                    <div className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-center text-sm text-slate-600">
                      Choose Photo
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePictureChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Gender</label>
                  <select
                    value={newMemberForm.gender}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, gender: e.target.value as 'Male' | 'Female' })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-amber-600" />
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={newMemberForm.dateOfBirth}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, dateOfBirth: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-amber-600" />
                  Email <span className="text-slate-400 font-normal text-xs ml-1">(optional)</span>
                </label>
                <input
                  type="email"
                  value={newMemberForm.email}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                  placeholder="member@example.com"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <p className="mt-1 text-xs text-slate-500">If left blank, the member cannot log in until an email is added to their profile.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-amber-600" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={newMemberForm.phone}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-amber-600" />
                  Address
                </label>
                <input
                  type="text"
                  value={newMemberForm.address}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, address: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Branch *</label>
                  {isSuperAdmin ? (
                    <select
                      value={newMemberForm.branchId}
                      onChange={(e) => setNewMemberForm({ ...newMemberForm, branchId: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    >
                      <option value="">Select branch</option>
                      {branches.map((branch) => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={branches.find(b => b.id === member.branch_id)?.name || 'Your Branch'}
                      readOnly
                      className="w-full px-4 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-600 cursor-not-allowed"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Role *</label>
                  <select
                    value={newMemberForm.role}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, role: e.target.value as Member['role'] })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="Member">Member</option>
                    <option value="Secretary">Secretary</option>
                    <option value="Treasurer">Treasurer</option>
                    <option value="Branch Admin">Branch Admin</option>
                    <option value="Admin Assistant">Admin Assistant</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>
              </div>

              {registrationMode === 'account' && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="autoApprove"
                    checked={newMemberForm.autoApprove}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, autoApprove: e.target.checked })}
                    className="w-4 h-4 text-amber-600 focus:ring-amber-500 border-slate-300 rounded"
                  />
                  <label htmlFor="autoApprove" className="text-sm text-slate-700">
                    Auto-approve member (skip pending status)
                  </label>
                </div>
              )}

              {/* Password section — account mode only */}
              {registrationMode === 'account' && <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-semibold text-slate-800">Set Member Password</h3>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  Optionally set a password for the member now. If left blank, the member must use "First time? Set up your password" on the login page.
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Password (Optional)</label>
                    <div className="relative">
                      <input
                        type={showNewMemberPassword ? 'text' : 'password'}
                        value={newMemberPassword}
                        onChange={(e) => setNewMemberPassword(e.target.value)}
                        className="w-full px-4 py-2 pr-10 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                        placeholder="Leave blank to let member set their own"
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewMemberPassword(!showNewMemberPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewMemberPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  {newMemberPassword && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Confirm Password</label>
                      <div className="relative">
                        <input
                          type={showNewMemberConfirmPassword ? 'text' : 'password'}
                          value={newMemberConfirmPassword}
                          onChange={(e) => setNewMemberConfirmPassword(e.target.value)}
                          className="w-full px-4 py-2 pr-10 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                          placeholder="Re-enter password"
                          minLength={6}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewMemberConfirmPassword(!showNewMemberConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showNewMemberConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addMemberLoading}
                  className={`flex-1 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50 ${
                    registrationMode === 'record'
                      ? 'bg-slate-700 hover:bg-slate-800'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {addMemberLoading
                    ? 'Saving...'
                    : registrationMode === 'record'
                    ? 'Add to Records'
                    : 'Register Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFinancialModal && selectedMemberForPrint && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Financial Records - {selectedMemberForPrint.name}</h2>
              <button
                onClick={() => setShowFinancialModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Contribution Type</label>
                <select
                  value={selectedContributionType}
                  onChange={(e) => setSelectedContributionType(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Types</option>
                  {contributionTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Years</option>
                  {getAvailableYears().map((year) => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => window.print()}
                  className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
                >
                  <Printer className="w-5 h-5" />
                  Print Report
                </button>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 mb-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Summary by Type</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Object.entries(getContributionsByType()).map(([type, data]) => (
                  <div key={type} className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-4">
                    <p className="text-sm text-slate-600 font-medium mb-1">{type}</p>
                    <p className="text-2xl font-bold text-amber-700">{formatCurrency(data.amount)}</p>
                    <p className="text-xs text-slate-500">{data.count} transaction{data.count !== 1 ? 's' : ''}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-900">
                  Contribution History
                  {(selectedContributionType !== 'all' || selectedYear !== 'all') && (
                    <span className="text-sm font-normal text-slate-600 ml-2">
                      (Filtered: {selectedContributionType !== 'all' ? selectedContributionType : ''}
                      {selectedContributionType !== 'all' && selectedYear !== 'all' ? ' - ' : ''}
                      {selectedYear !== 'all' ? selectedYear : ''})
                    </span>
                  )}
                </h3>
                <div className="text-right">
                  <p className="text-sm text-slate-600">Filtered Total</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(getFilteredTotal())}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr className="border-b-2 border-slate-300">
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Date</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Type</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Method</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Reference</th>
                      <th className="text-right py-3 px-4 text-sm font-bold text-slate-700">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getFilteredContributions().map((contribution) => (
                      <tr key={contribution.id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="py-3 px-4 text-sm">{formatDate(contribution.date)}</td>
                        <td className="py-3 px-4 text-sm">
                          <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                            {contribution.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm">{contribution.payment_method}</td>
                        <td className="py-3 px-4 text-sm font-mono text-xs">{contribution.reference_number || '-'}</td>
                        <td className="py-3 px-4 text-sm text-right font-bold text-green-600">{formatCurrency(contribution.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50">
                    <tr className="border-t-2 border-slate-300">
                      <td colSpan={4} className="py-3 px-4 text-sm font-bold text-slate-900 text-right">TOTAL:</td>
                      <td className="py-3 px-4 text-lg font-bold text-green-600 text-right">
                        {formatCurrency(getFilteredTotal())}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {getFilteredContributions().length === 0 && (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">No contributions found for the selected filters</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search members..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {isSuperAdmin && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white min-w-[160px]"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg transition-colors ${
                filter === 'all'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('pending')}
              className={`px-4 py-2 rounded-lg transition-colors ${
                filter === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Pending
            </button>
            <button
              onClick={() => setFilter('approved')}
              className={`px-4 py-2 rounded-lg transition-colors ${
                filter === 'approved'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Approved
            </button>
            <button
              onClick={() => setFilter('rejected')}
              className={`px-4 py-2 rounded-lg transition-colors ${
                filter === 'rejected'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Rejected
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMembers.map((m) => (
            <div
              key={m.id}
              className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex gap-4 items-start mb-3">
                {(m.profile_picture || m.profile_photo_url) ? (
                  <img
                    src={m.profile_picture || m.profile_photo_url}
                    alt={m.name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-amber-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-100 to-amber-200 flex items-center justify-center">
                    <span className="text-amber-700 font-bold text-xl">{m.name.charAt(0)}</span>
                  </div>
                )}
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      {canViewFinancials && m.status === 'approved' ? (
                        <button
                          onClick={() => loadMemberFinancials(m.id)}
                          className="text-left hover:text-amber-600 transition-colors"
                          disabled={loadingFinancials}
                        >
                          <h3 className="text-lg font-bold text-slate-900 hover:text-amber-600 flex items-center gap-2">
                            {m.name}
                            <FileText className="w-4 h-4" />
                          </h3>
                          <p className="text-sm text-slate-500">{m.branches?.name}</p>
                        </button>
                      ) : (
                        <div>
                          <h3 className="text-lg font-bold text-slate-900">{m.name}</h3>
                          <p className="text-sm text-slate-500">{m.branches?.name}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          m.status === 'approved'
                            ? 'bg-green-100 text-green-700'
                            : m.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {m.status}
                      </span>
                      {m.record_only && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
                          Record Only
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Mail className="w-4 h-4" />
                  {m.email || <span className="italic text-slate-400">No email</span>}
                </div>
                {m.phone && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Phone className="w-4 h-4" />
                    {m.phone}
                  </div>
                )}
                {m.address && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <MapPin className="w-4 h-4" />
                    {m.address}
                  </div>
                )}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm text-slate-600">Role:</span>
                  {member.role === 'Super Admin' && m.status === 'approved' ? (
                    <select
                      value={m.role}
                      onChange={(e) => updateMemberRole(m.id, e.target.value as Member['role'])}
                      className="text-sm px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="Member">Member</option>
                      <option value="Secretary">Secretary</option>
                      <option value="Treasurer">Treasurer</option>
                      <option value="Branch Admin">Branch Admin</option>
                      <option value="Admin Assistant">Admin Assistant</option>
                      <option value="Super Admin">Super Admin</option>
                    </select>
                  ) : (
                    <span className="text-sm font-medium text-amber-700">{m.role}</span>
                  )}
                </div>
              </div>

              {m.status === 'pending' && !m.record_only && (
                <div className="flex gap-2">
                  <button
                    onClick={() => approveMember(m.id)}
                    className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    onClick={() => rejectMember(m.id)}
                    className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                    Reject
                  </button>
                </div>
              )}

              {m.record_only && (member.role === 'Super Admin' || member.role === 'Branch Admin') && (
                <div className="border-t border-slate-100 pt-3 mt-1">
                  {m.claim_token ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <p className="text-xs text-amber-700 font-medium mb-1">Claim Token (share with member):</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-center font-mono font-bold text-lg tracking-widest bg-white border border-amber-300 rounded px-3 py-1 text-amber-800">
                          {m.claim_token}
                        </code>
                        <button
                          onClick={() => revokeClaimToken(m.id)}
                          title="Revoke token"
                          className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-amber-600 mt-1">Member uses this on the login page under "Already in the records?"</p>
                    </div>
                  ) : (
                    <button
                      onClick={() => generateClaimToken(m.id, m.name)}
                      className="w-full flex items-center justify-center gap-2 border border-slate-300 hover:border-amber-400 hover:bg-amber-50 text-slate-600 hover:text-amber-700 px-3 py-2 rounded-lg text-sm transition-colors"
                    >
                      <Link2 className="w-4 h-4" />
                      Generate Claim Token
                    </button>
                  )}
                </div>
              )}

              {(member.role === 'Super Admin' || member.role === 'Branch Admin') && (
                <div className="pt-3 mt-1 border-t border-slate-100">
                  <button
                    onClick={() => setMemberToRemove({ id: m.id, name: m.name })}
                    className="w-full flex items-center justify-center gap-2 text-red-500 hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 px-3 py-2 rounded-lg text-sm transition-colors"
                  >
                    <X className="w-4 h-4" />
                    Remove Member
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {filteredMembers.length === 0 && (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No members found</p>
          </div>
        )}
      </div>
    </div>

    {memberToRemove && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 no-print">
        <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
          <div className="flex items-start gap-4 mb-5">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
              <X className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Remove Member</h3>
              <p className="text-sm text-slate-600 mt-1">
                Are you sure you want to remove <strong>{memberToRemove.name}</strong> from the system? This will permanently delete their member record, including all associated data.
              </p>
            </div>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-5 text-sm text-red-700">
            This action cannot be undone. Attendance records and contributions linked to this member will also be removed.
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setMemberToRemove(null)}
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors text-slate-700"
            >
              Cancel
            </button>
            <button
              onClick={removeMember}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors font-medium"
            >
              Yes, Remove
            </button>
          </div>
        </div>
      </div>
    )}

    {selectedMemberForPrint && (
      <div id="printable-area" className="hidden print:block p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Financial Record</h1>
          <p className="text-slate-600">Generated on {formatDate(new Date().toISOString())}</p>
          {(selectedContributionType !== 'all' || selectedYear !== 'all') && (
            <p className="text-sm text-slate-600 mt-2">
              Filter: {selectedContributionType !== 'all' ? selectedContributionType : 'All Types'}
              {' - '}
              {selectedYear !== 'all' ? selectedYear : 'All Years'}
            </p>
          )}
        </div>

        <div className="border-2 border-slate-300 rounded-lg p-6 mb-6">
          <div className="flex items-start gap-6 mb-6">
            {(selectedMemberForPrint.profile_picture || selectedMemberForPrint.profile_photo_url) ? (
              <img
                src={selectedMemberForPrint.profile_picture || selectedMemberForPrint.profile_photo_url}
                alt={selectedMemberForPrint.name}
                className="w-32 h-32 rounded-full object-cover border-4 border-amber-200"
              />
            ) : (
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                <span className="text-white font-bold text-4xl">{selectedMemberForPrint.name.charAt(0)}</span>
              </div>
            )}

            <div className="flex-1">
              <h2 className="text-2xl font-bold text-slate-900 mb-4">{selectedMemberForPrint.name}</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600 font-medium">Email</p>
                  <p className="text-slate-900">{selectedMemberForPrint.email}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 font-medium">Phone</p>
                  <p className="text-slate-900">{selectedMemberForPrint.phone || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 font-medium">Branch</p>
                  <p className="text-slate-900">{selectedMemberForPrint.branch_name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 font-medium">Address</p>
                  <p className="text-slate-900">{selectedMemberForPrint.address || 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t-2 border-slate-300 pt-4 mb-4">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
              {Object.entries(getContributionsByType()).map(([type, data]) => (
                <div key={type} className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-3 text-center">
                  <p className="text-xs text-slate-600 font-medium mb-1">{type}</p>
                  <p className="text-xl font-bold text-amber-700">{formatCurrency(data.amount)}</p>
                  <p className="text-xs text-slate-500">{data.count} transaction{data.count !== 1 ? 's' : ''}</p>
                </div>
              ))}
            </div>
            <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 text-center">
              <p className="text-sm text-slate-600 font-medium mb-1">
                {(selectedContributionType !== 'all' || selectedYear !== 'all') ? 'Filtered Total' : 'Grand Total'}
              </p>
              <p className="text-4xl font-bold text-green-600">{formatCurrency(getFilteredTotal())}</p>
              <p className="text-sm text-slate-500 mt-1">{getFilteredContributions().length} transaction{getFilteredContributions().length !== 1 ? 's' : ''}</p>
            </div>
          </div>

          <h3 className="text-xl font-bold text-slate-900 mb-4">Contribution History</h3>
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-slate-300">
                <th className="text-left py-2 px-2 text-sm font-bold text-slate-700">Date</th>
                <th className="text-left py-2 px-2 text-sm font-bold text-slate-700">Type</th>
                <th className="text-left py-2 px-2 text-sm font-bold text-slate-700">Method</th>
                <th className="text-left py-2 px-2 text-sm font-bold text-slate-700">Reference</th>
                <th className="text-right py-2 px-2 text-sm font-bold text-slate-700">Amount</th>
              </tr>
            </thead>
            <tbody>
              {getFilteredContributions().map((contribution) => (
                <tr key={contribution.id} className="border-b border-slate-200">
                  <td className="py-2 px-2 text-sm">{formatDate(contribution.date)}</td>
                  <td className="py-2 px-2 text-sm">{contribution.type}</td>
                  <td className="py-2 px-2 text-sm">{contribution.payment_method}</td>
                  <td className="py-2 px-2 text-sm font-mono text-xs">{contribution.reference_number || '-'}</td>
                  <td className="py-2 px-2 text-sm text-right font-bold">{formatCurrency(contribution.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300">
                <td colSpan={4} className="py-3 px-2 text-sm font-bold text-slate-900 text-right">TOTAL:</td>
                <td className="py-3 px-2 text-lg font-bold text-green-600 text-right">
                  {formatCurrency(getFilteredTotal())}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="text-center text-sm text-slate-600 mt-8 border-t border-slate-300 pt-4">
          <p>This is an official financial record generated by the church management system.</p>
          <p className="mt-2">For inquiries, please contact church administration.</p>
        </div>
      </div>
    )}
  </>
  );
}
