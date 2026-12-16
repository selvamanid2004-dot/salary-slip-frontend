/**
 * @file Settings.jsx
 * @description Company Settings interface with Company Logo upload,
 * Company Name, Address, and Mobile Number management.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Save,
  Upload,
  X,
  Image as ImageIcon,
  Database,
  RefreshCw,
  CreditCard,
  Stamp,
  PenTool,
  Plus,
  Trash2,
  Star,
  CheckCircle2,
  Edit3
} from 'lucide-react';
import { companyService } from '../services/companyService';
import { checkServerHealth } from '../services/api';

const EMPTY_FORM_STATE = {
  id: null,
  company_name: '',
  doc_number_prefix: '',
  tagline: '',
  registered_address: '',
  corporate_address: '',
  address: '',
  address_line1: '',
  mobile_number: '',
  phone: '',
  email: '',
  website: '',
  gst_number: '',
  logo_url: '',
  stamp_url: '',
  signature_url: '',
  bank_name: '',
  bank_account_no: '',
  bank_ifsc_code: '',
  bank_branch: '',
  bank_account_holder: '',
  bank_upi_id: '',
  is_default: false
};

function mapCompanyToForm(company) {
  if (!company) return { ...EMPTY_FORM_STATE };
  const regAddr = company.registered_address || company.address || company.address_line1 || '';
  return {
    id: company.id || null,
    company_name: company.company_name || '',
    doc_number_prefix: company.doc_number_prefix || '',
    tagline: company.tagline || '',
    registered_address: regAddr,
    corporate_address: company.corporate_address || '',
    address: regAddr,
    address_line1: regAddr,
    mobile_number: company.mobile_number || company.phone || '',
    phone: company.phone || company.mobile_number || '',
    email: company.email || '',
    website: company.website || '',
    gst_number: company.gst_number || '',
    logo_url: company.logo_url || '',
    stamp_url: company.stamp_url || '',
    signature_url: company.signature_url || '',
    bank_name: company.bank_name || '',
    bank_account_no: company.bank_account_no || '',
    bank_ifsc_code: company.bank_ifsc_code || '',
    bank_branch: company.bank_branch || '',
    bank_account_holder: company.bank_account_holder || company.company_name || '',
    bank_upi_id: company.bank_upi_id || '',
    is_default: Number(company.is_default) === 1 || company.is_default === true
  };
}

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

export default function Settings({
  showToast,
  onCompanyUpdated,
  canCreate = true,
  canEdit = true,
  canDelete = true
}) {
  const [companies, setCompanies] = useState([]);
  const [selectedId, setSelectedId] = useState(null); // number for editing, 'new' for adding new
  const [formData, setFormData] = useState({ ...EMPTY_FORM_STATE });

  const [dbStatus, setDbStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyActionId, setBusyActionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const mediaInputRefs = useRef({});

  useEffect(() => {
    loadData();
  }, []);

  const clearMediaFileInputs = () => {
    Object.values(mediaInputRefs.current).forEach((el) => {
      if (el) el.value = '';
    });
  };

  const notifyParentCompanies = (list) => {
    if (!onCompanyUpdated) return;
    const defComp = list.find(c => Number(c.is_default) === 1) || list[0] || null;
    onCompanyUpdated(defComp, list);
  };

  const loadData = async (focusId = null) => {
    try {
      setLoading(true);
      const [listRes, health] = await Promise.all([
        companyService.getCompanies().catch(async () => {
          const single = await companyService.getCompany().catch(() => null);
          return single ? [single] : [];
        }),
        checkServerHealth().catch(() => null)
      ]);

      const list = Array.isArray(listRes) ? listRes : [];
      setCompanies(list);

      if (list.length > 0) {
        const target = focusId
          ? list.find(c => Number(c.id) === Number(focusId))
          : (selectedId && selectedId !== 'new'
            ? list.find(c => Number(c.id) === Number(selectedId))
            : null);
        const active = target || list.find(c => Number(c.is_default) === 1) || list[0];
        setSelectedId(active.id);
        setFormData(mapCompanyToForm(active));
      } else {
        setSelectedId('new');
        setFormData({ ...EMPTY_FORM_STATE, is_default: true });
      }
      clearMediaFileInputs();

      if (health?.database) {
        setDbStatus(health.database);
      }
    } catch (err) {
      showToast('Failed to load company settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCompany = (comp) => {
    setSelectedId(comp.id);
    setFormData(mapCompanyToForm(comp));
    clearMediaFileInputs();
  };

  const handleStartAddCompany = () => {
    setSelectedId('new');
    setFormData({
      ...EMPTY_FORM_STATE,
      is_default: companies.length === 0
    });
    clearMediaFileInputs();
  };

  const handleSetDefault = async (comp) => {
    try {
      setBusyActionId(comp.id);
      await companyService.setDefaultCompany(comp.id);
      const updatedList = await companyService.getCompanies();
      setCompanies(updatedList);
      if (Number(selectedId) === Number(comp.id)) {
        const refreshed = updatedList.find(c => Number(c.id) === Number(comp.id));
        if (refreshed) setFormData(mapCompanyToForm(refreshed));
      }
      notifyParentCompanies(updatedList);
      showToast(`"${comp.company_name}" set as default company`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to set default company', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteCompany = async (comp) => {
    if (companies.length <= 1) {
      showToast('At least one company profile must remain active.', 'warning');
      return;
    }
    if (!window.confirm(`Delete company profile "${comp.company_name}"? Existing invoices and payslips linked to it will keep their saved snapshots.`)) {
      return;
    }
    try {
      setBusyActionId(comp.id);
      await companyService.deleteCompany(comp.id);
      const updatedList = await companyService.getCompanies();
      setCompanies(updatedList);
      const nextActive = updatedList.find(c => Number(c.is_default) === 1) || updatedList[0];
      if (nextActive) {
        setSelectedId(nextActive.id);
        setFormData(mapCompanyToForm(nextActive));
      } else {
        setSelectedId('new');
        setFormData({ ...EMPTY_FORM_STATE, is_default: true });
      }
      clearMediaFileInputs();
      notifyParentCompanies(updatedList);
      showToast(`Company "${comp.company_name}" deleted.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete company profile', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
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
    if (!String(formData.company_name || '').trim()) {
      showToast('Company name is required', 'error');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        ...formData,
        address: formData.registered_address,
        address_line1: formData.registered_address,
        phone: formData.mobile_number,
        is_default: Boolean(formData.is_default)
      };

      let saved;
      const isCreatingNew = selectedId === 'new' || !formData.id;
      if (isCreatingNew) {
        delete payload.id;
        saved = await companyService.createCompany(payload);
        showToast(`New company "${saved.company_name}" added successfully`, 'success');
      } else {
        saved = await companyService.updateCompany(payload, formData.id);
        showToast(`"${saved.company_name}" updated successfully`, 'success');
      }

      const updatedList = await companyService.getCompanies().catch(() => (saved ? [saved] : []));
      setCompanies(updatedList);
      if (saved?.id) {
        setSelectedId(saved.id);
        setFormData(mapCompanyToForm(saved));
      }
      notifyParentCompanies(updatedList);
    } catch (err) {
      showToast(err.message || 'Failed to save company profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isCreating = selectedId === 'new';

  return (
    <div className="animate-fade-in settings-layout-grid">
      {/* 1. Multi-Company Profiles Switcher + Company Details Form */}
      <div className="settings-company-card" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Saved Company Profiles Card */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={18} style={{ color: 'var(--color-primary)' }} />
                Company Profiles ({companies.length})
              </h2>
              <p>Add, edit, and manage separate company profiles used across Invoices, Quotations, Estimates, and Payslips</p>
            </div>
            {canCreate && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleStartAddCompany}
              >
                <Plus size={15} />
                Add New Company
              </button>
            )}
          </div>

          <div className="card-body">
            {loading ? (
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '12px 0' }}>
                Loading company profiles...
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: '12px' }}>
                {companies.map((comp) => {
                  const isSelected = !isCreating && Number(selectedId) === Number(comp.id);
                  const isDefault = Number(comp.is_default) === 1;
                  const isBusy = Number(busyActionId) === Number(comp.id);

                  return (
                    <div
                      key={comp.id}
                      onClick={() => handleSelectCompany(comp)}
                      style={{
                        padding: '14px',
                        borderRadius: '10px',
                        border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-color)',
                        backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                        <div
                          style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-light)',
                            backgroundColor: '#f8fafc',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            flexShrink: 0,
                            padding: '3px'
                          }}
                        >
                          {comp.logo_url ? (
                            <img
                              src={comp.logo_url}
                              alt={comp.company_name}
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                            />
                          ) : (
                            <Building2 size={20} style={{ color: 'var(--text-muted)' }} />
                          )}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '13.5px', color: 'var(--text-main)', wordBreak: 'break-word' }}>
                              {comp.company_name}
                            </strong>
                            {isDefault && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '1px 7px',
                                  borderRadius: '999px',
                                  backgroundColor: '#dcfce7',
                                  color: '#166534',
                                  border: '1px solid #86efac'
                                }}
                              >
                                Default
                              </span>
                            )}
                          </div>

                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.4 }}>
                            {comp.doc_number_prefix && (
                              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1d4ed8', marginRight: '6px' }}>
                                Prefix: {comp.doc_number_prefix}
                              </span>
                            )}
                            {comp.gst_number ? `GSTIN: ${comp.gst_number}` : 'No GSTIN set'}
                            {comp.mobile_number || comp.phone ? ` • ${comp.mobile_number || comp.phone}` : ''}
                          </div>
                          {comp.bank_name && (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              Bank: {comp.bank_name}
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid rgba(148,163,184,0.2)' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canEdit && (
                          <button
                            type="button"
                            className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                            style={{ padding: '4px 10px', fontSize: '11.5px' }}
                            onClick={() => handleSelectCompany(comp)}
                          >
                            <Edit3 size={12} />
                            {isSelected ? 'Editing' : 'Edit Profile'}
                          </button>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {canEdit && !isDefault && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ padding: '4px 9px', fontSize: '11.5px' }}
                              disabled={isBusy}
                              onClick={() => handleSetDefault(comp)}
                              title="Set as default company"
                            >
                              <Star size={12} />
                              Set Default
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: companies.length <= 1 ? 'var(--text-muted)' : 'var(--color-danger)' }}
                              disabled={companies.length <= 1 || isBusy}
                              onClick={() => handleDeleteCompany(comp)}
                              title={companies.length <= 1 ? 'Cannot delete the only active company' : 'Delete company profile'}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Company Profile Editor Form Card */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px', backgroundColor: isCreating ? '#eff6ff' : undefined }}>
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {isCreating ? 'Create New Company Profile' : `Editing: ${formData.company_name || 'Company Profile'}`}
                {isCreating ? (
                  <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#dbeafe', color: '#1d4ed8' }}>
                    New Profile
                  </span>
                ) : formData.is_default ? (
                  <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#dcfce7', color: '#166534' }}>
                    <CheckCircle2 size={11} style={{ marginRight: '3px', verticalAlign: '-1px' }} />
                    Default Company
                  </span>
                ) : null}
              </h2>
              <p>Configure this company&apos;s branding, authorized stamp &amp; signature, addresses, and bank details</p>
            </div>
            {isCreating && companies.length > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleSelectCompany(companies[0])}
              >
                Cancel New
              </button>
            )}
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

            {/* Company Name & Tagline */}
            <div className="form-row">
              <div className="form-group">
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

              <div className="form-group">
                <label className="form-label">
                  Company Tagline (Optional)
                </label>
                <input
                  type="text"
                  name="tagline"
                  className="form-control"
                  value={formData.tagline}
                  onChange={handleChange}
                  placeholder="e.g. Enterprise Software & Cloud Solutions"
                />
              </div>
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
                  Registered Office
                </label>
                <textarea
                  rows={2}
                  name="registered_address"
                  className="form-control"
                  value={formData.registered_address}
                  onChange={handleChange}
                  placeholder="e.g. Tower 4, Cyber City Phase 2, Gurugram, Haryana - 122002"
                />
              </div>
            </div>

            {/* Mobile Number & Email */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">
                  Mobile / Phone Number
                </label>
                <input
                  type="text"
                  name="mobile_number"
                  className="form-control"
                  value={formData.mobile_number}
                  onChange={handleChange}
                  placeholder="e.g. +91 98765 43210"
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

            {/* Invoice/Quotation Number Prefix & GST Number */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Invoice / Quotation Number Prefix</label>
                <input
                  type="text"
                  name="doc_number_prefix"
                  className="form-control"
                  value={formData.doc_number_prefix}
                  onChange={(e) =>
                    setFormData(prev => ({
                      ...prev,
                      doc_number_prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)
                    }))
                  }
                  placeholder="e.g. AP, IPO, EM (creates PREFIX/2026-2027/001)"
                />
              </div>

              <div className="form-group">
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
            </div>

            {/* Default Company Toggle */}
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: '#f8fafc',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600
                }}
              >
                <input
                  type="checkbox"
                  name="is_default"
                  checked={Boolean(formData.is_default)}
                  onChange={handleChange}
                />
                Set as Default Company Profile
              </label>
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
                    placeholder="e.g. ICICI Bank"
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
                    placeholder="e.g. ICIC0001234"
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
                    placeholder="e.g. companyname@icici"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="card-header" style={{ justifyContent: 'flex-end', backgroundColor: '#f8fafc', gap: '10px', flexWrap: 'wrap' }}>
            {isCreating && companies.length > 0 && (
              <button type="button" className="btn btn-outline" onClick={() => handleSelectCompany(companies[0])}>
                Cancel
              </button>
            )}
            {(isCreating ? canCreate : canEdit) && (
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={16} />
                {saving
                  ? 'Saving...'
                  : isCreating
                  ? 'Create Company Profile'
                  : 'Update Company Details'}
              </button>
            )}
          </div>
        </form>
        </div>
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
