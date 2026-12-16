/**
 * @file occasions.js
 * @description Helper utilities for parsing employee Birthday & Wedding Anniversary dates,
 * matching daily celebrations, and building monthly calendar event maps.
 */

export const OCCASION_STYLES = {
  birthday: {
    type: 'birthday',
    label: 'Birthday',
    shortLabel: 'Birthday',
    pillBg: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)',
    softBg: '#fdf2f8',
    borderColor: '#f9a8d4',
    textColor: '#be185d',
    dotColor: '#ec4899'
  },
  anniversary: {
    type: 'anniversary',
    label: 'Wedding Anniversary',
    shortLabel: 'Anniversary',
    pillBg: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    softBg: '#f5f3ff',
    borderColor: '#c4b5fd',
    textColor: '#6d28d9',
    dotColor: '#7c3aed'
  }
};

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Safely extracts { year, month (1..12), day (1..31), iso } from YYYY-MM-DD or Date.
 */
export function parseDateParts(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return null;
    const year = value.getFullYear();
    const month = value.getMonth() + 1;
    const day = value.getDate();
    return {
      year,
      month,
      day,
      iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    };
  }
  const str = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return {
    year,
    month,
    day,
    iso: `${match[1]}-${match[2]}-${match[3]}`
  };
}

export function getTodayParts() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return {
    year,
    month,
    day,
    iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  };
}

/**
 * Resolves the celebration day for a given target year & month, handling Feb 29 in non-leap years as Feb 28.
 */
function matchesMonthDay(parts, targetYear, targetMonth) {
  if (!parts) return null;
  if (parts.month !== targetMonth) return null;
  if (parts.month === 2 && parts.day === 29 && !isLeapYear(targetYear)) {
    return 28;
  }
  return parts.day;
}

export function getOrdinal(num) {
  if (!num || num <= 0) return '';
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1: return `${num}st`;
    case 2: return `${num}nd`;
    case 3: return `${num}rd`;
    default: return `${num}th`;
  }
}

export function getEmployeeDisplayName(emp) {
  if (!emp) return 'Employee';
  return emp.employee_name || `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || 'Employee';
}

/**
 * Builds map of { [day]: Array<OccasionEvent> } and sorted list for a given calendar month.
 */
export function getMonthOccasions(employees = [], year, month, filterType = 'all') {
  const byDay = {};
  const allEvents = [];

  (employees || []).forEach((emp) => {
    const empName = getEmployeeDisplayName(emp);

    if (filterType === 'all' || filterType === 'birthday') {
      const dob = parseDateParts(emp.date_of_birth);
      const matchDay = matchesMonthDay(dob, year, month);
      if (matchDay) {
        const yearsCount = year - dob.year;
        const evt = {
          key: `bday-${emp.id}`,
          type: 'birthday',
          label: OCCASION_STYLES.birthday.label,
          day: matchDay,
          month,
          year,
          employee: emp,
          employeeName: empName,
          originalDate: dob.iso,
          yearsCount: yearsCount > 0 ? yearsCount : null
        };
        if (!byDay[matchDay]) byDay[matchDay] = [];
        byDay[matchDay].push(evt);
        allEvents.push(evt);
      }
    }

    if (filterType === 'all' || filterType === 'anniversary') {
      const anniv = parseDateParts(emp.wedding_anniversary);
      const matchDay = matchesMonthDay(anniv, year, month);
      if (matchDay) {
        const yearsCount = year - anniv.year;
        const evt = {
          key: `anniv-${emp.id}`,
          type: 'anniversary',
          label: OCCASION_STYLES.anniversary.label,
          day: matchDay,
          month,
          year,
          employee: emp,
          employeeName: empName,
          originalDate: anniv.iso,
          yearsCount: yearsCount > 0 ? yearsCount : null
        };
        if (!byDay[matchDay]) byDay[matchDay] = [];
        byDay[matchDay].push(evt);
        allEvents.push(evt);
      }
    }
  });

  // Sort each day's events (Birthday first, then Wedding Anniversary, then name)
  Object.keys(byDay).forEach((d) => {
    byDay[d].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'birthday' ? -1 : 1;
      return a.employeeName.localeCompare(b.employeeName);
    });
  });

  allEvents.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    if (a.type !== b.type) return a.type === 'birthday' ? -1 : 1;
    return a.employeeName.localeCompare(b.employeeName);
  });

  return { byDay, allEvents };
}

/**
 * Returns all employee Birthday & Wedding Anniversary occasions falling on today's local calendar date.
 */
export function getTodaysOccasions(employees = []) {
  const today = getTodayParts();
  const { byDay } = getMonthOccasions(employees, today.year, today.month, 'all');
  return byDay[today.day] || [];
}

/**
 * Returns upcoming occasions within the next `windowDays` days (including today).
 */
export function getUpcomingOccasions(employees = [], windowDays = 45) {
  const today = getTodayParts();
  const startMs = new Date(today.year, today.month - 1, today.day).getTime();
  const msPerDay = 24 * 60 * 60 * 1000;
  const upcoming = [];

  (employees || []).forEach((emp) => {
    const empName = getEmployeeDisplayName(emp);
    const checks = [
      { type: 'birthday', raw: emp.date_of_birth, label: OCCASION_STYLES.birthday.label },
      { type: 'anniversary', raw: emp.wedding_anniversary, label: OCCASION_STYLES.anniversary.label }
    ];

    checks.forEach(({ type, raw, label }) => {
      const parts = parseDateParts(raw);
      if (!parts) return;

      for (let offsetYear = 0; offsetYear <= 1; offsetYear++) {
        const targetYear = today.year + offsetYear;
        const targetDay = parts.month === 2 && parts.day === 29 && !isLeapYear(targetYear) ? 28 : parts.day;
        const occMs = new Date(targetYear, parts.month - 1, targetDay).getTime();
        const diffDays = Math.round((occMs - startMs) / msPerDay);
        if (diffDays >= 0 && diffDays <= windowDays) {
          const yearsCount = targetYear - parts.year;
          upcoming.push({
            key: `${type}-${emp.id}-${targetYear}`,
            type,
            label,
            daysUntil: diffDays,
            targetDate: `${targetYear}-${String(parts.month).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`,
            employee: emp,
            employeeName: empName,
            originalDate: parts.iso,
            yearsCount: yearsCount > 0 ? yearsCount : null
          });
          break;
        }
      }
    });
  });

  upcoming.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    if (a.type !== b.type) return a.type === 'birthday' ? -1 : 1;
    return a.employeeName.localeCompare(b.employeeName);
  });

  return upcoming;
}
