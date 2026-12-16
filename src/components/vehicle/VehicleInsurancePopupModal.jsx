/**
 * @file VehicleInsurancePopupModal.jsx
 * @description Automatic startup popup reminder displayed whenever the software is opened
 * on a vehicle's Insurance Renewal Date.
 */

import React from 'react';
import { X, ShieldAlert, Car, Calendar, Wrench, ArrowRight } from 'lucide-react';

function formatDisplayDate(dateStr) {
  if (!dateStr) return 'Today';
  try {
    const clean = String(dateStr).slice(0, 10);
    const d = new Date(`${clean}T00:00:00`);
    if (Number.isNaN(d.getTime())) return clean;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function VehicleInsurancePopupModal({
  isOpen,
  vehicles = [],
  onClose,
  onOpenVehicles
}) {
  if (!isOpen || !vehicles || vehicles.length === 0) return null;

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{ zIndex: 1260, backdropFilter: 'blur(4px)' }}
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
          border: '1px solid rgba(220, 38, 38, 0.28)',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.3)'
        }}
      >
        {/* Alert Banner Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
            color: '#ffffff',
            padding: '22px 24px 20px',
            position: 'relative'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vehicle insurance reminder"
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
              <ShieldAlert size={25} color="#ffffff" />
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
                Insurance Renewal Reminder
              </div>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700, color: '#ffffff', lineHeight: 1.25 }}>
                {vehicles.length === 1
                  ? '1 Vehicle Insurance Renewal Due Today!'
                  : `${vehicles.length} Vehicle Insurance Renewals Due Today!`}
              </h2>
              <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.9)', marginTop: '3px' }}>
                {todayFormatted}
              </div>
            </div>
          </div>
        </div>

        {/* Vehicles List */}
        <div style={{ padding: '20px 22px', maxHeight: '56vh', overflowY: 'auto', background: '#ffffff' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {vehicles.map((v) => (
              <div
                key={v.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '14px 16px',
                  borderRadius: '14px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca'
                }}
              >
                {v.primary_image ? (
                  <img
                    src={v.primary_image}
                    alt={v.vehicle_name}
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      objectFit: 'cover',
                      flexShrink: 0,
                      border: '1px solid #fca5a5'
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Car size={24} />
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                      {v.vehicle_name}
                    </span>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        background: '#0f172a',
                        color: '#ffffff'
                      }}
                    >
                      {v.vehicle_number}
                    </span>
                  </div>

                  <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#ffffff',
                        background: '#dc2626',
                        padding: '3px 10px',
                        borderRadius: '999px'
                      }}
                    >
                      <Calendar size={12} />
                      Insurance Renewal: {formatDisplayDate(v.insurance_expiry_date)}
                    </span>

                    {v.next_service_due_date && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          color: '#92400e'
                        }}
                      >
                        <Wrench size={12} />
                        Service: {formatDisplayDate(v.next_service_due_date)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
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
          {onOpenVehicles ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenVehicles}
              style={{ borderColor: '#cbd5e1', color: '#334155', background: '#ffffff' }}
            >
              Open Vehicle Management
              <ArrowRight size={15} />
            </button>
          ) : <div />}

          <button
            type="button"
            className="btn btn-primary"
            onClick={onClose}
            style={{
              background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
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
