/**
 * @file VendorModal.jsx
 * @description Modal form for adding or editing Vendor details, bank/tax info, total payable,
 * and optional initial payment when registering a new vendor.
 */

import React, { useState, useEffect } from 'react';
import { X, Building2, Save, Loader2, IndianRupee } from 'lucide-react';
import { vendorService } from '../../services/vendorService';
import { formatCurrency } from '../../utils/formatters';

const VENDOR_CATEGORIES = [
  'Software & Cloud',
  'Hardware & IT',
  'Office Supplies',
  'Marketing & Media',
  'Professional Services',
  'Utilities & Rent',
  'Logistics & Courier',
  'General',
  'Other'
];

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

export default function VendorModal({
  isOpen,
  onClose,
  editingVendor,
  onSaved,
  showToast
}) {
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    vendor_name: '',
    company_name: '',
    category: 'General',
    phone: '',
    alternate_phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    pan_number: '',
    bank_name: '',
    bank_account_no: '',
    bank_ifsc: '',
    upi_id: '',
    total_payable: '',
    status: 'active',
    notes: '',
    // Optional initial payment fields for new vendors
    initial_amount_paid: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: 'Bank Transfer',
    transaction_ref: '',
    invoice_ref: '',
    payment_description: ''
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingVendor) {
      setFormData({
        vendor_name: editingVendor.vendor_name || '',
        company_name: editingVendor.company_name || '',
        category: editingVendor.category || 'General',
        phone: editingVendor.phone || '',
        alternate_phone: editingVendor.alternate_phone || '',
        email: editingVendor.email || '',
        address: editingVendor.address || '',
        city: editingVendor.city || '',
        state: editingVendor.state || '',
        pincode: editingVendor.pincode || '',
        gstin: editingVendor.gstin || '',
        pan_number: editingVendor.pan_number || '',
        bank_name: editingVendor.bank_name || '',
        bank_account_no: editingVendor.bank_account_no || '',
        bank_ifsc: editingVendor.bank_ifsc || '',
        upi_id: editingVendor.upi_id || '',
        total_payable: editingVendor.total_payable !== undefined ? String(editingVendor.total_payable) : '0',
        status: editingVendor.status || 'active',
        notes: editingVendor.notes || '',
        initial_amount_paid: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'Bank Transfer',
        transaction_ref: '',
        invoice_ref: '',
        payment_description: ''
      });
    } else {
      setFormData({
        vendor_name: '',
        company_name: '',
        category: 'General',
        phone: '',
        alternate_phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstin: '',
        pan_number: '',
        bank_name: '',
        bank_account_no: '',
        bank_ifsc: '',
        upi_id: '',
        total_payable: '',
        status: 'active',
        notes: '',
        initial_amount_paid: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'Bank Transfer',
        transaction_ref: '',
        invoice_ref: '',
        payment_description: ''
      });
    }
  }, [isOpen, editingVendor]);

  if (!isOpen) return null;

  const setField = (key, val) => setFormData(prev => ({ ...prev, [key]: val }));

  const payableNum = Math.max(0, parseFloat(formData.total_payable) || 0);
  const alreadyPaidNum = editingVendor ? (parseFloat(editingVendor.total_paid) || 0) : (Math.max(0, parseFloat(formData.initial_amount_paid) || 0));
  const pendingPreview = Math.max(0, Math.round((payableNum - alreadyPaidNum) * 100) / 100);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.vendor_name.trim()) {
      showToast('Vendor name is required', 'error');
      return;
    }
    if (!formData.phone.trim()) {
      showToast('Vendor phone number is required', 'error');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        total_payable: payableNum,
        initial_amount_paid: !editingVendor ? Math.max(0, parseFloat(formData.initial_amount_paid) || 0) : undefined
      };

      if (editingVendor) {
        await vendorService.updateVendor(editingVendor.id, payload);
        showToast('Vendor details updated successfully.', 'success');
      } else {
        await vendorService.createVendor(payload);
        showToast('Vendor record added successfully.', 'success');
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to save vendor', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '820px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', margin: 0 }}>
                {editingVendor ? `Edit Vendor — ${editingVendor.vendor_code}` : 'Add New Vendor'}
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Record vendor contact details, bank info, and total amount payable
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ overflowY: 'auto' }}>
            {/* Section 1: Basic Vendor Info */}
            <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '12px' }}>
              Vendor &amp; Contact Information
            </h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Vendor / Contact Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.vendor_name}
                  onChange={(e) => setField('vendor_name', e.target.value)}
                  placeholder="e.g. Rajesh Kumar"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Company / Business Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.company_name}
                  onChange={(e) => setField('company_name', e.target.value)}
                  placeholder="e.g. CloudNova Systems Pvt. Ltd."
                />
              </div>
            </div>

            <div className="invoice-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Phone Number *</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  value={formData.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="accounts@vendor.com"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Vendor Category</label>
                <select
                  className="form-select"
                  value={formData.category}
                  onChange={(e) => setField('category', e.target.value)}
                >
                  {VENDOR_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="invoice-grid-3" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Street Address</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.address}
                  onChange={(e) => setField('address', e.target.value)}
                  placeholder="Building, Street, Area"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">City</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.city}
                  onChange={(e) => setField('city', e.target.value)}
                  placeholder="Chennai / Bengaluru"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">State / Pincode</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.state}
                  onChange={(e) => setField('state', e.target.value)}
                  placeholder="Tamil Nadu"
                />
              </div>
            </div>

            <div className="invoice-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '18px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">GSTIN</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.gstin}
                  onChange={(e) => setField('gstin', e.target.value)}
                  placeholder="33ABCDE1234F1Z5"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">PAN Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.pan_number}
                  onChange={(e) => setField('pan_number', e.target.value)}
                  placeholder="ABCDE1234F"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Vendor Status</label>
                <select
                  className="form-select"
                  value={formData.status}
                  onChange={(e) => setField('status', e.target.value)}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Section 2: Bank & UPI */}
            <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '12px' }}>
              Bank &amp; Settlement Details
            </h4>
            <div className="invoice-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '18px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Bank Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.bank_name}
                  onChange={(e) => setField('bank_name', e.target.value)}
                  placeholder="HDFC / SBI"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Account No.</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.bank_account_no}
                  onChange={(e) => setField('bank_account_no', e.target.value)}
                  placeholder="Account number"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">IFSC Code</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.bank_ifsc}
                  onChange={(e) => setField('bank_ifsc', e.target.value)}
                  placeholder="HDFC0001234"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">UPI ID</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.upi_id}
                  onChange={(e) => setField('upi_id', e.target.value)}
                  placeholder="vendor@okaxis"
                />
              </div>
            </div>

            {/* Section 3: Payable & Initial Payment */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', marginBottom: '14px' }}>
              <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', margin: '0 0 12px 0' }}>
                <IndianRupee size={15} color="#1d4ed8" />
                Payable &amp; Balance Summary
              </h4>

              <div className="form-row">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Total Amount Payable (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={formData.total_payable}
                    onChange={(e) => setField('total_payable', e.target.value)}
                    placeholder="0.00"
                  />
                </div>

                {!editingVendor ? (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Initial Amount Paid Now (Optional, ₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      value={formData.initial_amount_paid}
                      onChange={(e) => setField('initial_amount_paid', e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                ) : (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Total Paid So Far</label>
                    <div className="form-control" style={{ background: '#ecfdf5', color: '#065f46', fontWeight: 700 }}>
                      {formatCurrency(alreadyPaidNum)}
                    </div>
                  </div>
                )}
              </div>

              {!editingVendor && parseFloat(formData.initial_amount_paid) > 0 && (
                <div className="invoice-grid-3" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginTop: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Payment Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={formData.payment_date}
                      onChange={(e) => setField('payment_date', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Payment Method</label>
                    <select
                      className="form-select"
                      value={formData.payment_method}
                      onChange={(e) => setField('payment_method', e.target.value)}
                    >
                      {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Transaction / Ref ID</label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.transaction_ref}
                      onChange={(e) => setField('transaction_ref', e.target.value)}
                      placeholder="UTR / Cheque #"
                    />
                  </div>
                </div>
              )}

              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12.5px', color: '#475569' }}>Calculated Pending Balance:</span>
                <span style={{ fontSize: '16px', fontWeight: 800, color: pendingPreview > 0 ? '#dc2626' : '#059669' }}>
                  {formatCurrency(pendingPreview)}
                </span>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Remarks / Notes</label>
              <textarea
                rows={2}
                className="form-control"
                value={formData.notes}
                onChange={(e) => setField('notes', e.target.value)}
                placeholder="Payment terms, contract notes, billing cycle..."
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : (editingVendor ? 'Update Vendor' : 'Save Vendor')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
