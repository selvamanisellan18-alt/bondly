import { useState } from 'react';
import {
  FileDown,
  Share2,
  CheckCircle2,
  Calculator,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import SignaturePadBox from '../components/SignaturePadBox';
import { formatINR, generateBondNumber } from '../utils/interest';
import { generateBondPDF, shareOnWhatsApp } from '../utils/pdfGenerator';

export default function AddLendingModule({ lenderProfile, onAddBorrower }) {
  const todayISO = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    name: '',
    guardianName: '',
    phone: '',
    address: '',
    idProof: '',
    principal: '',
    interestRate: lenderProfile?.defaultInterestRate || 2,
    interestType: 'monthly',
    startDate: todayISO,
    bondNo: generateBondNumber(),
    witnessName: '',
    borrowerSignBase64: '',
  });

  const [saving, setSaving] = useState(false);
  const [savedBorrower, setSavedBorrower] = useState(null);

  const principalNum = Number(form.principal) || 0;
  const rateNum = Number(form.interestRate) || 0;
  const periodInterest = Math.round((principalNum * rateNum) / 100);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await onAddBorrower(form);
      setSavedBorrower(created);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSavedBorrower(null);
    setForm({
      name: '',
      guardianName: '',
      phone: '',
      address: '',
      idProof: '',
      principal: '',
      interestRate: lenderProfile?.defaultInterestRate || 2,
      interestType: 'monthly',
      startDate: todayISO,
      bondNo: generateBondNumber(),
      witnessName: '',
      borrowerSignBase64: '',
    });
  };

  if (savedBorrower) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 text-center space-y-5 shadow-2xs">
        <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-zinc-900">Digital Bond Created!</h3>
          <p className="text-sm text-zinc-500 mt-1">
            Bond <strong>{savedBorrower.bondNo}</strong> for <strong>{savedBorrower.name}</strong> ({formatINR(savedBorrower.principal)}) has been saved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={() => generateBondPDF(savedBorrower, lenderProfile)}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
          >
            <FileDown className="w-4 h-4" />
            Download Bond PDF
          </button>
          <button
            onClick={() =>
              shareOnWhatsApp(
                savedBorrower.phone,
                `Hello ${savedBorrower.name}, your digital loan bond (${savedBorrower.bondNo}) for ${formatINR(
                  savedBorrower.principal
                )} at ${savedBorrower.interestRate}% (${savedBorrower.interestType}) dated ${
                  savedBorrower.startDate
                } has been recorded with ${lenderProfile?.financeName || 'us'}.`
              )
            }
            className="flex-1 inline-flex items-center justify-center gap-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border border-zinc-300 font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
          >
            <Share2 className="w-4 h-4" />
            Share via WhatsApp
          </button>
        </div>

        <button
          onClick={handleReset}
          className="text-sm font-medium text-zinc-700 hover:text-zinc-900 hover:underline pt-2 inline-block"
        >
          + Add Another Borrower
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Borrower Details */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <UserPlus className="w-4 h-4 text-zinc-800" />
            <h3 className="font-bold text-zinc-900 text-sm">1. Borrower Details</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Borrower Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="Enter full name"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Father / Husband Name *
              </label>
              <input
                type="text"
                required
                value={form.guardianName}
                onChange={(e) => handleChange('guardianName', e.target.value)}
                placeholder="Father / husband name"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="Mobile number"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                ID Proof (Aadhaar / Voter ID - Optional)
              </label>
              <input
                type="text"
                value={form.idProof}
                onChange={(e) => handleChange('idProof', e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 mb-1">
              Full Address *
            </label>
            <textarea
              required
              rows={2}
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder="Door No, Street, Village/Town, District"
              className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
            />
          </div>
        </div>

        {/* Loan Terms */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <Calculator className="w-4 h-4 text-zinc-800" />
            <h3 className="font-bold text-zinc-900 text-sm">2. Loan &amp; Interest Terms</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Principal Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="100"
                value={form.principal}
                onChange={(e) => handleChange('principal', e.target.value)}
                placeholder="100000"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Interest Type *
              </label>
              <select
                value={form.interestType}
                onChange={(e) => handleChange('interestType', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              >
                <option value="monthly">Monthly Fixed %</option>
                <option value="yearly">Yearly Fixed %</option>
                <option value="weekly">Weekly Collection %</option>
                <option value="daily">Daily Collection %</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Interest Rate (%) *
              </label>
              <input
                type="number"
                step="0.1"
                required
                min="0.1"
                value={form.interestRate}
                onChange={(e) => handleChange('interestRate', e.target.value)}
                placeholder="2"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => handleChange('startDate', e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Bond Ref Number *
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={form.bondNo}
                  onChange={(e) => handleChange('bondNo', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => handleChange('bondNo', generateBondNumber())}
                  className="p-2 rounded-xl border border-zinc-300 text-zinc-600 hover:bg-zinc-100"
                  title="Regenerate Bond No"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1">
                Witness / Guarantor (Optional)
              </label>
              <input
                type="text"
                value={form.witnessName}
                onChange={(e) => handleChange('witnessName', e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
              />
            </div>
          </div>
        </div>

        {/* Digital Signature */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-2xs">
          <SignaturePadBox
            label="3. Borrower Digital Signature (Sign on screen)"
            value={form.borrowerSignBase64}
            onChange={(val) => handleChange('borrowerSignBase64', val)}
          />
          <p className="text-xs text-zinc-500 mt-2">
            Lender signature from Settings will be automatically attached to the Bond PDF.
          </p>
        </div>
      </div>

      {/* Right Summary Panel */}
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sticky top-20 space-y-4 shadow-2xs">
          <h4 className="font-bold text-zinc-900 text-sm border-b border-zinc-100 pb-3">
            Live Bond Summary
          </h4>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">Principal Amount</span>
              <span className="font-bold text-zinc-900 tabular-nums">
                {formatINR(principalNum)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Rate</span>
              <span className="font-semibold text-zinc-800">
                {rateNum}% / {form.interestType}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-zinc-100">
              <span className="text-zinc-600 font-medium">
                {form.interestType === 'yearly'
                  ? 'Yearly Interest'
                  : form.interestType === 'monthly'
                  ? 'Monthly Interest'
                  : form.interestType === 'weekly'
                  ? 'Weekly Interest'
                  : 'Daily Interest'}
              </span>
              <span className="font-bold text-zinc-900 text-base tabular-nums">
                {formatINR(periodInterest)}
              </span>
            </div>
            <div className="flex justify-between text-xs pt-1">
              <span className="text-zinc-500">Auto Reminder</span>
              <span className="font-semibold text-amber-700">
                {form.interestType === 'yearly'
                  ? '10 days before due'
                  : form.interestType === 'monthly'
                  ? '7 days (1 wk) before due'
                  : form.interestType === 'weekly'
                  ? '2 days before due'
                  : 'On due date'}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full btn-brand font-semibold py-3 px-4 rounded-xl text-sm shadow-xs"
          >
            {saving ? 'Saving Bond...' : 'Save & Generate Bond PDF'}
          </button>
        </div>
      </div>
    </form>
  );
}
