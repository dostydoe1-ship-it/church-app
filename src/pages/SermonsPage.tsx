import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { BookOpen, Plus, Play, Calendar, User, Globe } from 'lucide-react';

interface SermonsPageProps {
  member: Member;
}

export function SermonsPage({ member }: SermonsPageProps) {
  const [sermons, setSermons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    speaker: '',
    date: new Date().toISOString().split('T')[0],
    video_url: '',
    audio_url: '',
    scripture_reference: ''
  });

  const canManageSermons = ['Super Admin', 'Branch Admin'].includes(member.role);
  const isSuperAdmin = member.role === 'Super Admin';

  useEffect(() => {
    loadSermons();
  }, [member]);

  const loadSermons = async () => {
    try {
      // RLS handles scoping automatically
      const { data } = await supabase
        .from('sermons')
        .select('*, branches:branch_id (name)')
        .order('date', { ascending: false });

      setSermons(data || []);
    } catch (error) {
      console.error('Error loading sermons:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const { error } = await supabase.from('sermons').insert({
        ...formData,
        branch_id: member.branch_id,
        uploaded_by: member.user_id
      });

      if (error) throw error;

      setShowAddForm(false);
      setFormData({
        title: '',
        description: '',
        speaker: '',
        date: new Date().toISOString().split('T')[0],
        video_url: '',
        audio_url: '',
        scripture_reference: ''
      });
      loadSermons();
      alert('Sermon added successfully!');
    } catch (error) {
      console.error('Error adding sermon:', error);
      alert('Failed to add sermon');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Sermons & Media</h1>
          <p className="text-slate-600">Access past sermons and teachings</p>
        </div>
        {canManageSermons && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Sermon
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-4">Add New Sermon</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Sermon Title</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Speaker</label>
                <input
                  type="text"
                  value={formData.speaker}
                  onChange={(e) => setFormData({ ...formData, speaker: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Date</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Video URL (Optional)</label>
                <input
                  type="url"
                  value={formData.video_url}
                  onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="https://youtube.com/..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Audio URL (Optional)</label>
                <input
                  type="url"
                  value={formData.audio_url}
                  onChange={(e) => setFormData({ ...formData, audio_url: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Scripture Reference</label>
              <input
                type="text"
                value={formData.scripture_reference}
                onChange={(e) => setFormData({ ...formData, scripture_reference: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="e.g., John 3:16"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Add Sermon
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-6 py-2 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sermons.map((sermon) => (
          <div
            key={sermon.id}
            className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden hover:shadow-lg transition-shadow"
          >
            <div className="bg-amber-100 h-48 flex items-center justify-center">
              <BookOpen className="w-16 h-16 text-amber-600" />
            </div>

            <div className="p-6">
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-xl font-bold text-slate-900">{sermon.title}</h3>
                {isSuperAdmin && (
                  <span className="ml-2 shrink-0 px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-medium flex items-center gap-1">
                    {sermon.branch_id ? (
                      <>{sermon.branches?.name || 'Branch'}</>
                    ) : (
                      <><Globe className="w-3 h-3" /> Global</>
                    )}
                  </span>
                )}
              </div>
              <p className="text-slate-600 text-sm mb-4 line-clamp-2">{sermon.description}</p>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <User className="w-4 h-4" />
                  {sermon.speaker}
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Calendar className="w-4 h-4" />
                  {new Date(sermon.date).toLocaleDateString()}
                </div>
                {sermon.scripture_reference && (
                  <div className="text-sm text-amber-700 font-medium">
                    {sermon.scripture_reference}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                {sermon.video_url && (
                  <a
                    href={sermon.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    Watch
                  </a>
                )}
                {sermon.audio_url && (
                  <a
                    href={sermon.audio_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-lg transition-colors"
                  >
                    Listen
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
