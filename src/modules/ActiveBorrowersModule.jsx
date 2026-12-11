import { useEffect, useState } from 'react';
import {
  Search,
  IndianRupee,
  FileDown,
  History,
  CheckCircle,
  AlertCircle,
  Phone,
  Pencil,
  Trash2,
  X,
  Share2,
  CheckCircle2,
  Download,
  ChevronDown,
  ChevronUp,
  MessageCircle,
} from 'lucide-react';
import { calculateLoanMetrics, formatINR } from '../utils/interest';
import ConfirmModal from '../components/ConfirmModal';
import {
  generateBondPDF,
  generateInterestReceiptPDF,
  shareOnWhatsApp,
} from '../utils/pdfGenerator';

export default function ActiveBorrowersModule({
  borrowers,
  lenderProfile,
  initialSearch = '',
  onRecordInterest,
  onDeleteInterestPayment,
  onUpdateBorrower,
  onDeleteBorrower,
  onSelectForSettlement,
}) {
  const [search, setSearch] = useState(initialSearch);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'overdue' | 'pending'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'due' | 'principal' | 'pending' | 'name'
  const [expandedIds, setExpandedIds] = useState({});
  const [payModalBorrower, setPayModalBorrower] = useState(null);
  const [historyModalBorrower, setHistoryModalBorrower] = useState(null);
  const [editModalBorrower, setEditModalBorrower] = useState(null);
  const [confirmEditUpdate, setConfirmEditUpdate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState(null);

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payNote, setPayNote] = useState('Monthly Interest');
  const [lastReceipt, setLastReceipt] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [editForm, setEditForm] = useState({});

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  // Keep history modal synced if payments are deleted
  const activeHistoryBorrower = historyModalBorrower
    ? borrowers.find((b) => b.id === historyModalBorrower.id) || null
    : null;

  const enriched = borrowers.map((b) => ({
    ...b,
    metrics: calculateLoanMetrics(b),
  }));

  const filtered = enriched
    .filter((b) => {
      const matchesSearch =
        b.name?.toLowerCase().includes(search.toLowerCase()) ||
        b.phone?.includes(search) ||
        b.bondNo?.toLowerCase().includes(search.toLowerCase()) ||
        b.address?.toLowerCase().includes(search.toLowerCase());
      const matchesFilter =
        filterMode === 'all'
          ? true
          : filterMode === 'overdue'
          ? b.metrics.hasAlert
          : b.metrics.pendingInterest > 0;
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (sortBy === 'due') {
        const da = a.metrics.daysUntilDue ?? 99999;
        const db = b.metrics.daysUntilDue ?? 99999;
        return da - db;
      }
      if (sortBy === 'principal') return b.metrics.principal - a.metrics.principal;
      if (sortBy === 'pending') return b.metrics.pendingInterest - a.metrics.pendingInterest;
      if (sortBy === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
      return String(b.startDate || '').localeCompare(String(a.startDate || ''));
    });

  const totalPrincipal = enriched.reduce((s, b) => s + b.metrics.principal, 0);
  const totalPending = enriched.reduce((s, b) => s + b.metrics.pendingInterest, 0);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExportCSV = () => {
    if (enriched.length === 0) return;
    const escapeCSV = (val) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Bond No',
      'Borrower Name',
      'Guardian',
      'Phone',
      'Address',
      'ID Proof',
      'Witness',
      'Principal (INR)',
      'Rate (%)',
      'Frequency',
      'Start Date',
      'Next Due Date',
      'Duration',
      'Total Accrued (INR)',
      'Paid So Far (INR)',
      'Pending Interest (INR)',
      'Payments Count',
    ];
    const rows = enriched.map((b) => [
      b.bondNo,
      b.name,
      b.guardianName || '',
      b.phone,
      b.address || '',
      b.idProof || '',
      b.witnessName || '',
      b.metrics.principal,
      b.interestRate,
      b.interestType || 'monthly',
      b.startDate,
      b.metrics.nextDueDate || '',
      b.metrics.durationText,
      b.metrics.totalAccrued,
      b.metrics.totalInterestPaid,
      b.metrics.pendingInterest,
      Array.isArray(b.paymentHistory) ? b.paymentHistory.length : 0,
    ]);
    const csvContent =
      [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bondly-borrowers-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openPayModal = (borrower) => {
    setLastReceipt(null);
    setPayModalBorrower(borrower);
    setPayAmount(String(borrower.metrics.monthlyInterest || ''));
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayNote('Monthly Interest');
  };

  const openEditModal = (borrower) => {
    setEditModalBorrower(borrower);
    setEditForm({
      name: borrower.name || '',
      guardianName: borrower.guardianName || '',
      phone: borrower.phone || '',
      address: borrower.address || '',
      idProof: borrower.idProof || '',
      principal: borrower.principal || '',
      interestRate: borrower.interestRate || 2,
      interestType: borrower.interestType || 'monthly',
      startDate: borrower.startDate || '',
      bondNo: borrower.bondNo || '',
      witnessName: borrower.witnessName || '',
    });
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!payModalBorrower || !payAmount) return;
    setSubmitting(true);
    try {
      const numericAmount = Number(payAmount);
      await onRecordInterest(payModalBorrower, numericAmount, payDate, payNote);
      const updatedBorrower = {
        ...payModalBorrower,
        totalInterestPaid: (Number(payModalBorrower.totalInterestPaid) || 0) + numericAmount,
      };
      setLastReceipt({
        borrower: updatedBorrower,
        payment: { amount: numericAmount, date: payDate, note: payNote },
        metrics: calculateLoanMetrics(updatedBorrower),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editModalBorrower) return;
    setConfirmEditUpdate(true);
  };

  const handleConfirmEditUpdate = async () => {
    if (!editModalBorrower) return;
    setSubmitting(true);
    try {
      await onUpdateBorrower(editModalBorrower.id, editForm);
      setConfirmEditUpdate(false);
      setEditModalBorrower(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeletePayment = async () => {
    if (!deletePaymentTarget) return;
    setSubmitting(true);
    try {
      await onDeleteInterestPayment(deletePaymentTarget.borrower, deletePaymentTarget.payment.id);
      setDeletePaymentTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await onDeleteBorrower(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Borrowers Portfolio Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-zinc-200 p-3 sm:p-4 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-400 uppercase tracking-wider whitespace-nowrap">
            Borrowers
          </div>
          <div className="text-base sm:text-xl font-bold text-zinc-900 mt-1 tabular-nums whitespace-nowrap">
            {enriched.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-3 sm:p-4 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-400 uppercase tracking-wider whitespace-nowrap">
            Principal
          </div>
          <div className="text-sm sm:text-xl font-bold text-zinc-900 mt-1 tabular-nums whitespace-nowrap">
            {formatINR(totalPrincipal)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-3 sm:p-4 shadow-2xs">
          <div className="text-[10px] sm:text-[11px] font-semibold text-zinc-400 uppercase tracking-wider whitespace-nowrap">
            Pending Int.
          </div>
          <div className="text-sm sm:text-xl font-bold text-red-600 mt-1 tabular-nums whitespace-nowrap">
            {formatINR(totalPending)}
          </div>
        </div>
      </div>

      {/* Search, Filter, Sort & Backup Export Bar */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, bond no, or address..."
              className="w-full pl-10 pr-9 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear borrower search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort borrowers"
              className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-zinc-300 text-xs font-semibold bg-white text-zinc-700 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="due">Sort: Next Due</option>
              <option value="principal">Sort: Principal</option>
              <option value="pending">Sort: Pending Int.</option>
              <option value="name">Sort: Name (A-Z)</option>
            </select>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={enriched.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 disabled:opacity-40 text-xs font-semibold text-zinc-800 whitespace-nowrap"
              title="Download Excel/CSV Backup of all borrowers"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              filterMode === 'all'
                ? 'bg-zinc-900 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
            }`}
          >
            All ({enriched.length})
          </button>
          <button
            onClick={() => setFilterMode('overdue')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              filterMode === 'overdue'
                ? 'bg-zinc-900 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
            }`}
          >
            Alerts ({enriched.filter((b) => b.metrics.hasAlert).length})
          </button>
          <button
            onClick={() => setFilterMode('pending')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              filterMode === 'pending'
                ? 'bg-zinc-900 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
            }`}
          >
            Pending ({enriched.filter((b) => b.metrics.pendingInterest > 0).length})
          </button>
        </div>
      </div>

      {/* Borrower Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
          No borrowers match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((b) => {
            const m = b.metrics;
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 shadow-2xs hover:border-zinc-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-zinc-900 text-base">{b.name}</h4>
                      <span className="text-[11px] font-mono bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded-md border border-zinc-200">
                        {b.bondNo}
                      </span>
                      {m.isOverdue ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full">
                          <AlertCircle className="w-3 h-3" /> Overdue
                        </span>
                      ) : m.isDueSoon ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                          <AlertCircle className="w-3 h-3" />
                          {m.daysUntilDue === 0 ? 'Due Today' : `Due in ${m.daysUntilDue}d`}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-500 mt-1">
                      <a
                        href={`tel:${b.phone}`}
                        className="inline-flex items-center gap-1 text-zinc-700 hover:underline font-medium"
                        title="Call Borrower"
                      >
                        <Phone className="w-3 h-3" /> {b.phone}
                      </a>
                      <span>Started: {b.startDate}</span>
                      {m.nextDueDateFormatted && (
                        <span className="font-medium text-zinc-700">
                          Next Due: {m.nextDueDateFormatted}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-zinc-500">Principal</div>
                    <div className="font-bold text-zinc-900 text-lg tabular-nums">
                      {formatINR(m.principal)}
                    </div>
                  </div>
                </div>

                {/* Live Interest Analysis Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-zinc-50 rounded-xl p-3 border border-zinc-200/70">
                  <div>
                    <div className="text-[11px] text-zinc-500">Duration</div>
                    <div className="font-semibold text-zinc-800 text-xs mt-0.5">
                      {m.durationText}
                    </div>
                    <div className="text-[10px] text-zinc-400">({m.daysElapsed} days)</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Total Accrued</div>
                    <div className="font-semibold text-zinc-900 text-xs mt-0.5 tabular-nums">
                      {formatINR(m.totalAccrued)}
                    </div>
                    <div className="text-[10px] text-zinc-400">{b.interestRate}% / {b.interestType || 'mo'}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Paid So Far</div>
                    <div className="font-semibold text-emerald-700 text-xs mt-0.5 tabular-nums">
                      {formatINR(m.totalInterestPaid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Pending Interest</div>
                    <div
                      className={`font-bold text-xs mt-0.5 tabular-nums ${
                        m.pendingInterest === 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {m.pendingInterest === 0 ? '₹0 (Cleared)' : formatINR(m.pendingInterest)}
                    </div>
                  </div>
                </div>

                {/* Expandable Full Borrower Details */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleExpand(b.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900"
                  >
                    {expandedIds[b.id] ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" /> Hide Borrower Details
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" /> Full Details (Address, ID &amp; Witness)
                      </>
                    )}
                  </button>
                  {expandedIds[b.id] && (
                    <div className="mt-2 rounded-xl bg-zinc-50/90 border border-zinc-200/70 p-3 text-xs space-y-1.5 text-zinc-700">
                      {b.guardianName && (
                        <div>
                          <span className="text-zinc-500">S/o / W/o:</span>{' '}
                          <span className="font-medium">{b.guardianName}</span>
                        </div>
                      )}
                      {b.idProof && (
                        <div>
                          <span className="text-zinc-500">ID Proof:</span>{' '}
                          <span className="font-medium">{b.idProof}</span>
                        </div>
                      )}
                      {b.address && (
                        <div>
                          <span className="text-zinc-500">Address:</span>{' '}
                          <span className="font-medium">{b.address}</span>
                        </div>
                      )}
                      {b.witnessName && (
                        <div>
                          <span className="text-zinc-500">Witness:</span>{' '}
                          <span className="font-medium">{b.witnessName}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-zinc-500">Payments Recorded:</span>{' '}
                        <span className="font-semibold">
                          {Array.isArray(b.paymentHistory) ? b.paymentHistory.length : 0}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={() => openPayModal(b)}
                    className="flex-1 btn-brand inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 px-3 rounded-xl"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    Collect
                  </button>
                  <button
                    onClick={() => onSelectForSettlement(b.id)}
                    className="inline-flex items-center justify-center gap-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 text-xs font-semibold py-2 px-3 rounded-xl transition-colors"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Settle
                  </button>
                  <button
                    onClick={() =>
                      shareOnWhatsApp(
                        b.phone,
                        `Hello ${b.name},\nFriendly reminder regarding Bond ${b.bondNo}.\nPrincipal: ${formatINR(
                          m.principal
                        )}\nPending Interest: ${formatINR(m.pendingInterest)}${
                          m.nextDueDateFormatted ? `\nNext Due Date: ${m.nextDueDateFormatted}` : ''
                        }\n- ${lenderProfile?.financeName || 'Bondly'}`
                      )
                    }
                    className="p-2 rounded-xl border border-zinc-200 text-emerald-700 hover:bg-emerald-50"
                    title="Send WhatsApp Reminder"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEditModal(b)}
                    className="p-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                    title="Edit Borrower"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setHistoryModalBorrower(b)}
                    className="p-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                    title="Payment History"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => generateBondPDF(b, lenderProfile)}
                    className="p-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                    title="Download Bond PDF"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(b)}
                    className="p-2 rounded-xl border border-zinc-200 text-red-600 hover:bg-red-50"
                    title="Delete Borrower"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Record Partial Interest Modal (with Instant Monthly Payslip Receipt) */}
      {payModalBorrower && (
        <div className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-zinc-200">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-900 text-base">
                {lastReceipt ? 'Interest Payment Recorded' : 'Record Interest Payment'}
              </h3>
              <button
                onClick={() => {
                  setPayModalBorrower(null);
                  setLastReceipt(null);
                }}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {lastReceipt ? (
              <div className="space-y-4 text-center py-2">
                <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Collected <strong>{formatINR(lastReceipt.payment.amount)}</strong> from{' '}
                  <strong>{lastReceipt.borrower.name}</strong> ({lastReceipt.payment.note}).
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      generateInterestReceiptPDF(
                        lastReceipt.borrower,
                        lastReceipt.payment,
                        lastReceipt.metrics,
                        lenderProfile
                      )
                    }
                    className="w-full btn-brand inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold"
                  >
                    <FileDown className="w-4 h-4" />
                    Download Monthly Payslip (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      shareOnWhatsApp(
                        lastReceipt.borrower.phone,
                        `INTEREST RECEIPT (${lastReceipt.borrower.bondNo}):\nBorrower: ${
                          lastReceipt.borrower.name
                        }\nPaid Amount: ${formatINR(lastReceipt.payment.amount)}\nDate: ${
                          lastReceipt.payment.date
                        }\nNote: ${lastReceipt.payment.note}\nRemaining Pending Interest: ${formatINR(
                          lastReceipt.metrics.pendingInterest
                        )}`
                      )
                    }
                    className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Receipt on WhatsApp
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-zinc-500">
                  Borrower: <strong>{payModalBorrower.name}</strong> • Pending Interest:{' '}
                  <strong className="text-red-600">
                    {formatINR(payModalBorrower.metrics.pendingInterest)}
                  </strong>
                </p>
                <form onSubmit={handlePaySubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">
                      Interest Amount Collected (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">
                      Payment Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">Note</label>
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Payment note (optional)"
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPayModalBorrower(null)}
                      className="flex-1 py-2.5 rounded-xl border border-zinc-200 text-zinc-700 text-sm font-semibold hover:bg-zinc-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 rounded-xl btn-brand text-sm font-semibold"
                    >
                      {submitting ? 'Saving...' : 'Save & Issue Payslip'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit Borrower Modal */}
      {editModalBorrower && (
        <div className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-zinc-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-900 text-base">Edit Borrower & Bond</h3>
              <button
                onClick={() => setEditModalBorrower(null)}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Father / Husband *</label>
                  <input
                    type="text"
                    required
                    value={editForm.guardianName}
                    onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Bond No *</label>
                  <input
                    type="text"
                    required
                    value={editForm.bondNo}
                    onChange={(e) => setEditForm({ ...editForm, bondNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Principal (₹) *</label>
                  <input
                    type="number"
                    required
                    min="100"
                    value={editForm.principal}
                    onChange={(e) => setEditForm({ ...editForm, principal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Interest Rate (%) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editForm.interestRate}
                    onChange={(e) => setEditForm({ ...editForm, interestRate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Interest Type</label>
                  <select
                    value={editForm.interestType}
                    onChange={(e) => setEditForm({ ...editForm, interestType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                  >
                    <option value="monthly">Monthly Fixed %</option>
                    <option value="yearly">Yearly Fixed %</option>
                    <option value="weekly">Weekly Collection %</option>
                    <option value="daily">Daily Collection %</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={editForm.startDate}
                    onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">Address *</label>
                <textarea
                  rows={2}
                  required
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalBorrower(null)}
                  className="flex-1 py-2.5 rounded-xl border border-zinc-200 text-zinc-700 text-sm font-semibold hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold"
                >
                  {submitting ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Borrower Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Borrower?"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name} (${deleteTarget.bondNo})? Use Settle if you want a No-Due Payslip first.`
            : ''
        }
        confirmLabel="Confirm Delete"
        variant="danger"
        busy={submitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Confirm Update Borrower Modal */}
      <ConfirmModal
        open={confirmEditUpdate}
        title="Update Borrower?"
        message={
          editModalBorrower
            ? `Save changes to ${editForm.name || editModalBorrower.name} (${editForm.bondNo || editModalBorrower.bondNo})?`
            : ''
        }
        confirmLabel="Confirm Update"
        variant="primary"
        busy={submitting}
        onConfirm={handleConfirmEditUpdate}
        onCancel={() => setConfirmEditUpdate(false)}
      />

      {/* Delete Payment Entry Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletePaymentTarget)}
        title="Delete Payment?"
        message={
          deletePaymentTarget
            ? `Remove ${formatINR(deletePaymentTarget.payment.amount)} (${deletePaymentTarget.payment.date}) from ${deletePaymentTarget.borrower.name}'s history?`
            : ''
        }
        confirmLabel="Confirm Delete"
        variant="danger"
        busy={submitting}
        onConfirm={handleConfirmDeletePayment}
        onCancel={() => setDeletePaymentTarget(null)}
      />

      {/* Payment History Modal */}
      {activeHistoryBorrower && (
        <div className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-zinc-200">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-zinc-900 text-base">
                Payment History — {activeHistoryBorrower.name}
              </h3>
              <button
                onClick={() => setHistoryModalBorrower(null)}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100">
              {(!activeHistoryBorrower.paymentHistory ||
                activeHistoryBorrower.paymentHistory.length === 0) ? (
                <p className="py-6 text-center text-sm text-zinc-500">
                  No interest payments recorded yet.
                </p>
              ) : (
                activeHistoryBorrower.paymentHistory.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between text-sm gap-2">
                    <div>
                      <div className="font-medium text-zinc-800">{p.note || 'Interest'}</div>
                      <div className="text-xs text-zinc-400">{p.date}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-emerald-700 tabular-nums">
                        +{formatINR(p.amount)}
                      </span>
                      <button
                        onClick={() =>
                          generateInterestReceiptPDF(
                            activeHistoryBorrower,
                            p,
                            calculateLoanMetrics(activeHistoryBorrower),
                            lenderProfile
                          )
                        }
                        className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
                        title="Download Monthly Payslip PDF"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          setDeletePaymentTarget({
                            borrower: activeHistoryBorrower,
                            payment: p,
                          })
                        }
                        className="p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50"
                        title="Remove payment entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
