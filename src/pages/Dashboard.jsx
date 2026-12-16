/**
 * @file Dashboard.jsx
 * @description Executive Dashboard overviewing workforce KPIs, department distribution,
 * and recent salary disbursement activity.
 */

import React, { useState, useEffect } from 'react';
import {
  Users,
  IndianRupee,
  FileText,
  ArrowUpRight,
  TrendingUp,
  Building,
  Eye,
  Lock,
  Package,
  Laptop,
  Receipt,
  FileSpreadsheet,
  BarChart3,
  PieChart,
  Car,
  Bell,
  AlertTriangle,
  Building2,
  Search,
  Plus
} from 'lucide-react';
import { employeeService } from '../services/employeeService';
import { payrollService } from '../services/payrollService';
import { invoiceService } from '../services/invoiceService';
import { vehicleService } from '../services/vehicleService';
import { formatCurrency, getMonthName, formatDate } from '../utils/formatters';
import { hasPermission } from '../utils/permissions';

function formatCompactInr(amount) {
  const n = Number(amount) || 0;
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
}

export default function Dashboard({
  companies = [],
  refreshTrigger = 0,
  onNavigate,
  onCreateInvoice,
  onPreviewSlip,
  onPreviewInvoice,
  currentUser,
  showToast
}) {
  const [selectedCompanyId, setSelectedCompanyId] = useState('all');
  const [docListTab, setDocListTab] = useState('all'); // all, invoice, quotation
  const [docSearch, setDocSearch] = useState('');
  const [productTrackTab, setProductTrackTab] = useState('all'); // all, invoiced, quoted
  const [productSearch, setProductSearch] = useState('');
  const [companyDocs, setCompanyDocs] = useState([]);

  const [salesSummary, setSalesSummary] = useState({
    productSalesAmount: 0,
    itServicesAmount: 0,
    billAmount: 0,
    totalInvoiceValue: 0,
    quotationAmount: 0,
    totalQuotationValue: 0,
    invoiceCount: 0,
    paidInvoiceCount: 0,
    quotationCount: 0,
    productLineCount: 0,
    serviceLineCount: 0,
    invoicedProductValue: 0,
    invoicedProductQty: 0,
    quotedProductValue: 0,
    quotedProductQty: 0,
    quotedProductLineCount: 0,
    uniqueProductCount: 0,
    productDetails: []
  });

  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    departmentDistribution: {},
    totalMonthlyBasePayroll: 0
  });

  const [payrollSummary, setPayrollSummary] = useState({
    count: 0,
    totalGross: 0,
    totalDeductions: 0,
    totalNet: 0
  });

  const [recentSlips, setRecentSlips] = useState([]);
  const [vehicleSummary, setVehicleSummary] = useState({ totalVehicles: 0, upcomingReminders: [] });
  const [loading, setLoading] = useState(true);

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    loadDashboardData();
  }, [selectedCompanyId, refreshTrigger]);

  useEffect(() => {
    const handleDataUpdated = () => {
      loadDashboardData();
    };
    window.addEventListener('workpulse:billing_updated', handleDataUpdated);
    window.addEventListener('workpulse:vehicles_updated', handleDataUpdated);
    return () => {
      window.removeEventListener('workpulse:billing_updated', handleDataUpdated);
      window.removeEventListener('workpulse:vehicles_updated', handleDataUpdated);
    };
  }, [selectedCompanyId]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const compParam = selectedCompanyId && selectedCompanyId !== 'all' ? selectedCompanyId : undefined;
      const canEmployees = hasPermission(currentUser, 'employees', 'view');
      const canPayroll = hasPermission(currentUser, 'payroll', 'view');
      const canBilling = hasPermission(currentUser, 'billing', 'view');
      const canVehicles = hasPermission(currentUser, 'vehicles', 'view');

      const [empStats, payrollSum, slips, salesRes, docsRes, vehSummary] = await Promise.all([
        canEmployees ? employeeService.getStats().catch(() => null) : employeeService.getStats().catch(() => null),
        canPayroll ? payrollService.getSummary({ month: currentMonth, year: currentYear, company_id: compParam }).catch(() => null) : Promise.resolve(null),
        canPayroll ? payrollService.getPayrolls({ limit: 5, company_id: compParam }).catch(() => []) : Promise.resolve([]),
        invoiceService.getSalesSummary({ company_id: selectedCompanyId }).catch(() => null),
        invoiceService.getDocuments({ company_id: selectedCompanyId }).catch(() => []),
        canVehicles ? vehicleService.getSummary(selectedCompanyId).catch(() => null) : vehicleService.getSummary(selectedCompanyId).catch(() => null)
      ]);

      if (empStats) setStats(empStats);
      if (payrollSum) setPayrollSummary(payrollSum);
      setRecentSlips((slips || []).slice(0, 5));
      if (salesRes) setSalesSummary(salesRes);
      setCompanyDocs(Array.isArray(docsRes) ? docsRes : []);
      if (vehSummary) setVehicleSummary(vehSummary);
    } catch (err) {
      showToast('Failed to load dashboard statistics', 'error');
    } finally {
      setLoading(false);
    }
  };

  const activeSelectedCompany = selectedCompanyId !== 'all'
    ? companies.find(c => Number(c.id) === Number(selectedCompanyId)) || null
    : null;

  const filteredCompanyDocs = companyDocs.filter((doc) => {
    if (docListTab !== 'all' && doc.doc_type !== docListTab) return false;
    if (docSearch && docSearch.trim()) {
      const q = docSearch.trim().toLowerCase();
      return (
        (doc.doc_number && doc.doc_number.toLowerCase().includes(q)) ||
        (doc.client_name && doc.client_name.toLowerCase().includes(q)) ||
        (doc.client_company && doc.client_company.toLowerCase().includes(q)) ||
        (doc.company_name && doc.company_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const filteredProductDetails = (salesSummary.productDetails || []).filter((prod) => {
    if (productTrackTab === 'invoiced' && !(Number(prod.invoicedQty) > 0)) return false;
    if (productTrackTab === 'quoted' && !(Number(prod.quotedQty) > 0)) return false;
    if (productSearch && productSearch.trim()) {
      const q = productSearch.trim().toLowerCase();
      return String(prod.productName || '').toLowerCase().includes(q);
    }
    return true;
  });

  const salesChartItems = [
    {
      key: 'productSalesAmount',
      label: 'Product Sales',
      fullLabel: 'Product Sales Amount',
      value: Number(salesSummary.productSalesAmount) || 0,
      color: '#10b981',
      gradient: 'linear-gradient(180deg, #34d399 0%, #059669 100%)',
      bgLight: '#ecfdf5',
      borderLight: '#a7f3d0',
      sub: `${salesSummary.productLineCount} product item(s)`
    },
    {
      key: 'itServicesAmount',
      label: 'IT Services',
      fullLabel: 'IT Services Amount',
      value: Number(salesSummary.itServicesAmount) || 0,
      color: '#2563eb',
      gradient: 'linear-gradient(180deg, #60a5fa 0%, #1d4ed8 100%)',
      bgLight: '#eff6ff',
      borderLight: '#bfdbfe',
      sub: `${salesSummary.serviceLineCount} service item(s)`
    },
    {
      key: 'billAmount',
      label: 'Bill Amount',
      fullLabel: 'Bill Amount',
      value: Number(salesSummary.billAmount) || 0,
      color: '#6366f1',
      gradient: 'linear-gradient(180deg, #818cf8 0%, #4338ca 100%)',
      bgLight: '#eef2ff',
      borderLight: '#c7d2fe',
      sub: `${salesSummary.invoiceCount} invoice(s)`
    },
    {
      key: 'quotationAmount',
      label: 'Quotation',
      fullLabel: 'Quotation Amount',
      value: Number(salesSummary.quotationAmount) || 0,
      color: '#d97706',
      gradient: 'linear-gradient(180deg, #fbbf24 0%, #d97706 100%)',
      bgLight: '#fffbeb',
      borderLight: '#fde68a',
      sub: `${salesSummary.quotationCount} quotation(s)`
    }
  ];

  const maxChartVal = Math.max(1, ...salesChartItems.map(item => item.value));
  const totalSalesMix = Math.max(0, (Number(salesSummary.productSalesAmount) || 0) + (Number(salesSummary.itServicesAmount) || 0));
  const productMixPct = totalSalesMix > 0 ? Math.round(((Number(salesSummary.productSalesAmount) || 0) / totalSalesMix) * 100) : 0;
  const serviceMixPct = totalSalesMix > 0 ? Math.max(0, 100 - productMixPct) : 0;

  // SVG Donut Geometry (r = 58 -> circumference = 2 * PI * 58 ≈ 364.42)
  const donutRadius = 58;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const productArcLen = totalSalesMix > 0 ? ((Number(salesSummary.productSalesAmount) || 0) / totalSalesMix) * donutCircumference : 0;
  const serviceArcLen = totalSalesMix > 0 ? Math.max(0, donutCircumference - productArcLen) : 0;

  return (
    <div className="animate-fade-in">
      {/* 0. Global Dashboard Company Selector */}
      <div
        className="card"
        style={{
          marginBottom: '20px',
          borderLeft: '4px solid var(--color-primary)'
        }}
      >
        <div className="card-body" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  backgroundColor: '#eff6ff',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Building2 size={18} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>
                  {activeSelectedCompany
                    ? `Viewing Dashboard: ${activeSelectedCompany.company_name}`
                    : 'Viewing Dashboard: All Companies (Combined)'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {activeSelectedCompany
                    ? `Showing only ${activeSelectedCompany.company_name} invoices, quotations, numbering (${activeSelectedCompany.doc_number_prefix || 'DOC'}/...), & analytics`
                    : 'Select a specific company to view isolated invoice counts, quotations, numbering sequences, and sales'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <select
                className="form-select"
                style={{ minWidth: '230px', fontWeight: 600 }}
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                aria-label="Select Company for Dashboard"
              >
                <option value="all">All Companies (Combined)</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.company_name} ({c.doc_number_prefix || 'DOC'})
                  </option>
                ))}
              </select>

              {onCreateInvoice && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onCreateInvoice('invoice')}
                    title="Create New Invoice (adds automatically to Total Invoice Value)"
                  >
                    <Plus size={14} />
                    New Invoice
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: '#f59e0b', color: '#b45309', backgroundColor: '#fffbeb' }}
                    onClick={() => onCreateInvoice('quotation')}
                    title="Create New Quotation (adds automatically to Total Quotation Value)"
                  >
                    <Plus size={14} />
                    New Quotation
                  </button>
                </>
              )}

              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onNavigate('billing')}
              >
                Open Billing
                <ArrowUpRight size={14} />
              </button>
            </div>
          </div>

          {companies.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                className={`btn btn-sm ${selectedCompanyId === 'all' ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '4px 11px', fontSize: '12px' }}
                onClick={() => setSelectedCompanyId('all')}
              >
                All Companies
              </button>
              {companies.map((c) => {
                const isSel = String(selectedCompanyId) === String(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`btn btn-sm ${isSel ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '4px 11px', fontSize: '12px' }}
                    onClick={() => setSelectedCompanyId(String(c.id))}
                  >
                    {c.company_name}
                    {c.doc_number_prefix ? ` (${c.doc_number_prefix})` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Total Invoices & Total Quotations Count Strip */}
      <div className="form-row" style={{ marginBottom: '20px' }}>
        <div
          className="stat-card"
          style={{ borderLeft: '4px solid #4f46e5', cursor: 'pointer' }}
          onClick={() => setDocListTab('invoice')}
          title="Click to filter company document list to Invoices"
        >
          <div className="stat-info">
            <span className="stat-label">
              Total Number of Invoices Created {activeSelectedCompany ? `(${activeSelectedCompany.doc_number_prefix || activeSelectedCompany.company_name})` : ''}
            </span>
            <span className="stat-value" style={{ color: '#4338ca' }}>
              {salesSummary.invoiceCount}
            </span>
            <span className="stat-subtext">
              Total Invoice Value: <strong>{formatCurrency(salesSummary.billAmount)}</strong> • {salesSummary.paidInvoiceCount} paid (Invoices only)
            </span>
          </div>
          <div className="stat-icon-box stat-icon-purple">
            <Receipt size={24} />
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderLeft: '4px solid #d97706', cursor: 'pointer' }}
          onClick={() => setDocListTab('quotation')}
          title="Click to filter company document list to Quotations"
        >
          <div className="stat-info">
            <span className="stat-label">
              Total Number of Quotations Created {activeSelectedCompany ? `(${activeSelectedCompany.doc_number_prefix || activeSelectedCompany.company_name})` : ''}
            </span>
            <span className="stat-value" style={{ color: '#b45309' }}>
              {salesSummary.quotationCount}
            </span>
            <span className="stat-subtext">
              Total Quotation Value: <strong>{formatCurrency(salesSummary.quotationAmount)}</strong> (Quotations only)
            </span>
          </div>
          <div className="stat-icon-box stat-icon-amber">
            <FileSpreadsheet size={24} />
          </div>
        </div>
      </div>

      {/* 0b. Sales & Billing Revenue Heading */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '14px'
        }}
      >
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
            Sales &amp; Billing Revenue {activeSelectedCompany ? `— ${activeSelectedCompany.company_name}` : ''}
          </h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
            Category-wise breakdown of Product Sales, IT Services, Total Bills, and Quotations
          </p>
        </div>
      </div>

      {/* 4 Individual Sales KPI Cards */}
      <div className="stats-grid" style={{ marginBottom: '22px' }}>
        <div className="stat-card" style={{ borderTop: '3px solid #10b981' }}>
          <div className="stat-info">
            <span className="stat-label">Product Sales Amount</span>
            <span className="stat-value" style={{ color: '#059669' }}>
              {formatCurrency(salesSummary.productSalesAmount)}
            </span>
            <span className="stat-subtext">
              {salesSummary.productLineCount} product item(s) sold
            </span>
          </div>
          <div className="stat-icon-box stat-icon-green">
            <Package size={24} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #2563eb' }}>
          <div className="stat-info">
            <span className="stat-label">IT Services Amount</span>
            <span className="stat-value" style={{ color: '#1d4ed8' }}>
              {formatCurrency(salesSummary.itServicesAmount)}
            </span>
            <span className="stat-subtext">
              {salesSummary.serviceLineCount} service item(s) billed
            </span>
          </div>
          <div className="stat-icon-box stat-icon-blue">
            <Laptop size={24} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #6366f1' }}>
          <div className="stat-info">
            <span className="stat-label">Total Invoice Value (Bills)</span>
            <span className="stat-value" style={{ color: '#4338ca' }}>
              {formatCurrency(salesSummary.billAmount)}
            </span>
            <span className="stat-subtext">
              {salesSummary.invoiceCount} invoice(s) • {salesSummary.paidInvoiceCount} paid
            </span>
          </div>
          <div className="stat-icon-box stat-icon-purple">
            <Receipt size={24} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #d97706' }}>
          <div className="stat-info">
            <span className="stat-label">Total Quotation Value</span>
            <span className="stat-value" style={{ color: '#b45309' }}>
              {formatCurrency(salesSummary.quotationAmount)}
            </span>
            <span className="stat-subtext">
              {salesSummary.quotationCount} quotation(s) &amp; estimates
            </span>
          </div>
          <div className="stat-icon-box stat-icon-amber">
            <FileSpreadsheet size={24} />
          </div>
        </div>
      </div>

      {/* Clean Visual Analytics Charts Row */}
      <div className="dashboard-two-col" style={{ marginBottom: '28px' }}>
        {/* Category Sales Bar Chart */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={18} style={{ color: 'var(--color-primary)' }} />
              <div>
                <h2>Sales &amp; Billing Comparison Chart</h2>
                <p>Individual totals across Product Sales, IT Services, Bills, and Quotations</p>
              </div>
            </div>
          </div>
          <div className="card-body">
            {/* Responsive Bar Chart Stage */}
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <div
                style={{
                  position: 'relative',
                  paddingTop: '12px',
                  paddingBottom: '8px',
                  minWidth: '460px'
                }}
              >
              {/* Grid + Bars Container */}
              <div
                style={{
                  position: 'relative',
                  height: '240px',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-around',
                  gap: '12px',
                  padding: '28px 12px 0 54px',
                  borderBottom: '1.5px solid #cbd5e1'
                }}
              >
                {/* Horizontal Y-Axis Guidelines */}
                {[100, 75, 50, 25, 0].map((pct) => (
                  <div
                    key={pct}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: `${pct === 0 ? 0 : (pct * 0.86)}%`,
                      borderTop: pct === 0 ? 'none' : '1px dashed #e2e8f0',
                      pointerEvents: 'none',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    <span
                      style={{
                        fontSize: '10.5px',
                        color: '#64748b',
                        fontWeight: 600,
                        width: '48px',
                        textAlign: 'right',
                        paddingRight: '6px',
                        transform: 'translateY(-50%)',
                        backgroundColor: '#ffffff'
                      }}
                    >
                      {formatCompactInr((maxChartVal * pct) / 100)}
                    </span>
                  </div>
                ))}

                {/* 4 Category Bars */}
                {salesChartItems.map((item) => {
                  const rawHeightPct = maxChartVal > 0 ? (item.value / maxChartVal) * 86 : 0;
                  const barHeightPct = item.value > 0 ? Math.max(4, rawHeightPct) : 1.5;

                  return (
                    <div
                      key={item.key}
                      style={{
                        flex: 1,
                        maxWidth: '120px',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        position: 'relative',
                        zIndex: 1
                      }}
                      title={`${item.fullLabel}: ${formatCurrency(item.value)} (${item.sub})`}
                    >
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: item.color,
                          marginBottom: '6px',
                          whiteSpace: 'nowrap',
                          textAlign: 'center'
                        }}
                      >
                        {formatCurrency(item.value)}
                      </span>
                      <div
                        style={{
                          width: '68%',
                          minWidth: '28px',
                          maxWidth: '58px',
                          height: `${barHeightPct}%`,
                          background: item.gradient,
                          borderRadius: '8px 8px 0 0',
                          boxShadow: `0 4px 12px -2px ${item.color}33`,
                          transition: 'height 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  gap: '12px',
                  padding: '10px 12px 0 54px'
                }}
              >
                {salesChartItems.map((item) => (
                  <div
                    key={item.key}
                    style={{
                      flex: 1,
                      maxWidth: '120px',
                      textAlign: 'center'
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                ))}
              </div>
              </div>
            </div>
          </div>
        </div>

        {/* Revenue Split Donut Chart */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={18} style={{ color: '#6366f1' }} />
              <div>
                <h2>Billing Revenue Mix</h2>
                <p>Product Sales vs IT Services share</p>
              </div>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            {/* Donut SVG */}
            <div style={{ position: 'relative', width: '160px', height: '160px' }}>
              <svg viewBox="0 0 150 150" width="160" height="160" style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx="75"
                  cy="75"
                  r={donutRadius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="18"
                />
                {totalSalesMix > 0 && (
                  <>
                    <circle
                      cx="75"
                      cy="75"
                      r={donutRadius}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="18"
                      strokeDasharray={`${serviceArcLen} ${donutCircumference}`}
                      strokeDashoffset={-productArcLen}
                      strokeLinecap="butt"
                    />
                    <circle
                      cx="75"
                      cy="75"
                      r={donutRadius}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="18"
                      strokeDasharray={`${productArcLen} ${donutCircumference}`}
                      strokeDashoffset="0"
                      strokeLinecap="butt"
                    />
                  </>
                )}
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: '12px'
                }}
              >
                <span style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Total Bills
                </span>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                  {formatCompactInr(salesSummary.billAmount)}
                </span>
              </div>
            </div>

            {/* Category Breakdown List */}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', padding: '7px 10px', borderRadius: '6px', backgroundColor: '#ecfdf5' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, color: '#065f46' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                  Product Sales ({productMixPct}%)
                </span>
                <strong style={{ color: '#065f46' }}>{formatCurrency(salesSummary.productSalesAmount)}</strong>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', padding: '7px 10px', borderRadius: '6px', backgroundColor: '#eff6ff' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, color: '#1e40af' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
                  IT Services ({serviceMixPct}%)
                </span>
                <strong style={{ color: '#1e40af' }}>{formatCurrency(salesSummary.itServicesAmount)}</strong>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', padding: '7px 10px', borderRadius: '6px', backgroundColor: '#fffbeb', borderTop: '1px solid #fde68a' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 600, color: '#92400e' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#d97706' }} />
                  Quotation Pipeline
                </span>
                <strong style={{ color: '#92400e' }}>{formatCurrency(salesSummary.quotationAmount)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Separate Tracking: Product Details & Values (Independent of Invoice & Quotation Totals) */}
      <div className="card" style={{ marginBottom: '26px', borderTop: '3px solid #10b981' }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#ecfdf5',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Package size={18} />
            </div>
            <div>
              <h2>Product Details &amp; Values (Separate Tracking)</h2>
              <p>
                Products tracked independently with separate Invoiced vs Quoted quantities &amp; values (never mixed into Quotation/Invoice totals)
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: '180px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ paddingLeft: '30px' }}
                placeholder="Search product name..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </div>

            <div className="billing-filter-pills">
              <button
                type="button"
                className={`btn btn-sm ${productTrackTab === 'all' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setProductTrackTab('all')}
              >
                All ({(salesSummary.productDetails || []).length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${productTrackTab === 'invoiced' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setProductTrackTab('invoiced')}
              >
                Invoiced
              </button>
              <button
                type="button"
                className={`btn btn-sm ${productTrackTab === 'quoted' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setProductTrackTab('quoted')}
              >
                Quoted
              </button>
            </div>
          </div>
        </div>

        {/* Product Summary Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
            gap: '12px',
            padding: '14px 20px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid var(--border-light)'
          }}
        >
          <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Products Tracked
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
              {salesSummary.uniqueProductCount || 0}
            </div>
          </div>

          <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#065f46', textTransform: 'uppercase' }}>
              Invoiced Product Value (Base)
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#059669', marginTop: '2px' }}>
              {formatCurrency(salesSummary.invoicedProductValue || 0)}
            </div>
            <div style={{ fontSize: '11px', color: '#047857' }}>
              {salesSummary.invoicedProductQty || 0} unit(s) across Invoices
            </div>
          </div>

          <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>
              Quoted Product Value (Base)
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#b45309', marginTop: '2px' }}>
              {formatCurrency(salesSummary.quotedProductValue || 0)}
            </div>
            <div style={{ fontSize: '11px', color: '#b45309' }}>
              {salesSummary.quotedProductQty || 0} unit(s) across Quotations
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th style={{ textAlign: 'right' }}>Invoiced Qty</th>
                <th style={{ textAlign: 'right' }}>Invoiced Product Value</th>
                <th style={{ textAlign: 'right' }}>Quoted Qty</th>
                <th style={{ textAlign: 'right' }}>Quoted Product Value</th>
                <th style={{ textAlign: 'right' }}>Avg Unit Price</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    Loading product breakdown...
                  </td>
                </tr>
              ) : filteredProductDetails.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                    No product items found{activeSelectedCompany ? ` for ${activeSelectedCompany.company_name}` : ''}.
                  </td>
                </tr>
              ) : (
                filteredProductDetails.map((prod) => (
                  <tr key={prod.productName}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{prod.productName}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {prod.invoicedDocs} invoice(s) • {prod.quotedDocs} quotation(s)
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: '#065f46' }}>
                      {prod.invoicedQty}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                      {formatCurrency(prod.invoicedValue)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: '#92400e' }}>
                      {prod.quotedQty}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: '#b45309' }}>
                      {formatCurrency(prod.quotedValue)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: '#334155' }}>
                      {formatCurrency(prod.avgUnitPrice)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Company-Specific Invoices & Quotations Details Section */}
      <div className="card" style={{ marginBottom: '26px' }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2>
              {activeSelectedCompany
                ? `${activeSelectedCompany.company_name} — Invoices & Quotations`
                : 'All Companies — Invoices & Quotations'}
            </h2>
            <p>
              {activeSelectedCompany
                ? `Showing ${filteredCompanyDocs.length} document(s) created exclusively under ${activeSelectedCompany.company_name}`
                : `Showing ${filteredCompanyDocs.length} document(s) across all companies`}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: '190px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ paddingLeft: '30px' }}
                placeholder="Search doc # or client..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
              />
            </div>

            <div className="billing-filter-pills">
              <button
                type="button"
                className={`btn btn-sm ${docListTab === 'all' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setDocListTab('all')}
              >
                All ({companyDocs.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${docListTab === 'invoice' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setDocListTab('invoice')}
              >
                Invoices ({salesSummary.invoiceCount})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${docListTab === 'quotation' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={() => setDocListTab('quotation')}
              >
                Quotations ({salesSummary.quotationCount})
              </button>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Doc #</th>
                <th>Type</th>
                <th>Company</th>
                <th>Client / Customer</th>
                <th>Items / Services</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'right' }}>Preview</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                    Loading company documents...
                  </td>
                </tr>
              ) : filteredCompanyDocs.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    No invoices or quotations found{activeSelectedCompany ? ` for ${activeSelectedCompany.company_name}` : ''}.
                  </td>
                </tr>
              ) : (
                filteredCompanyDocs.map((doc) => {
                  const isQuotation = String(doc.doc_type || '').trim().toLowerCase() === 'quotation';
                  let items = [];
                  if (Array.isArray(doc.items)) items = doc.items;
                  else if (typeof doc.items === 'string') {
                    try { items = JSON.parse(doc.items); } catch { items = []; }
                  }
                  const firstTitle = items[0]?.service_title || items[0]?.product_name || 'Item';

                  return (
                    <tr key={doc.id}>
                      <td>
                        <span
                          style={{ fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}
                          onClick={() => onPreviewInvoice && onPreviewInvoice(doc)}
                        >
                          {doc.doc_number}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            backgroundColor: isQuotation ? '#fef3c7' : '#e0e7ff',
                            color: isQuotation ? '#92400e' : '#3730a3'
                          }}
                        >
                          {isQuotation ? 'Quotation' : 'Invoice'}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                        {doc.company_name || '—'}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '12.5px' }}>{doc.client_name}</div>
                        {doc.client_company && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{doc.client_company}</div>
                        )}
                      </td>
                      <td style={{ fontSize: '12px' }}>
                        {firstTitle}
                        {items.length > 1 && (
                          <span style={{ color: 'var(--text-muted)' }}> (+{items.length - 1} more)</span>
                        )}
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {formatDate(doc.issue_date)}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatCurrency(doc.grand_total || 0, doc.currency_symbol || '₹')}
                      </td>
                      <td style={{ textAlign: 'center', fontSize: '11.5px', textTransform: 'capitalize', fontWeight: 600 }}>
                        {doc.status}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onPreviewInvoice && onPreviewInvoice(doc)}
                        >
                          <Eye size={13} />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vehicle Service & Insurance Automatic Reminders Alert Bar */}
      {(vehicleSummary.totalVehicles > 0 || (vehicleSummary.upcomingReminders && vehicleSummary.upcomingReminders.length > 0)) && (
        <div
          className="card"
          style={{
            marginBottom: '26px',
            borderLeft: `4px solid ${vehicleSummary.upcomingReminders?.length > 0 ? '#f59e0b' : '#10b981'}`
          }}
        >
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px', padding: '14px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '8px',
                  backgroundColor: vehicleSummary.upcomingReminders?.length > 0 ? '#fef3c7' : '#eff6ff',
                  color: vehicleSummary.upcomingReminders?.length > 0 ? '#b45309' : '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {vehicleSummary.upcomingReminders?.length > 0 ? <Bell size={17} /> : <Car size={17} />}
              </div>
              <div>
                <h2 style={{ fontSize: '15px', margin: 0 }}>
                  Vehicle Fleet &amp; Upcoming Reminders ({vehicleSummary.totalVehicles} Vehicle{vehicleSummary.totalVehicles === 1 ? '' : 's'})
                </h2>
                <p style={{ fontSize: '12px', margin: 0, color: 'var(--text-secondary)' }}>
                  {vehicleSummary.upcomingReminders?.length > 0
                    ? `${vehicleSummary.upcomingReminders.length} automatic service / insurance alert(s) requiring attention`
                    : 'All vehicle services and insurance policies are up to date'}
                </p>
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('vehicles')}>
              Manage Vehicles
              <ArrowUpRight size={14} />
            </button>
          </div>

          {vehicleSummary.upcomingReminders?.length > 0 && (
            <div className="card-body" style={{ padding: '12px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
              {vehicleSummary.upcomingReminders.slice(0, 4).map((rem, idx) => {
                const isDanger = rem.severity === 'danger';
                return (
                  <div
                    key={`${rem.vehicle_id}-${rem.type}-${idx}`}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: isDanger ? '#fef2f2' : '#fffbeb',
                      border: `1px solid ${isDanger ? '#fecaca' : '#fde68a'}`,
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                    onClick={() => onNavigate('vehicles')}
                  >
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {rem.vehicle_number} — {rem.vehicle_name}
                    </div>
                    <div style={{ color: isDanger ? '#b91c1c' : '#b45309', fontWeight: 600, marginTop: '3px' }}>
                      <AlertTriangle size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      {rem.label}: {rem.message}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 1. Workforce & Payroll Overview Section */}
      <div style={{ marginBottom: '12px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
          Workforce &amp; Payroll Overview
        </h2>
      </div>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Total Employees</span>
            <span className="stat-value">{stats.totalEmployees}</span>
            <span className="stat-subtext" style={{ color: 'var(--color-success)' }}>
              ● {stats.activeEmployees} Active on payroll
            </span>
          </div>
          <div className="stat-icon-box stat-icon-blue">
            <Users size={24} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Est. Monthly Payroll</span>
            <span className="stat-value">{formatCurrency(stats.totalMonthlyBasePayroll)}</span>
            <span className="stat-subtext">Sum of active base salaries</span>
          </div>
          <div className="stat-icon-box stat-icon-green">
            <IndianRupee size={24} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">{getMonthName(currentMonth)} Net Disbursed</span>
            <span className="stat-value">{formatCurrency(payrollSummary.totalNet)}</span>
            <span className="stat-subtext">{payrollSummary.count} payslips generated</span>
          </div>
          <div className="stat-icon-box stat-icon-amber">
            <TrendingUp size={24} />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-info">
            <span className="stat-label">Tax & Deductions</span>
            <span className="stat-value">{formatCurrency(payrollSummary.totalDeductions)}</span>
            <span className="stat-subtext">PF, PT, TDS withheld</span>
          </div>
          <div className="stat-icon-box stat-icon-purple">
            <FileText size={24} />
          </div>
        </div>
      </div>

      {/* 2. Middle Row: Quick Actions & Department Breakdown */}
      <div className="dashboard-two-col" style={{ marginBottom: '28px' }}>
        {/* Quick Launchpad */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2>Quick Actions</h2>
              <p>Common payroll operations and employee onboarding</p>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: '#f8fafc',
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onClick={() => onNavigate('payroll')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Generate Monthly Payslips</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Calculate earnings, deductions and issue PDF slips</div>
                </div>
              </div>
              <ArrowUpRight size={18} color="var(--text-muted)" />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: '#f8fafc',
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onClick={() => onNavigate('employees')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '6px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Manage Employee Directory</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Add employees, view profiles, and manage salary structure</div>
                </div>
              </div>
              <ArrowUpRight size={18} color="var(--text-muted)" />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: '#f8fafc',
                border: '1px solid var(--border-light)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onClick={() => onNavigate('settings')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '6px', background: '#fffbeb', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>Customize Company Letterhead</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Set company details and authorized signatures</div>
                </div>
              </div>
              <ArrowUpRight size={18} color="var(--text-muted)" />
            </div>
          </div>
        </div>

        {/* Role Distribution */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2>Workforce by Role</h2>
              <p>Employees grouped by their role</p>
            </div>
          </div>
          <div className="card-body">
            {Object.keys(stats.departmentDistribution || {}).length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
                No role data available
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {Object.entries(stats.departmentDistribution).map(([roleName, count]) => {
                  const percent = Math.round((count / (stats.totalEmployees || 1)) * 100);
                  return (
                    <div key={roleName}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                        <span>{roleName}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{count} staff ({percent}%)</span>
                      </div>
                      <div style={{ height: '7px', background: '#f1f5f9', borderRadius: '99px', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${percent}%`,
                            background: 'linear-gradient(90deg, #3b82f6 0%, #1d4ed8 100%)',
                            borderRadius: '99px'
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Recent Payslips Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Recent Salary Slips</h2>
            <p>Recently generated payroll records and disbursements</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('payroll')}>
            View All Slips
          </button>
        </div>
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Slip No.</th>
                <th>Employee</th>
                <th>Month / Year</th>
                <th>Gross Earnings</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {recentSlips.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No salary slips have been generated yet.
                  </td>
                </tr>
              ) : (
                recentSlips.map(slip => (
                  <tr key={slip.id}>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--color-primary)' }}>
                        {slip.slip_number}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{slip.employee_name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{slip.employee_code} • {slip.role || slip.designation || 'Staff'}</div>
                    </td>
                    <td>{getMonthName(slip.month)} {slip.year}</td>
                    <td>{formatCurrency(slip.gross_earnings)}</td>
                    <td style={{ color: '#dc2626' }}>{formatCurrency(slip.total_deductions)}</td>
                    <td>
                      <strong style={{ color: '#059669' }}>{formatCurrency(slip.net_salary)}</strong>
                    </td>
                    <td>
                      <span className="badge badge-paid" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Lock size={11} /> Issued & Locked
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => onPreviewSlip(slip)}
                        title="View Official Salary Slip"
                      >
                        <Eye size={13} />
                        View Slip
                      </button>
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
