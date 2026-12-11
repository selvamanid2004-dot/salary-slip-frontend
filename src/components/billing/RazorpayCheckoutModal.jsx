/**
 * @file RazorpayCheckoutModal.jsx
 * @description Modal for collecting customer & IT service details, launching Razorpay
 * payment checkout, and automatically creating a GST invoice in the Billing module upon success.
 */

import React, { useState, useEffect } from 'react';
import { X, CreditCard, ShieldCheck, CheckCircle2, Loader2, AlertCircle, Link2, RefreshCw, Copy } from 'lucide-react';
import { paymentService } from '../../services/paymentService';
import { getApiOrigin } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const IT_SERVICES_PRESETS = [
  { title: 'Custom Web Application Development', sac: '998314' },
  { title: 'Mobile App Development (iOS & Android)', sac: '998314' },
  { title: 'Cloud Infrastructure & DevOps Setup', sac: '998315' },
  { title: 'UI/UX Design & Prototyping', sac: '998314' },
  { title: 'SEO & Digital Marketing Retainer', sac: '998313' },
  { title: 'Annual IT Software Maintenance (AMC)', sac: '998316' }
];

export default function RazorpayCheckoutModal({
  isOpen,
  onClose,
  company,
  companies = [],
  onSuccess,
  showToast
}) {
  const companyOptions = Array.isArray(companies) && companies.length > 0
    ? companies
    : (company ? [company] : []);
  const defaultCompanyObj = companyOptions.find(c => Number(c.is_default) === 1) || companyOptions[0] || company || null;

  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [config, setConfig] = useState({ isConfigured: false, webhookConfigured: false, keyId: '' });
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [generatedLink, setGeneratedLink] = useState(null);

  // Form State (zero hardcoded financial defaults)
  const [formData, setFormData] = useState({
    amount: '',
    billType: 'gst', // 'gst' or 'non_gst'
    serviceTitle: '',
    serviceDescription: '',
    sacCode: '998314',
    clientName: '',
    clientCompany: '',
    clientEmail: '',
    clientPhone: '',
    clientAddress: '',
    clientCity: '',
    clientPincode: '',
    clientGstin: ''
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedCompanyId(defaultCompanyObj?.id ? String(defaultCompanyObj.id) : '');
      loadConfig();
    }
  }, [isOpen]);

  const loadConfig = async () => {
    try {
      setLoadingConfig(true);
      const res = await paymentService.getConfig();
      if (res.success) {
        setConfig(res.data);
      }
    } catch (err) {
      console.error('Failed to load Razorpay config:', err);
    } finally {
      setLoadingConfig(false);
    }
  };

  if (!isOpen) return null;

  const activeCompany = companyOptions.find(c => Number(c.id) === Number(selectedCompanyId)) || defaultCompanyObj;

  const handlePresetChange = (e) => {
    const val = e.target.value;
    const selected = IT_SERVICES_PRESETS.find(p => p.title === val);
    if (selected) {
      setFormData(prev => ({
        ...prev,
        serviceTitle: selected.title,
        sacCode: selected.sac
      }));
    } else {
      setFormData(prev => ({ ...prev, serviceTitle: val === 'Custom IT Service' ? '' : val }));
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Dynamic calculations for summary card (₹0.00 when empty)
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const amountVal = Math.max(0, parseFloat(formData.amount) || 0);
  const isGst = formData.billType === 'gst';
  const subtotal = isGst ? round2(amountVal / 1.18) : round2(amountVal);
  const cgstAmount = isGst ? round2(subtotal * 0.09) : 0;
  const sgstAmount = isGst ? round2(subtotal * 0.09) : 0;
  const gstAmount = isGst ? round2(cgstAmount + sgstAmount) : 0;
  const grandTotal = isGst ? round2(subtotal + gstAmount) : round2(amountVal);

  const handleInitiatePayment = async (e) => {
    e.preventDefault();

    if (!formData.clientName.trim()) {
      showToast('Please enter Customer Name', 'error');
      return;
    }
    if (!formData.clientPhone.trim()) {
      showToast('Please enter Customer Phone Number', 'error');
      return;
    }
    if (amountVal <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    if (!window.Razorpay) {
      showToast('Razorpay Checkout SDK is not loaded. Check internet connection.', 'error');
      return;
    }

    try {
      setIsProcessing(true);

      // 1. Create order on backend
      const orderRes = await paymentService.createOrder({
        amount: amountVal,
        clientName: formData.clientName,
        clientCompany: formData.clientCompany,
        clientEmail: formData.clientEmail,
        clientPhone: formData.clientPhone,
        clientAddress: formData.clientAddress,
        clientCity: formData.clientCity,
        clientPincode: formData.clientPincode,
        clientGstin: formData.clientGstin,
        serviceTitle: formData.serviceTitle,
        serviceDescription: formData.serviceDescription,
        sacCode: formData.sacCode,
        isGst: isGst,
        companyId: activeCompany?.id || undefined
      });

      if (!orderRes.success) {
        throw new Error(orderRes.message || 'Order creation failed');
      }

      const { orderId, keyId } = orderRes.data;

      // 2. Open standard Razorpay Checkout
      const options = {
        key: keyId || config.keyId,
        amount: Math.round(amountVal * 100),
        currency: 'INR',
        name: activeCompany?.company_name || 'IT Services',
        description: formData.serviceTitle,
        image: activeCompany?.logo_url || undefined,
        order_id: orderId,
        prefill: {
          name: formData.clientName,
          email: formData.clientEmail,
          contact: formData.clientPhone
        },
        theme: {
          color: '#1e3a8a'
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(false);
          }
        },
        handler: async function (response) {
          try {
            // 3. Verify payment and automatically generate GST invoice
            const verifyRes = await paymentService.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              amount: amountVal,
              billType: formData.billType,
              companyId: activeCompany?.id || undefined,
              customerData: {
                clientName: formData.clientName,
                clientCompany: formData.clientCompany,
                clientEmail: formData.clientEmail,
                clientPhone: formData.clientPhone,
                clientAddress: formData.clientAddress,
                clientCity: formData.clientCity,
                clientPincode: formData.clientPincode,
                clientGstin: formData.clientGstin
              },
              serviceData: {
                serviceTitle: formData.serviceTitle,
                serviceDescription: formData.serviceDescription,
                sacCode: formData.sacCode
              }
            });

            if (verifyRes.success) {
              showToast(`Payment successful! GST Invoice #${verifyRes.data.docNumber} automatically generated!`, 'success');
              if (onSuccess) {
                onSuccess(verifyRes.data.invoice);
              }
              onClose();
            } else {
              showToast(verifyRes.message || 'Payment received but invoice generation failed', 'warning');
            }
          } catch (verErr) {
            console.error('Verification error:', verErr);
            showToast(verErr.message || 'Payment verification failed cleanly. Use Sync Paid Links if payment succeeded.', 'error');
          } finally {
            setIsProcessing(false);
          }
        }
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', function (failRes) {
        console.error('Payment failed:', failRes.error);
        showToast(`Payment failed: ${failRes.error.description || 'Transaction cancelled'}`, 'error');
        setIsProcessing(false);
      });
      rzpInstance.open();

    } catch (err) {
      console.error('Payment initiation error:', err);
      showToast(err.message || 'Unable to open Razorpay payment modal', 'error');
      setIsProcessing(false);
    }
  };

  const handleCreatePaymentLink = async () => {
    if (!formData.clientName.trim() || !formData.clientPhone.trim()) {
      showToast('Please enter Customer Name and Phone Number', 'error');
      return;
    }
    if (amountVal <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }
    try {
      setIsCreatingLink(true);
      const res = await paymentService.createPaymentLink({
        amount: amountVal,
        clientName: formData.clientName,
        clientCompany: formData.clientCompany,
        clientEmail: formData.clientEmail,
        clientPhone: formData.clientPhone,
        clientAddress: formData.clientAddress,
        clientCity: formData.clientCity,
        clientPincode: formData.clientPincode,
        clientGstin: formData.clientGstin,
        serviceTitle: formData.serviceTitle,
        serviceDescription: formData.serviceDescription,
        sacCode: formData.sacCode,
        isGst,
        companyId: activeCompany?.id || undefined
      });
      if (res.success && res.data?.shortUrl) {
        setGeneratedLink(res.data);
        showToast('Razorpay Payment Link created! Share it with your customer.', 'success');
      } else {
        throw new Error(res.message || 'Failed to create Payment Link');
      }
    } catch (err) {
      showToast(err.message || 'Failed to create Razorpay Payment Link', 'error');
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleSyncPaidPayments = async () => {
    try {
      setIsSyncing(true);
      const res = await paymentService.syncPaidPayments();
      if (res.success) {
        showToast(res.message || 'Synced paid Razorpay links.', 'success');
        if (onSuccess && res.data?.invoices?.length > 0) {
          onSuccess(res.data.invoices[0]);
        }
      }
    } catch (err) {
      showToast(err.message || 'Failed to sync Razorpay payments', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const webhookEndpointUrl = `${getApiOrigin()}/api/payments/webhook`;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '820px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header" style={{ padding: '16px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#eff6ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#1d4ed8'
              }}
            >
              <CreditCard size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', margin: 0 }}>Razorpay Payment & Auto-Invoice</h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Customer pays online; system automatically generates an editable GST bill
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleInitiatePayment} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ padding: '24px', overflowY: 'auto' }}>
            {!loadingConfig && (!config.isConfigured || !config.webhookConfigured) && (
              <div
                style={{
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fef3c7',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px'
                }}
              >
                <AlertCircle size={20} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '12px', color: '#92400e', lineHeight: 1.5 }}>
                  {!config.isConfigured && (
                    <div>
                      <strong>Razorpay API Keys Needed:</strong> Set <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in your backend <code>.env</code> or Render environment variables.
                    </div>
                  )}
                  {!config.webhookConfigured && (
                    <div style={{ marginTop: !config.isConfigured ? '4px' : 0 }}>
                      <strong>Webhook Setup for Payment Links:</strong> Set <code>RAZORPAY_WEBHOOK_SECRET</code> on the backend and point Razorpay Dashboard Webhook (events: <code>payment_link.paid</code>, <code>payment.captured</code>, <code>order.paid</code>) to: <code style={{ userSelect: 'all' }}>{webhookEndpointUrl}</code>
                    </div>
                  )}
                </div>
              </div>
            )}

            {companyOptions.length > 0 && (
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label">Issuing Company</label>
                <select
                  className="form-select"
                  value={selectedCompanyId || (activeCompany?.id ? String(activeCompany.id) : '')}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                >
                  {companyOptions.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.company_name}{Number(c.is_default) === 1 ? ' (Default)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Billing Type Selector */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <label
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  border: `2px solid ${formData.billType === 'gst' ? '#2563eb' : '#e2e8f0'}`,
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: formData.billType === 'gst' ? '#eff6ff' : '#ffffff'
                }}
              >
                <input
                  type="radio"
                  name="billType"
                  value="gst"
                  checked={formData.billType === 'gst'}
                  onChange={() => handleInputChange('billType', 'gst')}
                  style={{ accentColor: '#2563eb' }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#1e3a8a' }}>GST Invoice (18% Tax)</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>Includes SAC code, CGST & SGST calculations</div>
                </div>
              </label>

              <label
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  border: `2px solid ${formData.billType === 'non_gst' ? '#059669' : '#e2e8f0'}`,
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: formData.billType === 'non_gst' ? '#ecfdf5' : '#ffffff'
                }}
              >
                <input
                  type="radio"
                  name="billType"
                  value="non_gst"
                  checked={formData.billType === 'non_gst'}
                  onChange={() => handleInputChange('billType', 'non_gst')}
                  style={{ accentColor: '#059669' }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#065f46' }}>Non-GST Invoice</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>Pure service fee without tax addition</div>
                </div>
              </label>
            </div>

            {/* Customer Details Section */}
            <div style={{ marginBottom: '22px' }}>
              <h3 style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569', marginBottom: '12px' }}>
                1. Customer / Client Information
              </h3>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Customer Name <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    placeholder="e.g. Ramesh Kumar"
                    value={formData.clientName}
                    onChange={(e) => handleInputChange('clientName', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Company Name (Optional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Acme Tech Solutions Pvt Ltd"
                    value={formData.clientCompany}
                    onChange={(e) => handleInputChange('clientCompany', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer Phone <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="tel"
                    className="form-control"
                    required
                    placeholder="e.g. 9876543210"
                    value={formData.clientPhone}
                    onChange={(e) => handleInputChange('clientPhone', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer Email</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="e.g. client@example.com"
                    value={formData.clientEmail}
                    onChange={(e) => handleInputChange('clientEmail', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">City & State</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Chennai, Tamil Nadu"
                    value={formData.clientCity}
                    onChange={(e) => handleInputChange('clientCity', e.target.value)}
                  />
                </div>
                {isGst && (
                  <div className="form-group">
                    <label className="form-label">Client GSTIN (Optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 33AAAAA0000A1Z5"
                      value={formData.clientGstin}
                      onChange={(e) => handleInputChange('clientGstin', e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Service & Payment Details Section */}
            <div style={{ marginBottom: '22px' }}>
              <h3 style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569', marginBottom: '12px' }}>
                2. Service Description & Amount (Fully Editable)
              </h3>
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">Select Service Template or Type Custom</label>
                  <select
                    className="form-select"
                    value={formData.serviceTitle}
                    onChange={handlePresetChange}
                    style={{ marginBottom: '6px' }}
                  >
                    {IT_SERVICES_PRESETS.map((p, idx) => (
                      <option key={idx} value={p.title}>
                        {p.title} (SAC: {p.sac})
                      </option>
                    ))}
                    <option value="Custom IT Service">Custom Service (Enter Below)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Service Title <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={formData.serviceTitle}
                    onChange={(e) => handleInputChange('serviceTitle', e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">SAC Code (IT Services)</label>
                  <input
                    type="text"
                    className="form-control"
                    value={formData.sacCode}
                    onChange={(e) => handleInputChange('sacCode', e.target.value)}
                  />
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Detailed Scope / Description</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    value={formData.serviceDescription}
                    onChange={(e) => handleInputChange('serviceDescription', e.target.value)}
                    placeholder="Milestone description, deliverables, or payment purpose"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Amount to Pay (₹ INR) <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="number"
                    className="form-control"
                    min="1"
                    step="any"
                    required
                    value={formData.amount}
                    onChange={(e) => handleInputChange('amount', e.target.value)}
                    style={{ fontSize: '16px', fontWeight: 700 }}
                  />
                </div>

                {/* Calculation Summary Card */}
                <div
                  style={{
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#64748b' }}>
                    <span>Subtotal:</span>
                    <strong style={{ color: '#1e293b' }}>{formatCurrency(subtotal)}</strong>
                  </div>
                  {isGst && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b' }}>
                        <span>CGST (9%):</span>
                        <span>{formatCurrency(cgstAmount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b' }}>
                        <span>SGST (9%):</span>
                        <span>{formatCurrency(sgstAmount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#1d4ed8' }}>
                        <span>Total GST Tax:</span>
                        <strong>+{formatCurrency(gstAmount)}</strong>
                      </div>
                    </>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '14px',
                      fontWeight: 800,
                      color: '#0f172a',
                      borderTop: '1px solid #cbd5e1',
                      paddingTop: '6px',
                      marginTop: '4px'
                    }}
                  >
                    <span>Grand Total:</span>
                    <span style={{ color: '#2563eb' }}>{formatCurrency(grandTotal)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                color: '#166534'
              }}
            >
              <CheckCircle2 size={16} />
              <span>
                <strong>Automatic Invoice Guarantee:</strong> As soon as payment succeeds (Checkout or Payment Link webhook), an official sequential invoice will be created in your Billing Module with status <strong>Paid</strong>.
              </span>
            </div>

            {generatedLink?.shortUrl && (
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ fontSize: '12.5px', color: '#1e3a8a' }}>
                  <strong>Shareable Payment Link Ready:</strong>{' '}
                  <a href={generatedLink.shortUrl} target="_blank" rel="noreferrer" style={{ color: '#1d4ed8', fontWeight: 700 }}>
                    {generatedLink.shortUrl}
                  </a>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedLink.shortUrl);
                    showToast('Payment link copied to clipboard', 'success');
                  }}
                >
                  <Copy size={13} />
                  Copy Link
                </button>
              </div>
            )}
          </div>

          <div className="modal-footer" style={{ padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#64748b' }}>
              <ShieldCheck size={16} style={{ color: '#10b981' }} />
              <span>Secured by Razorpay</span>
              {config.isConfigured && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleSyncPaidPayments}
                  disabled={isSyncing}
                  title="Check Razorpay for any paid payment links and generate missing invoices"
                >
                  <RefreshCw size={13} className={isSyncing ? 'spin' : ''} />
                  {isSyncing ? 'Syncing...' : 'Sync Paid Links'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline" onClick={onClose} disabled={isProcessing || isCreatingLink}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isCreatingLink || isProcessing || amountVal <= 0 || !config.isConfigured}
                onClick={handleCreatePaymentLink}
              >
                <Link2 size={15} />
                {isCreatingLink ? 'Creating Link...' : 'Create Payment Link'}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isProcessing || isCreatingLink || amountVal <= 0}
              >
                {isProcessing ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Opening Razorpay...
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    Pay {formatCurrency(grandTotal)} Online
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

