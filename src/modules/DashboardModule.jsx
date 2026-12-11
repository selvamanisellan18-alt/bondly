import {
  Landmark,
  TrendingUp,
  UsersRound,
  ShieldAlert,
  ArrowRight,
  BadgeCheck,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { calculateLoanMetrics, formatINR, getCurrentMonthYear } from '../utils/interest';
import { useTheme } from '../contexts/ThemeContext';

export default function DashboardModule({
  borrowers,
  revenueLogs = [],
  lenderProfile,
  onNavigate,
  onSelectForSettlement,
}) {
  const { theme } = useTheme();

  const enriched = borrowers.map((b) => ({
    ...b,
    metrics: calculateLoanMetrics(b),
  }));

  const totalActivePrincipal = enriched.reduce((sum, b) => sum + b.metrics.principal, 0);
  const expectedMonthlyInterest = enriched.reduce((sum, b) => sum + b.metrics.monthlyInterest, 0);
  const totalPendingInterest = enriched.reduce((sum, b) => sum + b.metrics.pendingInterest, 0);
  const currentMonthYear = getCurrentMonthYear();
  const totalRevenue = revenueLogs
    .filter((r) => {
      const ym = r.monthYear || (r.date ? String(r.date).slice(0, 7) : '');
      return ym >= currentMonthYear;
    })
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const alerts = enriched.filter((b) => b.metrics.hasAlert);

  const donutData = [
    { name: 'Active Principal', value: totalActivePrincipal || 1 },
    { name: 'Interest Revenue', value: totalRevenue || 0 },
  ];
  const donutColors = [theme.primary, '#d6d3d1'];

  const kpis = [
    {
      label: 'PRINCIPAL',
      value: formatINR(totalActivePrincipal),
      sub: 'Active capital',
      icon: Landmark,
      themed: true,
    },
    {
      label: 'MONTHLY INT.',
      value: formatINR(expectedMonthlyInterest),
      sub: `Pending: ${formatINR(totalPendingInterest)}`,
      icon: TrendingUp,
      themed: true,
    },
    {
      label: 'BORROWERS',
      value: String(enriched.length),
      sub: 'Active bonds',
      icon: UsersRound,
      iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      label: 'DUE ALERTS',
      value: String(alerts.length),
      sub: alerts.length > 0 ? 'Follow-up due' : 'Up to date',
      icon: alerts.length > 0 ? ShieldAlert : BadgeCheck,
      iconBg:
        alerts.length > 0
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-emerald-50/70 text-emerald-700 border-emerald-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
            {lenderProfile?.financeName && lenderProfile.financeName !== 'Bondly'
              ? lenderProfile.financeName
              : 'Dashboard'}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {lenderProfile?.ownerName
              ? `${lenderProfile.ownerName} • Active bonds & interest summary`
              : 'Active bonds & interest summary'}
          </p>
        </div>
        <button
          onClick={() => onNavigate('new-lending')}
          className="btn-brand inline-flex items-center justify-center gap-2 font-semibold px-4 py-2.5 rounded-xl text-sm shrink-0 shadow-xs"
        >
          <span>Add New Lending</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Top 4 KPI Cards (2x2 compact grid on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-2xs transition-colors"
              style={kpi.themed ? { borderTopWidth: '3px', borderTopColor: theme.primary } : undefined}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wider whitespace-nowrap">
                    {kpi.label}
                  </p>
                  {kpi.themed ? (
                    <div
                      className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: theme.softBg,
                        borderColor: theme.borderTint,
                        color: theme.accentText,
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
                    </div>
                  ) : (
                    <div
                      className={`w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0 ${kpi.iconBg}`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-5 sm:h-5" strokeWidth={2} />
                    </div>
                  )}
                </div>
                <p className="text-[15px] sm:text-2xl font-bold text-stone-900 tabular-nums whitespace-nowrap">
                  {kpi.value}
                </p>
                <p className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">{kpi.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2-Column Main Section: Left Donut + Right Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Principal vs Interest Donut */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200/80 p-6 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold text-stone-900 text-base">Principal vs Interest</h3>
            <button
              onClick={() => onNavigate('revenue')}
              className="text-xs font-semibold hover:underline flex items-center gap-1"
              style={{ color: theme.accentText }}
            >
              Analytics <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-stone-500 mb-4">
            Active principal vs. collected interest
          </p>

          <div className="h-[220px] min-h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="none"
                >
                  {donutData.map((_, idx) => (
                    <Cell key={idx} fill={donutColors[idx % donutColors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatINR(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-stone-100 text-xs">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: theme.primary }}
              />
              <div className="min-w-0">
                <div className="text-stone-500">Principal</div>
                <div className="font-bold text-stone-900 tabular-nums">
                  {formatINR(totalActivePrincipal)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-stone-500">Interest Earned</div>
                <div className="font-bold text-stone-900 tabular-nums">
                  {formatINR(totalRevenue)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs flex flex-col">
          <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
            <h3 className="font-bold text-stone-900 text-base">Active Borrowers</h3>
            <button
              onClick={() => onNavigate('borrowers')}
              className="text-xs font-semibold hover:underline flex items-center gap-1"
              style={{ color: theme.accentText }}
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100 flex-1">
            {enriched.length === 0 ? (
              <div className="p-10 text-center text-sm text-stone-500">
                No active borrowers. Tap &ldquo;Add New Lending&rdquo; to create a bond.
              </div>
            ) : (
              enriched.slice(0, 6).map((b) => {
                const isOverdue = b.metrics.isOverdue;
                const isDueSoon = !isOverdue && b.metrics.isDueSoon;
                const badgeText = isOverdue
                  ? 'OVERDUE'
                  : isDueSoon
                  ? b.metrics.daysUntilDue === 0
                    ? 'DUE TODAY'
                    : `DUE IN ${b.metrics.daysUntilDue}D`
                  : b.metrics.isHighDuration
                  ? 'DUE'
                  : 'ACTIVE';
                const badgeClass = isOverdue
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : isDueSoon || b.metrics.isHighDuration
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                return (
                  <div
                    key={b.id}
                    onClick={() => onSelectForSettlement(b.id)}
                    className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 sm:gap-4 hover:bg-stone-50 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-stone-900 text-sm break-words">
                        {b.bondNo} <span className="font-medium text-stone-500">• {b.name}</span>
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5 tabular-nums">
                        {formatINR(b.metrics.principal)} • {b.metrics.durationText}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] sm:text-[11px] text-stone-400">Pending Int.</div>
                        <div className="text-xs font-semibold text-stone-800 tabular-nums">
                          {formatINR(b.metrics.pendingInterest)}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full whitespace-nowrap ${badgeClass}`}
                      >
                        {badgeText}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
