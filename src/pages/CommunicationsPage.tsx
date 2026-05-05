import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { Mail, Send, MessageSquare, Filter, Clock, CheckCircle, XCircle } from 'lucide-react';

interface Communication {
  id: string;
  subject: string;
  message: string;
  type: 'email' | 'sms';
  recipient_filter: 'all' | 'branch' | 'role';
  branch_id: string | null;
  role: string | null;
  recipient_count: number;
  status: 'pending' | 'sent' | 'failed';
  sent_at: string | null;
  created_at: string;
}

interface CommunicationsPageProps {
  member: Member;
}

export function CommunicationsPage({ member }: CommunicationsPageProps) {
  const [communications, setCommunications] = useState<Communication[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [recipientCount, setRecipientCount] = useState(0);

  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    type: 'email' as 'email' | 'sms',
    recipient_filter: 'all' as 'all' | 'branch' | 'role',
    branch_id: '',
    role: ''
  });

  useEffect(() => {
    loadCommunications();
    loadBranches();
  }, []);

  useEffect(() => {
    calculateRecipients();
  }, [formData.recipient_filter, formData.branch_id, formData.role]);

  const loadCommunications = async () => {
    const { data } = await supabase
      .from('communications')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setCommunications(data);
    setLoading(false);
  };

  const loadBranches = async () => {
    const { data } = await supabase.from('branches').select('id, name').order('name');
    if (data) setBranches(data);
  };

  const calculateRecipients = async () => {
    let query = supabase
      .from('members')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved');

    if (formData.recipient_filter === 'branch' && formData.branch_id) {
      query = query.eq('branch_id', formData.branch_id);
    } else if (formData.recipient_filter === 'role' && formData.role) {
      query = query.eq('role', formData.role);
    }

    const { count } = await query;
    setRecipientCount(count || 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSending(true);

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      const { error: insertError } = await supabase
        .from('communications')
        .insert([{
          sent_by: userData.user.id,
          subject: formData.subject,
          message: formData.message,
          type: formData.type,
          recipient_filter: formData.recipient_filter,
          branch_id: formData.branch_id || null,
          role: formData.role || null,
          recipient_count: recipientCount,
          status: 'sent',
          sent_at: new Date().toISOString()
        }]);

      if (insertError) throw insertError;

      setSuccess(`Message queued successfully! It will be sent to ${recipientCount} recipient(s).`);
      setFormData({
        subject: '',
        message: '',
        type: 'email',
        recipient_filter: 'all',
        branch_id: '',
        role: ''
      });
      loadCommunications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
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
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Communications</h1>
        <p className="text-slate-600">Send messages to members via email or SMS</p>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <XCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          {success}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-lg p-6 border border-amber-100 mb-6">
        <h2 className="text-xl font-bold text-slate-900 mb-4">Send New Message</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Message Type</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  value="email"
                  checked={formData.type === 'email'}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as 'email' })}
                  className="w-4 h-4 text-amber-600"
                />
                <Mail className="w-5 h-5 text-amber-600" />
                <span>Email</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  value="sms"
                  checked={formData.type === 'sms'}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as 'sms' })}
                  className="w-4 h-4 text-amber-600"
                />
                <MessageSquare className="w-5 h-5 text-amber-600" />
                <span>SMS</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-600" />
              Recipients
            </label>
            <select
              value={formData.recipient_filter}
              onChange={(e) => setFormData({ ...formData, recipient_filter: e.target.value as 'all' | 'branch' | 'role' })}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
            >
              <option value="all">All Members</option>
              <option value="branch">Specific Branch</option>
              <option value="role">Specific Role</option>
            </select>
          </div>

          {formData.recipient_filter === 'branch' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Select Branch</label>
              <select
                value={formData.branch_id}
                onChange={(e) => setFormData({ ...formData, branch_id: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                required
              >
                <option value="">Select a branch</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </div>
          )}

          {formData.recipient_filter === 'role' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Select Role</label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
                required
              >
                <option value="">Select a role</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admin Assistant">Admin Assistant</option>
                <option value="Branch Admin">Branch Admin</option>
                <option value="Treasurer">Treasurer</option>
                <option value="Secretary">Secretary</option>
                <option value="Member">Member</option>
              </select>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <p className="text-sm text-slate-700">
              <strong>Estimated Recipients:</strong> {recipientCount} member(s)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Subject</label>
            <input
              type="text"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50"
              placeholder="Message subject"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Message</label>
            <textarea
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50 resize-none h-32"
              placeholder="Type your message here..."
              required
            />
            {formData.type === 'sms' && (
              <p className="text-xs text-slate-500 mt-1">
                Character count: {formData.message.length} (SMS messages are typically limited to 160 characters)
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={sending || recipientCount === 0}
            className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-semibold py-3 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg flex items-center justify-center gap-2"
          >
            <Send className="w-5 h-5" />
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6 border border-amber-100">
        <h2 className="text-xl font-bold text-slate-900 mb-4">Message History</h2>

        <div className="space-y-4">
          {communications.map((comm) => (
            <div key={comm.id} className="border border-slate-200 rounded-lg p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{comm.subject}</h3>
                  <div className="flex items-center gap-3 text-sm text-slate-600 mt-1">
                    <span className="flex items-center gap-1">
                      {comm.type === 'email' ? <Mail className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                      {comm.type.toUpperCase()}
                    </span>
                    <span>{comm.recipient_count} recipients</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {new Date(comm.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  comm.status === 'sent' ? 'bg-green-100 text-green-700' :
                  comm.status === 'failed' ? 'bg-red-100 text-red-700' :
                  'bg-yellow-100 text-yellow-700'
                }`}>
                  {comm.status}
                </span>
              </div>
              <p className="text-slate-700 text-sm">{comm.message}</p>
              {comm.recipient_filter !== 'all' && (
                <div className="mt-2 text-xs text-slate-500">
                  Filtered by: {comm.recipient_filter}
                </div>
              )}
            </div>
          ))}

          {communications.length === 0 && (
            <div className="text-center py-12">
              <Mail className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <p className="text-slate-600">No messages sent yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
