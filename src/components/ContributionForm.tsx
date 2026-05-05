import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, DollarSign } from 'lucide-react';

interface Contribution {
  id: string;
  amount: number;
  type: 'tithe' | 'offering' | 'donation' | 'passover_cloth' | 'passover_show' | 'atonement_cloth' | 'atonement_show' | 'purim' | 'yearly_goal' | 'funeral' | 'wedding' | 'building' | 'other';
  date: string;
}

interface ContributionFormProps {
  memberId: string;
  onSuccess: (contribution: Contribution) => void;
}

export function ContributionForm({ memberId, onSuccess }: ContributionFormProps) {
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<Contribution['type']>('tithe');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Card' | 'PayPal' | 'Other'>('Cash');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);

    try {
      const { data, error: err } = await supabase
        .from('contributions')
        .insert([
          {
            member_id: memberId,
            amount: parseFloat(amount),
            type,
            payment_method: paymentMethod,
            notes: notes || null,
            date: new Date().toISOString().split('T')[0],
          },
        ])
        .select()
        .single();

      if (err) throw err;
      onSuccess(data);
      setAmount('');
      setNotes('');
      setType('tithe');
      setPaymentMethod('Cash');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Amount</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">$</span>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full pl-8 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
              placeholder="0.00"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Contribution['type'])}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
          >
            <option value="tithe">Tithes</option>
            <option value="passover_cloth">Passover Cloths</option>
            <option value="yearly_goal">Yearly Goal</option>
            <option value="passover_show">Passover Show</option>
            <option value="atonement_cloth">Atonement Cloths</option>
            <option value="atonement_show">Atonement Show</option>
            <option value="purim">Purim</option>
            <option value="funeral">Funeral</option>
            <option value="wedding">Wedding</option>
            <option value="offering">Offering</option>
            <option value="donation">Donation</option>
            <option value="building">Building Fund</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | 'Bank Transfer' | 'Card' | 'PayPal' | 'Other')}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50"
          >
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Card">Card</option>
            <option value="PayPal">PayPal</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50 resize-none h-20"
            placeholder="Add any notes..."
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
            Contribution recorded successfully!
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          {loading ? 'Recording...' : 'Record Contribution'}
        </button>
      </form>
    </div>
  );
}
