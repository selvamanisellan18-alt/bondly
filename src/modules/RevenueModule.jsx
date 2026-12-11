import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import {
  TrendingUp,
  Calendar,
  IndianRupee,
  Landmark,
  Plus,
  Trash2,
  X,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import { calculateLoanMetrics, formatINR, getCurrentMonthYear } from '../utils/interest';
import { useTheme } from '../contexts/ThemeContext';
import ConfirmModal from '../components/ConfirmModal';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function RevenueModule({
  borrowers,
  revenueLogs,
  onAddRevenueLog,
  onDeleteRevenueLog,
}) {
  const { theme } = useTheme();
  const currentYear = String(new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [chartMode, setChartMode] = useState('bar'); // 'bar' | 'area'
  const [logFilter, setLogFilter] = useState('ALL'); // 'ALL' | 'INTEREST' | 'SETTLEMENT'
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleteLogTarget, setDeleteLogTarget] = useState(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [entryForm, setEntryForm] = useState({
    borrowerName: '',
    amount: '',
    type: 'INTEREST',
    date: new Date().toISOString().split('T')[0],
  });
  const [saving, setSaving] = useState(false);

  const currentMonthIdx = new Date().getMonth();
  const currentMonthYear = getCurrentMonthYear();

  const activeRevenueLogs = useMemo(
    () =>
      revenueLogs.filter((r) => {
        const ym = r.monthYear || (r.date ? String(r.date).slice(0, 7) : '');
        return ym >= currentMonthYear;
      }),
    [revenueLogs, currentMonthYear]
  );

  const stats = useMemo(() => {
    const thisMonthLogs = activeRevenueLogs.filter((r) => r.monthYear === currentMonthYear);

    const thisMonthInterest = thisMonthLogs.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const totalRevenue = activeRevenueLogs.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    const enrichedBorrowers = borrowers.map((b) => ({
      ...b,
      metrics: calculateLoanMetrics(b),
    }));

    const activePrincipal = enrichedBorrowers.reduce((s, b) => s + b.metrics.principal, 0);
    const expectedMonthly = enrichedBorrowers.reduce((s, b) => s + b.metrics.monthlyInterest, 0);
    const totalPending = enrichedBorrowers.reduce((s, b) => s + b.metrics.pendingInterest, 0);

    const yieldPercent =
      activePrincipal > 0 ? ((totalRevenue / activePrincipal) * 100).toFixed(1) : '0.0';

    const collectionProgress =
      expectedMonthly > 0
        ? Math.min(100, Math.round((thisMonthInterest / expectedMonthly) * 100))
        : 0;

    let runningCumulative = 0;
    let seriesMonths = [];
    if (selectedYear === currentYear) {
      const count = Math.max(6, 12 - currentMonthIdx);
      const baseYear = Number(currentYear);
      for (let i = 0; i < count; i++) {
        const totalIdx = currentMonthIdx + i;
        const y = baseYear + Math.floor(totalIdx / 12);
        const mIdx = totalIdx % 12;
        const ym = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
        const label = y === baseYear ? MONTHS[mIdx] : `${MONTHS[mIdx]} '${String(y).slice(-2)}`;
        seriesMonths.push({ ym, label });
      }
    } else {
      seriesMonths = MONTHS.map((m, idx) => ({
        ym: `${selectedYear}-${String(idx + 1).padStart(2, '0')}`,
        label: m,
      }));
    }

    const monthlySeries = seriesMonths.map(({ ym, label }) => {
      const collected = activeRevenueLogs
        .filter((r) => r.monthYear === ym)
        .reduce((s, r) => s + (Number(r.amount) || 0), 0);
      runningCumulative += collected;
      return { month: label, collected, cumulative: runningCumulative };
    });

    const chartRangeLabel =
      seriesMonths.length > 1
        ? `${seriesMonths[0].label} to ${seriesMonths[seriesMonths.length - 1].label}`
        : seriesMonths[0]?.label || '';

    const donutData = [
      { name: 'Active Principal', value: activePrincipal || 1 },
      { name: 'Interest Profit', value: totalRevenue || 0 },
      { name: 'Pending Interest', value: totalPending || 0 },
    ];

    const topBorrowers = [...enrichedBorrowers]
      .sort((a, b) => b.metrics.monthlyInterest - a.metrics.monthlyInterest)
      .slice(0, 4);

    return {
      thisMonthCount: thisMonthLogs.length,
      thisMonthInterest,
      totalRevenue,
      activePrincipal,
      expectedMonthly,
      totalPending,
      yieldPercent,
      collectionProgress,
      monthlySeries,
      chartRangeLabel,
      donutData,
      topBorrowers,
    };
  }, [borrowers, activeRevenueLogs, selectedYear, currentYear, currentMonthIdx, currentMonthYear]);

  const pieColors = [theme.primary, '#10b981', '#f59e0b'];

  const filteredLogs = activeRevenueLogs.filter(
    (log) => logFilter === 'ALL' || log.type === logFilter
  );

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onAddRevenueLog(entryForm);
      setShowAddModal(false);
      setEntryForm({
        borrowerName: '',
        amount: '',
        type: 'INTEREST',
        date: new Date().toISOString().split('T')[0],
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
            Revenue &amp; Interest Analytics
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Track monthly interest collections, portfolio yield, and cumulative profit.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-brand inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-2xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Revenue Entry
        </button>
      </div>

      {/* Top 4 Enhanced KPI Cards (2x2 compact grid on mobile, single-line values) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div
          className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-2xs space-y-1.5"
          style={{ borderTopWidth: '3px', borderTopColor: theme.primary }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider whitespace-nowrap">
              This Month
            </span>
            <div
              className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: theme.softBg,
                borderColor: theme.borderTint,
                color: theme.accentText,
              }}
            >
              <Calendar className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
            </div>
          </div>
          <p className="text-[15px] sm:text-2xl font-bold text-stone-900 tabular-nums whitespace-nowrap">
            {formatINR(stats.thisMonthInterest)}
          </p>
          <p className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">
            {stats.thisMonthCount} {stats.thisMonthCount === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div
          className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-2xs space-y-1.5"
          style={{ borderTopWidth: '3px', borderTopColor: theme.primary }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider whitespace-nowrap">
              Revenue
            </span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
            </div>
          </div>
          <p className="text-[15px] sm:text-2xl font-bold text-stone-900 tabular-nums whitespace-nowrap">
            {formatINR(stats.totalRevenue)}
          </p>
          <p className="text-[11px] sm:text-xs text-emerald-700 font-medium inline-flex items-center gap-0.5 whitespace-nowrap">
            <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            {stats.yieldPercent}% yield
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider whitespace-nowrap">
              Expected / Mo
            </span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
              <IndianRupee className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
            </div>
          </div>
          <p className="text-[15px] sm:text-2xl font-bold text-stone-900 tabular-nums whitespace-nowrap">
            {formatINR(stats.expectedMonthly)}
          </p>
          <div className="pt-0.5">
            <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${stats.collectionProgress}%`,
                  backgroundColor: theme.primary,
                }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider whitespace-nowrap">
              Pending Int.
            </span>
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
            </div>
          </div>
          <p className="text-[15px] sm:text-2xl font-bold text-stone-900 tabular-nums whitespace-nowrap">
            {formatINR(stats.totalPending)}
          </p>
          <p className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">
            On {formatINR(stats.activePrincipal)}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Collection Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200/80 p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-bold text-stone-900 text-base">Monthly Interest Cashflow</h3>
              <p className="text-xs text-stone-500">
                {stats.chartRangeLabel} interest &amp; settlement earnings
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="bg-stone-100 p-1 rounded-xl border border-stone-200 flex text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    chartMode === 'bar' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    chartMode === 'area' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                  }`}
                >
                  Cumulative
                </button>
              </div>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold bg-white"
              >
                {[Number(currentYear), Number(currentYear) + 1].map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bar' ? (
                <BarChart data={stats.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#78716c' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#78716c' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(156, 116, 76, 0.08)' }}
                    formatter={(value) => [formatINR(value), 'Collected']}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e7e5e4', fontSize: '12px' }}
                  />
                  <Bar dataKey="collected" fill={theme.primary} radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              ) : (
                <AreaChart data={stats.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#78716c' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#78716c' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [formatINR(value), 'Cumulative']}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e7e5e4', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={theme.primary}
                    strokeWidth={2.5}
                    fill={theme.primary}
                    fillOpacity={0.18}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Portfolio Breakdown Donut + Center Stat */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200/80 p-6 shadow-2xs flex flex-col">
          <div>
            <h3 className="font-bold text-stone-900 text-base">Portfolio Breakdown</h3>
            <p className="text-xs text-stone-500">Principal deployed vs. profit &amp; pending</p>
          </div>

          <div className="relative h-[220px] min-h-[220px] w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                >
                  {stats.donutData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={pieColors[index % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatINR(value)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                ROI Yield
              </span>
              <span className="text-xl font-bold text-stone-900 tabular-nums">
                {stats.yieldPercent}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 min-[440px]:grid-cols-3 gap-2 pt-3 border-t border-stone-100 text-xs">
            <div className="bg-stone-50 rounded-xl p-2.5">
              <div className="flex items-center gap-1.5 text-stone-500">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: theme.primary }} />
                <span>Principal</span>
              </div>
              <div className="font-bold text-stone-900 mt-1 tabular-nums whitespace-nowrap">
                {formatINR(stats.activePrincipal)}
              </div>
            </div>
            <div className="bg-emerald-50/60 rounded-xl p-2.5">
              <div className="flex items-center gap-1.5 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>Profit</span>
              </div>
              <div className="font-bold text-emerald-800 mt-1 tabular-nums whitespace-nowrap">
                {formatINR(stats.totalRevenue)}
              </div>
            </div>
            <div className="bg-amber-50/70 rounded-xl p-2.5">
              <div className="flex items-center gap-1.5 text-amber-700">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>Pending</span>
              </div>
              <div className="font-bold text-amber-800 mt-1 tabular-nums whitespace-nowrap">
                {formatINR(stats.totalPending)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Yielding Borrowers + Revenue Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-stone-900 text-sm">Top Interest Earners</h3>
            <Landmark className="w-4 h-4 text-stone-400" />
          </div>
          {stats.topBorrowers.length === 0 ? (
            <p className="text-xs text-stone-500 py-6 text-center">No active borrowers yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.topBorrowers.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-stone-50 border border-stone-200/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-900 text-xs break-words">{b.name}</div>
                    <div className="text-[11px] text-stone-500 tabular-nums">
                      Principal: {formatINR(b.metrics.principal)} ({b.interestRate}%)
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-stone-900 text-xs tabular-nums">
                      {formatINR(b.metrics.monthlyInterest)}/mo
                    </div>
                    <div className="text-[10px] text-amber-700 tabular-nums">
                      Due: {formatINR(b.metrics.pendingInterest)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revenue Ledger */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-stone-900 text-sm">Interest &amp; Settlement Ledger</h3>
            <div className="flex items-center gap-1.5">
              {['ALL', 'INTEREST', 'SETTLEMENT'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLogFilter(tab)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    logFilter === tab
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
          {/* Mobile Card Ledger (all columns visible without horizontal scroll) */}
          <div className="sm:hidden divide-y divide-stone-100">
            {filteredLogs.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-stone-500">
                No revenue logs match this filter.
              </div>
            ) : (
              filteredLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-semibold text-stone-900 text-sm break-words">
                      {log.borrowerName}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-stone-500 tabular-nums">{log.date}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          log.type === 'SETTLEMENT'
                            ? 'bg-stone-100 text-stone-800 border border-stone-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {log.type}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-sm text-emerald-700 tabular-nums whitespace-nowrap">
                      +{formatINR(log.amount)}
                    </span>
                    <button
                      onClick={() => setDeleteLogTarget(log)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete log"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table Ledger */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs text-stone-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Borrower</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-stone-500">
                      No revenue logs match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.slice(0, 20).map((log) => (
                    <tr key={log.id} className="hover:bg-stone-50">
                      <td className="px-5 py-3 text-stone-600 tabular-nums">{log.date}</td>
                      <td className="px-5 py-3 font-medium text-stone-900">{log.borrowerName}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            log.type === 'SETTLEMENT'
                              ? 'bg-stone-100 text-stone-800 border border-stone-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {log.type}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-emerald-700 tabular-nums">
                        +{formatINR(log.amount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => setDeleteLogTarget(log)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete log"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Delete Revenue Entry Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteLogTarget)}
        title="Delete Entry?"
        message={
          deleteLogTarget
            ? `Remove ${deleteLogTarget.borrowerName || 'this entry'} (+${formatINR(
                deleteLogTarget.amount
              )} on ${deleteLogTarget.date}) from the ledger?`
            : ''
        }
        confirmLabel="Confirm Delete"
        variant="danger"
        busy={deletingLog}
        onConfirm={async () => {
          if (!deleteLogTarget) return;
          setDeletingLog(true);
          try {
            await onDeleteRevenueLog(deleteLogTarget.id);
            setDeleteLogTarget(null);
          } finally {
            setDeletingLog(false);
          }
        }}
        onCancel={() => setDeleteLogTarget(null)}
      />

      {/* Add Manual Revenue Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 text-base">Add Revenue Entry</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Borrower / Source *</label>
                <input
                  type="text"
                  required
                  value={entryForm.borrowerName}
                  onChange={(e) => setEntryForm({ ...entryForm, borrowerName: e.target.value })}
                  placeholder="Borrower or source name"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={entryForm.amount}
                  onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-semibold tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Type</label>
                  <select
                    value={entryForm.type}
                    onChange={(e) => setEntryForm({ ...entryForm, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    <option value="INTEREST">INTEREST</option>
                    <option value="SETTLEMENT">SETTLEMENT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl btn-brand text-sm font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
