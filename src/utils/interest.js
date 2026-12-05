/**
 * Exact Ooru Vatti (Private Lending) Days & Interest Calculation Utilities
 */

export function getDaysElapsed(startDateStr, referenceDate = new Date()) {
  if (!startDateStr) return 0;
  const start = new Date(startDateStr);
  start.setHours(0, 0, 0, 0);
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatDuration(days) {
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  if (months === 0) return `${remDays} Day${remDays === 1 ? '' : 's'}`;
  if (remDays === 0) return `${months} Month${months === 1 ? '' : 's'}`;
  return `${months} Month${months === 1 ? '' : 's'}, ${remDays} Day${remDays === 1 ? '' : 's'}`;
}

export function calculateLoanMetrics(borrower, referenceDate = new Date()) {
  const principal = Number(borrower.principal) || 0;
  const rate = Number(borrower.interestRate) || 0;
  const interestType = borrower.interestType || 'monthly';
  const daysElapsed = getDaysElapsed(borrower.startDate, referenceDate);

  // Base period interest = Principal * Rate / 100
  const periodInterest = (principal * rate) / 100;

  let monthlyEquivalent = periodInterest;
  let totalAccrued = 0;

  if (interestType === 'daily') {
    monthlyEquivalent = periodInterest * 30;
    totalAccrued = Math.round(periodInterest * daysElapsed);
  } else if (interestType === 'weekly') {
    monthlyEquivalent = (periodInterest / 7) * 30;
    totalAccrued = Math.round((periodInterest / 7) * daysElapsed);
  } else {
    // Standard Monthly Fixed % (Pro-rata 30 days per month)
    monthlyEquivalent = periodInterest;
    totalAccrued = Math.round((periodInterest / 30) * daysElapsed);
  }

  const totalInterestPaid = Number(borrower.totalInterestPaid) || 0;
  const pendingInterest = Math.max(0, totalAccrued - totalInterestPaid);
  const totalPayable = principal + pendingInterest;

  // Determine overdue / high-duration alert status
  const history = Array.isArray(borrower.paymentHistory) ? borrower.paymentHistory : [];
  const lastPaymentDate = history.length > 0
    ? history[history.length - 1].date
    : borrower.startDate;
  const daysSinceLastPayment = getDaysElapsed(lastPaymentDate, referenceDate);

  const isOverdue =
    (daysElapsed >= 35 && pendingInterest >= monthlyEquivalent) ||
    (daysSinceLastPayment >= 45 && pendingInterest > 0);

  const isHighDuration = daysElapsed >= 180;

  return {
    principal,
    rate,
    interestType,
    daysElapsed,
    durationText: formatDuration(daysElapsed),
    monthlyInterest: Math.round(monthlyEquivalent),
    periodInterest: Math.round(periodInterest),
    totalAccrued,
    totalInterestPaid,
    pendingInterest,
    totalPayable,
    daysSinceLastPayment,
    isOverdue,
    isHighDuration,
  };
}

export function formatINR(amount) {
  const num = Math.round(Number(amount) || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function generateBondNumber() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BND-${year}-${rand}`;
}

export function getCurrentMonthYear(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}
