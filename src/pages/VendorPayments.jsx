/**
 * @file VendorPayments.jsx
 * @description Simple Vendor Payment Record Module.
 * Captures only: Vendor Name, Mobile Number, Address, Product Name,
 * Product Price, Advance Paid Amount, and Outstanding Balance,
 * saves records, and downloads cleanly formatted A4 PDFs.
 */

import React, { useState, useEffect } from 'react';
import { Save, Download, Trash2, Edit, Loader2, FileText } from 'lucide-react';
import { vendorService } from '../services/vendorService';
import { formatCurrency } from '../utils/formatters';
import { downloadVendorRecordPdf } from '../utils/vendorRecordPdf';

const EMPTY_FORM = {
  vendor_name: '',
  mobile_number: '',
  address: '',
  product_name: '',
  product_price: '',
  advance_paid_amount: ''
};

export default function VendorPayments({ showToast, refreshTrigger }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  useEffect(() => {
    loadRecords();
  }, [refreshTrigger]);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const list = await vendorService.getRecords();
      setRecords(list);
    } catch (err) {
      showToast(err.message || 'Failed to load vendor payment records', 'error');
    } finally {
      setLoading(false);
    }
  };

  const setField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const productPriceVal = Math.max(0, parseFloat(formData.product_price) || 0);
  const advancePaidVal = Math.max(0, parseFloat(formData.advance_paid_amount) || 0);
  const outstandingBalanceVal = Math.max(0, Math.round((productPriceVal - advancePaidVal) * 100) / 100);

  const handleSave = async (e) => {
    e.preventDefault();

    if (!formData.vendor_name.trim()) {
      showToast('Please enter Vendor Name', 'error');
      return;
    }
    if (!formData.mobile_number.trim()) {
      showToast('Please enter Mobile Number', 'error');
      return;
    }
    if (!formData.address.trim()) {
      showToast('Please enter Address', 'error');
      return;
    }
    if (!formData.product_name.trim()) {
      showToast('Please enter Product Name', 'error');
      return;
    }
    if (formData.product_price === '' || Number(formData.product_price) < 0) {
      showToast('Please enter a valid Product Price', 'error');
      return;
    }
    if (formData.advance_paid_amount === '' || Number(formData.advance_paid_amount) < 0) {
      showToast('Please enter a valid Advance Paid Amount', 'error');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        vendor_name: formData.vendor_name.trim(),
        mobile_number: formData.mobile_number.trim(),
        address: formData.address.trim(),
        product_name: formData.product_name.trim(),
        product_price: productPriceVal,
        advance_paid_amount: advancePaidVal,
        outstanding_balance: outstandingBalanceVal
      };

      if (editingId) {
        await vendorService.updateRecord(editingId, payload);
        showToast('Vendor payment record updated.', 'success');
      } else {
        await vendorService.createRecord(payload);
        showToast('Vendor payment record saved.', 'success');
      }

      setEditingId(null);
      setFormData(EMPTY_FORM);
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to save vendor payment record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (rec) => {
    setEditingId(rec.id);
    setFormData({
      vendor_name: rec.vendor_name || '',
      mobile_number: rec.mobile_number || '',
      address: rec.address || '',
      product_name: rec.product_name || '',
      product_price: String(rec.product_price ?? ''),
      advance_paid_amount: String(rec.advance_paid_amount ?? '')
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Delete payment record for "${rec.vendor_name}" (${rec.product_name})?`)) {
      return;
    }
    try {
      await vendorService.deleteRecord(rec.id);
      if (editingId === rec.id) {
        handleCancelEdit();
      }
      showToast('Record deleted.', 'success');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to delete record', 'error');
    }
  };

  const handleDownloadPdf = (rec) => {
    try {
      downloadVendorRecordPdf(rec);
    } catch (err) {
      showToast('Failed to generate PDF', 'error');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Vendor Payment Record</h1>
        <p className="page-subtitle">
          Save vendor payment records and download cleanly formatted PDF documents
        </p>
      </div>

      {/* Simple 7-Field Entry Form */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            {editingId ? 'Edit Vendor Payment Record' : 'New Vendor Payment Record'}
          </h3>
        </div>

        <form onSubmit={handleSave}>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">1. Vendor Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter vendor name"
                  value={formData.vendor_name}
                  onChange={(e) => setField('vendor_name', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">2. Mobile Number *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter mobile number"
                  value={formData.mobile_number}
                  onChange={(e) => setField('mobile_number', e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">3. Address *</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Enter complete vendor address"
                  value={formData.address}
                  onChange={(e) => setField('address', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">4. Product Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Enter product name"
                  value={formData.product_name}
                  onChange={(e) => setField('product_name', e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="invoice-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">5. Product Price (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  placeholder="0.00"
                  value={formData.product_price}
                  onChange={(e) => setField('product_price', e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">6. Advance Paid Amount (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  placeholder="0.00"
                  value={formData.advance_paid_amount}
                  onChange={(e) => setField('advance_paid_amount', e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">7. Outstanding Balance (₹)</label>
                <div
                  className="form-control"
                  style={{
                    backgroundColor: outstandingBalanceVal > 0 ? '#fef2f2' : '#ecfdf5',
                    color: outstandingBalanceVal > 0 ? '#dc2626' : '#059669',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  {formatCurrency(outstandingBalanceVal)}
                </div>
              </div>
            </div>

            <div className="form-actions-row" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              {editingId && (
                <button type="button" className="btn btn-outline" onClick={handleCancelEdit} disabled={saving}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                {saving ? 'Saving...' : (editingId ? 'Update Record' : 'Save Record')}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Saved Vendor Payment Records List */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            Saved Vendor Payment Records ({records.length})
          </h3>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vendor Name</th>
                <th>Mobile Number</th>
                <th>Address</th>
                <th>Product Name</th>
                <th style={{ textAlign: 'right' }}>Product Price</th>
                <th style={{ textAlign: 'right' }}>Advance Paid</th>
                <th style={{ textAlign: 'right' }}>Outstanding Balance</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-secondary)' }}>
                    Loading saved records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
                    <FileText size={36} style={{ opacity: 0.35, margin: '0 auto 10px' }} />
                    <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-main)' }}>No saved vendor payment records yet</div>
                    <div style={{ fontSize: '12.5px', marginTop: '4px' }}>Fill the form above and click Save Record to store a payment record and download its PDF.</div>
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{rec.vendor_name}</td>
                    <td>{rec.mobile_number}</td>
                    <td style={{ maxWidth: '220px', whiteSpace: 'normal', wordBreak: 'break-word', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      {rec.address}
                    </td>
                    <td style={{ fontWeight: 500 }}>{rec.product_name}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(rec.product_price)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>{formatCurrency(rec.advance_paid_amount)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: rec.outstanding_balance > 0 ? '#dc2626' : '#059669' }}>
                      {formatCurrency(rec.outstanding_balance)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleDownloadPdf(rec)}
                          title="Download PDF"
                        >
                          <Download size={14} />
                          Download PDF
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleEdit(rec)}
                          title="Edit"
                        >
                          <Edit size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => handleDelete(rec)}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
