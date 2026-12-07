import { useEffect, useState } from 'react';
import {
  FileCheck2,
  FileDown,
  Share2,
  AlertTriangle,
  CheckCircle2,
  BadgeCheck,
} from 'lucide-react';
import { calculateLoanMetrics, formatINR } from '../utils/interest';
import { generateSettlementPayslipPDF, shareOnWhatsApp } from '../utils/pdfGenerator';

export default function SettlementModule({
  borrowers,
  selectedBorrowerId,
  onSelectBorrowerId,
  lenderProfile,
  onSettleAndDelete,
}) {
  const [settlementDate, setSettlementDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [discount, setDiscount] = useState('0');
  const [confirmSettle, setConfirmSettle] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [settledReceipt, setSettledReceipt] = useState(null);

  const selectedBorrower =
    borrowers.find((b) => b.id === selectedBorrowerId) || borrowers[0] || null;

  useEffect(() => {
    setConfirmSettle(false);
    setDiscount('0');
  }, [selectedBorrower?.id]);

  // Post-Settlement Screen: Issue PAID No-Due PDF & WhatsApp Share AFTER settling
  if (settledReceipt) {
    const { borrower, metrics, settlement } = settledReceipt;
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-8 text-center space-y-5 shadow-2xs">
        <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <BadgeCheck className="w-3.5 h-3.5" /> PAID IN FULL
          </span>
          <h3 className="text-xl font-bold text-stone-900 pt-1">
            Loan Settled &amp; Closed
          </h3>
          <p className="text-sm text-stone-500">
            <strong>{borrower.name}</strong> ({borrower.bondNo}) has paid{' '}
            <strong className="text-stone-900">{formatINR(settlement.finalPayable)}</strong> on{' '}
            {settlement.settlementDate}. Borrower record removed and interest revenue logged.
          </p>
        </div>

        <div className="bg-stone-50 rounded-2xl border border-stone-200/80 p-4 text-xs space-y-2 text-left">
          <div className="flex justify-between">
            <span className="text-stone-500">Original Principal</span>
            <span className="font-semibold text-stone-900 tabular-nums">
              {formatINR(metrics.principal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Final Interest Collected</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              {formatINR(settlement.finalInterestCollected)}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-stone-200">
            <span className="font-bold text-stone-900">Total Amount Paid</span>
            <span className="font-bold text-emerald-700 tabular-nums">
              {formatINR(settlement.finalPayable)} (PAID)
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={() =>
              generateSettlementPayslipPDF(borrower, metrics, settlement, lenderProfile)
            }
            className="flex-1 btn-brand inline-flex items-center justify-center gap-2 font-semibold py-2.5 px-4 rounded-xl text-sm"
          >
            <FileDown className="w-4 h-4" />
            Download Paid Receipt (PDF)
          </button>
          <button
            type="button"
            onClick={() =>
              shareOnWhatsApp(
                borrower.phone,
                `LOAN SETTLEMENT RECEIPT (PAID IN FULL)\nBond Ref: ${borrower.bondNo}\nBorrower: ${
                  borrower.name
                }\nPrincipal: ${formatINR(metrics.principal)}\nPending Interest: ${formatINR(
                  metrics.pendingInterest
                )}\nDiscount: ${formatINR(settlement.discount)}\nTotal Paid: ${formatINR(
                  settlement.finalPayable
                )}\nPaid Date: ${settlement.settlementDate}\nStatus: PAID IN FULL / ZERO BALANCE.`
              )
            }
            className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 inline-flex items-center justify-center gap-2 font-semibold py-2.5 px-4 rounded-xl text-sm"
          >
            <Share2 className="w-4 h-4" />
            Send on WhatsApp
          </button>
        </div>

        {borrowers.length > 0 && (
          <button
            type="button"
            onClick={() => setSettledReceipt(null)}
            className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline pt-1 inline-block"
          >
            Settle Another Account
          </button>
        )}
      </div>
    );
  }

  if (!selectedBorrower) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200/80 p-10 text-center space-y-2 shadow-2xs">
        <FileCheck2 className="w-10 h-10 text-stone-300 mx-auto" />
        <h3 className="font-bold text-stone-800 text-base">
          No Active Borrowers to Settle
        </h3>
        <p className="text-sm text-stone-500">
          When you have active lending accounts, you can settle the full amount and issue a Paid No-Due Receipt PDF here.
        </p>
      </div>
    );
  }

  const metrics = calculateLoanMetrics(selectedBorrower, new Date(settlementDate));
  const discountNum = Math.max(0, Number(discount) || 0);
  const finalInterestCollected = Math.max(0, metrics.pendingInterest - discountNum);
  const finalPayable = Math.max(0, metrics.principal + finalInterestCollected);

  const handleSettleAndClose = async () => {
    setProcessing(true);
    try {
      const snapshot = {
        borrower: { ...selectedBorrower },
        metrics,
        settlement: {
          settlementDate,
          discount: discountNum,
          finalInterestCollected,
          finalPayable,
        },
      };
      await onSettleAndDelete(selectedBorrower, finalInterestCollected, settlementDate);
      setConfirmSettle(false);
      setSettledReceipt(snapshot);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Select Borrower */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-2xs">
        <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">
          Select Borrower
        </label>
        <select
          value={selectedBorrower.id}
          onChange={(e) => onSelectBorrowerId(e.target.value)}
          className="w-full sm:max-w-md px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-stone-900/15 focus:border-stone-900"
        >
          {borrowers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} — {b.bondNo} ({formatINR(b.principal)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Breakdown */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 space-y-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div>
              <h3 className="font-bold text-stone-900 text-base">
                Final Settlement Calculator
              </h3>
              <p className="text-xs text-stone-500">
                {selectedBorrower.name} • {selectedBorrower.bondNo} • Started {selectedBorrower.startDate}
              </p>
            </div>
            <span className="text-xs font-semibold bg-stone-100 text-stone-800 px-3 py-1 rounded-full border border-stone-200">
              {metrics.durationText}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Settlement Date
              </label>
              <input
                type="date"
                value={settlementDate}
                onChange={(e) => setSettlementDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/15 focus:border-stone-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Discount / Adjustment (₹)
              </label>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-stone-900/15 focus:border-stone-900"
              />
            </div>
          </div>

          <div className="bg-stone-50 rounded-xl p-4 border border-stone-200/80 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-600">Original Principal</span>
              <span className="font-semibold text-stone-900 tabular-nums">
                {formatINR(metrics.principal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">
                Total Accrued Interest ({metrics.daysElapsed} days)
              </span>
              <span className="font-medium text-stone-800 tabular-nums">
                {formatINR(metrics.totalAccrued)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Interest Paid So Far</span>
              <span className="font-medium text-emerald-700 tabular-nums">
                - {formatINR(metrics.totalInterestPaid)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Pending Interest Balance</span>
              <span className="font-semibold text-red-600 tabular-nums">
                {formatINR(metrics.pendingInterest)}
              </span>
            </div>
            {discountNum > 0 && (
              <div className="flex justify-between">
                <span className="text-stone-600">Discount / Waiver</span>
                <span className="font-medium text-emerald-700 tabular-nums">
                  - {formatINR(discountNum)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-stone-200 text-base">
              <span className="font-bold text-stone-900">Final Payable Amount</span>
              <span className="font-extrabold text-stone-900 tabular-nums text-lg">
                {formatINR(finalPayable)}
              </span>
            </div>
          </div>
        </div>

        {/* Confirm Settlement */}
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 space-y-4 shadow-2xs h-fit">
          <h4 className="font-bold text-stone-900 text-sm border-b border-stone-100 pb-3">
            Confirm Settlement
          </h4>

          <div className="rounded-xl bg-stone-50 border border-stone-200/70 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Total Payable</span>
              <span className="font-bold text-stone-900 text-sm tabular-nums whitespace-nowrap">
                {formatINR(finalPayable)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-500">Interest Recorded</span>
              <span className="font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                {formatINR(finalInterestCollected)}
              </span>
            </div>
          </div>

          {!confirmSettle ? (
            <button
              type="button"
              onClick={() => setConfirmSettle(true)}
              className="w-full btn-brand inline-flex items-center justify-center gap-2 font-semibold py-2.5 px-4 rounded-xl text-sm shadow-2xs"
            >
              <BadgeCheck className="w-4 h-4" />
              Mark as Paid &amp; Settle
            </button>
          ) : (
            <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-3">
              <div className="flex items-start gap-2 text-xs text-stone-800 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Confirm full payment of <strong>{formatINR(finalPayable)}</strong> &amp; close bond?
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSettle(false)}
                  className="flex-1 py-2 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSettleAndClose}
                  disabled={processing}
                  className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white"
                >
                  {processing ? 'Settling...' : 'Confirm Paid'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
