/**
 * @file Settings.jsx
 * @description Company Settings interface with Company Logo upload,
 * Company Name, Address, and Mobile Number management.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Building2, Save, Upload, X, Image as ImageIcon, Database, RefreshCw, CreditCard, Stamp, PenTool } from 'lucide-react';
import { companyService } from '../services/companyService';
import { checkServerHealth } from '../services/api';

const BRANDING_MEDIA_FIELDS = [
  {
    field: 'logo_url',
    label: 'Company Logo',
    emptyLabel: 'No Logo',
    actionLabel: 'Logo',
    hint: 'Supports PNG, JPG, SVG, or WebP up to 5MB. Appears on payslips, invoices, and quotations.',
    icon: ImageIcon
  },
  {
    field: 'stamp_url',
    label: 'Company Stamp',
    emptyLabel: 'No Stamp',
    actionLabel: 'Stamp',
    hint: 'Transparent PNG or JPG up to 5MB. Automatically stamped neatly in the signature area of documents.',
    icon: Stamp
  },
  {
    field: 'signature_url',
    label: 'Authorized Signature',
    emptyLabel: 'No Signature',
    actionLabel: 'Signature',
    hint: 'Transparent PNG or JPG up to 5MB. Automatically placed above the Authorized Signatory line.',
    icon: PenTool
  }
];

export default function Settings({ showToast, onCompanyUpdated }) {
  const [formData, setFormData] = useState({
    company_name: '',
    registered_address: '',
    corporate_address: '',
    address: '',
    address_line1: '',
    mobile_number: '',
    phone: '',
    email: '',
    gst_number: '',
    logo_url: '',
    stamp_url: '',
    signature_url: '',
    bank_name: '',
    bank_account_no: '',
    bank_ifsc_code: '',
    bank_branch: '',
    bank_account_holder: '',
    bank_upi_id: ''
  });

  const [dbStatus, setDbStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const mediaInputRefs = useRef({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [company, health] = await Promise.all([
        companyService.getCompany(),
        checkServerHealth().catch(() => null)
      ]);

      if (company) {
        const regAddr = company.registered_address || company.address || company.address_line1 || '';
        setFormData({
          company_name: company.company_name || '',
          registered_address: regAddr,
          corporate_address: company.corporate_address || '',
          address: regAddr,
          address_line1: regAddr,
          mobile_number: company.mobile_number || company.phone || '',
          phone: company.phone || company.mobile_number || '',
          email: company.email || '',
          gst_number: company.gst_number || '',
          logo_url: company.logo_url || '',
          stamp_url: company.stamp_url || '',
          signature_url: company.signature_url || '',
          bank_name: company.bank_name || '',
          bank_account_no: company.bank_account_no || '',
          bank_ifsc_code: company.bank_ifsc_code || '',
          bank_branch: company.bank_branch || '',
          bank_account_holder: company.bank_account_holder || company.company_name || '',
          bank_upi_id: company.bank_upi_id || ''
        });
      }
      if (health?.database) {
        setDbStatus(health.database);
      }
    } catch (err) {
      showToast('Failed to load company settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Shared handler for Logo, Stamp & Signature image uploads (Base64 Data URL)
  const handleMediaUpload = (field, label, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file (PNG, JPG, SVG, WebP)', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast(`${label} file size must be less than 5MB`, 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const base64Url = uploadEvent.target.result;
      setFormData(prev => ({
        ...prev,
        [field]: base64Url
      }));
      showToast(`${label} uploaded. Click "Save Company Settings" to apply.`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveMedia = (field) => {
    setFormData(prev => ({ ...prev, [field]: '' }));
    if (mediaInputRefs.current[field]) {
      mediaInputRefs.current[field].value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...formData,
        address: formData.registered_address,
        address_line1: formData.registered_address,
        phone: formData.mobile_number
      };
      const updated = await companyService.updateCompany(payload);
      showToast('Company details, logo, stamp & signature saved successfully', 'success');
      if (onCompanyUpdated) onCompanyUpdated(updated);
    } catch (err) {
      showToast(err.message || 'Failed to update company settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in settings-layout-grid">
      {/* 1. Company Information & Branding Form */}
      <div className="card settings-company-card">
        <div className="card-header">
          <div>
            <h2>Company Details, Logo, Stamp &amp; Signature</h2>
            <p>Configure company branding, authorized stamp &amp; signature, addresses, and bank details used across documents</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="card-body">
            {/* Logo, Stamp & Signature Upload Grid */}
            <div style={{ marginBottom: '24px', paddingBottom: '20px', borderBottom: '1px solid var(--border-light)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
              {BRANDING_MEDIA_FIELDS.map(({ field, label, emptyLabel, actionLabel, hint, icon: SlotIcon }) => {
                const mediaValue = formData[field];
                return (
                  <div
                    key={field}
                    style={{
                      padding: '14px',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <label className="form-label" style={{ margin: 0, display: 'block', fontWeight: 700 }}>
                      {label}
                    </label>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                      <div
                        style={{
                          width: '96px',
                          height: '96px',
                          borderRadius: '8px',
                          border: '2px dashed var(--border-medium)',
                          backgroundColor: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '6px',
                          overflow: 'hidden',
                          flexShrink: 0
                        }}
                      >
                        {mediaValue ? (
                          <img
                            src={mediaValue}
                            alt={`${label} Preview`}
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                          />
                        ) : (
                          <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                            <SlotIcon size={24} style={{ margin: '0 auto 4px auto', opacity: 0.6 }} />
                            <span style={{ fontSize: '11px', display: 'block' }}>{emptyLabel}</span>
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '130px' }}>
                        <input
                          type="file"
                          ref={(el) => { mediaInputRefs.current[field] = el; }}
                          accept="image/*"
                          onChange={(e) => handleMediaUpload(field, label, e)}
                          style={{ display: 'none' }}
                        />

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => mediaInputRefs.current[field]?.click()}
                          >
                            <Upload size={14} />
                            {mediaValue ? `Change ${actionLabel}` : `Upload ${actionLabel}`}
                          </button>

                          {mediaValue && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleRemoveMedia(field)}
                            >
                              <X size={14} />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                      {hint}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Company Name */}
            <div className="form-group" style={{ marginBottom: '18px' }}>
              <label className="form-label">
                Company Name <span className="req">*</span>
              </label>
              <input
                type="text"
                name="company_name"
                className="form-control"
                value={formData.company_name}
                onChange={handleChange}
                placeholder="e.g. Apex Global Technologies Ltd."
                required
              />
            </div>

            {/* Company Addresses: Corporate Address & Registered Office */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  Corporate Address
                </label>
                <textarea
                  rows={2}
                  name="corporate_address"
                  className="form-control"
                  value={formData.corporate_address}
                  onChange={handleChange}
                  placeholder="e.g. Plot 12, Tech Park, Guindy, Chennai, Tamil Nadu - 600032"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Registered Office <span className="req">*</span>
                </label>
                <textarea
                  rows={2}
                  name="registered_address"
                  className="form-control"
                  value={formData.registered_address}
                  onChange={handleChange}
                  placeholder="e.g. Tower 4, Cyber City Phase 2, Gurugram, Haryana - 122002"
                  required
                />
              </div>
            </div>

            {/* Mobile Number & Email */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  Mobile / Phone Number <span className="req">*</span>
                </label>
                <input
                  type="text"
                  name="mobile_number"
                  className="form-control"
                  value={formData.mobile_number}
                  onChange={handleChange}
                  placeholder="e.g. +91 98765 43210"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Company Email</label>
                <input
                  type="email"
                  name="email"
                  className="form-control"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. billing@company.com"
                />
              </div>
            </div>

            {/* GST Number */}
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label">Company GSTIN (for GST Invoices & Bills)</label>
              <input
                type="text"
                name="gst_number"
                className="form-control"
                value={formData.gst_number}
                onChange={handleChange}
                placeholder="e.g. 07AAAAA0000A1Z5"
              />
            </div>

            {/* Company Bank Account Details */}
            <div style={{ paddingTop: '20px', borderTop: '1px solid var(--border-light)', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <CreditCard size={18} style={{ color: 'var(--color-primary)' }} />
                <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Company Bank Account Details</h3>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                These bank account details automatically appear on your generated IT Quotations and Invoices for client payments.
              </p>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Account Name</label>
                  <input
                    type="text"
                    name="bank_account_holder"
                    className="form-control"
                    value={formData.bank_account_holder}
                    onChange={handleChange}
                    placeholder="e.g. Apex Global Technologies Ltd."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Bank Name</label>
                  <input
                    type="text"
                    name="bank_name"
                    className="form-control"
                    value={formData.bank_name}
                    onChange={handleChange}
                    placeholder="e.g. HDFC Bank Ltd."
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Account Number</label>
                  <input
                    type="text"
                    name="bank_account_no"
                    className="form-control"
                    value={formData.bank_account_no}
                    onChange={handleChange}
                    placeholder="e.g. 50200084920194"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">IFSC Code</label>
                  <input
                    type="text"
                    name="bank_ifsc_code"
                    className="form-control"
                    value={formData.bank_ifsc_code}
                    onChange={handleChange}
                    placeholder="e.g. HDFC0001234"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Branch Name</label>
                  <input
                    type="text"
                    name="bank_branch"
                    className="form-control"
                    value={formData.bank_branch}
                    onChange={handleChange}
                    placeholder="e.g. Cyber City DLF Phase 2, Gurugram"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">UPI ID / VPA (Optional)</label>
                  <input
                    type="text"
                    name="bank_upi_id"
                    className="form-control"
                    value={formData.bank_upi_id}
                    onChange={handleChange}
                    placeholder="e.g. companyname@okhdfcbank"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="card-header" style={{ justifyContent: 'flex-end', backgroundColor: '#f8fafc' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Company Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Database Status Card */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Database Status</h2>
            <p>MySQL connection health check</p>
          </div>
          <button className="icon-btn" onClick={loadData} title="Check Connection">
            <RefreshCw size={14} />
          </button>
        </div>

        <div className="card-body">
          <div
            style={{
              padding: '16px',
              borderRadius: '8px',
              backgroundColor: dbStatus?.isMySQL ? '#ecfdf5' : '#fffbeb',
              border: `1px solid ${dbStatus?.isMySQL ? '#a7f3d0' : '#fde68a'}`,
              marginBottom: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '13px', color: dbStatus?.isMySQL ? '#065f46' : '#92400e' }}>
              <Database size={16} />
              {dbStatus?.isMySQL ? 'MySQL Database is Active' : 'Operating in Resilient Mode'}
            </div>
            <div style={{ fontSize: '12px', marginTop: '6px', color: dbStatus?.isMySQL ? '#047857' : '#b45309' }}>
              {dbStatus?.isMySQL
                ? `Connected to MySQL database "${dbStatus.database}" on ${dbStatus.host}.`
                : `Operating in in-memory mode. Company settings and logo are active.`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
