/**
 * @file InvoiceModal.jsx
 * @description Create & Edit Modal for IT Company Quotations and Invoices (GST & Non-GST).
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Save,
  FileText,
  Building,
  Package,
  User,
  CreditCard,
  Percent,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { invoiceService } from '../../services/invoiceService';
import { formatCurrency } from '../../utils/formatters';

const DEFAULT_IT_SERVICES = [
  {
    title: 'Website Development',
    sac_code: '998314',
    description: 'Custom responsive web application design, frontend architecture, and deployment.'
  },
  {
    title: 'Mobile App Development',
    sac_code: '998314',
    description: 'Native or cross-platform iOS & Android mobile application development and publishing.'
  },
  {
    title: 'Custom Software Development',
    sac_code: '998314',
    description: 'Bespoke enterprise software architecture, business logic implementation, and API integration.'
  },
  {
    title: 'UI/UX Design & Prototyping',
    sac_code: '998314',
    description: 'User research, wireframing, high-fidelity Figma mockups, and responsive component library.'
  },
  {
    title: 'Digital Marketing & PPC Campaign',
    sac_code: '998313',
    description: 'Targeted multi-channel ad campaign management, performance analytics, and conversion optimization.'
  },
  {
    title: 'Search Engine Optimization (SEO)',
    sac_code: '998313',
    description: 'Technical SEO audit, on-page optimization, content strategy, keyword research, and SERP monitoring.'
  },
  {
    title: 'Cloud Architecture & DevOps Setup',
    sac_code: '998315',
    description: 'Cloud infrastructure provisioning (AWS/GCP/Azure), CI/CD pipelines, containerization, and monitoring.'
  },
  {
    title: 'API Integration & Backend Architecture',
    sac_code: '998314',
    description: 'RESTful/GraphQL API design, database schema optimization, microservices, and security audits.'
  },
  {
    title: 'Website Maintenance & Support',
    sac_code: '998313',
    description: 'Monthly SLA uptime monitoring, security patches, regular backups, and feature enhancements.'
  },
  {
    title: 'QA & Software Testing',
    sac_code: '998316',
    description: 'Manual and automated regression, load, unit, and end-to-end software quality assurance.'
  },
  {
    title: 'Cybersecurity & Code Audit',
    sac_code: '998319',
    description: 'Vulnerability assessment, penetration testing, compliance checks, and secure code review.'
  },
  {
    title: 'E-Commerce Solution Development',
    sac_code: '998314',
    description: 'Full-featured online store setup, payment gateway integrations, catalog, and order management.'
  }
];

const DEFAULT_PRODUCTS = [
  {
    title: 'Software License (Annual)',
    sac_code: '997331',
    description: 'Annual commercial software subscription and usage license.'
  },
  {
    title: 'Domain Name Registration',
    sac_code: '998319',
    description: 'Domain name registration, DNS configuration, and annual renewal.'
  },
  {
    title: 'SSL Security Certificate',
    sac_code: '998319',
    description: 'DV/OV/EV SSL/TLS encryption certificate installation and renewal.'
  },
  {
    title: 'Cloud Web Hosting Plan',
    sac_code: '998315',
    description: 'Managed cloud hosting environment with SSL, automated backups, and monitoring.'
  },
  {
    title: 'Business Email Suite',
    sac_code: '998315',
    description: 'Professional custom-domain business email accounts and collaboration suite.'
  },
  {
    title: 'Enterprise Workstation / Laptop',
    sac_code: '8471',
    description: 'Business-grade laptop/desktop hardware unit with OS setup.'
  },
  {
    title: 'Networking Router / Firewall',
    sac_code: '8517',
    description: 'Enterprise-grade router, switch, or hardware firewall appliance.'
  },
  {
    title: 'Biometric Attendance Device',
    sac_code: '8543',
    description: 'Fingerprint / face recognition attendance and access control terminal.'
  },
  {
    title: 'POS Billing Terminal',
    sac_code: '8470',
    description: 'Point-of-sale billing terminal and thermal receipt printer hardware.'
  },
  {
    title: 'Antivirus & Endpoint Security',
    sac_code: '8523',
    description: 'Managed endpoint security and threat protection license.'
  }
];

const CUSTOM_ENTRY_VALUE = '__custom__';

export default function InvoiceModal({
  isOpen,
  onClose,
  editingInvoice,
  initialDocType = 'invoice',
  company,
  onSaved,
  showToast
}) {
  const [docType, setDocType] = useState(initialDocType);
  const [billType, setBillType] = useState('gst');
  const [docNumber, setDocNumber] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState('draft');

  // Customer Details
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientCity, setClientCity] = useState('');
  const [clientState, setClientState] = useState('');
  const [clientPincode, setClientPincode] = useState('');
  const [clientGstin, setClientGstin] = useState('');

  // Service & Product Line Items
  const createBlankItem = (itemType = 'service', gstMode = true) => ({
    id: Date.now() + Math.random(),
    item_type: itemType,
    service_title: '',
    is_custom: false,
    description: '',
    sac_code: gstMode && itemType === 'service' ? '998314' : '',
    unit: itemType === 'product' ? 'Unit' : 'Project',
    qty: 1,
    rate: '',
    amount: 0
  });

  const [serviceItems, setServiceItems] = useState(() => [createBlankItem('service', true)]);
  const [productItems, setProductItems] = useState([]);

  // Tax & Discount Details
  const [taxType, setTaxType] = useState('cgst_sgst'); // 'cgst_sgst' or 'igst'
  const [gstRate, setGstRate] = useState(18);
  const [discountType, setDiscountType] = useState('flat'); // 'flat' or 'percent'
  const [discountValue, setDiscountValue] = useState(0);

  // Bank & Notes
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankUpi, setBankUpi] = useState('');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');

  const [saving, setSaving] = useState(false);
  const [serviceCatalog, setServiceCatalog] = useState(DEFAULT_IT_SERVICES);

  // Fetch catalog & initialize form
  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, editingInvoice, initialDocType]);

  const loadInitialData = async () => {
    let activeCatalog = DEFAULT_IT_SERVICES;
    try {
      const catalog = await invoiceService.getCatalog().catch(() => null);
      if (catalog && catalog.length > 0) {
        activeCatalog = catalog;
        setServiceCatalog(catalog);
      }
    } catch {
      // Fallback already set
    }

    if (editingInvoice) {
      setDocType(editingInvoice.doc_type || 'invoice');
      setBillType(editingInvoice.bill_type || 'gst');
      setDocNumber(editingInvoice.doc_number || '');
      setIssueDate(editingInvoice.issue_date ? editingInvoice.issue_date.split('T')[0] : '');
      setStatus(editingInvoice.status || 'draft');

      setClientName(editingInvoice.client_name || '');
      setClientCompany(editingInvoice.client_company || '');
      setClientPhone(editingInvoice.client_phone || '');
      setClientEmail(editingInvoice.client_email || '');
      setClientAddress(editingInvoice.client_address || '');
      setClientCity(editingInvoice.client_city || '');
      setClientState(editingInvoice.client_state || '');
      setClientPincode(editingInvoice.client_pincode || '');
      setClientGstin(editingInvoice.client_gstin || '');

      let parsedItems = [];
      if (Array.isArray(editingInvoice.items)) {
        parsedItems = editingInvoice.items;
      } else if (typeof editingInvoice.items === 'string') {
        try {
          parsedItems = JSON.parse(editingInvoice.items);
        } catch {
          parsedItems = [];
        }
      }

      const mapLoadedItem = (it, idx, itemType, catalogList) => {
        const title = (it.service_title || it.title || it.product_name || '').trim();
        const isPreset = Boolean(title && catalogList.some(c => c.title === title));
        const qty = it.qty ?? 1;
        const rate = it.rate ?? 0;
        return {
          ...it,
          id: it.id || `${itemType}-${idx + 1}`,
          item_type: itemType,
          service_title: title,
          is_custom: Boolean(title && !isPreset),
          qty,
          rate,
          amount: Math.round((parseFloat(qty) || 0) * (parseFloat(rate) || 0) * 100) / 100
        };
      };

      const loadedServices = parsedItems
        .filter(it => it.item_type !== 'product')
        .map((it, idx) => mapLoadedItem(it, idx, 'service', activeCatalog));
      const loadedProducts = parsedItems
        .filter(it => it.item_type === 'product')
        .map((it, idx) => mapLoadedItem(it, idx, 'product', DEFAULT_PRODUCTS));

      setServiceItems(loadedServices);
      setProductItems(loadedProducts);

      setTaxType(editingInvoice.tax_type === 'igst' ? 'igst' : 'cgst_sgst');
      const parsedEditGst = parseFloat(editingInvoice.gst_rate);
      setGstRate(Number.isNaN(parsedEditGst) ? 18 : parsedEditGst);
      if (parseFloat(editingInvoice.discount_rate) > 0) {
        setDiscountType('percent');
        setDiscountValue(editingInvoice.discount_rate);
      } else {
        setDiscountType('flat');
        setDiscountValue(parseFloat(editingInvoice.discount_amount) || 0);
      }

      setBankName(editingInvoice.bank_name || company?.bank_name || '');
      setBankAccount(editingInvoice.bank_account_no || company?.bank_account_no || '');
      setBankIfsc(editingInvoice.bank_ifsc || company?.bank_ifsc_code || '');
      setBankBranch(editingInvoice.bank_branch || company?.bank_branch || '');
      setBankHolder(editingInvoice.bank_account_holder || company?.bank_account_holder || company?.company_name || '');
      setBankUpi(editingInvoice.bank_upi_id || company?.bank_upi_id || '');
      setNotes(editingInvoice.notes || '');
      setTerms(editingInvoice.terms || '');
    } else {
      // New document
      const currentDocType = initialDocType || 'invoice';
      setDocType(currentDocType);
      setBillType('gst');
      setIssueDate(new Date().toISOString().split('T')[0]);
      setStatus(currentDocType === 'quotation' ? 'draft' : 'unpaid');
      setClientName('');
      setClientCompany('');
      setClientPhone('');
      setClientEmail('');
      setClientAddress('');
      setClientCity('');
      setClientState('');
      setClientPincode('');
      setClientGstin('');

      setServiceItems([createBlankItem('service', true)]);
      setProductItems([]);

      setTaxType('cgst_sgst');
      setGstRate(18);
      setDiscountType('flat');
      setDiscountValue(0);

      // Company defaults
      setBankName(company?.bank_name || '');
      setBankAccount(company?.bank_account_no || '');
      setBankIfsc(company?.bank_ifsc_code || '');
      setBankBranch(company?.bank_branch || '');
      setBankHolder(company?.bank_account_holder || company?.company_name || '');
      setBankUpi(company?.bank_upi_id || '');
      setNotes(currentDocType === 'quotation' ? 'Quotation valid for 30 calendar days from issue date.' : '');
      setTerms('');

      // Fetch sequential number
      try {
        const nextNum = await invoiceService.getNextNumber(currentDocType);
        setDocNumber(nextNum);
      } catch {
        setDocNumber(`${currentDocType === 'quotation' ? 'QT' : 'INV'}-${new Date().getFullYear()}-0001`);
      }
    }
  };

  // Switch doc type on toggle
  const handleDocTypeChange = async (newType) => {
    setDocType(newType);
    if (!editingInvoice) {
      try {
        const nextNum = await invoiceService.getNextNumber(newType);
        setDocNumber(nextNum);
      } catch {
        setDocNumber(`${newType === 'quotation' ? 'QT' : 'INV'}-${new Date().getFullYear()}-0001`);
      }
    }
  };

  // Unified Service & Product item management
  const updateSectionItems = (section, updater) => {
    if (section === 'product') {
      setProductItems(updater);
    } else {
      setServiceItems(updater);
    }
  };

  const handleItemChange = (section, index, field, value) => {
    updateSectionItems(section, prev => {
      const updated = [...prev];
      const item = { ...updated[index], [field]: value };

      if (field === 'qty' || field === 'rate') {
        const q = Math.max(0, parseFloat(field === 'qty' ? value : item.qty) || 0);
        const r = Math.max(0, parseFloat(field === 'rate' ? value : item.rate) || 0);
        item.amount = Math.round(q * r * 100) / 100;
      }

      updated[index] = item;
      return updated;
    });
  };

  const handleCatalogSelect = (section, index, selectedValue, catalog) => {
    const isProduct = section === 'product';
    updateSectionItems(section, prev => {
      const updated = [...prev];
      const current = updated[index];

      if (selectedValue === CUSTOM_ENTRY_VALUE) {
        updated[index] = {
          ...current,
          item_type: section,
          is_custom: true,
          service_title: current.is_custom ? current.service_title : '',
          description: current.is_custom ? current.description : '',
          sac_code: billType === 'gst' ? (current.sac_code || (isProduct ? '' : '998314')) : ''
        };
      } else if (!selectedValue) {
        updated[index] = {
          ...current,
          item_type: section,
          is_custom: false,
          service_title: '',
          description: '',
          rate: '',
          amount: 0
        };
      } else {
        const selected = catalog.find(s => s.title === selectedValue);
        updated[index] = {
          ...current,
          item_type: section,
          is_custom: false,
          service_title: selectedValue,
          sac_code: billType === 'gst' ? (selected?.sac_code || current.sac_code || (isProduct ? '' : '998314')) : '',
          description: selected?.description || ''
        };
      }
      return updated;
    });
  };

  const addSectionItem = (section) => {
    updateSectionItems(section, prev => [...prev, createBlankItem(section, billType === 'gst')]);
  };

  const removeSectionItem = (section, index) => {
    updateSectionItems(section, prev => prev.filter((_, i) => i !== index));
  };

  // Real-time calculation helpers (strictly derived from actual services & products, ₹0.00 when empty)
  const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;
  const allLineItems = [...serviceItems, ...productItems];

  const subtotal = round2(
    allLineItems.reduce((sum, item) => {
      const q = Math.max(0, parseFloat(item.qty) || 0);
      const r = Math.max(0, parseFloat(item.rate) || 0);
      return sum + round2(q * r);
    }, 0)
  );

  let discountAmount = 0;
  if (subtotal > 0) {
    if (discountType === 'percent') {
      discountAmount = round2((subtotal * Math.max(0, parseFloat(discountValue) || 0)) / 100);
      discountAmount = Math.min(subtotal, discountAmount);
    } else {
      discountAmount = round2(Math.min(subtotal, Math.max(0, parseFloat(discountValue) || 0)));
    }
  }

  const taxableAmount = round2(Math.max(0, subtotal - discountAmount));

  const parsedGstRate = parseFloat(gstRate);
  const effectiveGstRate = Number.isNaN(parsedGstRate) ? 18 : parsedGstRate;

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let totalTax = 0;

  if (billType === 'gst' && taxableAmount > 0 && effectiveGstRate > 0) {
    if (taxType === 'igst') {
      igst = round2((taxableAmount * effectiveGstRate) / 100);
      totalTax = igst;
    } else {
      const half = effectiveGstRate / 2;
      cgst = round2((taxableAmount * half) / 100);
      sgst = round2((taxableAmount * half) / 100);
      totalTax = round2(cgst + sgst);
    }
  }

  const grandTotal = round2(taxableAmount + totalTax);

  // Form submit
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!clientName.trim() || !clientPhone.trim()) {
      showToast?.('Please provide Customer Name and Contact Number.', 'error');
      return;
    }

    const missingCustom = allLineItems.some(
      it => it.is_custom && (!it.service_title || !String(it.service_title).trim()) && (parseFloat(it.rate) > 0 || (it.description && it.description.trim()))
    );
    if (missingCustom) {
      showToast?.('Please enter a name for the custom service or product.', 'error');
      return;
    }

    const normalizeValidItems = (list, itemType) =>
      list
        .filter(it => it.service_title && String(it.service_title).trim() !== '')
        .map(({ is_custom, ...it }) => {
          const qty = Math.max(1, parseFloat(it.qty) || 1);
          const rate = Math.max(0, parseFloat(it.rate) || 0);
          return {
            ...it,
            item_type: itemType,
            service_title: String(it.service_title).trim(),
            qty,
            rate,
            amount: round2(qty * rate)
          };
        });

    const validItems = [
      ...normalizeValidItems(serviceItems, 'service'),
      ...normalizeValidItems(productItems, 'product')
    ];

    if (validItems.length === 0 || subtotal <= 0) {
      showToast?.('Please add at least one service or product and enter a valid price.', 'error');
      return;
    }

    try {
      setSaving(true);

      const payload = {
        doc_type: docType,
        bill_type: billType,
        doc_number: docNumber,
        issue_date: issueDate,
        due_date: null,
        status,
        client_name: clientName,
        client_company: clientCompany,
        client_phone: clientPhone,
        client_email: clientEmail,
        client_address: clientAddress,
        client_city: clientCity,
        client_state: clientState,
        client_pincode: clientPincode,
        client_gstin: clientGstin,
        items: validItems,
        tax_type: billType === 'gst' ? taxType : 'none',
        gst_rate: billType === 'gst' ? effectiveGstRate : 0,
        discount_rate: discountType === 'percent' ? parseFloat(discountValue) || 0 : 0,
        discount_amount: discountAmount,
        bank_name: bankName,
        bank_account_no: bankAccount,
        bank_ifsc: bankIfsc,
        bank_branch: bankBranch,
        bank_account_holder: bankHolder,
        bank_upi_id: bankUpi,
        notes,
        terms
      };

      let result;
      if (editingInvoice?.id) {
        result = await invoiceService.updateDocument(editingInvoice.id, payload);
        showToast?.(`${docType === 'quotation' ? 'Quotation' : 'Invoice'} updated successfully.`, 'success');
      } else {
        result = await invoiceService.createDocument(payload);
        showToast?.(`${docType === 'quotation' ? 'Quotation' : 'Invoice'} created successfully.`, 'success');
      }

      if (onSaved) onSaved(result);
      onClose();
    } catch (err) {
      showToast?.(err.message || 'Failed to save billing document', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '960px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header" style={{ padding: '16px 24px' }}>
          <div>
            <h2 style={{ fontSize: '18px', margin: 0 }}>
              {editingInvoice ? `Edit ${docType === 'quotation' ? 'Quotation' : 'Invoice'}` : `Create New ${docType === 'quotation' ? 'Quotation' : 'Invoice'}`}
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Tailored for IT Software, App Development, UI/UX, SEO, and Technical Services
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
            {/* Top Selector: Document Type & Bill Type Bar */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '16px',
                padding: '16px',
                backgroundColor: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid var(--border-light)',
                marginBottom: '20px'
              }}
            >
              {/* Document Type Selector */}
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Document Type
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${docType === 'invoice' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleDocTypeChange('invoice')}
                  >
                    <FileText size={14} />
                    Invoice / Bill
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${docType === 'quotation' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleDocTypeChange('quotation')}
                  >
                    <FileText size={14} />
                    Quotation / Estimate
                  </button>
                </div>
              </div>

              {/* Bill Type Selector: GST vs Non-GST */}
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  Taxation Type
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${billType === 'gst' ? 'btn-primary' : 'btn-outline'}`}
                    style={{
                      flex: 1,
                      backgroundColor: billType === 'gst' ? '#1e40af' : '',
                      borderColor: billType === 'gst' ? '#1e40af' : ''
                    }}
                    onClick={() => setBillType('gst')}
                  >
                    <CheckCircle size={14} />
                    1. GST Bill
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${billType === 'non_gst' ? 'btn-primary' : 'btn-outline'}`}
                    style={{
                      flex: 1,
                      backgroundColor: billType === 'non_gst' ? '#047857' : '',
                      borderColor: billType === 'non_gst' ? '#047857' : ''
                    }}
                    onClick={() => setBillType('non_gst')}
                  >
                    <CheckCircle size={14} />
                    2. Non-GST Bill
                  </button>
                </div>
              </div>
            </div>

            {/* Document Metadata Row */}
            <div className="invoice-grid-3" style={{ marginBottom: '20px' }}>
              <div className="form-group">
                <label className="form-label">
                  {docType === 'quotation' ? 'Quote #' : 'Invoice #'} <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Issue Date <span className="req">*</span></label>
                <input
                  type="date"
                  className="form-control"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-control"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {docType === 'quotation' ? (
                    <>
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                      <option value="declined">Declined</option>
                    </>
                  ) : (
                    <>
                      <option value="draft">Draft</option>
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                      <option value="cancelled">Cancelled</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Customer Details Box */}
            <div
              style={{
                border: '1px solid var(--border-light)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '20px',
                backgroundColor: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <User size={16} style={{ color: 'var(--color-primary)' }} />
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Customer & Client Details</h3>
              </div>

              <div className="invoice-grid-2" style={{ marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Client / Contact Name <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Rajesh Mehta"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Customer Company Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Nexus FinTech Solutions Pvt Ltd"
                    value={clientCompany}
                    onChange={(e) => setClientCompany(e.target.value)}
                  />
                </div>
              </div>

              <div className="invoice-grid-2" style={{ marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Contact Number <span className="req">*</span></label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. +91 98765 43210"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="e.g. accounts@nexusfintech.io"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Billing Address</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Plot 12, Whitefield EPIP Industrial Zone"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                />
              </div>

              <div className="invoice-grid-4">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Bengaluru"
                    value={clientCity}
                    onChange={(e) => setClientCity(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Karnataka"
                    value={clientState}
                    onChange={(e) => setClientState(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">PIN Code</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="560066"
                    value={clientPincode}
                    onChange={(e) => setClientPincode(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Client GSTIN {billType === 'gst' ? '(Optional)' : '(N/A for Non-GST)'}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="29AABCN8291M1Z8"
                    value={clientGstin}
                    onChange={(e) => setClientGstin(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* IT Service Line Items & Product Line Items */}
            {[
              {
                section: 'service',
                title: 'IT Service Line Items',
                Icon: Building,
                itemsList: serviceItems,
                catalog: serviceCatalog,
                addLabel: 'Add Service',
                emptyMessage: (
                  <>
                    No services selected. Click <strong>+ Add Service</strong> above to select an IT service or enter a custom service.
                  </>
                ),
                nameLabel: 'Service Name',
                selectPlaceholder: '-- Select Service --',
                customOptionLabel: '+ Custom Service (Type Manually)',
                customPlaceholder: 'Type custom service name...',
                codeLabel: 'SAC Code',
                codePlaceholder: '998314',
                unitPlaceholder: 'Project / Month',
                defaultUnit: 'Project',
                qtyLabel: 'Qty / Sprints',
                priceLabel: 'Service Charge (₹)',
                descPlaceholder: 'Detailed scope/features (e.g. React frontend, Node.js API, 3 review rounds)',
                removeTitle: 'Remove service'
              },
              {
                section: 'product',
                title: 'Product Line Items',
                Icon: Package,
                itemsList: productItems,
                catalog: DEFAULT_PRODUCTS,
                addLabel: 'Add Product',
                emptyMessage: (
                  <>
                    No products added. Click <strong>+ Add Product</strong> above to select a predefined product or enter a custom product.
                  </>
                ),
                nameLabel: 'Product Name',
                selectPlaceholder: '-- Select Product --',
                customOptionLabel: '+ Custom Product (Type Manually)',
                customPlaceholder: 'Type custom product name...',
                codeLabel: 'HSN / SAC Code',
                codePlaceholder: 'e.g. 8471',
                unitPlaceholder: 'Unit / License',
                defaultUnit: 'Unit',
                qtyLabel: 'Qty',
                priceLabel: 'Product Price (₹)',
                descPlaceholder: 'Product specifications or details (optional)',
                removeTitle: 'Remove product'
              }
            ].map((cfg) => {
              const SectionIcon = cfg.Icon;
              return (
                <div
                  key={cfg.section}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: '8px',
                    padding: '16px',
                    marginBottom: '20px',
                    backgroundColor: '#ffffff'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <SectionIcon size={16} style={{ color: 'var(--color-primary)' }} />
                      <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>{cfg.title}</h3>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => addSectionItem(cfg.section)}
                    >
                      <Plus size={14} />
                      {cfg.addLabel}
                    </button>
                  </div>

                  {cfg.itemsList.length === 0 ? (
                    <div
                      style={{
                        padding: '20px',
                        borderRadius: '6px',
                        backgroundColor: '#f8fafc',
                        border: '1px dashed #cbd5e1',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: '13px'
                      }}
                    >
                      {cfg.emptyMessage}
                    </div>
                  ) : (
                    cfg.itemsList.map((item, idx) => {
                      const isCustom =
                        Boolean(item.is_custom) ||
                        Boolean(item.service_title && !cfg.catalog.some(s => s.title === item.service_title));
                      const selectValue = isCustom ? CUSTOM_ENTRY_VALUE : (item.service_title || '');

                      return (
                        <div
                          key={item.id || idx}
                          style={{
                            padding: '12px',
                            borderRadius: '6px',
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            marginBottom: '10px'
                          }}
                        >
                          <div className="invoice-item-grid" style={{ alignItems: 'start' }}>
                            {/* Predefined Dropdown + Manual Custom Entry */}
                            <div>
                              <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                {cfg.nameLabel}
                              </label>
                              <select
                                className="form-control form-control-sm"
                                value={selectValue}
                                onChange={(e) => handleCatalogSelect(cfg.section, idx, e.target.value, cfg.catalog)}
                                style={{ fontWeight: 600 }}
                              >
                                <option value="">{cfg.selectPlaceholder}</option>
                                {cfg.catalog.map((s, sIdx) => (
                                  <option key={sIdx} value={s.title}>{s.title}</option>
                                ))}
                                <option value={CUSTOM_ENTRY_VALUE}>{cfg.customOptionLabel}</option>
                              </select>

                              {isCustom && (
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder={cfg.customPlaceholder}
                                  value={item.service_title || ''}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'service_title', e.target.value)}
                                  style={{
                                    marginTop: '6px',
                                    fontWeight: 600,
                                    borderColor: !item.service_title?.trim() ? '#93c5fd' : undefined
                                  }}
                                />
                              )}
                            </div>

                            {billType === 'gst' ? (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  {cfg.codeLabel}
                                </label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.sac_code ?? ''}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'sac_code', e.target.value)}
                                  placeholder={cfg.codePlaceholder}
                                />
                              </div>
                            ) : (
                              <div>
                                <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                  Unit / Type
                                </label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.unit || cfg.defaultUnit}
                                  onChange={(e) => handleItemChange(cfg.section, idx, 'unit', e.target.value)}
                                  placeholder={cfg.unitPlaceholder}
                                />
                              </div>
                            )}

                            <div>
                              <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                {cfg.qtyLabel}
                              </label>
                              <input
                                type="number"
                                min="1"
                                step="1"
                                className="form-control form-control-sm"
                                value={item.qty}
                                onChange={(e) => handleItemChange(cfg.section, idx, 'qty', e.target.value)}
                              />
                            </div>

                            <div>
                              <label className="form-label" style={{ fontSize: '11px', marginBottom: '2px' }}>
                                {cfg.priceLabel}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="0.00"
                                className="form-control form-control-sm"
                                value={item.rate}
                                onChange={(e) => handleItemChange(cfg.section, idx, 'rate', e.target.value)}
                              />
                            </div>

                            <div style={{ textAlign: 'center', paddingTop: '18px' }}>
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={() => removeSectionItem(cfg.section, idx)}
                                title={cfg.removeTitle}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          {/* Description for the item */}
                          <div>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder={cfg.descPlaceholder}
                              value={item.description || ''}
                              onChange={(e) => handleItemChange(cfg.section, idx, 'description', e.target.value)}
                              style={{ fontSize: '12px' }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}

            {/* Calculations & Taxes Grid */}
            <div className="invoice-calc-grid" style={{ marginBottom: '20px' }}>
              {/* Left Column: Tax Structure (if GST) & Discounts */}
              <div
                style={{
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '16px',
                  backgroundColor: '#ffffff'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <Percent size={16} style={{ color: 'var(--color-primary)' }} />
                  <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Taxes & Discounts</h3>
                </div>

                {billType === 'gst' ? (
                  <div style={{ marginBottom: '16px', padding: '12px', backgroundColor: '#eff6ff', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af', marginBottom: '8px' }}>
                      GST Configuration (Standard IT Rate 18%)
                    </div>
                    <div className="invoice-grid-2">
                      <div>
                        <label className="form-label" style={{ fontSize: '11px' }}>GST Rate (%)</label>
                        <select
                          className="form-control form-control-sm"
                          value={gstRate}
                          onChange={(e) => setGstRate(parseFloat(e.target.value))}
                        >
                          <option value="18">18% (Standard IT Services)</option>
                          <option value="12">12%</option>
                          <option value="5">5%</option>
                          <option value="28">28%</option>
                          <option value="0">0%</option>
                        </select>
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '11px' }}>Tax Type</label>
                        <select
                          className="form-control form-control-sm"
                          value={taxType}
                          onChange={(e) => setTaxType(e.target.value)}
                        >
                          <option value="cgst_sgst">Intra-State (CGST + SGST: 9% + 9%)</option>
                          <option value="igst">Inter-State (IGST: 18%)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ marginBottom: '16px', padding: '12px', backgroundColor: '#ecfdf5', borderRadius: '6px', border: '1px solid #a7f3d0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#065f46' }}>
                      ✓ Non-GST Billing Mode
                    </div>
                    <div style={{ fontSize: '11px', color: '#047857', marginTop: '2px' }}>
                      No tax calculation will be applied. Subtotal directly equals the Grand Total.
                    </div>
                  </div>
                )}

                {/* Discount */}
                <div className="invoice-grid-2">
                  <div>
                    <label className="form-label" style={{ fontSize: '11px' }}>Discount Type</label>
                    <select
                      className="form-control form-control-sm"
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                    >
                      <option value="flat">Flat Amount (₹)</option>
                      <option value="percent">Percentage (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '11px' }}>Discount Value</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control form-control-sm"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Live Calculated Summary */}
              <div
                style={{
                  border: '1px solid var(--border-light)',
                  borderRadius: '8px',
                  padding: '16px',
                  backgroundColor: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 12px 0' }}>Financial Summary</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Subtotal:</span>
                    <span style={{ fontWeight: 700 }}>{formatCurrency(subtotal)}</span>
                  </div>

                  {discountAmount > 0 && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px', color: 'var(--color-danger)' }}>
                        <span>Discount {discountType === 'percent' ? `(${discountValue}%)` : ''}:</span>
                        <span style={{ fontWeight: 700 }}>-{formatCurrency(discountAmount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Taxable Value:</span>
                        <span style={{ fontWeight: 700 }}>{formatCurrency(taxableAmount)}</span>
                      </div>
                    </>
                  )}

                  {billType === 'gst' ? (
                    <>
                      {taxType === 'igst' ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                          <span>IGST ({effectiveGstRate}%):</span>
                          <span style={{ fontWeight: 600 }}>{formatCurrency(igst)}</span>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            <span>CGST ({effectiveGstRate / 2}%):</span>
                            <span style={{ fontWeight: 600 }}>{formatCurrency(cgst)}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px', color: 'var(--text-secondary)' }}>
                            <span>SGST ({effectiveGstRate / 2}%):</span>
                            <span style={{ fontWeight: 600 }}>{formatCurrency(sgst)}</span>
                          </div>
                        </>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '8px', borderTop: '1px solid var(--border-light)', paddingTop: '6px' }}>
                        <span style={{ fontWeight: 600, color: '#1e40af' }}>Total GST Tax:</span>
                        <span style={{ fontWeight: 700, color: '#1e40af' }}>{formatCurrency(totalTax)}</span>
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: '12px', color: '#047857', padding: '6px 0', borderTop: '1px solid var(--border-light)' }}>
                      Non-GST (Tax Exempt: ₹0.00)
                    </div>
                  )}
                </div>

                <div
                  style={{
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    padding: '12px 14px',
                    borderRadius: '6px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: '10px'
                  }}
                >
                  <span style={{ fontSize: '14px', fontWeight: 800 }}>Grand Total:</span>
                  <span style={{ fontSize: '17px', fontWeight: 800 }}>{formatCurrency(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Bank Details Verification Section */}
            <div
              style={{
                border: '1px solid var(--border-light)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '16px',
                backgroundColor: '#ffffff'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <CreditCard size={16} style={{ color: 'var(--color-primary)' }} />
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>Company Bank Account (Printed on Bill)</h3>
              </div>

              <div className="invoice-grid-3" style={{ marginBottom: '10px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Bank Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. HDFC Bank Ltd."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Account Number</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    placeholder="e.g. 50200084920194"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>IFSC Code</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankIfsc}
                    onChange={(e) => setBankIfsc(e.target.value)}
                    placeholder="e.g. HDFC0001234"
                  />
                </div>
              </div>

              <div className="invoice-grid-3">
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Branch Name</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="Branch"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>Account Holder</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankHolder}
                    onChange={(e) => setBankHolder(e.target.value)}
                    placeholder="Holder Name"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '11px' }}>UPI ID</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={bankUpi}
                    onChange={(e) => setBankUpi(e.target.value)}
                    placeholder="company@upi"
                  />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="form-group">
              <label className="form-label">Notes (Optional)</label>
              <textarea
                rows="2"
                className="form-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes or reference instructions for client"
              />
            </div>
          </div>

          <div className="modal-footer" style={{ padding: '14px 24px', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border-light)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? 'Saving...' : editingInvoice ? `Save Changes` : `Create ${docType === 'quotation' ? 'Quotation' : 'Invoice'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

