/**
 * @file VendorPaymentModal.jsx
 * @description Modal to record a new payment to a vendor (or pay off pending balance)
 * or edit an existing vendor payment transaction.
 */

import React, { useState, useEffect } from 'react';
import { X, CreditCard, Save, Loader2, CheckCircle2 } from 'lucide-react';
import { vendorService } from '../../services/vendorService';
import { formatCurrency } from '../../utils/formatters';

const PAYMENT_METHODS = [
  'Bank Transfer',
  'UPI',
  'NEFT / RTGS',
  'IMPS',
  'Cheque',
  'Cash',
  'Credit/Debit Card',
  'Online'
];

export default function VendorPaymentModal({
  isOpen,
  onClose,
  vendors = [],
  preselectedVendor = null,
  editingPayment = null,
  onSaved,
  showToast
}) {
  const [saving, setSaving] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [formData, setFormData] = useState({
    payment_date: new Date().toISOString().split('T')[0],
    bill_amount: '0',
    amount_paid: '',
    payment_method: 'Bank Transfer',
    transaction_ref: '',
    invoice_ref: '',
    description: '',
    notes: ''
  });

  useEffect(() => {
    if (!isOpen) return;

    if (editingPayment) {
      setSelectedVendorId(String(editingPayment.vendor_id));
      const formattedDate = editingPayment.payment_date
        ? String(editingPayment.payment_date).slice(0, 10)
        : new Date().toISOString().split('T')[0];
      setFormData({
        payment_date: formattedDate,
        bill_amount: String(editingPayment.bill_amount || 0),
        amount_paid: String(editingPayment.amount_paid || ''),
        payment_method: editingPayment.payment_method || 'Bank Transfer',
        transaction_ref: editingPayment.transaction_ref || '',
        invoice_ref: editingPayment.invoice_ref || '',
        description: editingPayment.description || '',
        notes: editingPayment.notes || ''
      });
    } else {
      const targetVendor = preselectedVendor || vendors[0] || null;
      setSelectedVendorId(targetVendor ? String(targetVendor.id) : '');
      const defaultAmt = targetVendor && targetVendor.pending_balance > 0
        ? String(targetVendor.pending_balance)
        : '';
      setFormData({
        payment_date: new Date().toISOString().split('T')[0],
        bill_amount: '0',
        amount_paid: defaultAmt,
        payment_method: 'Bank Transfer',
        transaction_ref: '',
        invoice_ref: '',
        description: '',
        notes: ''
      });
    }
  }, [isOpen, preselectedVendor, editingPayment, vendors]);

  if (!isOpen) return null;

  const currentVendor = vendors.find(v => Number(v.id) === Number(selectedVendorId)) || preselectedVendor || null;
  const billAdded = Math.max(0, parseFloat(formData.bill_amount) || 0);
  const amountPaidNow = Math.max(0, parseFloat(formData.amount_paid) || 0);

  // Compute remaining balance preview accurately for both create and edit
  const basePayable = currentVendor ? Number(currentVendor.total_payable || 0) : 0;
  const basePaid = currentVendor ? Number(currentVendor.total_paid || 0) : 0;
  const adjustedPayable = editingPayment
    ? Math.max(0, basePayable - Number(editingPayment.bill_amount || 0) + billAdded)
    : basePayable + billAdded;
  const adjustedPaid = editingPayment
    ? Math.max(0, basePaid - Number(editingPayment.amount_paid || 0) + amountPaidNow)
    : basePaid + amountPaidNow;
  const remainingPreview = Math.max(0, Math.round((adjustedPayable - adjustedPaid) * 100) / 100);

  const handleVendorChange = (vid) => {
    setSelectedVendorId(vid);
    const v = vendors.find(item => Number(item.id) === Number(vid));
    if (v && !editingPayment) {
      setFormData(prev => ({
        ...prev,
        amount_paid: v.pending_balance > 0 ? String(v.pending_balance) : ''
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVendorId) {
      showToast('Please select a vendor', 'error');
      return;
    }
    if (amountPaidNow <= 0) {
      showToast('Please enter a valid payment amount greater than zero', 'error');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        payment_date: formData.payment_date,
        bill_amount: billAdded,
        amount_paid: amountPaidNow,
        payment_method: formData.payment_method,
        transaction_ref: formData.transaction_ref,
        invoice_ref: formData.invoice_ref,
        description: formData.description,
        notes: formData.notes
      };

      if (editingPayment) {
        await vendorService.updatePayment(editingPayment.id, payload);
        showToast('Vendor payment updated successfully.', 'success');
      } else {
        await vendorService.recordPayment(selectedVendorId, payload);
        showToast('Payment recorded to vendor history!', 'success');
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to record vendor payment', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '640px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CreditCard size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', margin: 0 }}>
                {editingPayment ? `Edit Payment (${editingPayment.receipt_number})` : 'Record Vendor Payment'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Log payment transaction and update pending vendor balance automatically
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ overflowY: 'auto' }}>
            {/* Vendor Selector */}
            <div className="form-group">
              <label className="form-label">Select Vendor *</label>
              <select
                className="form-select"
                value={selectedVendorId}
                onChange={(e) => handleVendorChange(e.target.value)}
                disabled={Boolean(editingPayment)}
                required
              >
                <option value="">-- Choose a vendor --</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.vendor_name}{v.company_name ? ` (${v.company_name})` : ''} — Pending: {formatCurrency(v.pending_balance)}
                  </option>
                ))}
              </select>
            </div>

            {/* Selected Vendor Financial Strip */}
            {currentVendor && (
              <div
                className="invoice-grid-3"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                  marginBottom: '16px'
                }}
              >
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Total Payable</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{formatCurrency(adjustedPayable)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Total Paid (After)</div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#059669' }}>{formatCurrency(adjustedPaid)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Pending Balance</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: remainingPreview > 0 ? '#dc2626' : '#059669' }}>
                    {formatCurrency(remainingPreview)}
                  </div>
                </div>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label">Amount Paid (₹) *</label>
                  {currentVendor && currentVendor.pending_balance > 0 && !editingPayment && (
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, amount_paid: String(currentVendor.pending_balance + billAdded) }))}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#2563eb',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      Pay Full Due ({formatCurrency(currentVendor.pending_balance + billAdded)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="form-control"
                  value={formData.amount_paid}
                  onChange={(e) => setFormData(prev => ({ ...prev, amount_paid: e.target.value }))}
                  placeholder="Enter amount paid"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" title="Enter an amount here only if this payment corresponds to a brand-new bill not yet added to Total Payable">
                  Add New Bill to Payable (Optional, ₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={formData.bill_amount}
                  onChange={(e) => setFormData(prev => ({ ...prev, bill_amount: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Payment Date *</label>
                <input
                  type="date"
                  className="form-control"
                  value={formData.payment_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, payment_date: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method *</label>
                <select
                  className="form-select"
                  value={formData.payment_method}
                  onChange={(e) => setFormData(prev => ({ ...prev, payment_method: e.target.value }))}
                  required
                >
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Transaction / UTR / Cheque Ref</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.transaction_ref}
                  onChange={(e) => setFormData(prev => ({ ...prev, transaction_ref: e.target.value }))}
                  placeholder="e.g. UTR3120984712"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Vendor Bill / Invoice Ref #</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.invoice_ref}
                  onChange={(e) => setFormData(prev => ({ ...prev, invoice_ref: e.target.value }))}
                  placeholder="e.g. BILL-2026-88"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Payment Purpose / Description</label>
              <input
                type="text"
                className="form-control"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="e.g. Monthly server hosting renewal / Hardware purchase"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Additional Notes</label>
              <textarea
                rows={2}
                className="form-control"
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Internal notes..."
              />
            </div>

            {remainingPreview <= 0.01 && amountPaidNow > 0 && currentVendor && (
              <div style={{ marginTop: '12px', padding: '8px 12px', borderRadius: '6px', background: '#ecfdf5', color: '#065f46', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <CheckCircle2 size={15} />
                This payment settles the vendor&apos;s outstanding balance completely.
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : (editingPayment ? 'Update Payment' : 'Record Payment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
