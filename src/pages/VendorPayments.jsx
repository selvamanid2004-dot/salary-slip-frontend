/**
 * @file VendorPayments.jsx
 * @description Enhanced Vendor & Transaction Management Module.
 * Displays complete vendor details, detailed transaction/payment/due date tracking,
 * installment payment history, search & date-range filtering, detail inspection modal,
 * quick installment recording, and detailed A4 PDF export.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Save, Download, Trash2, Edit, Loader2, FileText, Search, Eye,
  PlusCircle, Calendar, CreditCard, Building2, CheckCircle2, Clock,
  AlertTriangle, X, RotateCcw, ChevronDown, ChevronUp, Upload, Paperclip,
  ExternalLink
} from 'lucide-react';
import { vendorService } from '../services/vendorService';
import {
  formatCurrency,
  formatDetailedDate,
  formatDateTime,
  getTodayISODate,
  getDueDateStatusText
} from '../utils/formatters';
import { downloadVendorRecordPdf } from '../utils/vendorRecordPdf';

const UNIT_OPTIONS = ['Unit', 'Pcs', 'Box', 'Set', 'Pack', 'Kg', 'Service'];
const PAYMENT_MODES = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card'];
const STATUS_FILTERS = ['All', 'Pending', 'Partial', 'Paid', 'Overdue'];
const ALLOWED_BILL_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_BILL_EXT_REGEX = /\.(pdf|jpe?g|png)$/i;
const MAX_BILL_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}"`));
    reader.readAsDataURL(file);
  });
}

function base64ToBlobUrl(base64Data, mimeType) {
  const cleanB64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const binary = window.atob(cleanB64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'application/octet-stream' });
  return URL.createObjectURL(blob);
}

function getFileFormatBadge(mimeType, fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    return { label: 'PDF', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' };
  }
  if (mimeType === 'image/png' || lower.endsWith('.png')) {
    return { label: 'PNG', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
  }
  return { label: 'JPG', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' };
}

function createEmptyForm() {
  const today = getTodayISODate();
  return {
    vendor_name: '',
    vendor_company: '',
    mobile_number: '',
    email: '',
    gst_number: '',
    address: '',
    bill_reference: '',
    product_name: '',
    quantity: '1',
    unit: 'Unit',
    unit_price: '',
    product_price: '',
    gst_enabled: false,
    gst_percentage: '18',
    advance_paid_amount: '0',
    transaction_date: today,
    payment_date: '',
    due_date: '',
    payment_mode: 'Bank Transfer',
    payment_reference: '',
    notes: ''
  };
}

function getStatusBadgeStyle(rec) {
  if (rec.is_overdue) {
    return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', label: `Overdue (${rec.days_overdue}d)` };
  }
  if (rec.payment_status === 'Paid') {
    return { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', label: 'Paid' };
  }
  if (rec.payment_status === 'Partial') {
    return { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Partial' };
  }
  return { bg: '#fffbeb', color: '#b45309', border: '#fde68a', label: 'Pending' };
}

export default function VendorPayments({ showToast, refreshTrigger }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingExistingBills, setEditingExistingBills] = useState([]);
  const [showForm, setShowForm] = useState(true);
  const [formData, setFormData] = useState(createEmptyForm);

  // Search & Filter states
  const [filters, setFilters] = useState({
    search: '',
    status: 'All',
    payment_mode: 'All',
    from_date: '',
    to_date: ''
  });

  // Modals & Bills State
  const [detailRecord, setDetailRecord] = useState(null);
  const [payModalRecord, setPayModalRecord] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    date: getTodayISODate(),
    mode: 'Bank Transfer',
    reference: '',
    notes: ''
  });
  const [paying, setPaying] = useState(false);

  const [pendingFormBills, setPendingFormBills] = useState([]);
  const [modalUploadBills, setModalUploadBills] = useState([]);
  const [uploadingBills, setUploadingBills] = useState(false);
  const [previewBill, setPreviewBill] = useState(null);
  const [loadingBillId, setLoadingBillId] = useState(null);
  const modalBillsSectionRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewBill?.blobUrl) {
        URL.revokeObjectURL(previewBill.blobUrl);
      }
    };
  }, [previewBill]);

  useEffect(() => {
    loadRecords();
  }, [refreshTrigger]);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const list = await vendorService.getRecords();
      setRecords(list);
      // Keep open detail modal synced if the record updated
      setDetailRecord(prev => (prev ? list.find(item => item.id === prev.id) || null : null));
      if (editingId) {
        const refreshedEditRec = list.find(item => item.id === editingId);
        if (refreshedEditRec) {
          setEditingExistingBills(
            (refreshedEditRec.bills || []).map(b => ({ ...b, _dirty: false }))
          );
        }
      }
    } catch (err) {
      showToast(err.message || 'Failed to load vendor payment records', 'error');
    } finally {
      setLoading(false);
    }
  };

  const setField = (field, value) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'quantity' || field === 'unit_price') {
        const q = parseFloat(next.quantity);
        const up = parseFloat(next.unit_price);
        if (!Number.isNaN(q) && q > 0 && !Number.isNaN(up) && up >= 0) {
          next.product_price = String(Math.round(q * up * 100) / 100);
        }
      } else if (field === 'product_price') {
        const q = parseFloat(next.quantity) || 1;
        const total = parseFloat(value);
        if (!Number.isNaN(total) && total >= 0 && q > 0) {
          next.unit_price = String(Math.round((total / q) * 100) / 100);
        }
      }
      if (field === 'advance_paid_amount') {
        const paid = parseFloat(value) || 0;
        if (paid > 0 && !prev.payment_date) {
          next.payment_date = prev.transaction_date || getTodayISODate();
        }
      }
      return next;
    });
  };

  const productPriceVal = Math.max(0, parseFloat(formData.product_price) || 0);
  const gstEnabledVal = Boolean(formData.gst_enabled);
  const gstPercentageVal = gstEnabledVal ? Math.max(0, parseFloat(formData.gst_percentage) || 0) : 0;
  const gstAmountVal = gstEnabledVal
    ? Math.round(((productPriceVal * gstPercentageVal) / 100) * 100) / 100
    : 0;
  const finalTotalVal = Math.round((productPriceVal + gstAmountVal) * 100) / 100;
  const advancePaidVal = Math.max(0, parseFloat(formData.advance_paid_amount) || 0);
  const outstandingBalanceVal = Math.max(0, Math.round((finalTotalVal - advancePaidVal) * 100) / 100);
  const formStatusPreview =
    finalTotalVal > 0 && advancePaidVal >= finalTotalVal
      ? 'Paid'
      : advancePaidVal > 0
        ? 'Partial'
        : 'Pending';

  // Client-side instant filtering + summary totals
  const filteredRecords = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return records.filter((rec) => {
      if (q) {
        const haystack = [
          rec.vendor_name,
          rec.vendor_company,
          rec.mobile_number,
          rec.email,
          rec.gst_number,
          rec.bill_reference,
          rec.product_name,
          rec.payment_reference,
          rec.address,
          rec.notes
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (filters.status !== 'All') {
        if (filters.status === 'Overdue') {
          if (!rec.is_overdue) return false;
        } else if (rec.payment_status !== filters.status) {
          return false;
        }
      }
      if (filters.payment_mode !== 'All' && rec.payment_mode !== filters.payment_mode) {
        return false;
      }
      if (filters.from_date && (!rec.transaction_date || rec.transaction_date < filters.from_date)) {
        return false;
      }
      if (filters.to_date && (!rec.transaction_date || rec.transaction_date > filters.to_date)) {
        return false;
      }
      return true;
    });
  }, [records, filters]);

  const summary = useMemo(() => {
    return filteredRecords.reduce(
      (acc, rec) => {
        const finalTot = rec.final_total !== undefined && rec.final_total !== null
          ? Number(rec.final_total)
          : Number(rec.product_price) || 0;
        acc.totalValue += finalTot;
        acc.totalGst += Number(rec.gst_amount) || 0;
        acc.totalPaid += Number(rec.advance_paid_amount) || 0;
        acc.totalOutstanding += Number(rec.outstanding_balance) || 0;
        if (rec.payment_status === 'Paid') acc.paidCount += 1;
        else acc.unpaidCount += 1;
        if (rec.is_overdue) acc.overdueCount += 1;
        return acc;
      },
      { totalValue: 0, totalGst: 0, totalPaid: 0, totalOutstanding: 0, paidCount: 0, unpaidCount: 0, overdueCount: 0 }
    );
  }, [filteredRecords]);

  const prepareBillFiles = async (fileList, defaultDate, defaultRef) => {
    const picked = Array.from(fileList || []);
    if (picked.length === 0) return [];
    const prepared = [];
    for (const file of picked) {
      const mimeOk = ALLOWED_BILL_MIME_TYPES.has((file.type || '').toLowerCase());
      const extOk = ALLOWED_BILL_EXT_REGEX.test(file.name || '');
      if (!mimeOk && !extOk) {
        showToast(`"${file.name}" is not supported. Allowed formats: PDF, JPG, JPEG, PNG.`, 'error');
        continue;
      }
      if (file.size > MAX_BILL_FILE_SIZE) {
        showToast(`"${file.name}" exceeds 10 MB maximum file size.`, 'error');
        continue;
      }
      const dataUrl = await readFileAsDataUrl(file);
      const baseRef = String(defaultRef || '').trim() || file.name.replace(/\.[^.]+$/, '');
      prepared.push({
        localId: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file_name: file.name,
        mime_type: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
        file_size: file.size,
        bill_date: defaultDate || getTodayISODate(),
        bill_reference: baseRef,
        notes: '',
        file_data: dataUrl
      });
    }
    return prepared;
  };

  const handleFormBillFilesChange = async (e) => {
    const items = await prepareBillFiles(
      e.target.files,
      formData.transaction_date || getTodayISODate(),
      formData.bill_reference
    );
    if (items.length > 0) {
      setPendingFormBills(prev => [...prev, ...items]);
    }
    e.target.value = '';
  };

  const handleModalBillFilesChange = async (e) => {
    const items = await prepareBillFiles(
      e.target.files,
      detailRecord?.transaction_date || getTodayISODate(),
      detailRecord?.bill_reference || ''
    );
    if (items.length > 0) {
      setModalUploadBills(prev => [...prev, ...items]);
    }
    e.target.value = '';
  };

  const handleUploadModalBills = async () => {
    if (!detailRecord || modalUploadBills.length === 0) return;
    for (const b of modalUploadBills) {
      if (!b.bill_date) {
        showToast(`Please select a Bill Date for "${b.file_name}"`, 'error');
        return;
      }
      if (!String(b.bill_reference || '').trim()) {
        showToast(`Please enter a Bill Reference Number for "${b.file_name}"`, 'error');
        return;
      }
    }
    try {
      setUploadingBills(true);
      await vendorService.uploadBills(detailRecord.id, modalUploadBills);
      showToast(`Uploaded ${modalUploadBills.length} bill${modalUploadBills.length === 1 ? '' : 's'} to #VPR-${detailRecord.id}.`, 'success');
      setModalUploadBills([]);
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to upload vendor bills', 'error');
    } finally {
      setUploadingBills(false);
    }
  };

  const handleViewBill = async (recordId, bill) => {
    try {
      setLoadingBillId(bill.id);
      const fullBill = await vendorService.getBillFile(recordId, bill.id);
      const blobUrl = base64ToBlobUrl(fullBill.file_data, fullBill.mime_type);
      setPreviewBill(prev => {
        if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
        return { ...fullBill, blobUrl };
      });
    } catch (err) {
      showToast(err.message || 'Failed to load bill preview', 'error');
    } finally {
      setLoadingBillId(null);
    }
  };

  const handleClosePreview = () => {
    setPreviewBill(prev => {
      if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
  };

  const handleDownloadBill = async (recordId, bill) => {
    try {
      setLoadingBillId(bill.id);
      const fullBill = await vendorService.getBillFile(recordId, bill.id);
      const blobUrl = base64ToBlobUrl(fullBill.file_data, fullBill.mime_type);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fullBill.file_name || 'vendor_bill';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      showToast(err.message || 'Failed to download bill', 'error');
    } finally {
      setLoadingBillId(null);
    }
  };

  const handleDeleteBill = async (recordId, bill) => {
    if (!window.confirm(`Permanently delete uploaded bill "${bill.file_name}" (Ref: ${bill.bill_reference})?`)) {
      return;
    }
    try {
      setLoadingBillId(bill.id);
      await vendorService.deleteBill(recordId, bill.id);
      if (previewBill?.id === bill.id) {
        handleClosePreview();
      }
      showToast('Uploaded bill deleted permanently.', 'success');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to delete uploaded bill', 'error');
    } finally {
      setLoadingBillId(null);
    }
  };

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
      showToast('Please enter Complete Vendor Address', 'error');
      return;
    }
    if (!formData.product_name.trim()) {
      showToast('Please enter Product / Service Name', 'error');
      return;
    }
    if (formData.product_price === '' || Number(formData.product_price) < 0) {
      showToast('Please enter a valid Total Product Price', 'error');
      return;
    }
    if (formData.gst_enabled && (formData.gst_percentage === '' || Number(formData.gst_percentage) < 0)) {
      showToast('Please enter a valid GST Percentage (0 or greater)', 'error');
      return;
    }
    if (formData.advance_paid_amount !== '' && Number(formData.advance_paid_amount) < 0) {
      showToast('Paid Amount cannot be negative', 'error');
      return;
    }
    for (const b of editingExistingBills) {
      if (!b.bill_date) {
        showToast(`Please select a Bill Date for existing file "${b.file_name}"`, 'error');
        return;
      }
      if (!String(b.bill_reference || '').trim()) {
        showToast(`Please enter a Bill Reference Number for existing file "${b.file_name}"`, 'error');
        return;
      }
    }
    for (const b of pendingFormBills) {
      if (!b.bill_date) {
        showToast(`Please select a Bill Date for attached file "${b.file_name}"`, 'error');
        return;
      }
      if (!String(b.bill_reference || '').trim()) {
        showToast(`Please enter a Bill Reference Number for attached file "${b.file_name}"`, 'error');
        return;
      }
    }

    try {
      setSaving(true);
      const qty = Math.max(0.01, parseFloat(formData.quantity) || 1);
      const payload = {
        vendor_name: formData.vendor_name.trim(),
        vendor_company: formData.vendor_company.trim(),
        mobile_number: formData.mobile_number.trim(),
        email: formData.email.trim(),
        gst_number: formData.gst_number.trim().toUpperCase(),
        address: formData.address.trim(),
        bill_reference: formData.bill_reference.trim(),
        product_name: formData.product_name.trim(),
        quantity: qty,
        unit: formData.unit || 'Unit',
        unit_price: parseFloat(formData.unit_price) || Math.round((productPriceVal / qty) * 100) / 100,
        product_price: productPriceVal,
        gst_enabled: gstEnabledVal,
        gst_percentage: gstPercentageVal,
        gst_amount: gstAmountVal,
        final_total: finalTotalVal,
        advance_paid_amount: advancePaidVal,
        transaction_date: formData.transaction_date || getTodayISODate(),
        payment_date: advancePaidVal > 0 ? (formData.payment_date || formData.transaction_date || getTodayISODate()) : '',
        due_date: formData.due_date || '',
        payment_mode: formData.payment_mode || 'Bank Transfer',
        payment_reference: formData.payment_reference.trim(),
        notes: formData.notes.trim()
      };

      let savedRecord;
      if (editingId) {
        savedRecord = await vendorService.updateRecord(editingId, payload);
        // Save any bill date / bill reference edits on already-uploaded bills
        const dirtyExisting = editingExistingBills.filter(b => b._dirty);
        for (const bill of dirtyExisting) {
          await vendorService.updateBill(editingId, bill.id, {
            bill_date: bill.bill_date,
            bill_reference: String(bill.bill_reference).trim(),
            notes: bill.notes || ''
          });
        }
      } else {
        savedRecord = await vendorService.createRecord(payload);
      }

      if (pendingFormBills.length > 0 && savedRecord?.id) {
        await vendorService.uploadBills(savedRecord.id, pendingFormBills);
      }

      showToast(
        editingId
          ? `Vendor payment record updated${pendingFormBills.length ? ` with ${pendingFormBills.length} new bill(s)` : ''}.`
          : `Vendor payment record saved${pendingFormBills.length ? ` with ${pendingFormBills.length} bill(s)` : ''}.`,
        'success'
      );

      setEditingId(null);
      setEditingExistingBills([]);
      setPendingFormBills([]);
      setFormData(createEmptyForm());
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to save vendor payment record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (rec) => {
    setEditingId(rec.id);
    setEditingExistingBills(
      Array.isArray(rec.bills) ? rec.bills.map(b => ({ ...b, _dirty: false })) : []
    );
    setPendingFormBills([]);
    setShowForm(true);
    setFormData({
      vendor_name: rec.vendor_name || '',
      vendor_company: rec.vendor_company || '',
      mobile_number: rec.mobile_number || '',
      email: rec.email || '',
      gst_number: rec.gst_number || '',
      address: rec.address || '',
      bill_reference: rec.bill_reference || '',
      product_name: rec.product_name || '',
      quantity: String(rec.quantity ?? 1),
      unit: rec.unit || 'Unit',
      unit_price: String(rec.unit_price ?? ''),
      product_price: String(rec.product_price ?? ''),
      gst_enabled: Boolean(rec.gst_enabled),
      gst_percentage: rec.gst_enabled ? String(rec.gst_percentage ?? 18) : '18',
      advance_paid_amount: String(rec.advance_paid_amount ?? 0),
      transaction_date: rec.transaction_date || getTodayISODate(),
      payment_date: rec.payment_date || '',
      due_date: rec.due_date || '',
      payment_mode: rec.payment_mode || 'Bank Transfer',
      payment_reference: rec.payment_reference || '',
      notes: rec.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingExistingBills([]);
    setPendingFormBills([]);
    setFormData(createEmptyForm());
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Delete payment record #VPR-${rec.id} for "${rec.vendor_name}" (${rec.product_name})?`)) {
      return;
    }
    try {
      await vendorService.deleteRecord(rec.id);
      if (editingId === rec.id) handleCancelEdit();
      if (detailRecord?.id === rec.id) setDetailRecord(null);
      showToast('Vendor record deleted.', 'success');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to delete record', 'error');
    }
  };

  const handleOpenPayModal = (rec) => {
    setPayModalRecord(rec);
    setPayForm({
      amount: rec.outstanding_balance > 0 ? String(rec.outstanding_balance) : '',
      date: getTodayISODate(),
      mode: rec.payment_mode || 'Bank Transfer',
      reference: '',
      notes: ''
    });
  };

  const handleSubmitInstallment = async (e) => {
    e.preventDefault();
    if (!payModalRecord) return;
    const amt = parseFloat(payForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Please enter a valid payment amount greater than 0', 'error');
      return;
    }
    if (!payForm.date) {
      showToast('Please select a payment date', 'error');
      return;
    }
    try {
      setPaying(true);
      await vendorService.addPayment(payModalRecord.id, {
        amount: amt,
        date: payForm.date,
        mode: payForm.mode,
        reference: payForm.reference.trim(),
        notes: payForm.notes.trim() || 'Installment Payment'
      });
      showToast(`Recorded ${formatCurrency(amt)} payment for ${payModalRecord.vendor_name}.`, 'success');
      setPayModalRecord(null);
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Failed to record payment', 'error');
    } finally {
      setPaying(false);
    }
  };

  const handleDownloadPdf = (rec) => {
    try {
      downloadVendorRecordPdf(rec);
    } catch (err) {
      showToast('Failed to generate PDF', 'error');
    }
  };

  const clearFilters = () => {
    setFilters({ search: '', status: 'All', payment_mode: 'All', from_date: '', to_date: '' });
  };

  const hasActiveFilters =
    filters.search || filters.status !== 'All' || filters.payment_mode !== 'All' || filters.from_date || filters.to_date;

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="page-title">Vendor & Payment Management</h1>
          <p className="page-subtitle">
            Track complete vendor profiles, transaction & due date timelines, installment history, and download detailed PDF records
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setShowForm(prev => !prev)}
        >
          {showForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {showForm ? 'Collapse Entry Form' : (editingId ? 'Show Edit Form' : 'New Vendor Transaction')}
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '22px' }}>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FileText size={14} /> Matching Transactions
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px' }}>
            {filteredRecords.length}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            {summary.paidCount} Settled · {summary.unpaidCount} Open
            {summary.overdueCount > 0 && (
              <span style={{ color: '#dc2626', fontWeight: 700 }}> · {summary.overdueCount} Overdue</span>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Building2 size={14} /> Total Purchase Value
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px' }}>
            {formatCurrency(summary.totalValue)}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            {summary.totalGst > 0
              ? `Includes ${formatCurrency(summary.totalGst)} total GST`
              : 'Gross vendor bill total'}
          </div>
        </div>

        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={14} color="#059669" /> Total Amount Paid
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
            {formatCurrency(summary.totalPaid)}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            Advances & installments paid
          </div>
        </div>

        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={14} color={summary.totalOutstanding > 0 ? '#dc2626' : '#059669'} /> Outstanding Balance
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: summary.totalOutstanding > 0 ? '#dc2626' : '#059669', marginTop: '4px' }}>
            {formatCurrency(summary.totalOutstanding)}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            {summary.totalOutstanding > 0 ? 'Remaining payable amount' : 'All dues settled'}
          </div>
        </div>
      </div>

      {/* Organized Vendor & Transaction Entry Form */}
      {showForm && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              {editingId ? `Edit Vendor Transaction (#VPR-${editingId})` : 'New Vendor Transaction & Payment Record'}
            </h3>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '999px',
                backgroundColor: formStatusPreview === 'Paid' ? '#ecfdf5' : formStatusPreview === 'Partial' ? '#eff6ff' : '#fffbeb',
                color: formStatusPreview === 'Paid' ? '#047857' : formStatusPreview === 'Partial' ? '#1d4ed8' : '#b45309'
              }}
            >
              Status: {formStatusPreview}
            </span>
          </div>

          <form onSubmit={handleSave}>
            <div className="card-body">
              {/* Section 1: Vendor Profile */}
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                1. Vendor Details
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Vendor / Contact Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., Ramesh Kumar"
                    value={formData.vendor_name}
                    onChange={(e) => setField('vendor_name', e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Company / Firm Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., Sri Balaji Traders"
                    value={formData.vendor_company}
                    onChange={(e) => setField('vendor_company', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Mobile Number *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., +91 98765 43210"
                    value={formData.mobile_number}
                    onChange={(e) => setField('mobile_number', e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="vendor@example.com"
                    value={formData.email}
                    onChange={(e) => setField('email', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Vendor GSTIN</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., 33ABCDE1234F1Z5"
                    value={formData.gst_number}
                    onChange={(e) => setField('gst_number', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Vendor Bill / Invoice Ref #</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., INV-2026-089"
                    value={formData.bill_reference}
                    onChange={(e) => setField('bill_reference', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label className="form-label">Complete Vendor Address *</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Enter complete vendor street, city, state, and PIN code"
                  value={formData.address}
                  onChange={(e) => setField('address', e.target.value)}
                  required
                />
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '18px 0' }} />

              {/* Section 2: Product & Pricing */}
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                2. Product / Service & Pricing
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 0.7fr 0.8fr 1fr 1.1fr', gap: '14px', marginBottom: '18px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Product / Service Description *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Enter product or service supplied"
                    value={formData.product_name}
                    onChange={(e) => setField('product_name', e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Quantity</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="form-control"
                    value={formData.quantity}
                    onChange={(e) => setField('quantity', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Unit</label>
                  <select
                    className="form-control"
                    value={formData.unit}
                    onChange={(e) => setField('unit', e.target.value)}
                  >
                    {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Unit Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    placeholder="0.00"
                    value={formData.unit_price}
                    onChange={(e) => setField('unit_price', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Product Price (Base ₹) *</label>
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
              </div>

              {/* Separate GST Option Box */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  border: `1px solid ${gstEnabledVal ? '#bfdbfe' : 'var(--border-color)'}`,
                  backgroundColor: gstEnabledVal ? '#f0f7ff' : '#f8fafc',
                  marginBottom: '6px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '13.5px',
                        color: 'var(--text-main)'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={gstEnabledVal}
                        onChange={(e) => setField('gst_enabled', e.target.checked)}
                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                      />
                      Apply GST on Vendor Product Price
                    </label>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: gstEnabledVal ? '#dbeafe' : '#e2e8f0',
                        color: gstEnabledVal ? '#1e40af' : '#475569'
                      }}
                    >
                      {gstEnabledVal ? 'GST Enabled' : 'GST Disabled'}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {gstEnabledVal
                      ? 'GST Amount is added automatically to Product Price'
                      : 'Enable to calculate GST on Product Price'}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '12px' }}>Product Price (Base)</label>
                    <div className="form-control" style={{ backgroundColor: '#ffffff', fontWeight: 700 }}>
                      {formatCurrency(productPriceVal)}
                    </div>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '12px' }}>GST Percentage (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      className="form-control"
                      placeholder="e.g., 18"
                      value={gstEnabledVal ? formData.gst_percentage : '0'}
                      onChange={(e) => setField('gst_percentage', e.target.value)}
                      disabled={!gstEnabledVal}
                    />
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '12px' }}>Calculated GST Amount (₹)</label>
                    <div
                      className="form-control"
                      style={{
                        backgroundColor: '#ffffff',
                        fontWeight: 700,
                        color: gstEnabledVal ? '#1d4ed8' : 'var(--text-secondary)'
                      }}
                    >
                      {formatCurrency(gstAmountVal)}
                    </div>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '12px' }}>Final Total (Incl. GST)</label>
                    <div
                      className="form-control"
                      style={{
                        backgroundColor: '#1e3a8a',
                        color: '#ffffff',
                        fontWeight: 800,
                        borderColor: '#1e3a8a'
                      }}
                    >
                      {formatCurrency(finalTotalVal)}
                    </div>
                  </div>
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '18px 0' }} />

              {/* Section 3: Detailed Dates & Payment Information */}
              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                3. Detailed Dates & Payment Information
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Transaction / Order Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={formData.transaction_date}
                    onChange={(e) => setField('transaction_date', e.target.value)}
                    required
                  />
                  <div style={{ fontSize: '11.5px', color: 'var(--color-primary)', fontWeight: 600, marginTop: '4px' }}>
                    {formatDetailedDate(formData.transaction_date)}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Advance / Payment Date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={formData.payment_date}
                    onChange={(e) => setField('payment_date', e.target.value)}
                  />
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {formData.payment_date ? formatDetailedDate(formData.payment_date) : 'No payment date selected'}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Due Date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={formData.due_date}
                    onChange={(e) => setField('due_date', e.target.value)}
                  />
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {formData.due_date ? formatDetailedDate(formData.due_date) : 'Optional credit due date'}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Mode</label>
                  <select
                    className="form-control"
                    value={formData.payment_mode}
                    onChange={(e) => setField('payment_mode', e.target.value)}
                  >
                    {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Ref / UTR / Cheque #</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="UTR, Transaction ID, Cheque #"
                    value={formData.payment_reference}
                    onChange={(e) => setField('payment_reference', e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '14px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      Advance / Paid Amount (₹)
                    </label>
                    {outstandingBalanceVal > 0 && (
                      <button
                        type="button"
                        onClick={() => setField('advance_paid_amount', String(finalTotalVal))}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: '#047857',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          textDecoration: 'underline'
                        }}
                      >
                        Mark Full ({formatCurrency(finalTotalVal)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    placeholder="0.00"
                    value={formData.advance_paid_amount}
                    onChange={(e) => setField('advance_paid_amount', e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Outstanding Balance (₹)</label>
                  <div
                    className="form-control"
                    style={{
                      backgroundColor: outstandingBalanceVal > 0 ? '#fef2f2' : '#ecfdf5',
                      color: outstandingBalanceVal > 0 ? '#dc2626' : '#059669',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <span>{formatCurrency(outstandingBalanceVal)}</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 700 }}>{formStatusPreview}</span>
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Notes / Payment Terms</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Delivery schedule, credit terms, remarks..."
                    value={formData.notes}
                    onChange={(e) => setField('notes', e.target.value)}
                  />
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '18px 0' }} />

              {/* Section 4: Upload Vendor Bills & Invoices */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Paperclip size={14} /> 4. Upload Vendor Bills & Invoices (PDF, JPG, JPEG, PNG)
                </div>
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                  <Upload size={14} /> Select Bill File(s)
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    style={{ display: 'none' }}
                    onChange={handleFormBillFilesChange}
                  />
                </label>
              </div>

              {editingId && editingExistingBills.length > 0 && (
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', marginBottom: '8px' }}>
                    Existing Uploaded Bills ({editingExistingBills.length} preserved automatically)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {editingExistingBills.map((bill, idx) => {
                      const fmt = getFileFormatBadge(bill.mime_type, bill.file_name);
                      const isBusy = loadingBillId === bill.id;
                      return (
                        <div
                          key={bill.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '8px',
                            border: `1px solid ${bill._dirty ? '#93c5fd' : 'var(--border-color)'}`,
                            backgroundColor: bill._dirty ? '#eff6ff' : '#ffffff',
                            display: 'grid',
                            gridTemplateColumns: '1.5fr 0.95fr 1.1fr 1.1fr auto',
                            gap: '8px',
                            alignItems: 'center'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '12.5px' }}>
                              <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', backgroundColor: fmt.bg, color: fmt.color, border: `1px solid ${fmt.border}` }}>
                                {fmt.label}
                              </span>
                              <span style={{ wordBreak: 'break-all' }}>{bill.file_name}</span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              {formatFileSize(bill.file_size)} · Uploaded {formatDateTime(bill.created_at)}
                            </div>
                          </div>

                          <input
                            type="date"
                            className="form-control"
                            value={bill.bill_date || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingExistingBills(prev => prev.map((b, i) => (i === idx ? { ...b, bill_date: val, _dirty: true } : b)));
                            }}
                            title="Edit Bill Date"
                          />

                          <input
                            type="text"
                            className="form-control"
                            placeholder="Bill Ref # *"
                            value={bill.bill_reference || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingExistingBills(prev => prev.map((b, i) => (i === idx ? { ...b, bill_reference: val, _dirty: true } : b)));
                            }}
                            title="Edit Bill Reference Number"
                          />

                          <input
                            type="text"
                            className="form-control"
                            placeholder="Document note"
                            value={bill.notes || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingExistingBills(prev => prev.map((b, i) => (i === idx ? { ...b, notes: val, _dirty: true } : b)));
                            }}
                            title="Edit Document Note"
                          />

                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleViewBill(editingId, bill)}
                              disabled={isBusy}
                              title="View Document"
                            >
                              {isBusy ? <Loader2 size={14} className="spin" /> : <Eye size={14} />}
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleDownloadBill(editingId, bill)}
                              disabled={isBusy}
                              title="Download Document"
                            >
                              <Download size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--color-danger)' }}
                              onClick={() => handleDeleteBill(editingId, bill)}
                              disabled={isBusy}
                              title="Delete Bill"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {pendingFormBills.length === 0 ? (
                <div style={{ padding: '12px 14px', borderRadius: '8px', border: '1px dashed var(--border-color)', backgroundColor: '#f8fafc', fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Optional: Attach one or multiple vendor bill/invoice documents (PDF, JPG, JPEG, or PNG, max 10 MB each). You can also upload bills after saving.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                  {pendingFormBills.map((bill, idx) => {
                    const fmt = getFileFormatBadge(bill.mime_type, bill.file_name);
                    return (
                      <div
                        key={bill.localId}
                        style={{
                          padding: '12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: '#f8fafc',
                          display: 'grid',
                          gridTemplateColumns: '1.6fr 1fr 1.2fr 1.2fr auto',
                          gap: '10px',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '13px' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', backgroundColor: fmt.bg, color: fmt.color, border: `1px solid ${fmt.border}` }}>
                              {fmt.label}
                            </span>
                            <span style={{ wordBreak: 'break-all' }}>{bill.file_name}</span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Size: {formatFileSize(bill.file_size)} · Ready to save permanently
                          </div>
                        </div>

                        <div>
                          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>
                            Bill Date *
                          </label>
                          <input
                            type="date"
                            className="form-control"
                            value={bill.bill_date}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPendingFormBills(prev => prev.map((b, i) => (i === idx ? { ...b, bill_date: val } : b)));
                            }}
                            required
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>
                            Bill Ref Number *
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g., INV-2026-089"
                            value={bill.bill_reference}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPendingFormBills(prev => prev.map((b, i) => (i === idx ? { ...b, bill_reference: val } : b)));
                            }}
                            required
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>
                            Document Note
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Optional note"
                            value={bill.notes}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPendingFormBills(prev => prev.map((b, i) => (i === idx ? { ...b, notes: val } : b)));
                            }}
                          />
                        </div>

                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setPendingFormBills(prev => prev.filter((_, i) => i !== idx))}
                          title="Remove from upload queue"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="form-actions-row" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
                {editingId && (
                  <button type="button" className="btn btn-outline" onClick={handleCancelEdit} disabled={saving}>
                    Cancel Edit
                  </button>
                )}
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                  {saving ? 'Saving...' : (editingId ? 'Update Vendor Record' : 'Save Vendor Record')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Vendor Records Management Card */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            Vendor Records & Payment Ledger ({filteredRecords.length}{filteredRecords.length !== records.length ? ` of ${records.length}` : ''})
          </h3>
          {hasActiveFilters && (
            <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
              <RotateCcw size={13} /> Clear Filters
            </button>
          )}
        </div>

        {/* Search, Status, Mode, and Date Range Filter Bar */}
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', backgroundColor: '#f8fafc', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr', gap: '10px', alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Search Vendor / Product / Ref
            </label>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '32px' }}
                placeholder="Name, company, mobile, GST, UTR..."
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Payment Status
            </label>
            <select
              className="form-control"
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
            >
              {STATUS_FILTERS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Payment Mode
            </label>
            <select
              className="form-control"
              value={filters.payment_mode}
              onChange={(e) => setFilters(prev => ({ ...prev, payment_mode: e.target.value }))}
            >
              <option value="All">All Modes</option>
              {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Txn From Date
            </label>
            <input
              type="date"
              className="form-control"
              value={filters.from_date}
              onChange={(e) => setFilters(prev => ({ ...prev, from_date: e.target.value }))}
            />
          </div>

          <div>
            <label style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Txn To Date
            </label>
            <input
              type="date"
              className="form-control"
              value={filters.to_date}
              onChange={(e) => setFilters(prev => ({ ...prev, to_date: e.target.value }))}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vendor Details</th>
                <th>Product & Qty</th>
                <th>Detailed Date Timeline</th>
                <th>Payment Info & Status</th>
                <th>Uploaded Bills</th>
                <th style={{ textAlign: 'right' }}>Total (Incl. GST)</th>
                <th style={{ textAlign: 'right' }}>Paid</th>
                <th style={{ textAlign: 'right' }}>Balance</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-secondary)' }}>
                    Loading vendor payment records...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
                    <FileText size={36} style={{ opacity: 0.35, margin: '0 auto 10px' }} />
                    <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-main)' }}>
                      {records.length === 0 ? 'No vendor payment records yet' : 'No records match your filters'}
                    </div>
                    <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                      {records.length === 0
                        ? 'Fill the form above and click Save Vendor Record to create a detailed record.'
                        : 'Try adjusting your search query, status filter, or date range.'}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const statusBadge = getStatusBadgeStyle(rec);
                  const installmentCount = Array.isArray(rec.payment_history) ? rec.payment_history.length : 0;
                  const dueText = getDueDateStatusText(rec);

                  return (
                    <tr key={rec.id}>
                      <td style={{ minWidth: '185px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                          {rec.vendor_name}
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500, marginLeft: '6px' }}>
                            #VPR-{rec.id}
                          </span>
                        </div>
                        {rec.vendor_company && (
                          <div style={{ fontSize: '12px', color: 'var(--color-primary)', fontWeight: 600 }}>
                            {rec.vendor_company}
                          </div>
                        )}
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {rec.mobile_number}{rec.email ? ` · ${rec.email}` : ''}
                        </div>
                        {(rec.gst_number || rec.bill_reference) && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {rec.gst_number ? `GST: ${rec.gst_number}` : ''}
                            {rec.gst_number && rec.bill_reference ? ' · ' : ''}
                            {rec.bill_reference ? `Bill: ${rec.bill_reference}` : ''}
                          </div>
                        )}
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', maxWidth: '210px', whiteSpace: 'normal' }}>
                          {rec.address}
                        </div>
                      </td>

                      <td style={{ minWidth: '150px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{rec.product_name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Qty: <strong>{rec.quantity} {rec.unit}</strong> @ {formatCurrency(rec.unit_price)}
                        </div>
                      </td>

                      <td style={{ minWidth: '195px', fontSize: '12px', lineHeight: 1.55 }}>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Txn: </span>
                          <strong style={{ color: 'var(--text-main)' }}>
                            {formatDetailedDate(rec.transaction_date)}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>Paid: </span>
                          <span style={{ fontWeight: 600, color: rec.payment_date ? '#047857' : 'var(--text-secondary)' }}>
                            {rec.payment_date ? formatDetailedDate(rec.payment_date) : 'No payment yet'}
                          </span>
                        </div>
                        {rec.due_date && (
                          <div>
                            <span style={{ color: 'var(--text-secondary)' }}>Due: </span>
                            <span style={{ fontWeight: 600, color: rec.is_overdue ? '#b91c1c' : 'var(--text-main)' }}>
                              {formatDetailedDate(rec.due_date)}
                            </span>
                            {dueText && (
                              <span style={{ fontSize: '11px', marginLeft: '5px', color: rec.is_overdue ? '#b91c1c' : 'var(--text-secondary)' }}>
                                ({dueText})
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td style={{ minWidth: '150px' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 9px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            borderRadius: '999px',
                            backgroundColor: statusBadge.bg,
                            color: statusBadge.color,
                            border: `1px solid ${statusBadge.border}`
                          }}
                        >
                          {statusBadge.label}
                        </span>
                        <div style={{ fontSize: '12px', color: 'var(--text-main)', marginTop: '4px', fontWeight: 500 }}>
                          {rec.payment_mode}
                          {installmentCount > 0 && (
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '5px' }}>
                              ({installmentCount} {installmentCount === 1 ? 'entry' : 'entries'})
                            </span>
                          )}
                        </div>
                        {rec.payment_reference && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            Ref: {rec.payment_reference}
                          </div>
                        )}
                      </td>

                      <td style={{ minWidth: '145px' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{
                            padding: '4px 10px',
                            fontSize: '12px',
                            borderColor: (rec.bills?.length || 0) > 0 ? '#bfdbfe' : 'var(--border-color)',
                            backgroundColor: (rec.bills?.length || 0) > 0 ? '#eff6ff' : '#ffffff',
                            color: (rec.bills?.length || 0) > 0 ? '#1d4ed8' : 'var(--text-secondary)'
                          }}
                          onClick={() => {
                            setDetailRecord(rec);
                            setModalUploadBills([]);
                            setTimeout(() => modalBillsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
                          }}
                          title="Manage, view, or upload bills for this vendor record"
                        >
                          <Paperclip size={13} />
                          {(rec.bills?.length || 0) > 0
                            ? `${rec.bills.length} Bill${rec.bills.length === 1 ? '' : 's'}`
                            : 'Upload Bill'}
                        </button>
                        {(rec.bills?.length || 0) > 0 && (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.35 }}>
                            Latest: <strong>{rec.bills[0].bill_reference}</strong>
                            <div>{formatDetailedDate(rec.bills[0].bill_date)}</div>
                          </div>
                        )}
                      </td>

                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                          {formatCurrency(rec.final_total ?? rec.product_price)}
                        </div>
                        {rec.gst_enabled ? (
                          <div style={{ fontSize: '11px', color: '#1d4ed8', marginTop: '2px' }}>
                            Base: {formatCurrency(rec.product_price)} + {rec.gst_percentage}% GST ({formatCurrency(rec.gst_amount)})
                          </div>
                        ) : (
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            No GST
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669', whiteSpace: 'nowrap' }}>
                        {formatCurrency(rec.advance_paid_amount)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: rec.outstanding_balance > 0 ? '#dc2626' : '#059669', whiteSpace: 'nowrap' }}>
                        {formatCurrency(rec.outstanding_balance)}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '5px', alignItems: 'center', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setDetailRecord(rec)}
                            title="View Full Transaction & Date Details"
                          >
                            <Eye size={15} />
                          </button>
                          {rec.outstanding_balance > 0 && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: '#047857', borderColor: '#a7f3d0', backgroundColor: '#ecfdf5', padding: '4px 8px' }}
                              onClick={() => handleOpenPayModal(rec)}
                              title="Record Installment Payment"
                            >
                              <PlusCircle size={13} /> Pay
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleDownloadPdf(rec)}
                            title="Download Detailed PDF"
                          >
                            <Download size={14} /> PDF
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleEdit(rec)}
                            title="Edit Record"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => handleDelete(rec)}
                            title="Delete Record"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Detail Inspection Modal */}
      {detailRecord && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
          onClick={() => setDetailRecord(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto', margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Vendor Transaction Details — #VPR-{detailRecord.id}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Created {formatDateTime(detailRecord.created_at)} · Last Updated {formatDateTime(detailRecord.updated_at || detailRecord.created_at)}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setDetailRecord(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Vendor + Date Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    Vendor Information
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '15px' }}>{detailRecord.vendor_name}</div>
                  {detailRecord.vendor_company && <div style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '13px' }}>{detailRecord.vendor_company}</div>}
                  <div style={{ fontSize: '13px', marginTop: '6px' }}>Mobile: <strong>{detailRecord.mobile_number}</strong></div>
                  {detailRecord.email && <div style={{ fontSize: '13px' }}>Email: {detailRecord.email}</div>}
                  {detailRecord.gst_number && <div style={{ fontSize: '13px' }}>GSTIN: <strong>{detailRecord.gst_number}</strong></div>}
                  {detailRecord.bill_reference && <div style={{ fontSize: '13px' }}>Bill Ref: <strong>{detailRecord.bill_reference}</strong></div>}
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '6px' }}>{detailRecord.address}</div>
                </div>

                <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={13} /> Detailed Dates & Timeline
                  </div>
                  <div style={{ fontSize: '13px', lineHeight: 1.75 }}>
                    <div><strong>Transaction Date:</strong> {formatDetailedDate(detailRecord.transaction_date)} <span style={{ color: 'var(--text-secondary)' }}>({detailRecord.transaction_date || '—'})</span></div>
                    <div><strong>Latest Payment Date:</strong> {detailRecord.payment_date ? `${formatDetailedDate(detailRecord.payment_date)} (${detailRecord.payment_date})` : 'No payment recorded'}</div>
                    <div>
                      <strong>Payment Due Date:</strong>{' '}
                      {detailRecord.due_date
                        ? `${formatDetailedDate(detailRecord.due_date)} (${detailRecord.due_date})`
                        : 'Not specified'}
                    </div>
                    <div>
                      <strong>Due Status:</strong>{' '}
                      <span style={{ fontWeight: 700, color: detailRecord.is_overdue ? '#b91c1c' : detailRecord.payment_status === 'Paid' ? '#047857' : 'var(--text-main)' }}>
                        {getDueDateStatusText(detailRecord)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Financial Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
                <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Product Price</div>
                  <div style={{ fontWeight: 800, fontSize: '16px', marginTop: '2px' }}>{formatCurrency(detailRecord.product_price)}</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{detailRecord.quantity} {detailRecord.unit} @ {formatCurrency(detailRecord.unit_price)}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '8px', border: `1px solid ${detailRecord.gst_enabled ? '#bfdbfe' : 'var(--border-color)'}`, backgroundColor: detailRecord.gst_enabled ? '#eff6ff' : '#ffffff' }}>
                  <div style={{ fontSize: '11.5px', color: detailRecord.gst_enabled ? '#1d4ed8' : 'var(--text-secondary)' }}>
                    {detailRecord.gst_enabled ? `GST (${detailRecord.gst_percentage}%)` : 'GST (Disabled)'}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '16px', color: detailRecord.gst_enabled ? '#1d4ed8' : 'var(--text-secondary)', marginTop: '2px' }}>
                    {formatCurrency(detailRecord.gst_enabled ? detailRecord.gst_amount : 0)}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{detailRecord.product_name}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Final Total</div>
                  <div style={{ fontWeight: 800, fontSize: '17px', marginTop: '2px' }}>{formatCurrency(detailRecord.final_total ?? detailRecord.product_price)}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid #a7f3d0', backgroundColor: '#ecfdf5' }}>
                  <div style={{ fontSize: '11.5px', color: '#047857' }}>Total Paid</div>
                  <div style={{ fontWeight: 800, fontSize: '17px', color: '#047857', marginTop: '2px' }}>{formatCurrency(detailRecord.advance_paid_amount)}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '8px', border: `1px solid ${detailRecord.outstanding_balance > 0 ? '#fecaca' : '#a7f3d0'}`, backgroundColor: detailRecord.outstanding_balance > 0 ? '#fef2f2' : '#ecfdf5' }}>
                  <div style={{ fontSize: '11.5px', color: detailRecord.outstanding_balance > 0 ? '#b91c1c' : '#047857' }}>Outstanding Balance</div>
                  <div style={{ fontWeight: 800, fontSize: '17px', color: detailRecord.outstanding_balance > 0 ? '#b91c1c' : '#047857', marginTop: '2px' }}>{formatCurrency(detailRecord.outstanding_balance)}</div>
                </div>
              </div>

              {/* Payment History Table */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CreditCard size={14} /> Payment Installment History ({detailRecord.payment_history?.length || 0})
                  </div>
                  {detailRecord.outstanding_balance > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleOpenPayModal(detailRecord)}
                    >
                      <PlusCircle size={14} /> Record Payment
                    </button>
                  )}
                </div>

                {(!detailRecord.payment_history || detailRecord.payment_history.length === 0) ? (
                  <div style={{ padding: '16px', textAlign: 'center', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px dashed var(--border-color)', color: 'var(--text-secondary)', fontSize: '13px' }}>
                    No payment installments recorded yet.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Payment Date</th>
                          <th>Mode</th>
                          <th>Reference / UTR</th>
                          <th>Notes</th>
                          <th style={{ textAlign: 'right' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailRecord.payment_history.map((item, idx) => (
                          <tr key={item.id || idx}>
                            <td>{idx + 1}</td>
                            <td style={{ fontWeight: 600 }}>{formatDetailedDate(item.date)}</td>
                            <td>{item.mode}</td>
                            <td>{item.reference || '—'}</td>
                            <td style={{ color: 'var(--text-secondary)' }}>{item.notes || '—'}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>{formatCurrency(item.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Uploaded Bills & Invoices Manager inside Vendor Record */}
              <div ref={modalBillsSectionRef} style={{ padding: '14px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Paperclip size={15} /> Uploaded Vendor Bills & Invoices ({detailRecord.bills?.length || 0})
                  </div>
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0, backgroundColor: '#ffffff' }}>
                    <Upload size={14} /> Add Bill(s) (PDF / JPG / PNG)
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      style={{ display: 'none' }}
                      onChange={handleModalBillFilesChange}
                    />
                  </label>
                </div>

                {/* Pending files selected in modal awaiting Bill Date & Bill Ref verification */}
                {modalUploadBills.length > 0 && (
                  <div style={{ marginBottom: '12px', padding: '12px', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px solid #bfdbfe' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8', marginBottom: '8px' }}>
                      New Bills Ready to Upload ({modalUploadBills.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {modalUploadBills.map((b, idx) => (
                        <div key={b.localId} style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1.1fr auto', gap: '8px', alignItems: 'center' }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 600, wordBreak: 'break-all' }}>
                            {b.file_name} <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>({formatFileSize(b.file_size)})</span>
                          </div>
                          <input
                            type="date"
                            className="form-control"
                            value={b.bill_date}
                            onChange={(e) => {
                              const val = e.target.value;
                              setModalUploadBills(prev => prev.map((item, i) => (i === idx ? { ...item, bill_date: val } : item)));
                            }}
                            title="Bill Date"
                          />
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Bill Ref # *"
                            value={b.bill_reference}
                            onChange={(e) => {
                              const val = e.target.value;
                              setModalUploadBills(prev => prev.map((item, i) => (i === idx ? { ...item, bill_reference: val } : item)));
                            }}
                            title="Bill Reference Number"
                          />
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => setModalUploadBills(prev => prev.filter((_, i) => i !== idx))}
                            title="Remove"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setModalUploadBills([])}
                        disabled={uploadingBills}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleUploadModalBills}
                        disabled={uploadingBills}
                      >
                        {uploadingBills ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                        {uploadingBills ? 'Uploading...' : `Save ${modalUploadBills.length} Bill(s)`}
                      </button>
                    </div>
                  </div>
                )}

                {(!detailRecord.bills || detailRecord.bills.length === 0) ? (
                  <div style={{ padding: '16px', textAlign: 'center', borderRadius: '8px', backgroundColor: '#ffffff', border: '1px dashed var(--border-color)', color: 'var(--text-secondary)', fontSize: '12.5px' }}>
                    No vendor bills uploaded yet. Click "Add Bill(s)" above to attach PDF, JPG, JPEG, or PNG documents.
                  </div>
                ) : (
                  <div className="table-responsive" style={{ backgroundColor: '#ffffff', borderRadius: '8px' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Document</th>
                          <th>Bill Date</th>
                          <th>Bill Ref #</th>
                          <th>Uploaded On</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailRecord.bills.map((bill) => {
                          const fmt = getFileFormatBadge(bill.mime_type, bill.file_name);
                          const isBusy = loadingBillId === bill.id;
                          return (
                            <tr key={bill.id}>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', backgroundColor: fmt.bg, color: fmt.color, border: `1px solid ${fmt.border}` }}>
                                    {fmt.label}
                                  </span>
                                  <span style={{ fontWeight: 600, fontSize: '12.5px', wordBreak: 'break-all' }}>{bill.file_name}</span>
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                  {formatFileSize(bill.file_size)}{bill.notes ? ` · ${bill.notes}` : ''}
                                </div>
                              </td>
                              <td style={{ fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                {formatDetailedDate(bill.bill_date)}
                                <div style={{ fontSize: '10.5px', fontWeight: 400, color: 'var(--text-secondary)' }}>{bill.bill_date}</div>
                              </td>
                              <td style={{ fontWeight: 700, fontSize: '12.5px' }}>{bill.bill_reference}</td>
                              <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                                {formatDateTime(bill.created_at)}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '5px' }}>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    style={{ padding: '4px 8px' }}
                                    onClick={() => handleViewBill(detailRecord.id, bill)}
                                    disabled={isBusy}
                                    title="View Document"
                                  >
                                    {isBusy ? <Loader2 size={13} className="spin" /> : <Eye size={13} />} View
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    style={{ padding: '4px 8px' }}
                                    onClick={() => handleDownloadBill(detailRecord.id, bill)}
                                    disabled={isBusy}
                                    title="Download Document"
                                  >
                                    <Download size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    style={{ color: 'var(--color-danger)' }}
                                    onClick={() => handleDeleteBill(detailRecord.id, bill)}
                                    disabled={isBusy}
                                    title="Delete Document"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {detailRecord.notes && (
                <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', fontSize: '13px' }}>
                  <strong>Notes: </strong>{detailRecord.notes}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline" onClick={() => setDetailRecord(null)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    const rec = detailRecord;
                    setDetailRecord(null);
                    handleEdit(rec);
                  }}
                >
                  <Edit size={15} /> Edit Vendor Details
                </button>
                <button type="button" className="btn btn-primary" onClick={() => handleDownloadPdf(detailRecord)}>
                  <Download size={15} /> Download Detailed PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Record Installment Modal */}
      {payModalRecord && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '20px'
          }}
          onClick={() => setPayModalRecord(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '460px', margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Record Vendor Payment</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {payModalRecord.vendor_name} · Balance: {formatCurrency(payModalRecord.outstanding_balance)}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setPayModalRecord(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitInstallment}>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Amount (₹) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="form-control"
                    value={payForm.amount}
                    onChange={(e) => setPayForm(prev => ({ ...prev, amount: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={payForm.date}
                    onChange={(e) => setPayForm(prev => ({ ...prev, date: e.target.value }))}
                    required
                  />
                  <div style={{ fontSize: '11.5px', color: 'var(--color-primary)', fontWeight: 600, marginTop: '3px' }}>
                    {formatDetailedDate(payForm.date)}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Payment Mode</label>
                  <select
                    className="form-control"
                    value={payForm.mode}
                    onChange={(e) => setPayForm(prev => ({ ...prev, mode: e.target.value }))}
                  >
                    {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">UTR / Reference / Cheque No.</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Enter bank/UPI reference"
                    value={payForm.reference}
                    onChange={(e) => setPayForm(prev => ({ ...prev, reference: e.target.value }))}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Notes</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., 2nd installment / final settlement"
                    value={payForm.notes}
                    onChange={(e) => setPayForm(prev => ({ ...prev, notes: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setPayModalRecord(null)} disabled={paying}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={paying}>
                    {paying ? <Loader2 size={15} className="spin" /> : <Clock size={15} />}
                    {paying ? 'Recording...' : 'Confirm Payment'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Uploaded Bill Document Viewer Modal */}
      {previewBill && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1200,
            padding: '20px'
          }}
          onClick={handleClosePreview}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '920px', height: '88vh', display: 'flex', flexDirection: 'column', margin: 0, overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                  {previewBill.file_name}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Bill Ref: <strong>{previewBill.bill_reference}</strong> · Bill Date: <strong>{formatDetailedDate(previewBill.bill_date)}</strong> · Size: {formatFileSize(previewBill.file_size)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <a
                  href={previewBill.blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <ExternalLink size={14} /> Open Tab
                </a>
                <a
                  href={previewBill.blobUrl}
                  download={previewBill.file_name}
                  className="btn btn-primary btn-sm"
                >
                  <Download size={14} /> Download
                </a>
                <button type="button" className="icon-btn" onClick={handleClosePreview}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, backgroundColor: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto', padding: previewBill.mime_type === 'application/pdf' ? 0 : '16px' }}>
              {previewBill.mime_type === 'application/pdf' ? (
                <iframe
                  src={previewBill.blobUrl}
                  title={previewBill.file_name}
                  style={{ width: '100%', height: '100%', border: 'none', backgroundColor: '#ffffff' }}
                />
              ) : (
                <img
                  src={previewBill.blobUrl}
                  alt={previewBill.file_name}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '6px', boxShadow: '0 8px 30px rgba(0,0,0,0.4)' }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
