/**
 * @file VendorHistoryModal.jsx
 * @description Detailed Vendor Ledger & Payment History viewer modal with vendor profile,
 * financial balance breakdown, and full per-vendor payment history CRUD actions.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Edit,
  Trash2,
  Printer,
  Phone,
  Mail,
  Building2,
  MapPin,
  Landmark,
  Loader2,
  Receipt
} from 'lucide-react';
import { vendorService } from '../../services/vendorService';
import { formatCurrency } from '../../utils/formatters';

export default function VendorHistoryModal({
  isOpen,
  onClose,
  vendorId,
  onRecordPayment,
  onEditPayment,
  onOpenReport,
  onDataChanged,
  refreshTrigger,
  showToast
}) {
  const [vendor, setVendor] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && vendorId) {
      loadVendorDetails();
    }
  }, [isOpen, vendorId, refreshTrigger]);

  const loadVendorDetails = async () => {
    try {
      setLoading(true);
      const data = await vendorService.getVendorById(vendorId);
      setVendor(data);
    } catch (err) {
      showToast(err.message || 'Failed to load vendor history', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePayment = async (payment) => {
    if (!window.confirm(`Delete payment receipt ${payment.receipt_number} (${formatCurrency(payment.amount_paid)})?`)) {
      return;
    }
    try {
      await vendorService.deletePayment(payment.id);
      showToast(`Payment ${payment.receipt_number} deleted.`, 'success');
      await loadVendorDetails();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      showToast(err.message || 'Failed to delete payment', 'error');
    }
  };

  if (!isOpen) return null;

  const formatDate = (dStr) => {
    if (!dStr) return '—';
    try {
      return new Date(dStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dStr;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '900px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Receipt size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', margin: 0 }}>
                {vendor ? `${vendor.vendor_name} — Payment Ledger` : 'Vendor Payment Ledger'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                {vendor ? `${vendor.vendor_code}${vendor.company_name ? ` • ${vendor.company_name}` : ''}` : 'Loading vendor details...'}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {vendor && (
              <>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onOpenReport && onOpenReport(vendor.id)}
                >
                  <Printer size={14} />
                  Vendor Report
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onRecordPayment && onRecordPayment(vendor)}
                >
                  <Plus size={14} />
                  Record Payment
                </button>
              </>
            )}
            <button type="button" className="icon-btn" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto' }}>
          {loading ? (
            <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <Loader2 size={28} className="spin" style={{ margin: '0 auto 10px' }} />
              Loading vendor ledger...
            </div>
          ) : !vendor ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Vendor details could not be loaded.
            </div>
          ) : (
            <>
              {/* Financial Summary Cards */}
              <div className="invoice-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '18px' }}>
                <div style={{ padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>TOTAL PAYABLE</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                    {formatCurrency(vendor.total_payable)}
                  </div>
                </div>
                <div style={{ padding: '12px 14px', borderRadius: '8px', border: '1px solid #bbf7d0', background: '#f0fdf4' }}>
                  <div style={{ fontSize: '11px', color: '#166534', fontWeight: 600 }}>TOTAL PAID</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
                    {formatCurrency(vendor.total_paid)}
                  </div>
                </div>
                <div style={{ padding: '12px 14px', borderRadius: '8px', border: `1px solid ${vendor.pending_balance > 0 ? '#fecaca' : '#e2e8f0'}`, background: vendor.pending_balance > 0 ? '#fef2f2' : '#f8fafc' }}>
                  <div style={{ fontSize: '11px', color: vendor.pending_balance > 0 ? '#991b1b' : '#64748b', fontWeight: 600 }}>PENDING BALANCE</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: vendor.pending_balance > 0 ? '#dc2626' : '#059669', marginTop: '4px' }}>
                    {formatCurrency(vendor.pending_balance)}
                  </div>
                </div>
                <div style={{ padding: '12px 14px', borderRadius: '8px', border: '1px solid #dbeafe', background: '#eff6ff' }}>
                  <div style={{ fontSize: '11px', color: '#1e40af', fontWeight: 600 }}>TRANSACTIONS</div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#1d4ed8', marginTop: '4px' }}>
                    {vendor.payment_count} Payment{vendor.payment_count === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              {/* Contact & Bank Profile Strip */}
              <div className="form-row" style={{ marginBottom: '18px' }}>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', fontSize: '12.5px', lineHeight: 1.6 }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Building2 size={14} color="#2563eb" /> Contact &amp; Tax Info
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155' }}>
                    <Phone size={13} /> {vendor.phone || '—'}{vendor.alternate_phone ? ` / ${vendor.alternate_phone}` : ''}
                  </div>
                  {vendor.email && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155' }}>
                      <Mail size={13} /> {vendor.email}
                    </div>
                  )}
                  {(vendor.address || vendor.city || vendor.state) && (
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#475569' }}>
                      <MapPin size={13} style={{ marginTop: '3px', flexShrink: 0 }} />
                      <span>{[vendor.address, vendor.city, vendor.state, vendor.pincode].filter(Boolean).join(', ')}</span>
                    </div>
                  )}
                  {(vendor.gstin || vendor.pan_number) && (
                    <div style={{ color: '#475569', marginTop: '4px' }}>
                      {vendor.gstin ? `GSTIN: ${vendor.gstin}` : ''}{vendor.gstin && vendor.pan_number ? ' • ' : ''}{vendor.pan_number ? `PAN: ${vendor.pan_number}` : ''}
                    </div>
                  )}
                </div>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', fontSize: '12.5px', lineHeight: 1.6 }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Landmark size={14} color="#059669" /> Bank &amp; Settlement Details
                  </div>
                  <div>Bank: <strong>{vendor.bank_name || '—'}</strong></div>
                  <div>Account No: <strong>{vendor.bank_account_no || '—'}</strong></div>
                  <div>IFSC: <strong>{vendor.bank_ifsc || '—'}</strong>{vendor.upi_id ? ` • UPI: ${vendor.upi_id}` : ''}</div>
                  {vendor.notes && <div style={{ color: '#64748b', marginTop: '4px', fontSize: '12px' }}>Notes: {vendor.notes}</div>}
                </div>
              </div>

              {/* Payment History Table */}
              <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
                Complete Payment History ({vendor.payments?.length || 0})
              </h4>

              <div className="table-responsive" style={{ border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Receipt #</th>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Txn / Bill Ref</th>
                      <th>Description</th>
                      <th style={{ textAlign: 'right' }}>Amount Paid</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(!vendor.payments || vendor.payments.length === 0) ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
                          No payments recorded for this vendor yet.
                        </td>
                      </tr>
                    ) : (
                      vendor.payments.map(p => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{p.receipt_number}</td>
                          <td>{formatDate(p.payment_date)}</td>
                          <td>
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', background: '#eff6ff', color: '#1d4ed8' }}>
                              {p.payment_method}
                            </span>
                          </td>
                          <td style={{ fontSize: '12px', color: '#475569' }}>
                            {[p.transaction_ref, p.invoice_ref].filter(Boolean).join(' / ') || '—'}
                          </td>
                          <td style={{ fontSize: '12px', color: '#334155' }}>
                            {p.description || p.notes || '—'}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669' }}>
                            {formatCurrency(p.amount_paid)}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => onEditPayment && onEditPayment(p)}
                                title="Edit payment"
                              >
                                <Edit size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={() => handleDeletePayment(p)}
                                title="Delete payment"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
