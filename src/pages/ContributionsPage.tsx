import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { DollarSign, Plus, Filter, Download, TrendingUp, Printer, X, FileText, Search, RefreshCw, Calendar, Trash2 } from 'lucide-react';

interface ContributionsPageProps {
  member: Member;
}

const contributionTypeOptions = [
  { value: 'tithe', label: 'Tithes' },
  { value: 'passover_cloth', label: 'Passover Cloths' },
  { value: 'yearly_goal', label: 'Yearly Goal' },
  { value: 'passover_show', label: 'Passover Show' },
  { value: 'atonement_cloth', label: 'Atonement Cloths' },
  { value: 'atonement_show', label: 'Atonement Show' },
  { value: 'purim', label: 'Purim' },
  { value: 'funeral', label: 'Funeral' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'offering', label: 'Offering' },
  { value: 'donation', label: 'Donation' },
  { value: 'building', label: 'Building Fund' },
  { value: 'other', label: 'Other' }
];

export function ContributionsPage({ member }: ContributionsPageProps) {
  const [contributions, setContributions] = useState<any[]>([]);
  const [allMembers, setAllMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [selectedContributionType, setSelectedContributionType] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<string>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('date-desc');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [referenceFilter, setReferenceFilter] = useState<string>('');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [branches, setBranches] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    member_id: '',
    type: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    payment_method: 'Cash' as 'Cash' | 'Bank Transfer' | 'Card' | 'PayPal' | 'Other',
    reference_number: '',
    notes: ''
  });

  const isSuperAdmin = member.role === 'Super Admin';
  const canManageForBranch = ['Super Admin', 'Branch Admin', 'Treasurer'].includes(member.role);
  const canRecordContributions = true;

  useEffect(() => {
    loadContributions();
    if (canManageForBranch) {
      loadAllMembers();
    }
    if (isSuperAdmin) {
      supabase.from('branches').select('id, name').order('name').then(({ data }) => setBranches(data || []));
    }
  }, [member]);

  const loadAllMembers = async () => {
    try {
      let query = supabase
        .from('members')
        .select('id, name, email, branch_id')
        .eq('status', 'approved')
        .order('name');

      // Non-super-admins only see their own branch
      if (!isSuperAdmin) {
        query = query.eq('branch_id', member.branch_id);
      }

      const { data } = await query;
      setAllMembers(data || []);
    } catch (error) {
      console.error('Error loading members:', error);
    }
  };

  const loadContributions = async () => {
    try {
      let query = supabase
        .from('contributions')
        .select(`*, members:member_id (name, branches:branch_id (name))`)
        .order('date', { ascending: false });

      if (member.role === 'Member') {
        const { data: memberData } = await supabase
          .from('members')
          .select('id')
          .eq('user_id', member.user_id)
          .single();

        if (memberData) {
          query = query.eq('member_id', memberData.id);
        }
      }
      // RLS already scopes Branch Admin / Treasurer to their branch automatically

      const { data } = await query;
      setContributions(data || []);
    } catch (error) {
      console.error('Error loading contributions:', error);
    } finally {
      setLoading(false);
    }
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      let targetMemberId = formData.member_id;

      if (!targetMemberId) {
        const { data: memberData } = await supabase
          .from('members')
          .select('id')
          .eq('user_id', member.user_id)
          .single();

        targetMemberId = memberData?.id;
      }

      if (!targetMemberId) {
        alert('Could not identify member. Please try again.');
        return;
      }

      const memberBranch = formData.member_id
        ? allMembers.find(m => m.id === formData.member_id)?.branch_id || member.branch_id
        : member.branch_id;

      const { error } = await supabase.from('contributions').insert({
        member_id: targetMemberId,
        branch_id: memberBranch,
        type: formData.type,
        amount: parseFloat(formData.amount),
        date: formData.date,
        payment_method: formData.payment_method,
        reference_number: formData.reference_number || null,
        notes: formData.notes || null,
        recorded_by: member.user_id
      });

      if (error) throw error;

      setShowAddForm(false);
      setFormData({
        member_id: '',
        type: '',
        amount: '',
        date: new Date().toISOString().split('T')[0],
        payment_method: 'Cash',
        reference_number: '',
        notes: ''
      });
      loadContributions();
    } catch (error) {
      console.error('Error adding contribution:', error);
      alert('Failed to record contribution');
    }
  };

  const deleteContribution = async (id: string) => {
    if (!confirm('Delete this contribution record? This cannot be undone.')) return;
    const { error } = await supabase.from('contributions').delete().eq('id', id);
    if (error) {
      alert('Failed to delete contribution');
    } else {
      loadContributions();
    }
  };

  const totalContributions = contributions.reduce((sum, c) => sum + Number(c.amount), 0);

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
      case 'quarter':
        const quarter = Math.floor(today.getMonth() / 3);
        startDate = new Date(today.getFullYear(), quarter * 3, 1);
        endDate = new Date(today.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59, 999);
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

  const getFilteredContributions = () => {
    let filtered = contributions;

    if (branchFilter !== 'all') {
      filtered = filtered.filter(c => c.branch_id === branchFilter);
    }

    if (selectedContributionType !== 'all') {
      filtered = filtered.filter(c => c.type === selectedContributionType);
    }

    if (selectedYear !== 'all') {
      filtered = filtered.filter(c => new Date(c.date).getFullYear().toString() === selectedYear);
    }

    if (selectedMember !== 'all') {
      filtered = filtered.filter(c => c.member_id === selectedMember);
    }

    if (selectedPaymentMethod !== 'all') {
      filtered = filtered.filter(c => c.payment_method === selectedPaymentMethod);
    }

    if (dateRange !== 'all') {
      const dates = getDateRangeDates();
      if (dates) {
        filtered = filtered.filter(c => {
          const contributionDate = new Date(c.date);
          return contributionDate >= dates.startDate && contributionDate <= dates.endDate;
        });
      }
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(c => {
        const memberName = c.members?.name?.toLowerCase() || '';
        const type = c.type?.toLowerCase() || '';
        const paymentMethod = c.payment_method?.toLowerCase() || '';
        const refNumber = c.reference_number?.toLowerCase() || '';
        const date = new Date(c.date).toLocaleDateString().toLowerCase();
        const amount = c.amount.toString();

        return memberName.includes(query) ||
               type.includes(query) ||
               paymentMethod.includes(query) ||
               refNumber.includes(query) ||
               date.includes(query) ||
               amount.includes(query);
      });
    }

    if (referenceFilter.trim()) {
      const ref = referenceFilter.toLowerCase().trim();
      filtered = filtered.filter(c =>
        (c.reference_number || '').toLowerCase().includes(ref) ||
        (c.notes || '').toLowerCase().includes(ref)
      );
    }

    if (minAmount) {
      filtered = filtered.filter(c => Number(c.amount) >= Number(minAmount));
    }

    if (maxAmount) {
      filtered = filtered.filter(c => Number(c.amount) <= Number(maxAmount));
    }

    const [sortField, sortOrder] = sortBy.split('-');
    filtered.sort((a, b) => {
      let aVal, bVal;

      switch (sortField) {
        case 'date':
          aVal = new Date(a.date).getTime();
          bVal = new Date(b.date).getTime();
          break;
        case 'amount':
          aVal = Number(a.amount);
          bVal = Number(b.amount);
          break;
        case 'type':
          aVal = a.type.toLowerCase();
          bVal = b.type.toLowerCase();
          break;
        case 'member':
          aVal = a.members?.name?.toLowerCase() || '';
          bVal = b.members?.name?.toLowerCase() || '';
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

  const getAvailableYears = () => {
    const years = contributions.map(c => new Date(c.date).getFullYear().toString());
    return [...new Set(years)].sort((a, b) => b.localeCompare(a));
  };

  const getAvailableTypes = () => {
    const types = [...new Set(contributions.map(c => c.type))];
    return types;
  };

  const getAvailableMembers = () => {
    const members = contributions
      .filter(c => c.members?.name)
      .map(c => ({ id: c.member_id, name: c.members.name }));
    const uniqueMembers = Array.from(
      new Map(members.map(m => [m.id, m])).values()
    );
    return uniqueMembers.sort((a, b) => a.name.localeCompare(b.name));
  };

  const getAvailablePaymentMethods = () => {
    const methods = [...new Set(contributions.map(c => c.payment_method))];
    return methods.sort();
  };

  const getFilteredTotal = () => {
    const filtered = getFilteredContributions();
    return filtered.reduce((sum, c) => sum + Number(c.amount), 0);
  };

  const getContributionsByType = () => {
    const filtered = getFilteredContributions();
    const grouped: { [key: string]: { amount: number; count: number } } = {};

    filtered.forEach(c => {
      if (!grouped[c.type]) {
        grouped[c.type] = { amount: 0, count: 0 };
      }
      grouped[c.type].amount += Number(c.amount);
      grouped[c.type].count += 1;
    });

    return grouped;
  };

  const openPrintModal = () => {
    setSelectedContributionType('all');
    setSelectedYear('all');
    setSelectedMember('all');
    setSelectedPaymentMethod('all');
    setDateRange('all');
    setCustomStartDate('');
    setCustomEndDate('');
    setSearchQuery('');
    setMinAmount('');
    setMaxAmount('');
    setReferenceFilter('');
    setBranchFilter('all');
    setShowPrintModal(true);
  };

  const resetFilters = () => {
    setSelectedContributionType('all');
    setSelectedYear('all');
    setSelectedMember('all');
    setSelectedPaymentMethod('all');
    setDateRange('all');
    setCustomStartDate('');
    setCustomEndDate('');
    setSearchQuery('');
    setMinAmount('');
    setMaxAmount('');
    setReferenceFilter('');
    setBranchFilter('all');
  };

  const exportToCSV = () => {
    const filtered = getFilteredContributions();

    const headers = ['Date', 'Member', 'Type', 'Amount (EUR)', 'Payment Method', 'Reference Number'];
    const csvRows = [headers.join(',')];

    filtered.forEach(c => {
      const row = [
        new Date(c.date).toLocaleDateString(),
        `"${c.members?.name || 'N/A'}"`,
        `"${c.type}"`,
        Number(c.amount).toFixed(2),
        `"${c.payment_method}"`,
        `"${c.reference_number || '-'}"`
      ];
      csvRows.push(row.join(','));
    });

    csvRows.push('');
    csvRows.push(`Total,,,${getFilteredTotal().toFixed(2)}`);
    csvRows.push(`Number of Transactions: ${filtered.length}`);

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', `contributions_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    const filteredData = getFilteredContributions();
    const filteredTotal = getFilteredTotal();
    const contributionsByType = getContributionsByType();
    const now = new Date();
    const reportDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const reportTime = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    const activeFilters = [
      selectedContributionType !== 'all' ? `Type: <strong>${selectedContributionType}</strong>` : '',
      selectedMember !== 'all' ? `Member: <strong>${contributions.find(c => c.member_id === selectedMember)?.members?.name || ''}</strong>` : '',
      selectedPaymentMethod !== 'all' ? `Payment: <strong>${selectedPaymentMethod}</strong>` : '',
      dateRange !== 'all' ? `Period: <strong>${dateRange === 'custom' ? `${customStartDate} → ${customEndDate}` : dateRange}</strong>` : '',
      minAmount ? `Min: <strong>€${minAmount}</strong>` : '',
      maxAmount ? `Max: <strong>€${maxAmount}</strong>` : '',
      referenceFilter ? `Ref: <strong>${referenceFilter}</strong>` : '',
      searchQuery ? `Search: <strong>"${searchQuery}"</strong>` : '',
    ].filter(Boolean);

    const typeColors: Record<string, string> = {
      tithe: '#0369a1', offering: '#0891b2', donation: '#0284c7',
      building: '#7c3aed', wedding: '#db2777', funeral: '#64748b',
      purim: '#d97706', other: '#475569',
    };

    const summaryCards = Object.entries(contributionsByType).map(([type, data]) => {
      const color = typeColors[type] || '#d97706';
      return `
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:3px solid ${color};border-radius:6px;padding:14px 16px;min-width:130px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#64748b;margin-bottom:6px;">${type}</div>
          <div style="font-size:20px;font-weight:800;color:${color};">€${(data as any).amount.toFixed(2)}</div>
          <div style="font-size:10px;color:#94a3b8;margin-top:3px;">${(data as any).count} record${(data as any).count !== 1 ? 's' : ''}</div>
        </div>`;
    }).join('');

    const rows = filteredData.map((c, i) => `
      <tr style="background:${i % 2 === 0 ? '#fff' : '#f8fafc'};">
        <td style="padding:9px 12px;font-size:12px;color:#475569;white-space:nowrap;">${new Date(c.date).toLocaleDateString('en-GB')}</td>
        <td style="padding:9px 12px;font-size:12px;">${c.members?.name || '—'}</td>
        <td style="padding:9px 12px;">
          <span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px;text-transform:capitalize;">${c.type}</span>
        </td>
        <td style="padding:9px 12px;font-size:13px;font-weight:700;color:#166534;text-align:right;">€${Number(c.amount).toFixed(2)}</td>
        <td style="padding:9px 12px;font-size:12px;color:#64748b;">${c.payment_method}</td>
        <td style="padding:9px 12px;font-size:11px;color:#475569;font-family:monospace;">${c.reference_number || '—'}</td>
        <td style="padding:9px 12px;font-size:11px;color:#64748b;max-width:160px;">${c.notes || '—'}</td>
      </tr>`).join('');

    const printContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Contributions Report — ${reportDate}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; background: #fff; }
    @page { size: A4 landscape; margin: 14mm 16mm; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }

    /* ── Header band ── */
    .header-band {
      background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%);
      color: #fff;
      padding: 22px 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-radius: 8px 8px 0 0;
    }
    .org-name { font-size: 17px; font-weight: 800; letter-spacing: .04em; line-height: 1.3; }
    .org-sub  { font-size: 10px; color: #94a3b8; margin-top: 3px; letter-spacing: .08em; text-transform: uppercase; }
    .report-meta { text-align: right; }
    .report-title { font-size: 22px; font-weight: 800; letter-spacing: -.01em; }
    .report-date  { font-size: 10px; color: #94a3b8; margin-top: 4px; }

    /* ── Gold accent bar ── */
    .accent-bar { height: 4px; background: linear-gradient(90deg, #d97706, #f59e0b, #fbbf24); }

    /* ── Body ── */
    .body { padding: 20px 28px; }

    /* ── Filters notice ── */
    .filters-row { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:18px; align-items:center; }
    .filter-label { font-size:10px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:.06em; margin-right:4px; }
    .filter-chip { background:#f1f5f9; border:1px solid #e2e8f0; border-radius:20px; padding:3px 10px; font-size:11px; color:#334155; }
    .filter-chip strong { color:#0f172a; }

    /* ── Summary cards ── */
    .summary { display:flex; flex-wrap:wrap; gap:12px; margin-bottom:22px; }
    .grand-total-card {
      background: linear-gradient(135deg, #166534, #16a34a);
      color: #fff;
      border-radius: 6px;
      padding: 14px 20px;
      min-width: 160px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .grand-total-card .label { font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;opacity:.8;margin-bottom:6px; }
    .grand-total-card .amount { font-size:26px;font-weight:900; }
    .grand-total-card .count { font-size:10px;opacity:.7;margin-top:3px; }

    /* ── Table ── */
    table { width:100%; border-collapse:collapse; font-size:12px; }
    thead tr { background:#0f172a; color:#fff; }
    thead th { padding:10px 12px; text-align:left; font-size:10px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; }
    thead th.right { text-align:right; }
    tbody tr:last-child td { border-bottom: 2px solid #e2e8f0; }
    tfoot tr { background:#f8fafc; }
    tfoot td { padding:10px 12px; font-size:12px; font-weight:700; color:#0f172a; }
    tfoot td.total { font-size:16px; font-weight:900; color:#166534; text-align:right; }

    /* ── Footer ── */
    .footer { margin-top:24px; padding-top:12px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; }
    .footer-left { font-size:10px; color:#94a3b8; line-height:1.6; }
    .footer-right { font-size:10px; color:#94a3b8; text-align:right; }
    .confidential { display:inline-block; border:1px solid #fca5a5; color:#dc2626; font-size:9px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; padding:2px 8px; border-radius:3px; }
  </style>
</head>
<body>

<div class="header-band">
  <div>
    <div class="org-name">Living Yahweh 7th Day Sabbath Assemblies</div>
    <div class="org-sub">Germany &nbsp;·&nbsp; Church Management System</div>
  </div>
  <div class="report-meta">
    <div class="report-title">Contributions Report</div>
    <div class="report-date">${reportDate} &nbsp;·&nbsp; ${reportTime}</div>
  </div>
</div>
<div class="accent-bar"></div>

<div class="body">

  ${activeFilters.length ? `
  <div class="filters-row">
    <span class="filter-label">Filters applied:</span>
    ${activeFilters.map(f => `<span class="filter-chip">${f}</span>`).join('')}
  </div>` : ''}

  <div class="summary">
    <div class="grand-total-card">
      <div class="label">Grand Total</div>
      <div class="amount">€${filteredTotal.toFixed(2)}</div>
      <div class="count">${filteredData.length} transaction${filteredData.length !== 1 ? 's' : ''}</div>
    </div>
    ${summaryCards}
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Member</th>
        <th>Type</th>
        <th class="right">Amount</th>
        <th>Payment</th>
        <th>Reference #</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="3" style="color:#64748b;font-weight:600;">${filteredData.length} transaction${filteredData.length !== 1 ? 's' : ''}</td>
        <td class="total">€${filteredTotal.toFixed(2)}</td>
        <td colspan="3"></td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <div class="footer-left">
      Living Yahweh 7th Day Sabbath Assemblies Germany<br/>
      Official financial record — Church Management System
    </div>
    <div class="footer-right">
      <span class="confidential">Confidential</span><br/>
      Generated: ${now.toLocaleString('en-GB')}
    </div>
  </div>

</div>
</body>
</html>`;


    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(printContent);
    doc.close();
    iframe.onload = () => {
      iframe.contentWindow!.focus();
      iframe.contentWindow!.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    };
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
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Contributions</h1>
          <p className="text-slate-600">Track tithes, offerings, and other contributions</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={openPrintModal}
            className="flex items-center gap-2 bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            <Printer className="w-5 h-5" />
            Print Report
          </button>
          {canRecordContributions && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-5 h-5" />
              Add Contribution
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-green-100 p-3 rounded-lg">
              <DollarSign className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-slate-600">Total Contributions</p>
              <p className="text-2xl font-bold text-slate-900">€{totalContributions.toFixed(2)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-blue-100 p-3 rounded-lg">
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-slate-600">This Month</p>
              <p className="text-2xl font-bold text-slate-900">
                €
                {contributions
                  .filter((c) => {
                    const date = new Date(c.date);
                    const now = new Date();
                    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
                  })
                  .reduce((sum, c) => sum + Number(c.amount), 0)
                  .toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-amber-100 p-3 rounded-lg">
              <Filter className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-slate-600">Total Records</p>
              <p className="text-2xl font-bold text-slate-900">{contributions.length}</p>
            </div>
          </div>
        </div>
      </div>

      {canManageForBranch && (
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
                  placeholder="Search by name, type, date..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                <option value="quarter">This Quarter</option>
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
              <label className="block text-sm font-medium text-slate-700 mb-2">Contribution Type</label>
              <select
                value={selectedContributionType}
                onChange={(e) => setSelectedContributionType(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Types</option>
                {getAvailableTypes().map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Member</label>
              <select
                value={selectedMember}
                onChange={(e) => setSelectedMember(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Members</option>
                {getAvailableMembers().map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            {isSuperAdmin && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Branch</label>
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Payment Method</label>
              <select
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Methods</option>
                {getAvailablePaymentMethods().map((method) => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Min Amount (€)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Max Amount (€)</label>
              <input
                type="number"
                step="0.01"
                placeholder="No limit"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Reference / Notes</label>
              <input
                type="text"
                placeholder="Filter by reference or notes..."
                value={referenceFilter}
                onChange={(e) => setReferenceFilter(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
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
                <option value="amount-desc">Amount (Highest First)</option>
                <option value="amount-asc">Amount (Lowest First)</option>
                <option value="type-asc">Type (A-Z)</option>
                <option value="type-desc">Type (Z-A)</option>
                <option value="member-asc">Member (A-Z)</option>
                <option value="member-desc">Member (Z-A)</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-center">
            <p className="text-sm text-slate-600">
              Showing <span className="font-bold text-amber-600">{getFilteredContributions().length}</span> of{' '}
              <span className="font-bold">{contributions.length}</span> contributions
              <span className="mx-2">|</span>
              Filtered Total: <span className="font-bold text-green-600">€{getFilteredTotal().toFixed(2)}</span>
            </p>
            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className="bg-white rounded-xl shadow-md border border-slate-100 p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-4">Record New Contribution</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {canManageForBranch && (
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Member <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.member_id}
                    onChange={(e) => setFormData({ ...formData, member_id: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  >
                    <option value="">Select member</option>
                    {allMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} - {m.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Contribution Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                >
                  <option value="">Select type</option>
                  {contributionTypeOptions.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Amount (EUR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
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
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Payment Method
                </label>
                <select
                  value={formData.payment_method}
                  onChange={(e) =>
                    setFormData({ ...formData, payment_method: e.target.value as any })
                  }
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                  <option value="PayPal">PayPal</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Reference Number (Optional)
                </label>
                <input
                  type="text"
                  value={formData.reference_number}
                  onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-lg transition-colors"
              >
                Record Contribution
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

      <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-amber-50 border-b border-amber-100">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Member</th>
                {isSuperAdmin && <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Branch</th>}
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Type</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Amount</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Date</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Payment Method</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Reference #</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">Notes</th>
                {canManageForBranch && <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(canManageForBranch ? getFilteredContributions() : contributions).map((contribution) => (
                <tr key={contribution.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 text-slate-900">{contribution.members?.name}</td>
                  {isSuperAdmin && (
                    <td className="px-6 py-4">
                      <span className="bg-slate-100 text-slate-700 px-2 py-1 rounded text-xs font-medium">
                        {contribution.members?.branches?.name || 'N/A'}
                      </span>
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                      {contribution.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-900 font-semibold">
                    €{Number(contribution.amount).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {new Date(contribution.date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-slate-600">{contribution.payment_method}</td>
                  <td className="px-6 py-4 text-slate-600 font-mono text-sm">
                    {contribution.reference_number || <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm max-w-xs truncate">
                    {contribution.notes || <span className="text-slate-300">—</span>}
                  </td>
                  {canManageForBranch && (
                    <td className="px-6 py-4">
                      <button
                        onClick={() => deleteContribution(contribution.id)}
                        className="text-red-400 hover:text-red-600 transition-colors p-1 rounded hover:bg-red-50"
                        title="Delete contribution"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50">
              <tr className="border-t-2 border-slate-300">
                <td colSpan={isSuperAdmin ? 3 : 2} className="px-6 py-3 text-sm font-bold text-slate-900 text-right">
                  {canManageForBranch ? 'FILTERED TOTAL:' : 'TOTAL:'}
                </td>
                <td className="px-6 py-3 text-lg font-bold text-green-600">
                  €{canManageForBranch ? getFilteredTotal().toFixed(2) : contributions.reduce((sum, c) => sum + Number(c.amount), 0).toFixed(2)}
                </td>
                <td colSpan={canManageForBranch ? 5 : 4} className="px-6 py-3 text-sm text-slate-600">
                  {canManageForBranch ? getFilteredContributions().length : contributions.length} transactions
                </td>
              </tr>
            </tfoot>
          </table>

          {(canManageForBranch ? getFilteredContributions() : contributions).length === 0 && (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-600 font-medium mb-2">No contributions found</p>
              <p className="text-sm text-slate-500">
                {canManageForBranch ? 'Try adjusting your filters or search criteria' : 'You have no contribution records yet'}
              </p>
            </div>
          )}
        </div>
      </div>

      {showPrintModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Print Contribution Report</h2>
              <button
                onClick={() => setShowPrintModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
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
                  <option value="quarter">This Quarter</option>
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
                <label className="block text-sm font-medium text-slate-700 mb-2">Contribution Type</label>
                <select
                  value={selectedContributionType}
                  onChange={(e) => setSelectedContributionType(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Types</option>
                  {getAvailableTypes().map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {canManageForBranch && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Member</label>
                  <select
                    value={selectedMember}
                    onChange={(e) => setSelectedMember(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="all">All Members</option>
                    {getAvailableMembers().map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {isSuperAdmin && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Branch</label>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="all">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Payment Method</label>
                <select
                  value={selectedPaymentMethod}
                  onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="all">All Methods</option>
                  {getAvailablePaymentMethods().map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Min Amount (€)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Max Amount (€)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="No limit"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Search</label>
                <input
                  type="text"
                  placeholder="Search by name, type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Reference / Notes</label>
                <input
                  type="text"
                  placeholder="Filter by reference or notes..."
                  value={referenceFilter}
                  onChange={(e) => setReferenceFilter(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-200">
              <div>
                <p className="text-sm text-slate-600">
                  Filtered Results: <span className="font-bold text-amber-600">{getFilteredContributions().length}</span> contributions
                  <span className="mx-2">|</span>
                  Total: <span className="font-bold text-green-600">€{getFilteredTotal().toFixed(2)}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={resetFilters}
                  className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2 rounded-lg transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reset Filters
                </button>
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg transition-colors"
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
                    <p className="text-2xl font-bold text-amber-700">€{data.amount.toFixed(2)}</p>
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
                  <p className="text-2xl font-bold text-green-600">€{getFilteredTotal().toFixed(2)}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr className="border-b-2 border-slate-300">
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Date</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Type</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Amount</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Method</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Reference #</th>
                      <th className="text-left py-3 px-4 text-sm font-bold text-slate-700">Member</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getFilteredContributions().map((contribution) => (
                      <tr key={contribution.id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="py-3 px-4 text-sm">{new Date(contribution.date).toLocaleDateString()}</td>
                        <td className="py-3 px-4 text-sm">
                          <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
                            {contribution.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm font-bold text-green-600">€{Number(contribution.amount).toFixed(2)}</td>
                        <td className="py-3 px-4 text-sm">{contribution.payment_method}</td>
                        <td className="py-3 px-4 text-sm font-mono">{contribution.reference_number || '—'}</td>
                        <td className="py-3 px-4 text-sm">{contribution.members?.name}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50">
                    <tr className="border-t-2 border-slate-300">
                      <td colSpan={2} className="py-3 px-4 text-sm font-bold text-slate-900 text-right">TOTAL:</td>
                      <td className="py-3 px-4 text-lg font-bold text-green-600">€{getFilteredTotal().toFixed(2)}</td>
                      <td colSpan={3}></td>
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
    </div>
  );
}
