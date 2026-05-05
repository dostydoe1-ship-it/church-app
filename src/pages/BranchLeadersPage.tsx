import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { Users, Plus, Edit, Trash2, Eye, EyeOff, Save, X, Phone, Mail } from 'lucide-react';

interface BranchLeader {
  id: string;
  branch_id: string;
  member_id: string;
  title: string;
  description: string | null;
  photo_url: string | null;
  phone: string | null;
  email: string | null;
  is_public: boolean;
  display_order: number;
  member?: {
    name: string;
    email: string;
    phone: string | null;
  };
  branch?: {
    name: string;
  };
}

interface BranchLeadersPageProps {
  member: Member;
}

export function BranchLeadersPage({ member }: BranchLeadersPageProps) {
  const [leaders, setLeaders] = useState<BranchLeader[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    branch_id: '',
    member_id: '',
    title: '',
    description: '',
    photo_url: '',
    phone: '',
    email: '',
    is_public: false,
    display_order: 0
  });

  useEffect(() => {
    loadLeaders();
    loadBranches();
    loadMembers();
  }, []);

  const loadLeaders = async () => {
    const { data } = await supabase
      .from('branch_leaders')
      .select(`
        *,
        member:members(name, email, phone),
        branch:branches(name)
      `)
      .order('display_order');

    if (data) setLeaders(data as any);
    setLoading(false);
  };

  const loadBranches = async () => {
    const { data } = await supabase.from('branches').select('id, name').order('name');
    if (data) setBranches(data);
  };

  const loadMembers = async () => {
    const { data } = await supabase
      .from('members')
      .select('*')
      .eq('status', 'approved')
      .order('name');
    if (data) setMembers(data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from('branch_leaders')
          .update(formData)
          .eq('id', editingId);

        if (updateError) throw updateError;
        setSuccess('Branch leader updated successfully!');
      } else {
        const { error: insertError } = await supabase
          .from('branch_leaders')
          .insert([formData]);

        if (insertError) throw insertError;
        setSuccess('Branch leader added successfully!');
      }

      resetForm();
      loadLeaders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleEdit = (leader: BranchLeader) => {
    setFormData({
      branch_id: leader.branch_id,
      member_id: leader.member_id,
      title: leader.title,
      description: leader.description || '',
      photo_url: leader.photo_url || '',
      phone: leader.phone || '',
      email: leader.email || '',
      is_public: leader.is_public,
      display_order: leader.display_order
    });
    setEditingId(leader.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to remove this branch leader?')) return;

    try {
      const { error } = await supabase
        .from('branch_leaders')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setSuccess('Branch leader removed successfully!');
      loadLeaders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete leader');
    }
  };

  const togglePublic = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('branch_leaders')
        .update({ is_public: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      loadLeaders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility');
    }
  };

  const resetForm = () => {
    setFormData({
      branch_id: '',
      member_id: '',
      title: '',
      description: '',
      photo_url: '',
      phone: '',
      email: '',
      is_public: false,
      display_order: 0
    });
    setEditingId(null);
    setShowForm(false);
  };

  if (member.role !== 'Super Admin') {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">You don't have permission to access this page.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Branch Leaders</h1>
          <p className="text-slate-600">Manage and share branch leader information</p>
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Leader
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          {success}
        </div>
      )}

      {showForm && (
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-amber-100 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-900">
              {editingId ? 'Edit Branch Leader' : 'Add Branch Leader'}
            </h2>
            <button onClick={resetForm} className="text-slate-500 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Branch</label>
                <select
                  value={formData.branch_id}
                  onChange={(e) => setFormData({ ...formData, branch_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                  required
                >
                  <option value="">Select branch</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Member</label>
                <select
                  value={formData.member_id}
                  onChange={(e) => setFormData({ ...formData, member_id: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                  required
                >
                  <option value="">Select member</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} - {m.role}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Title</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                placeholder="e.g., Branch Leader, Pastor, Elder"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 resize-none h-20"
                placeholder="Brief bio or description..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Contact Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                  placeholder="+49 123 456 7890"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Contact Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                  placeholder="email@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Photo URL</label>
                <input
                  type="url"
                  value={formData.photo_url}
                  onChange={(e) => setFormData({ ...formData, photo_url: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Display Order</label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_public"
                checked={formData.is_public}
                onChange={(e) => setFormData({ ...formData, is_public: e.target.checked })}
                className="w-4 h-4 text-amber-600 border-slate-300 rounded focus:ring-amber-500"
              />
              <label htmlFor="is_public" className="text-sm font-medium text-slate-700">
                Make this leader visible to the public
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Save className="w-5 h-5" />
              {editingId ? 'Update Leader' : 'Add Leader'}
            </button>
          </form>
        </div>
      )}

      <div className="grid gap-4">
        {leaders.map((leader) => (
          <div key={leader.id} className="bg-white rounded-xl shadow-md p-6 border border-amber-100">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  {leader.photo_url && (
                    <img
                      src={leader.photo_url}
                      alt={leader.member?.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-amber-200"
                    />
                  )}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{leader.member?.name}</h3>
                    <p className="text-amber-700 font-medium">{leader.title}</p>
                    <p className="text-sm text-slate-600">{leader.branch?.name}</p>
                  </div>
                </div>

                {leader.description && (
                  <p className="text-slate-700 mb-3">{leader.description}</p>
                )}

                <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                  {leader.phone && (
                    <div className="flex items-center gap-1">
                      <Phone className="w-4 h-4" />
                      {leader.phone}
                    </div>
                  )}
                  {leader.email && (
                    <div className="flex items-center gap-1">
                      <Mail className="w-4 h-4" />
                      {leader.email}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => togglePublic(leader.id, leader.is_public)}
                  className={`p-2 rounded-lg transition-colors ${
                    leader.is_public
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  title={leader.is_public ? 'Public' : 'Private'}
                >
                  {leader.is_public ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => handleEdit(leader)}
                  className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                >
                  <Edit className="w-5 h-5" />
                </button>
                <button
                  onClick={() => handleDelete(leader.id)}
                  className="p-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {leaders.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-amber-100">
            <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-600">No branch leaders added yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
