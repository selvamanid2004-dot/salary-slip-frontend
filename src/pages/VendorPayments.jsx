/**
 * @file VendorPayments.jsx
 * @description Separate Admin Panel Module for Vendor Payment Management.
 * Includes Vendor Directory & Balances, Outstanding Payments, Complete Payment History,
 * and Vendor-Wise Payment Reports (PDF/Print/CSV).
 */

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Wallet,
  Building2,
  Clock,
  CheckCircle2,
  CreditCard,
  History,
  FileBarChart2,
  Eye,
  Edit,
  Trash2,
  Download,
  Printer,
  IndianRupee,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { vendorService } from '../services/vendorService';
import { formatCurrency } from '../utils/formatters';
import VendorModal from '../components/vendors/VendorModal';
import VendorPaymentModal from '../components/vendors/VendorPaymentModal';
import VendorHistoryModal from '../components/vendors/VendorHistoryModal';
import VendorReportPreviewModal from '../components/vendors/VendorReportPreviewModal';

export default function VendorPayments({
  company,
  showToast,
  refreshTrigger,
  externalAddTrigger
}) {
  const [activeSubTab, setActiveSubTab] = useState('vendors'); // vendors | outstanding | history | reports
  const [vendors, setVendors] = useState([]);
  const [summary, setSummary] = useState({
    totalVendors: 0,
    activeVendors: 0,
    outstandingVendors: 0,
    settledVendors: 0,
    totalPayable: 0,
    totalPaid: 0,
    totalPending: 0,
    totalTransactions: 0
  });
  const [payments, setPayments] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters: Vendors & Outstanding
  const [vendorSearch, setVendorSearch] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');

  // Filters: Payment History
  const [historySearch, setHistorySearch] = useState('');
  const [historyVendorFilter, setHistoryVendorFilter] = useState('all');
  const [historyMethodFilter, setHistoryMethodFilter] = useState('all');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');

  // Filters: Reports
  const [reportVendorId, setReportVendorId] = useState('all');
  const [reportStatus, setReportStatus] = useState('all');
  const [reportFromDate, setReportFromDate] = useState('');
  const [reportToDate, setReportToDate] = useState('');

  // Modals State
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [preselectedVendorForPayment, setPreselectedVendorForPayment] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedVendorIdForHistory, setSelectedVendorIdForHistory] = useState(null);

  const [isReportPreviewOpen, setIsReportPreviewOpen] = useState(false);
  const [previewingReport, setPreviewingReport] = useState(null);

  const [localRefresh, setLocalRefresh] = useState(0);

  useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingVendor(null);
      setIsVendorModalOpen(true);
    }
  }, [externalAddTrigger]);

  useEffect(() => {
    loadVendorsAndHistory();
  }, [refreshTrigger, localRefresh]);

  useEffect(() => {
    if (activeSubTab === 'reports') {
      loadReportData();
    }
  }, [activeSubTab, reportVendorId, reportStatus, reportFromDate, reportToDate, localRefresh]);

  const loadVendorsAndHistory = async () => {
    try {
      setLoading(true);
      const [vendorRes, paymentList] = await Promise.all([
        vendorService.getVendors(),
        vendorService.getPayments()
      ]);
      setVendors(vendorRes.vendors || []);
      setSummary(vendorRes.summary || {});
      setPayments(paymentList || []);
    } catch (err) {
      showToast(err.message || 'Failed to load vendor payment records', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadReportData = async (overrides = {}) => {
    try {
      const filters = {
        vendor_id: overrides.vendor_id ?? reportVendorId,
        status: overrides.status ?? reportStatus,
        from_date: overrides.from_date ?? reportFromDate,
        to_date: overrides.to_date ?? reportToDate
      };
      const data = await vendorService.getReport(filters);
      setReportData(data);
      return data;
    } catch (err) {
      showToast(err.message || 'Failed to generate vendor payment report', 'error');
      return null;
    }
  };

  const refreshAll = () => setLocalRefresh(prev => prev + 1);

  const handleOpenAddVendor = () => {
    setEditingVendor(null);
    setIsVendorModalOpen(true);
  };

  const handleOpenEditVendor = (vendor) => {
    setEditingVendor(vendor);
    setIsVendorModalOpen(true);
  };

  const handleOpenRecordPayment = (vendor = null) => {
    if (vendors.length === 0 && !vendor) {
      showToast('Please add a vendor first before recording a payment.', 'warning');
      handleOpenAddVendor();
      return;
    }
    setEditingPayment(null);
    setPreselectedVendorForPayment(vendor);
    setIsPaymentModalOpen(true);
  };

  const handleOpenEditPayment = (payment) => {
    setEditingPayment(payment);
    setPreselectedVendorForPayment(null);
    setIsPaymentModalOpen(true);
  };

  const handleOpenHistory = (vendorId) => {
    setSelectedVendorIdForHistory(vendorId);
    setIsHistoryModalOpen(true);
  };

  const handleDeleteVendor = async (vendor) => {
    if (!window.confirm(`Delete vendor "${vendor.vendor_name}" and all ${vendor.payment_count} payment record(s)?`)) {
      return;
    }
    try {
      await vendorService.deleteVendor(vendor.id);
      showToast(`Vendor "${vendor.vendor_name}" deleted.`, 'success');
      refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete vendor', 'error');
    }
  };

  const handleDeletePayment = async (payment) => {
    if (!window.confirm(`Delete payment receipt ${payment.receipt_number} (${formatCurrency(payment.amount_paid)})?`)) {
      return;
    }
    try {
      await vendorService.deletePayment(payment.id);
      showToast(`Payment ${payment.receipt_number} deleted.`, 'success');
      refreshAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete payment', 'error');
    }
  };

  const handleOpenVendorReportModal = async (specificVendorId = null) => {
    const filters = specificVendorId
      ? { vendor_id: String(specificVendorId), status: 'all', from_date: '', to_date: '' }
      : { vendor_id: reportVendorId, status: reportStatus, from_date: reportFromDate, to_date: reportToDate };
    const data = await loadReportData(filters);
    if (data) {
      setPreviewingReport(data);
      setIsReportPreviewOpen(true);
    }
  };

  const handleExportReportCsv = () => {
    const data = reportData;
    if (!data) return;

    const escapeCsv = (val) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    const lines = [
      ['VENDOR-WISE SUMMARY'],
      ['Vendor Code', 'Vendor Name', 'Company Name', 'Phone', 'Email', 'Category', 'Total Payable', 'Total Paid', 'Pending Balance', 'Last Payment Date', 'Status'].join(','),
      ...data.vendorBreakdown.map(v => [
        escapeCsv(v.vendor_code),
        escapeCsv(v.vendor_name),
        escapeCsv(v.company_name),
        escapeCsv(v.phone),
        escapeCsv(v.email),
        escapeCsv(v.category),
        v.total_payable,
        v.total_paid,
        v.pending_balance,
        escapeCsv(v.last_payment_date ? String(v.last_payment_date).slice(0, 10) : ''),
        escapeCsv(v.payment_status)
      ].join(',')),
      [],
      ['TRANSACTION DETAILS'],
      ['Receipt #', 'Payment Date', 'Vendor Code', 'Vendor Name', 'Company Name', 'Method', 'Transaction Ref', 'Bill Ref', 'Description', 'Amount Paid'].join(','),
      ...data.transactions.map(tx => [
        escapeCsv(tx.receipt_number),
        escapeCsv(String(tx.payment_date || '').slice(0, 10)),
        escapeCsv(tx.vendor_code),
        escapeCsv(tx.vendor_name),
        escapeCsv(tx.company_name),
        escapeCsv(tx.payment_method),
        escapeCsv(tx.transaction_ref),
        escapeCsv(tx.invoice_ref),
        escapeCsv(tx.description),
        tx.amount_paid
      ].join(','))
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Vendor_Payment_Report_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Vendor payment report exported to CSV!', 'success');
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadgeStyle = (status) => {
    if (status === 'Paid') return { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' };
    if (status === 'Partial') return { bg: '#fef3c7', color: '#92400e', border: '#fde68a' };
    if (status === 'Pending') return { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' };
    return { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
  };

  // Client-side filtered lists
  const filteredVendors = vendors.filter(v => {
    if (paymentStatusFilter !== 'all' && v.payment_status.toLowerCase() !== paymentStatusFilter.toLowerCase()) {
      return false;
    }
    if (vendorSearch.trim()) {
      const q = vendorSearch.trim().toLowerCase();
      return (
        (v.vendor_name && v.vendor_name.toLowerCase().includes(q)) ||
        (v.company_name && v.company_name.toLowerCase().includes(q)) ||
        (v.vendor_code && v.vendor_code.toLowerCase().includes(q)) ||
        (v.phone && v.phone.toLowerCase().includes(q)) ||
        (v.email && v.email.toLowerCase().includes(q)) ||
        (v.category && v.category.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const outstandingVendors = vendors
    .filter(v => v.pending_balance > 0)
    .filter(v => {
      if (!vendorSearch.trim()) return true;
      const q = vendorSearch.trim().toLowerCase();
      return (
        (v.vendor_name && v.vendor_name.toLowerCase().includes(q)) ||
        (v.company_name && v.company_name.toLowerCase().includes(q)) ||
        (v.phone && v.phone.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => b.pending_balance - a.pending_balance);

  const filteredPayments = payments.filter(p => {
    if (historyVendorFilter !== 'all' && Number(p.vendor_id) !== Number(historyVendorFilter)) {
      return false;
    }
    if (historyMethodFilter !== 'all' && (p.payment_method || '').toLowerCase() !== historyMethodFilter.toLowerCase()) {
      return false;
    }
    const pDate = String(p.payment_date || '').slice(0, 10);
    if (historyFromDate && pDate < historyFromDate) return false;
    if (historyToDate && pDate > historyToDate) return false;
    if (historySearch.trim()) {
      const q = historySearch.trim().toLowerCase();
      return (
        (p.receipt_number && p.receipt_number.toLowerCase().includes(q)) ||
        (p.vendor_name && p.vendor_name.toLowerCase().includes(q)) ||
        (p.company_name && p.company_name.toLowerCase().includes(q)) ||
        (p.transaction_ref && p.transaction_ref.toLowerCase().includes(q)) ||
        (p.invoice_ref && p.invoice_ref.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="page-container">
      {/* 1. Header Section */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="page-title">Vendor Payment Management</h1>
          <p className="page-subtitle">
            Manage vendor profiles, track payments made, monitor pending balances, and export vendor-wise payment reports
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleOpenAddVendor}
          >
            <Plus size={16} />
            Add Vendor
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleOpenRecordPayment(null)}
          >
            <CreditCard size={16} />
            Record Payment
          </button>
        </div>
      </div>

      {/* 2. KPI Summary Cards */}
      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Registered Vendors</span>
            <span className="stat-value">{summary.totalVendors || 0}</span>
            <span className="stat-desc">{summary.outstandingVendors || 0} with pending dues</span>
          </div>
          <div className="stat-icon" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
            <Building2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Payable</span>
            <span className="stat-value">{formatCurrency(summary.totalPayable || 0)}</span>
            <span className="stat-desc">Total billed across vendors</span>
          </div>
          <div className="stat-icon" style={{ backgroundColor: '#f1f5f9', color: '#334155' }}>
            <IndianRupee size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Paid to Vendors</span>
            <span className="stat-value" style={{ color: '#059669' }}>{formatCurrency(summary.totalPaid || 0)}</span>
            <span className="stat-desc">{summary.totalTransactions || 0} payment transactions</span>
          </div>
          <div className="stat-icon" style={{ backgroundColor: '#ecfdf5', color: '#059669' }}>
            <CheckCircle2 size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Outstanding Pending</span>
            <span className="stat-value" style={{ color: (summary.totalPending || 0) > 0 ? '#dc2626' : '#059669' }}>
              {formatCurrency(summary.totalPending || 0)}
            </span>
            <span className="stat-desc">Balance due to vendors</span>
          </div>
          <div className="stat-icon" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
            <Clock size={22} />
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Module Tabs */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-body" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${activeSubTab === 'vendors' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveSubTab('vendors')}
            >
              <Wallet size={15} />
              Vendor-wise Records ({vendors.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeSubTab === 'outstanding' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveSubTab('outstanding')}
            >
              <AlertCircle size={15} />
              Outstanding Payments ({vendors.filter(v => v.pending_balance > 0).length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeSubTab === 'history' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveSubTab('history')}
            >
              <History size={15} />
              Payment History ({payments.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeSubTab === 'reports' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveSubTab('reports')}
            >
              <FileBarChart2 size={15} />
              Vendor Reports
            </button>
          </div>

          <button type="button" className="icon-btn" onClick={refreshAll} title="Refresh Vendor Data">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* TAB 1: VENDOR-WISE RECORDS */}
      {activeSubTab === 'vendors' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ position: 'relative', minWidth: 'min(100%, 280px)', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '36px' }}
                placeholder="Search vendor name, company, code, phone, category..."
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '150px' }}
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Pending">Pending (Unpaid)</option>
                <option value="Partial">Partially Paid</option>
                <option value="Paid">Fully Paid</option>
                <option value="No Dues">No Dues</option>
              </select>
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Vendor Code</th>
                  <th>Vendor &amp; Company</th>
                  <th>Contact Info</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Total Payable</th>
                  <th style={{ textAlign: 'right' }}>Amount Paid</th>
                  <th style={{ textAlign: 'right' }}>Pending Balance</th>
                  <th>Last Payment</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                      Loading vendor payment records...
                    </td>
                  </tr>
                ) : filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '48px 20px' }}>
                      <Wallet size={38} style={{ opacity: 0.35, margin: '0 auto 10px', color: 'var(--text-muted)' }} />
                      <h3 style={{ fontSize: '15px', margin: '0 0 6px 0' }}>No vendor records found</h3>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '0 0 16px 0' }}>
                        Add your first vendor to start tracking payables, payments, and pending balances.
                      </p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenAddVendor}>
                        <Plus size={14} /> Add First Vendor
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredVendors.map(vendor => {
                    const badge = getStatusBadgeStyle(vendor.payment_status);
                    return (
                      <tr key={vendor.id}>
                        <td>
                          <span
                            style={{ fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}
                            onClick={() => handleOpenHistory(vendor.id)}
                            title="View vendor payment history"
                          >
                            {vendor.vendor_code}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{vendor.vendor_name}</div>
                          {vendor.company_name && (
                            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{vendor.company_name}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '12.5px' }}>{vendor.phone || '—'}</div>
                          {vendor.email && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{vendor.email}</div>}
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: '#334155', background: '#f1f5f9', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                            {vendor.category || 'General'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(vendor.total_payable)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>{formatCurrency(vendor.total_paid)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: vendor.pending_balance > 0 ? '#dc2626' : '#64748b' }}>
                          {formatCurrency(vendor.pending_balance)}
                        </td>
                        <td style={{ fontSize: '12px' }}>
                          {vendor.last_payment_date ? (
                            <>
                              <div>{formatDate(vendor.last_payment_date)}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{vendor.last_payment_method}</div>
                            </>
                          ) : '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`
                          }}>
                            {vendor.payment_status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: '#059669' }}
                              onClick={() => handleOpenRecordPayment(vendor)}
                              title="Record Payment"
                            >
                              <CreditCard size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleOpenHistory(vendor.id)}
                              title="View Payment History & Ledger"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleOpenVendorReportModal(vendor.id)}
                              title="Vendor Payment Report"
                            >
                              <Printer size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleOpenEditVendor(vendor)}
                              title="Edit Vendor"
                            >
                              <Edit size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--color-danger)' }}
                              onClick={() => handleDeleteVendor(vendor)}
                              title="Delete Vendor"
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
      )}

      {/* TAB 2: OUTSTANDING PAYMENTS */}
      {activeSubTab === 'outstanding' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px' }}>Outstanding Vendor Dues</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Vendors with pending unpaid balances ordered by highest amount due
              </p>
            </div>

            <div style={{ position: 'relative', minWidth: 'min(100%, 260px)' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '36px' }}
                placeholder="Filter outstanding vendors..."
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Vendor &amp; Company</th>
                  <th>Contact</th>
                  <th style={{ textAlign: 'right' }}>Total Payable</th>
                  <th style={{ textAlign: 'right' }}>Paid So Far</th>
                  <th style={{ textAlign: 'right' }}>Pending Balance</th>
                  <th>Last Payment</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {outstandingVendors.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
                      <CheckCircle2 size={36} style={{ color: '#10b981', margin: '0 auto 10px' }} />
                      <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-main)' }}>All Vendor Dues Settled!</div>
                      <div style={{ fontSize: '12.5px', marginTop: '4px' }}>There are zero outstanding vendor balances at this time.</div>
                    </td>
                  </tr>
                ) : (
                  outstandingVendors.map(v => (
                    <tr key={v.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{v.vendor_name}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {v.vendor_code}{v.company_name ? ` • ${v.company_name}` : ''}
                        </div>
                      </td>
                      <td>
                        <div>{v.phone || '—'}</div>
                        {v.email && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.email}</div>}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(v.total_payable)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: '#059669' }}>{formatCurrency(v.total_paid)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '14px', color: '#dc2626' }}>
                        {formatCurrency(v.pending_balance)}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {v.last_payment_date ? `${formatDate(v.last_payment_date)} (${v.last_payment_method})` : 'No payments yet'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleOpenHistory(v.id)}
                          >
                            <Eye size={14} /> Ledger
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleOpenRecordPayment(v)}
                          >
                            <CreditCard size={14} /> Pay Balance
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
      )}

      {/* TAB 3: COMPLETE PAYMENT HISTORY */}
      {activeSubTab === 'history' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ position: 'relative', minWidth: 'min(100%, 240px)', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '36px' }}
                placeholder="Search receipt #, vendor, UTR/txn ref, description..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '150px' }}
                value={historyVendorFilter}
                onChange={(e) => setHistoryVendorFilter(e.target.value)}
              >
                <option value="all">All Vendors</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>{v.vendor_name}</option>
                ))}
              </select>

              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '140px' }}
                value={historyMethodFilter}
                onChange={(e) => setHistoryMethodFilter(e.target.value)}
              >
                <option value="all">All Methods</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="NEFT / RTGS">NEFT / RTGS</option>
                <option value="IMPS">IMPS</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
                <option value="Credit/Debit Card">Credit/Debit Card</option>
                <option value="Online">Online</option>
              </select>

              <input
                type="date"
                className="form-control"
                style={{ width: 'auto' }}
                value={historyFromDate}
                onChange={(e) => setHistoryFromDate(e.target.value)}
                title="From Date"
              />
              <input
                type="date"
                className="form-control"
                style={{ width: 'auto' }}
                value={historyToDate}
                onChange={(e) => setHistoryToDate(e.target.value)}
                title="To Date"
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Receipt #</th>
                  <th>Payment Date</th>
                  <th>Vendor &amp; Company</th>
                  <th>Method</th>
                  <th>Txn / Bill Ref</th>
                  <th>Description</th>
                  <th style={{ textAlign: 'right' }}>Amount Paid</th>
                  <th style={{ textAlign: 'right' }}>Pending After</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
                      No payment transactions found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map(p => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{p.receipt_number}</td>
                      <td style={{ fontSize: '12.5px' }}>{formatDate(p.payment_date)}</td>
                      <td>
                        <div
                          style={{ fontWeight: 600, cursor: 'pointer', color: 'var(--text-main)' }}
                          onClick={() => handleOpenHistory(p.vendor_id)}
                        >
                          {p.vendor_name}
                        </div>
                        {p.company_name && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{p.company_name}</div>}
                      </td>
                      <td>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', background: '#eff6ff', color: '#1d4ed8' }}>
                          {p.payment_method}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>
                        {[p.transaction_ref, p.invoice_ref].filter(Boolean).join(' / ') || '—'}
                      </td>
                      <td style={{ fontSize: '12px', color: '#334155', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.description || p.notes || '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669' }}>
                        {formatCurrency(p.amount_paid)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: p.vendor_pending_balance > 0 ? '#dc2626' : '#64748b' }}>
                        {formatCurrency(p.vendor_pending_balance)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '4px' }}>
                          <button type="button" className="icon-btn" onClick={() => handleOpenEditPayment(p)} title="Edit Payment">
                            <Edit size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => handleDeletePayment(p)}
                            title="Delete Payment"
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
      )}

      {/* TAB 4: VENDOR-WISE REPORTS */}
      {activeSubTab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card">
            <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
              <div className="invoice-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', flex: 1, minWidth: 'min(100%, 540px)' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Select Vendor</label>
                  <select className="form-select" value={reportVendorId} onChange={(e) => setReportVendorId(e.target.value)}>
                    <option value="all">All Vendors</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.id}>{v.vendor_name}{v.company_name ? ` (${v.company_name})` : ''}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Balance Status</label>
                  <select className="form-select" value={reportStatus} onChange={(e) => setReportStatus(e.target.value)}>
                    <option value="all">All Vendors</option>
                    <option value="outstanding">Outstanding Only</option>
                    <option value="settled">Settled Only</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">From Date</label>
                  <input type="date" className="form-control" value={reportFromDate} onChange={(e) => setReportFromDate(e.target.value)} />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">To Date</label>
                  <input type="date" className="form-control" value={reportToDate} onChange={(e) => setReportToDate(e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline" onClick={handleExportReportCsv} disabled={!reportData}>
                  <Download size={15} /> Export CSV
                </button>
                <button type="button" className="btn btn-primary" onClick={() => handleOpenVendorReportModal(null)}>
                  <Printer size={15} /> Preview &amp; Download PDF
                </button>
              </div>
            </div>
          </div>

          {reportData && (
            <>
              <div className="card">
                <div className="card-header">
                  <h3 style={{ margin: 0, fontSize: '15px' }}>
                    Vendor-Wise Report Summary ({reportData.vendorBreakdown.length} Vendors • {reportData.transactions.length} Transactions)
                  </h3>
                </div>
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Vendor &amp; Company</th>
                        <th>Contact</th>
                        <th style={{ textAlign: 'right' }}>Total Payable</th>
                        <th style={{ textAlign: 'right' }}>Paid (All Time)</th>
                        <th style={{ textAlign: 'right' }}>Paid (Filtered Period)</th>
                        <th style={{ textAlign: 'right' }}>Pending Balance</th>
                        <th style={{ textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.vendorBreakdown.length === 0 ? (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
                            No matching vendor records for the selected report filters.
                          </td>
                        </tr>
                      ) : (
                        reportData.vendorBreakdown.map(v => {
                          const badge = getStatusBadgeStyle(v.payment_status);
                          return (
                            <tr key={v.id}>
                              <td style={{ fontWeight: 700 }}>{v.vendor_code}</td>
                              <td>
                                <div style={{ fontWeight: 600 }}>{v.vendor_name}</div>
                                {v.company_name && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{v.company_name}</div>}
                              </td>
                              <td style={{ fontSize: '12px' }}>{v.phone || '—'}</td>
                              <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(v.total_payable)}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>{formatCurrency(v.total_paid)}</td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: '#1d4ed8' }}>{formatCurrency(v.period_paid)}</td>
                              <td style={{ textAlign: 'right', fontWeight: 800, color: v.pending_balance > 0 ? '#dc2626' : '#64748b' }}>{formatCurrency(v.pending_balance)}</td>
                              <td style={{ textAlign: 'center' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                                  {v.payment_status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 style={{ margin: 0, fontSize: '15px' }}>
                    Complete Report Transactions ({reportData.transactions.length})
                  </h3>
                </div>
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Receipt #</th>
                        <th>Date</th>
                        <th>Vendor</th>
                        <th>Method</th>
                        <th>Txn / Bill Ref</th>
                        <th>Description</th>
                        <th style={{ textAlign: 'right' }}>Amount Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.transactions.length === 0 ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
                            No payment transactions in this date range.
                          </td>
                        </tr>
                      ) : (
                        reportData.transactions.map(tx => (
                          <tr key={tx.id}>
                            <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{tx.receipt_number}</td>
                            <td>{formatDate(tx.payment_date)}</td>
                            <td>
                              <span style={{ fontWeight: 600 }}>{tx.vendor_name}</span>
                              {tx.company_name && <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}> ({tx.company_name})</span>}
                            </td>
                            <td>{tx.payment_method}</td>
                            <td style={{ fontSize: '12px', color: '#475569' }}>
                              {[tx.transaction_ref, tx.invoice_ref].filter(Boolean).join(' / ') || '—'}
                            </td>
                            <td style={{ fontSize: '12px' }}>{tx.description || tx.notes || '—'}</td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: '#059669' }}>{formatCurrency(tx.amount_paid)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Modals */}
      <VendorModal
        isOpen={isVendorModalOpen}
        onClose={() => setIsVendorModalOpen(false)}
        editingVendor={editingVendor}
        onSaved={refreshAll}
        showToast={showToast}
      />

      <VendorPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        vendors={vendors}
        preselectedVendor={preselectedVendorForPayment}
        editingPayment={editingPayment}
        onSaved={refreshAll}
        showToast={showToast}
      />

      <VendorHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        vendorId={selectedVendorIdForHistory}
        onRecordPayment={(v) => {
          setPreselectedVendorForPayment(v);
          setEditingPayment(null);
          setIsPaymentModalOpen(true);
        }}
        onEditPayment={(p) => handleOpenEditPayment(p)}
        onOpenReport={(vid) => handleOpenVendorReportModal(vid)}
        onDataChanged={refreshAll}
        refreshTrigger={localRefresh}
        showToast={showToast}
      />

      <VendorReportPreviewModal
        isOpen={isReportPreviewOpen}
        onClose={() => setIsReportPreviewOpen(false)}
        report={previewingReport}
        company={company}
      />
    </div>
  );
}
