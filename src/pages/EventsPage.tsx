import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member, Event } from '../types';
import { Calendar, Plus, MapPin, Clock, Globe } from 'lucide-react';

interface EventsPageProps {
  member: Member;
}

export function EventsPage({ member }: EventsPageProps) {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    event_type: 'Other' as Event['event_type'],
    start_date: '',
    end_date: '',
    location: ''
  });

  const canManageEvents = ['Super Admin', 'Branch Admin'].includes(member.role);
  const isSuperAdmin = member.role === 'Super Admin';

  useEffect(() => {
    loadEvents();
  }, [member]);

  const loadEvents = async () => {
    try {
      // RLS handles scoping — Super Admin sees all, others see global + own branch
      const { data } = await supabase
        .from('events')
        .select('*, branches:branch_id (name)')
        .order('start_date', { ascending: true });

      setEvents(data || []);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const { error } = await supabase.from('events').insert({
        ...formData,
        branch_id: member.branch_id,
        created_by: member.user_id
      });

      if (error) throw error;

      setShowAddForm(false);
      setFormData({
        title: '',
        description: '',
        event_type: 'Other',
        start_date: '',
        end_date: '',
        location: ''
      });
      loadEvents();
      alert('Event created successfully!');
    } catch (error) {
      console.error('Error creating event:', error);
      alert('Failed to create event');
    }
  };

  const registerForEvent = async (eventId: string) => {
    try {
      const { data: memberData } = await supabase
        .from('members')
        .select('id')
        .eq('user_id', member.user_id)
        .single();

      const { error } = await supabase.from('event_registrations').insert({
        event_id: eventId,
        member_id: memberData?.id,
        status: 'registered'
      });

      if (error) {
        if (error.code === '23505') {
          alert('You are already registered for this event');
        } else {
          throw error;
        }
      } else {
        alert('Successfully registered for event!');
      }
    } catch (error) {
      console.error('Error registering for event:', error);
      alert('Failed to register for event');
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
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Church Events</h1>
          <p className="text-slate-600">Manage and register for upcoming events</p>
        </div>
        {canManageEvents && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
            Create Event
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-4">Create New Event</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Event Title</label>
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
                <label className="block text-sm font-medium text-slate-700 mb-2">Event Type</label>
                <select
                  value={formData.event_type}
                  onChange={(e) => setFormData({ ...formData, event_type: e.target.value as any })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="Passover">Passover</option>
                  <option value="Pentecost">Pentecost</option>
                  <option value="Atonement">Atonement</option>
                  <option value="Purim">Purim</option>
                  <option value="Sabbath">Sabbath</option>
                  <option value="Conference">Conference</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Start Date & Time</label>
                <input
                  type="datetime-local"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">End Date & Time</label>
                <input
                  type="datetime-local"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Create Event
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
        {events.map((event) => (
          <div
            key={event.id}
            className="bg-white rounded-xl shadow-md border border-slate-100 p-6 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-start justify-between mb-4">
              <span className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium">
                {event.event_type}
              </span>
              <div className="flex items-center gap-2">
                {isSuperAdmin && (
                  <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-medium flex items-center gap-1">
                    {event.branch_id ? (
                      <>{event.branches?.name || 'Branch'}</>
                    ) : (
                      <><Globe className="w-3 h-3" /> Global</>
                    )}
                  </span>
                )}
                <Calendar className="w-5 h-5 text-amber-600" />
              </div>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mb-2">{event.title}</h3>
            <p className="text-slate-600 text-sm mb-4 line-clamp-2">{event.description}</p>

            <div className="space-y-2 mb-4">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Clock className="w-4 h-4" />
                {new Date(event.start_date).toLocaleString()}
              </div>
              {event.location && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin className="w-4 h-4" />
                  {event.location}
                </div>
              )}
            </div>

            <button
              onClick={() => registerForEvent(event.id)}
              className="w-full bg-amber-100 hover:bg-amber-200 text-amber-700 font-medium py-2 rounded-lg transition-colors"
            >
              Register
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
