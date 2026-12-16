/**
 * @file OccasionsCalendar.jsx
 * @description Visual Employee Celebrations Calendar displaying Birthdays and
 * Wedding Anniversaries with distinct attractive colors, day details, and upcoming reminders.
 */

import React, { useState, useMemo } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cake,
  Heart,
  Sparkles,
  PartyPopper,
  Users,
  Edit3,
  Clock
} from 'lucide-react';
import {
  OCCASION_STYLES,
  getTodayParts,
  getMonthOccasions,
  getTodaysOccasions,
  getUpcomingOccasions,
  getOrdinal,
  getEmployeeDisplayName
} from '../utils/occasions';
import { formatDate } from '../utils/formatters';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function OccasionsCalendar({
  employees = [],
  onEditEmployee,
  onAddEmployee,
  onOpenTodayPopup
}) {
  const today = useMemo(() => getTodayParts(), []);
  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month); // 1..12
  const [selectedDay, setSelectedDay] = useState(today.day);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'birthday' | 'anniversary'

  const { byDay, allEvents } = useMemo(
    () => getMonthOccasions(employees, viewYear, viewMonth, filterType),
    [employees, viewYear, viewMonth, filterType]
  );

  const monthStats = useMemo(() => {
    const allMonth = getMonthOccasions(employees, viewYear, viewMonth, 'all');
    const birthdays = allMonth.allEvents.filter(e => e.type === 'birthday').length;
    const anniversaries = allMonth.allEvents.filter(e => e.type === 'anniversary').length;
    const configured = (employees || []).filter(e => e.date_of_birth || e.wedding_anniversary).length;
    return { birthdays, anniversaries, configured };
  }, [employees, viewYear, viewMonth]);

  const todaysOccasions = useMemo(() => getTodaysOccasions(employees), [employees]);
  const upcomingOccasions = useMemo(() => getUpcomingOccasions(employees, 45), [employees]);

  const employeesMissingDates = useMemo(
    () => (employees || []).filter(e => !e.date_of_birth && !e.wedding_anniversary),
    [employees]
  );

  // Calendar grid geometry
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarCells = useMemo(() => {
    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ empty: true, key: `empty-start-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ empty: false, day: d, key: `day-${d}` });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ empty: true, key: `empty-end-${cells.length}` });
    }
    return cells;
  }, [firstDayOfWeek, daysInMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear(y => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth(m => m - 1);
    }
    setSelectedDay(1);
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear(y => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth(m => m + 1);
    }
    setSelectedDay(1);
  };

  const handleJumpToday = () => {
    setViewYear(today.year);
    setViewMonth(today.month);
    setSelectedDay(today.day);
  };

  const selectedDateEvents = byDay[selectedDay] || [];
  const isCurrentMonthView = viewYear === today.year && viewMonth === today.month;

  return (
    <div className="animate-fade-in">
      {/* 1. Summary KPI Row */}
      <div className="occasions-kpi-grid" style={{ marginBottom: '20px' }}>
        <div
          className="card"
          style={{
            borderTop: '3px solid #ec4899',
            background: 'linear-gradient(135deg, #ffffff 0%, #fdf2f8 100%)'
          }}
        >
          <div className="card-body" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: OCCASION_STYLES.birthday.pillBg,
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Cake size={22} />
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#be185d' }}>
                Birthdays in {MONTH_NAMES[viewMonth - 1]}
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                {monthStats.birthdays}
              </div>
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            borderTop: '3px solid #7c3aed',
            background: 'linear-gradient(135deg, #ffffff 0%, #f5f3ff 100%)'
          }}
        >
          <div className="card-body" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: OCCASION_STYLES.anniversary.pillBg,
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Heart size={22} />
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#6d28d9' }}>
                Anniversaries in {MONTH_NAMES[viewMonth - 1]}
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                {monthStats.anniversaries}
              </div>
            </div>
          </div>
        </div>

        <div
          className="card"
          onClick={() => todaysOccasions.length > 0 && onOpenTodayPopup && onOpenTodayPopup()}
          style={{
            borderTop: '3px solid #f59e0b',
            background: 'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)',
            cursor: todaysOccasions.length > 0 && onOpenTodayPopup ? 'pointer' : 'default'
          }}
        >
          <div className="card-body" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <PartyPopper size={22} />
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#b45309' }}>
                Celebrating Today
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                {todaysOccasions.length}
              </div>
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            borderTop: '3px solid #0ea5e9',
            background: 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)'
          }}
        >
          <div className="card-body" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Users size={22} />
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#0369a1' }}>
                Dates Configured
              </div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.15 }}>
                {monthStats.configured} / {employees.length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Layout: Calendar + Details Sidebar */}
      <div className="occasions-main-layout">
        {/* Left: Interactive Color Calendar */}
        <div className="card" style={{ overflow: 'hidden' }}>
          {/* Calendar Toolbar */}
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              background: '#ffffff'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handlePrevMonth}
                title="Previous Month"
              >
                <ChevronLeft size={16} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <select
                  className="form-select"
                  value={viewMonth}
                  onChange={(e) => {
                    setViewMonth(Number(e.target.value));
                    setSelectedDay(1);
                  }}
                  style={{ width: 'auto', minWidth: '130px', fontWeight: 700, padding: '6px 10px' }}
                >
                  {MONTH_NAMES.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>{mName}</option>
                  ))}
                </select>
                <input
                  type="number"
                  className="form-control"
                  value={viewYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    if (y >= 1950 && y <= 2100) setViewYear(y);
                  }}
                  style={{ width: '88px', fontWeight: 700, padding: '6px 10px', textAlign: 'center' }}
                />
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleNextMonth}
                title="Next Month"
              >
                <ChevronRight size={16} />
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleJumpToday}
                style={{ fontWeight: 600 }}
              >
                Today
              </button>
            </div>

            {/* Filter & Today Preview */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', gap: '2px' }}>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'birthday', label: 'Birthdays' },
                  { id: 'anniversary', label: 'Anniversaries' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilterType(opt.id)}
                    style={{
                      border: 'none',
                      padding: '5px 10px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: filterType === opt.id ? '#ffffff' : 'transparent',
                      color:
                        filterType === opt.id
                          ? opt.id === 'birthday'
                            ? '#be185d'
                            : opt.id === 'anniversary'
                            ? '#6d28d9'
                            : '#0f172a'
                          : '#64748b',
                      boxShadow: filterType === opt.id ? '0 1px 3px rgba(15,23,42,0.1)' : 'none'
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {todaysOccasions.length > 0 && onOpenTodayPopup && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onOpenTodayPopup}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #7c3aed 100%)',
                    color: '#ffffff',
                    border: 'none'
                  }}
                >
                  <PartyPopper size={14} />
                  Today's Popup ({todaysOccasions.length})
                </button>
              )}
            </div>
          </div>

          {/* Color Legend Bar */}
          <div
            style={{
              padding: '10px 20px',
              background: '#f8fafc',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#be185d' }}>
                <span
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '4px',
                    background: OCCASION_STYLES.birthday.pillBg,
                    display: 'inline-block'
                  }}
                />
                <Cake size={13} /> Employee Birthday
              </span>

              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#6d28d9' }}>
                <span
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '4px',
                    background: OCCASION_STYLES.anniversary.pillBg,
                    display: 'inline-block'
                  }}
                />
                <Heart size={13} /> Wedding Anniversary
              </span>

              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#b45309' }}>
                <span
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '4px',
                    border: '2px solid #f59e0b',
                    background: '#fffbeb',
                    display: 'inline-block'
                  }}
                />
                Today
              </span>
            </div>

            <span style={{ color: '#64748b', fontSize: '11.5px' }}>
              Click any date to inspect occasion details
            </span>
          </div>

          {/* Calendar Grid */}
          <div style={{ padding: '14px' }}>
            <div className="occasions-weekdays-grid">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="occasions-weekday-cell">
                  {wd}
                </div>
              ))}
            </div>

            <div className="occasions-days-grid">
              {calendarCells.map((cell) => {
                if (cell.empty) {
                  return <div key={cell.key} className="occasions-day-cell empty" />;
                }

                const dayEvents = byDay[cell.day] || [];
                const isTodayCell = isCurrentMonthView && cell.day === today.day;
                const isSelected = cell.day === selectedDay;
                const hasBirthday = dayEvents.some(e => e.type === 'birthday');
                const hasAnniversary = dayEvents.some(e => e.type === 'anniversary');

                let cellBackground = '#ffffff';
                if (hasBirthday && hasAnniversary) {
                  cellBackground = 'linear-gradient(135deg, #fdf2f8 0%, #f5f3ff 100%)';
                } else if (hasBirthday) {
                  cellBackground = '#fff5f9';
                } else if (hasAnniversary) {
                  cellBackground = '#f7f5ff';
                } else if (isTodayCell) {
                  cellBackground = '#fffbeb';
                }

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDay(cell.day)}
                    className={`occasions-day-cell ${isTodayCell ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                    style={{ background: cellBackground }}
                  >
                    <div className="occasions-day-top">
                      <span className={`occasions-day-num ${isTodayCell ? 'today-badge' : ''}`}>
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="occasions-day-count" title={`${dayEvents.length} occasion(s)`}>
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    <div className="occasions-day-pills">
                      {dayEvents.slice(0, 2).map((evt) => {
                        const st = OCCASION_STYLES[evt.type];
                        return (
                          <div
                            key={evt.key}
                            className="occasions-pill"
                            style={{ background: st.pillBg }}
                            title={`${evt.employeeName} — ${evt.label}`}
                          >
                            {evt.type === 'birthday' ? <Cake size={10} /> : <Heart size={10} />}
                            <span>{evt.employeeName}</span>
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 && (
                        <div className="occasions-more-pill">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Selected Day Details + Upcoming Celebrations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Selected Date Details Card */}
          <div className="card">
            <div className="card-header" style={{ paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CalendarDays size={17} style={{ color: '#db2777' }} />
                  {selectedDay} {MONTH_NAMES[viewMonth - 1]} {viewYear}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  {selectedDateEvents.length === 0
                    ? 'No celebrations scheduled on this day'
                    : `${selectedDateEvents.length} celebration${selectedDateEvents.length > 1 ? 's' : ''} on this day`}
                </p>
              </div>
            </div>

            <div className="card-body" style={{ paddingTop: '12px' }}>
              {selectedDateEvents.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '22px 14px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px dashed #cbd5e1',
                    color: '#64748b',
                    fontSize: '12.5px'
                  }}
                >
                  Select any highlighted pink or purple date to view employee celebration details.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedDateEvents.map((evt) => {
                    const st = OCCASION_STYLES[evt.type];
                    const isBday = evt.type === 'birthday';
                    return (
                      <div
                        key={evt.key}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '12px',
                          background: st.softBg,
                          border: `1px solid ${st.borderColor}`
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '10px',
                                background: st.pillBg,
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              {isBday ? <Cake size={18} /> : <Heart size={18} />}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                                {evt.employeeName}
                              </div>
                              <div style={{ fontSize: '11.5px', color: st.textColor, fontWeight: 600 }}>
                                {evt.label}
                                {evt.yearsCount && !isBday ? ` (${getOrdinal(evt.yearsCount)})` : ''}
                              </div>
                            </div>
                          </div>

                          {onEditEmployee && (
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => onEditEmployee(evt.employee)}
                              title="Edit Employee Dates"
                              style={{ background: '#ffffff' }}
                            >
                              <Edit3 size={13} />
                            </button>
                          )}
                        </div>

                        <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                          <span>{evt.employee?.department || 'Staff'} • {evt.employee?.employee_code}</span>
                          <span>Date: {formatDate(evt.originalDate)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Upcoming Celebrations (Next 45 Days) */}
          <div className="card">
            <div className="card-header" style={{ paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} style={{ color: '#7c3aed' }} />
                  Upcoming Celebrations
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Next 45 days across all employees
                </p>
              </div>
            </div>

            <div className="card-body" style={{ paddingTop: '10px', maxHeight: '320px', overflowY: 'auto' }}>
              {upcomingOccasions.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: '#64748b', textAlign: 'center', padding: '16px 8px' }}>
                  No birthdays or wedding anniversaries in the next 45 days.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {upcomingOccasions.map((item) => {
                    const st = OCCASION_STYLES[item.type];
                    const isBday = item.type === 'birthday';
                    const countdownText =
                      item.daysUntil === 0
                        ? 'Today!'
                        : item.daysUntil === 1
                        ? 'Tomorrow'
                        : `In ${item.daysUntil} days`;

                    return (
                      <div
                        key={item.key}
                        onClick={() => {
                          const [, mStr, dStr] = item.targetDate.split('-');
                          const [yStr] = item.targetDate.split('-');
                          setViewYear(Number(yStr));
                          setViewMonth(Number(mStr));
                          setSelectedDay(Number(dStr));
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: item.daysUntil === 0 ? st.softBg : '#f8fafc',
                          border: `1px solid ${item.daysUntil === 0 ? st.borderColor : '#e2e8f0'}`,
                          cursor: 'pointer'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <span
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '8px',
                              background: st.pillBg,
                              color: '#ffffff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            {isBday ? <Cake size={14} /> : <Heart size={14} />}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.employeeName}
                            </div>
                            <div style={{ fontSize: '11px', color: st.textColor, fontWeight: 600 }}>
                              {item.label} • {formatDate(item.targetDate)}
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '999px',
                            whiteSpace: 'nowrap',
                            background: item.daysUntil === 0 ? st.pillBg : '#ffffff',
                            color: item.daysUntil === 0 ? '#ffffff' : '#475569',
                            border: item.daysUntil === 0 ? 'none' : '1px solid #cbd5e1'
                          }}
                        >
                          {countdownText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* All Events in Current Month or Prompt to Add Missing Dates */}
          {employeesMissingDates.length > 0 && (
            <div className="card">
              <div className="card-body" style={{ padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={14} style={{ color: '#0ea5e9' }} />
                    Missing Celebration Dates ({employeesMissingDates.length})
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto' }}>
                  {employeesMissingDates.slice(0, 6).map((emp) => (
                    <div
                      key={emp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '12px',
                        padding: '6px 8px',
                        borderRadius: '8px',
                        background: '#f8fafc'
                      }}
                    >
                      <span style={{ color: '#334155', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {getEmployeeDisplayName(emp)}
                      </span>
                      {onEditEmployee && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ padding: '2px 8px', minHeight: '24px', fontSize: '11px' }}
                          onClick={() => onEditEmployee(emp)}
                        >
                          Add Dates
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {onAddEmployee && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                    onClick={onAddEmployee}
                  >
                    + Add New Employee with Occasion Dates
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick list of this month's events when viewing another month */}
          {allEvents.length > 0 && (
            <div className="card">
              <div className="card-body" style={{ padding: '14px 16px' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                  All {MONTH_NAMES[viewMonth - 1]} Occasions ({allEvents.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                  {allEvents.map((evt) => {
                    const st = OCCASION_STYLES[evt.type];
                    return (
                      <button
                        key={evt.key}
                        type="button"
                        onClick={() => setSelectedDay(evt.day)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          width: '100%',
                          textAlign: 'left',
                          padding: '6px 9px',
                          borderRadius: '8px',
                          border: `1px solid ${st.borderColor}`,
                          background: st.softBg,
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                          {evt.employeeName}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: st.textColor }}>
                          {evt.day} {MONTH_NAMES[viewMonth - 1].slice(0, 3)} • {st.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
