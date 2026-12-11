/**
 * Exact Ooru Vatti (Private Lending) Days & Interest Calculation Utilities
 */

export const REMINDER_LEAD_DAYS = {
  yearly: 10,
  monthly: 7,
  weekly: 2,
  daily: 0,
};

export function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatShortDate(date) {
  if (!date) return '';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function addCyclesToDate(startDate, interestType, cycles) {
  const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  if (interestType === 'yearly') {
    d.setFullYear(d.getFullYear() + cycles);
  } else if (interestType === 'weekly') {
    d.setDate(d.getDate() + cycles * 7);
  } else if (interestType === 'daily') {
    d.setDate(d.getDate() + cycles);
  } else {
    d.setMonth(d.getMonth() + cycles);
  }
  return d;
}

export function getDaysElapsed(startDateStr, referenceDate = new Date()) {
  const start = parseLocalDate(startDateStr);
  if (!start) return 0;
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

  if (interestType === 'yearly') {
    monthlyEquivalent = periodInterest / 12;
    totalAccrued = Math.round((periodInterest / 365) * daysElapsed);
  } else if (interestType === 'daily') {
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

  // Next due date & reminder window calculation
  const start = parseLocalDate(borrower.startDate);
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const paidCycles = periodInterest > 0 ? Math.floor(totalInterestPaid / periodInterest) : 0;
  const nextDue = start ? addCyclesToDate(start, interestType, paidCycles + 1) : null;
  const daysUntilDue = nextDue
    ? Math.round((nextDue.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const cycleDueAmount = Math.max(
    0,
    Math.round((paidCycles + 1) * periodInterest - totalInterestPaid)
  );

  const reminderLeadDays =
    REMINDER_LEAD_DAYS[interestType] !== undefined ? REMINDER_LEAD_DAYS[interestType] : 7;

  const isDueSoon =
    daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= reminderLeadDays;
  const isUpcoming =
    daysUntilDue !== null && daysUntilDue > reminderLeadDays && daysUntilDue <= 30;

  // Determine overdue / high-duration alert status
  const history = Array.isArray(borrower.paymentHistory) ? borrower.paymentHistory : [];
  const lastPaymentDate = history.length > 0
    ? history[history.length - 1].date
    : borrower.startDate;
  const daysSinceLastPayment = getDaysElapsed(lastPaymentDate, referenceDate);

  const isOverdue =
    (daysUntilDue !== null && daysUntilDue < 0) ||
    (interestType === 'monthly' && daysElapsed >= 35 && pendingInterest >= monthlyEquivalent) ||
    (daysSinceLastPayment >= 45 && pendingInterest > 0 && interestType !== 'yearly');

  const isHighDuration = daysElapsed >= 180 && interestType !== 'yearly';

  let reminderMessage = '';
  const freqLabel =
    interestType.charAt(0).toUpperCase() + interestType.slice(1);
  if (isOverdue && daysUntilDue !== null && daysUntilDue < 0) {
    const overdueDays = Math.abs(daysUntilDue);
    reminderMessage = `${freqLabel} interest overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`;
  } else if (isOverdue) {
    reminderMessage = `${freqLabel} interest payment overdue`;
  } else if (isDueSoon) {
    if (daysUntilDue === 0) {
      reminderMessage = `${freqLabel} interest due today`;
    } else {
      reminderMessage = `${freqLabel} interest due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'}`;
    }
  } else if (isHighDuration) {
    reminderMessage = `Long-running bond (${formatDuration(daysElapsed)})`;
  }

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
    nextDueDate: nextDue
      ? `${nextDue.getFullYear()}-${String(nextDue.getMonth() + 1).padStart(2, '0')}-${String(
          nextDue.getDate()
        ).padStart(2, '0')}`
      : null,
    nextDueDateFormatted: formatShortDate(nextDue),
    daysUntilDue,
    cycleDueAmount,
    reminderLeadDays,
    isDueSoon,
    isUpcoming,
    isOverdue,
    isHighDuration,
    hasAlert: isDueSoon || isOverdue || isHighDuration,
    reminderMessage,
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
