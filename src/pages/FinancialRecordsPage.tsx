import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Member } from '../types';
import { Printer, Search, Download, DollarSign, TrendingUp } from 'lucide-react';

interface MemberFinancialRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  profile_picture: string | null;
  profile_photo_url: string | null;
  branch_id: string;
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

interface FinancialRecordsPageProps {
  member: Member;
}

export function FinancialRecordsPage({ member }: FinancialRecordsPageProps) {
  const [records, setRecords] = useState<MemberFinancialRecord[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<MemberFinancialRecord | null>(null);

  useEffect(() => {
    loadData();
  }, [selectedBranch]);

  const loadData = async () => {
    setLoading(true);

    const branchesQuery = supabase.from('branches').select('id, name');
    const { data: branchesData } = await branchesQuery;
    setBranches(branchesData || []);

    let membersQuery = supabase
      .from('members')
      .select('id, name, email, phone, profile_picture, profile_photo_url, branch_id, branches(name)')
      .eq('status', 'approved');

    if (selectedBranch !== 'all') {
      membersQuery = membersQuery.eq('branch_id', selectedBranch);
    }

    const { data: membersData } = await membersQuery;

    if (membersData) {
      const recordsWithContributions = await Promise.all(
        membersData.map(async (m: any) => {
          const { data: contributions } = await supabase
            .from('contributions')
            .select('id, amount, type, date, payment_method, reference_number')
            .eq('member_id', m.id)
            .order('date', { ascending: false });

          const total = contributions?.reduce((sum, c) => sum + c.amount, 0) || 0;
          const lastDate = contributions && contributions.length > 0 ? contributions[0].date : null;

          return {
            id: m.id,
            name: m.name,
            email: m.email,
            phone: m.phone,
            profile_picture: m.profile_picture,
            profile_photo_url: m.profile_photo_url,
            branch_id: m.branch_id,
            branch_name: m.branches?.name,
            total_contributions: total,
            contribution_count: contributions?.length || 0,
            last_contribution_date: lastDate,
            contributions: contributions || [],
          };
        })
      );

      setRecords(recordsWithContributions);
    }

    setLoading(false);
  };

  const filteredRecords = records.filter(record =>
    record.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePrintMember = (record: MemberFinancialRecord) => {
    setSelectedMember(record);
    setTimeout(() => {
      window.print();
    }, 100);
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

  if (member.role !== 'Super Admin') {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">Access denied. This page is only available to Super Admins.</p>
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

      <div className="no-print">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Financial Records</h1>
          <p className="text-slate-600">View and print member financial records</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>

            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            >
              <option value="all">All Branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg px-4 py-2">
              <div>
                <p className="text-xs opacity-90">Total Records</p>
                <p className="text-2xl font-bold">{filteredRecords.length}</p>
              </div>
              <DollarSign className="w-8 h-8 opacity-80" />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin mx-auto mb-4"></div>
            <p className="text-slate-600">Loading financial records...</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredRecords.map((record) => (
              <div
                key={record.id}
                className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex gap-4">
                    {(record.profile_picture || record.profile_photo_url) ? (
                      <img
                        src={record.profile_picture || record.profile_photo_url}
                        alt={record.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-200"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                        <span className="text-white font-bold text-xl">{record.name.charAt(0)}</span>
                      </div>
                    )}

                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-slate-900">{record.name}</h3>
                      <p className="text-sm text-slate-600">{record.email}</p>
                      <p className="text-sm text-slate-600">{record.phone}</p>
                      <p className="text-xs text-slate-500 mt-1">Branch: {record.branch_name}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="mb-4">
                      <p className="text-sm text-slate-600">Total Contributions</p>
                      <p className="text-2xl font-bold text-green-600">{formatCurrency(record.total_contributions)}</p>
                      <p className="text-xs text-slate-500">{record.contribution_count} transactions</p>
                      {record.last_contribution_date && (
                        <p className="text-xs text-slate-500 mt-1">
                          Last: {formatDate(record.last_contribution_date)}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handlePrintMember(record)}
                      className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                      Print Record
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {filteredRecords.length === 0 && (
              <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                <p className="text-slate-600">No financial records found</p>
              </div>
            )}
          </div>
        )}
      </div>

      {selectedMember && (
        <div id="printable-area" className="hidden print:block p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Financial Record</h1>
            <p className="text-slate-600">Generated on {formatDate(new Date().toISOString())}</p>
          </div>

          <div className="border-2 border-slate-300 rounded-lg p-6 mb-6">
            <div className="flex items-start gap-6 mb-6">
              {(selectedMember.profile_picture || selectedMember.profile_photo_url) ? (
                <img
                  src={selectedMember.profile_picture || selectedMember.profile_photo_url}
                  alt={selectedMember.name}
                  className="w-32 h-32 rounded-full object-cover border-4 border-amber-200"
                />
              ) : (
                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                  <span className="text-white font-bold text-4xl">{selectedMember.name.charAt(0)}</span>
                </div>
              )}

              <div className="flex-1">
                <h2 className="text-2xl font-bold text-slate-900 mb-4">{selectedMember.name}</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-600 font-medium">Email</p>
                    <p className="text-slate-900">{selectedMember.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600 font-medium">Phone</p>
                    <p className="text-slate-900">{selectedMember.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600 font-medium">Branch</p>
                    <p className="text-slate-900">{selectedMember.branch_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600 font-medium">Member ID</p>
                    <p className="text-slate-900 font-mono text-sm">{selectedMember.id.slice(0, 8)}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t-2 border-slate-300 pt-4 mb-4">
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-slate-600 font-medium mb-1">Total Contributions</p>
                  <p className="text-3xl font-bold text-green-600">{formatCurrency(selectedMember.total_contributions)}</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-slate-600 font-medium mb-1">Total Transactions</p>
                  <p className="text-3xl font-bold text-blue-600">{selectedMember.contribution_count}</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                  <p className="text-sm text-slate-600 font-medium mb-1">Last Contribution</p>
                  <p className="text-lg font-bold text-amber-600">
                    {selectedMember.last_contribution_date ? formatDate(selectedMember.last_contribution_date) : 'N/A'}
                  </p>
                </div>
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
                {selectedMember.contributions.map((contribution) => (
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
                    {formatCurrency(selectedMember.total_contributions)}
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
