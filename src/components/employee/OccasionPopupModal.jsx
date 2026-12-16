/**
 * @file OccasionPopupModal.jsx
 * @description Automatic celebration popup displayed when opening the software on
 * an employee's Birthday or Wedding Anniversary.
 */

import React from 'react';
import { X, Cake, Heart, PartyPopper, CalendarDays, Sparkles } from 'lucide-react';
import { OCCASION_STYLES, getOrdinal } from '../../utils/occasions';

export default function OccasionPopupModal({
  isOpen,
  occasions = [],
  onClose,
  onOpenCalendar
}) {
  if (!isOpen || !occasions || occasions.length === 0) return null;

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const birthdayCount = occasions.filter(o => o.type === 'birthday').length;
  const anniversaryCount = occasions.filter(o => o.type === 'anniversary').length;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{ zIndex: 1200, backdropFilter: 'blur(4px)' }}
    >
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '540px',
          width: '94vw',
          padding: 0,
          overflow: 'hidden',
          borderRadius: '18px',
          border: '1px solid rgba(236, 72, 153, 0.25)',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.28)'
        }}
      >
        {/* Festive Gradient Banner Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #db2777 0%, #9333ea 52%, #4f46e5 100%)',
            color: '#ffffff',
            padding: '22px 24px 20px',
            position: 'relative'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close occasion reminder"
            style={{
              position: 'absolute',
              top: '14px',
              right: '14px',
              width: '32px',
              height: '32px',
              borderRadius: '999px',
              border: '1px solid rgba(255,255,255,0.35)',
              background: 'rgba(255,255,255,0.16)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingRight: '32px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <PartyPopper size={25} color="#ffffff" />
            </div>
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  background: 'rgba(255,255,255,0.2)',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  marginBottom: '5px'
                }}
              >
                <Sparkles size={11} /> Special Celebration Today
              </div>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700, color: '#ffffff', lineHeight: 1.25 }}>
                {occasions.length === 1
                  ? '1 Special Occasion Today!'
                  : `${occasions.length} Special Occasions Today!`}
              </h2>
              <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.88)', marginTop: '3px' }}>
                {todayFormatted}
              </div>
            </div>
          </div>
        </div>

        {/* Celebrations List Body */}
        <div style={{ padding: '20px 22px', maxHeight: '56vh', overflowY: 'auto', background: '#ffffff' }}>
          {(birthdayCount > 0 || anniversaryCount > 0) && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              {birthdayCount > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '12px',
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#fdf2f8',
                    color: '#be185d',
                    border: '1px solid #fbcfe8'
                  }}
                >
                  <Cake size={13} /> {birthdayCount} Birthday{birthdayCount > 1 ? 's' : ''}
                </span>
              )}
              {anniversaryCount > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '12px',
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#f5f3ff',
                    color: '#6d28d9',
                    border: '1px solid #ddd6fe'
                  }}
                >
                  <Heart size={13} /> {anniversaryCount} Wedding Anniversar{anniversaryCount > 1 ? 'ies' : 'y'}
                </span>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {occasions.map((item) => {
              const isBirthday = item.type === 'birthday';
              const style = OCCASION_STYLES[item.type] || OCCASION_STYLES.birthday;
              const emp = item.employee || {};
              const dept = emp.department || 'Staff';
              const role = emp.role || emp.designation || '';

              return (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    padding: '14px 16px',
                    borderRadius: '14px',
                    background: style.softBg,
                    border: `1px solid ${style.borderColor}`,
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '13px',
                      background: style.pillBg,
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: isBirthday
                        ? '0 6px 14px rgba(236, 72, 153, 0.28)'
                        : '0 6px 14px rgba(124, 58, 237, 0.28)'
                    }}
                  >
                    {isBirthday ? <Cake size={22} /> : <Heart size={22} />}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                        {item.employeeName}
                      </span>
                      {emp.employee_code && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontFamily: 'monospace',
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: '6px',
                            background: '#ffffff',
                            color: '#475569',
                            border: '1px solid #e2e8f0'
                          }}
                        >
                          {emp.employee_code}
                        </span>
                      )}
                    </div>

                    <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#ffffff',
                          background: style.pillBg,
                          padding: '3px 10px',
                          borderRadius: '999px'
                        }}
                      >
                        {isBirthday ? <Cake size={12} /> : <Heart size={12} />}
                        {item.label}
                      </span>

                      {item.yearsCount && !isBirthday && (
                        <span style={{ fontSize: '12px', fontWeight: 600, color: style.textColor }}>
                          {getOrdinal(item.yearsCount)} Anniversary
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '5px' }}>
                      {dept}{role ? ` • ${role}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 22px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap'
          }}
        >
          {onOpenCalendar ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenCalendar}
              style={{ borderColor: '#cbd5e1', color: '#334155', background: '#ffffff' }}
            >
              <CalendarDays size={15} />
              View Occasions Calendar
            </button>
          ) : <div />}

          <button
            type="button"
            className="btn btn-primary"
            onClick={onClose}
            style={{
              background: 'linear-gradient(135deg, #db2777 0%, #7c3aed 100%)',
              border: 'none'
            }}
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
