/**
 * @file formatters.js
 * @description Frontend formatters for currency, dates, and month names.
 */

export function formatCurrency(amount, symbol = '₹') {
  const num = Number(amount) || 0;
  return `${symbol} ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())
      ? `${String(dateStr).trim()}T00:00:00`
      : dateStr;
    const d = new Date(clean);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(dateStr);
  }
}

export function getTodayISODate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function formatDetailedDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())
      ? `${String(dateStr).trim()}T00:00:00`
      : dateStr;
    const d = new Date(clean);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(dateStr);
  }
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata'
    });
  } catch {
    return String(dateStr);
  }
}

export function getDueDateStatusText(record) {
  if (!record) return '';
  if (record.payment_status === 'Paid' || Number(record.outstanding_balance) <= 0) {
    return 'Settled in Full';
  }
  if (!record.due_date) {
    return 'No due date set';
  }
  if (record.is_overdue) {
    const d = Number(record.days_overdue) || 1;
    return `Overdue by ${d} day${d === 1 ? '' : 's'}`;
  }
  if (record.days_until_due === 0) {
    return 'Due Today';
  }
  if (typeof record.days_until_due === 'number' && record.days_until_due > 0) {
    const d = record.days_until_due;
    return `Due in ${d} day${d === 1 ? '' : 's'}`;
  }
  return '';
}

export function getMonthName(month) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[Number(month) - 1] || 'Month';
}
