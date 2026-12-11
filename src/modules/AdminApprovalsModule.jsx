import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  UserCheck,
  UsersRound,
  Search,
  Trash2,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import ConfirmModal from '../components/ConfirmModal';

export default function AdminApprovalsModule({ requests, onDecision, onDelete }) {
  const { theme } = useTheme();
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'allowed' | 'rejected'
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [deleteReqTarget, setDeleteReqTarget] = useState(null);

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const allowedCount = requests.filter((r) => r.status === 'allowed').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  const filtered = requests.filter((r) => {
    const matchesStatus = filter === 'all' || r.status === filter;
    const matchesSearch =
      !search.trim() ||
      r.name?.toLowerCase().includes(search.toLowerCase()) ||
      r.email?.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleAction = async (req, status) => {
    setBusyId(req.id || req.uid);
    try {
      await onDecision(req, status);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
        Admin Dashboard
      </h1>

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div
          className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs"
          style={{ borderTopWidth: '3px', borderTopColor: theme.primary }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                Total
              </div>
              <div className="text-xl sm:text-2xl font-bold text-stone-900 mt-1 tabular-nums">
                {requests.length}
              </div>
            </div>
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: theme.softBg,
                borderColor: theme.borderTint,
                color: theme.accentText,
              }}
            >
              <UsersRound className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                Pending
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                {pendingCount}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                Allowed
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {allowedCount}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                Rejected
              </div>
              <div className="text-xl sm:text-2xl font-bold text-red-600 mt-1 tabular-nums">
                {rejectedCount}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-2xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-stone-500"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {[
            { id: 'all', label: `All (${requests.length})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'allowed', label: `Allowed (${allowedCount})` },
            { id: 'rejected', label: `Rejected (${rejectedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                filter === tab.id
                  ? 'btn-brand shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Registration Request List */}
      <div className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <UserCheck className="w-9 h-9 text-stone-300 mx-auto" />
            <p className="text-sm font-medium text-stone-500">No requests</p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filtered.map((req) => {
              const id = req.id || req.uid;
              const isBusy = busyId === id;
              const status = req.status || 'pending';
              return (
                <div
                  key={id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-stone-50/70"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-stone-900 text-sm">{req.name}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          status === 'allowed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : status === 'rejected'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {status === 'allowed' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : status === 'rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {status}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 break-all">{req.email}</p>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || status === 'allowed'}
                      onClick={() => handleAction(req, 'allowed')}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Allow
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || status === 'rejected'}
                      onClick={() => handleAction(req, 'rejected')}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 border border-red-200 transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteReqTarget(req)}
                      title="Delete user"
                      className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteReqTarget)}
        title="Delete User?"
        message={
          deleteReqTarget
            ? `Remove ${deleteReqTarget.name} (${deleteReqTarget.email}) from the access list?`
            : ''
        }
        confirmLabel="Confirm Delete"
        variant="danger"
        busy={Boolean(deleteReqTarget && busyId === (deleteReqTarget.id || deleteReqTarget.uid))}
        onConfirm={async () => {
          if (!deleteReqTarget) return;
          const targetId = deleteReqTarget.id || deleteReqTarget.uid;
          setBusyId(targetId);
          try {
            await onDelete(deleteReqTarget);
            setDeleteReqTarget(null);
          } finally {
            setBusyId('');
          }
        }}
        onCancel={() => setDeleteReqTarget(null)}
      />
    </div>
  );
}
