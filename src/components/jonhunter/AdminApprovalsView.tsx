import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  RefreshCw,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { getApiBaseUrl, useUser } from '../../contexts/UserContext';

interface AdminUserRow {
  id: number;
  full_name: string;
  email: string;
  role: 'admin' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  target_role?: string;
  created_at?: string;
  approved_at?: string;
  approved_by?: string;
}

interface AdminCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export const AdminApprovalsView: React.FC = () => {
  const { token } = useUser();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [counts, setCounts] = useState<AdminCounts>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const baseUrl = getApiBaseUrl();
      const params = new URLSearchParams({
        status: statusFilter,
        search: search.trim(),
      });
      const res = await fetch(`${baseUrl}/api/admin/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new Error('Failed to load users');
      }
      const data = await res.json();
      setUsers(data.users || []);
      if (data.counts) setCounts(data.counts);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load user approvals.');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleAction = async (userId: number, action: 'approve' | 'reject') => {
    if (!token) return;
    setBusyId(userId);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/api/admin/users/${userId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || `Could not ${action} user.`);
      }
      toast.success(
        action === 'approve'
          ? 'User approved — they can now sign in.'
          : 'User access declined.'
      );
      await fetchUsers();
    } catch (err: any) {
      toast.error(err?.message || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-white">
      {/* Header */}
      <div className="bg-[#111114] border border-white/[0.08] rounded-2xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#A78BFA]" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
              Access <span className="text-[#A78BFA]">Approvals</span>
            </h1>
          </div>
          <p className="text-[13px] text-zinc-400">
            Review new QuickJob account requests. Users can only sign in after admin approval.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchUsers}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Pending Review', val: counts.pending, accent: 'text-amber-300' },
          { label: 'Approved Users', val: counts.approved, accent: 'text-[#A78BFA]' },
          { label: 'Declined', val: counts.rejected, accent: 'text-rose-300' },
          { label: 'Total Accounts', val: counts.total, accent: 'text-white' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#111114] border border-white/[0.08] rounded-xl p-4"
          >
            <div className="text-[11px] font-medium text-zinc-400">{kpi.label}</div>
            <div className={`text-2xl font-bold tabular-nums mt-1 ${kpi.accent}`}>
              {kpi.val}
            </div>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#111114] border border-white/[0.08] text-zinc-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#111114] border border-white/[0.08] focus:border-[#8B5CF6] text-xs text-white placeholder-zinc-500 outline-none"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[#111114] border border-white/[0.08] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
            <span>Loading accounts...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400">
            No accounts match the selected filter.
          </div>
        ) : (
          <>
            {/* Mobile Responsive Stacked Cards */}
            <div className="md:hidden divide-y divide-white/[0.06] text-xs">
              {users.map((u) => (
                <div key={u.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-white flex items-center gap-2 flex-wrap">
                        <span className="break-words">{u.full_name}</span>
                        {u.role === 'admin' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#8B5CF6]/20 text-[#A78BFA] text-[10px] font-semibold">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-zinc-400 mt-0.5 break-all">{u.email}</div>
                    </div>

                    <div className="shrink-0">
                      {u.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#A78BFA] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Approved
                        </span>
                      )}
                      {u.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
                          <Clock className="w-3 h-3" />
                          Pending
                        </span>
                      )}
                      {u.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-semibold">
                          <XCircle className="w-3 h-3" />
                          Declined
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-zinc-400">
                      Role: <span className="text-zinc-200">{u.target_role || 'Not set'}</span>
                    </span>
                    {u.role === 'admin' ? (
                      <span className="text-zinc-500 text-[11px]">System Admin</span>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        {u.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleAction(u.id, 'approve')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {u.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleAction(u.id, 'reject')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.1] hover:border-rose-500/40 text-zinc-200 hover:text-rose-200 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs font-medium text-zinc-400">
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Target Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span>{u.full_name}</span>
                          {u.role === 'admin' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#8B5CF6]/20 text-[#A78BFA] text-[10px] font-semibold">
                              Admin
                            </span>
                          )}
                        </div>
                        <div className="text-zinc-400 mt-0.5">{u.email}</div>
                      </td>
                      <td className="px-5 py-3.5 text-zinc-300">
                        {u.target_role || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        {u.status === 'approved' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#A78BFA] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Approved
                          </span>
                        )}
                        {u.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                        {u.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-semibold">
                            <XCircle className="w-3 h-3" />
                            Declined
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {u.role === 'admin' ? (
                          <span className="text-zinc-500 text-[11px]">System Admin</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {u.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleAction(u.id, 'approve')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {u.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleAction(u.id, 'reject')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.1] hover:border-rose-500/40 text-zinc-200 hover:text-rose-200 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
