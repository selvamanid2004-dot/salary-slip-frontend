/**
 * @file VendorReportPreviewModal.jsx
 * @description Preview, Print, and PDF Export modal for Vendor-Wise Payment Reports.
 */

import React, { useState } from 'react';
import { X, Printer, Download, ExternalLink, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { formatCurrency } from '../../utils/formatters';
import { vendorService } from '../../services/vendorService';

export default function VendorReportPreviewModal({
  isOpen,
  onClose,
  report,
  company
}) {
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !report) return null;

  const { summary, vendorBreakdown = [], transactions = [], filters = {} } = report;
  const currency = company?.currency_symbol || '₹';

  const formatDate = (dStr) => {
    if (!dStr) return '—';
    try {
      return new Date(dStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dStr;
    }
  };

  const handleOpenPrintWindow = () => {
    window.open(vendorService.getReportPrintUrl(filters), '_blank');
  };

  const handleDownloadPdf = async () => {
    const element = document.getElementById('vendor-report-to-export');
    if (!element) return;

    try {
      setIsExporting(true);
      const targetWidth = element.offsetWidth || 800;
      const targetHeight = element.scrollHeight || element.offsetHeight;

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        width: targetWidth,
        height: targetHeight,
        windowWidth: targetWidth,
        windowHeight: targetHeight
      });

      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 8;
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;
      const mmPerPixel = printableWidth / canvas.width;
      const totalCanvasHeightMm = canvas.height * mmPerPixel;
      const pageCanvasHeight = Math.floor(printableHeight / mmPerPixel);

      if (totalCanvasHeightMm <= printableHeight + 5) {
        pdf.addImage(
          canvas.toDataURL('image/png'),
          'PNG',
          margin,
          margin,
          printableWidth,
          Math.min(printableHeight, totalCanvasHeightMm),
          undefined,
          'FAST'
        );
      } else {
        let renderedPixelsY = 0;
        let pageIndex = 0;
        while (renderedPixelsY < canvas.height) {
          if (pageIndex > 0) pdf.addPage();
          const currentSliceHeight = Math.min(pageCanvasHeight, canvas.height - renderedPixelsY);
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = currentSliceHeight;
          const ctx = sliceCanvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(canvas, 0, renderedPixelsY, canvas.width, currentSliceHeight, 0, 0, canvas.width, currentSliceHeight);
          pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, margin, printableWidth, currentSliceHeight * mmPerPixel, undefined, 'FAST');
          renderedPixelsY += currentSliceHeight;
          pageIndex += 1;
        }
      }

      pdf.save(`Vendor_Payment_Report_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error('Vendor Report PDF error:', err);
      handleOpenPrintWindow();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '920px', maxHeight: '94vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header no-print">
          <div>
            <h2 style={{ fontSize: '18px', margin: 0 }}>Vendor-Wise Payment Report Preview</h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              {summary.vendorCount} vendor(s) • {summary.transactionCount} payment transaction(s)
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleOpenPrintWindow}>
              <ExternalLink size={14} />
              Print View
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <Printer size={14} />
              Print
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadPdf} disabled={isExporting}>
              {isExporting ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
              {isExporting ? 'Generating PDF...' : 'Download PDF'}
            </button>
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', background: '#f1f5f9', padding: '20px' }}>
          <div
            id="vendor-report-to-export"
            style={{
              width: '800px',
              margin: '0 auto',
              background: '#ffffff',
              padding: '32px 36px',
              borderRadius: '4px',
              boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
              fontFamily: '"Times New Roman", Times, serif',
              color: '#111827'
            }}
          >
            {/* Letterhead */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #1e3a8a', paddingBottom: '12px', marginBottom: '18px' }}>
              <div>
                <h1 style={{ fontSize: '20px', margin: 0, color: '#0f172a' }}>{company?.company_name || 'WorkPulse Enterprise'}</h1>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                  {company?.address || [company?.address_line1, company?.city, company?.state].filter(Boolean).join(', ')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#1e3a8a', textTransform: 'uppercase' }}>
                  Vendor Payment Report
                </div>
                <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
                  Generated: {formatDate(report.generatedAt)}
                </div>
                {(filters.from_date || filters.to_date) && (
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>
                    Period: {filters.from_date ? formatDate(filters.from_date) : 'Start'} – {filters.to_date ? formatDate(filters.to_date) : 'Today'}
                  </div>
                )}
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '20px' }}>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', background: '#f8fafc' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b' }}>VENDORS</div>
                <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px' }}>{summary.vendorCount}</div>
              </div>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', background: '#f8fafc' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b' }}>TOTAL PAYABLE</div>
                <div style={{ fontSize: '15px', fontWeight: 700, marginTop: '2px' }}>{formatCurrency(summary.totalPayable, currency)}</div>
              </div>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', background: '#f0fdf4' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#166534' }}>TOTAL PAID</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#15803d', marginTop: '2px' }}>
                  {formatCurrency(filters.from_date || filters.to_date ? summary.totalPaidInPeriod : summary.totalPaidAllTime, currency)}
                </div>
              </div>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '10px', background: '#fef2f2' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#991b1b' }}>PENDING BALANCE</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#dc2626', marginTop: '2px' }}>{formatCurrency(summary.totalPending, currency)}</div>
              </div>
            </div>

            {/* Vendor Breakdown Table */}
            <h3 style={{ fontSize: '13.5px', fontWeight: 700, borderLeft: '3px solid #1e3a8a', paddingLeft: '8px', margin: '0 0 8px 0' }}>
              Vendor-Wise Balance Summary
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', marginBottom: '20px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Code</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Vendor &amp; Company</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>Total Payable</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>Amount Paid</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>Pending Balance</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {vendorBreakdown.map(v => (
                  <tr key={v.id}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', fontWeight: 700 }}>{v.vendor_code}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>
                      <strong>{v.vendor_name}</strong>{v.company_name ? ` (${v.company_name})` : ''}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>{formatCurrency(v.total_payable, currency)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', color: '#15803d', fontWeight: 700 }}>{formatCurrency(v.total_paid, currency)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', color: v.pending_balance > 0 ? '#dc2626' : '#475569', fontWeight: 700 }}>{formatCurrency(v.pending_balance, currency)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center', fontWeight: 700 }}>{v.payment_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Transactions Table */}
            <h3 style={{ fontSize: '13.5px', fontWeight: 700, borderLeft: '3px solid #1e3a8a', paddingLeft: '8px', margin: '0 0 8px 0' }}>
              Transaction Details ({transactions.length})
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Receipt #</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Date</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Vendor</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Method</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>Reference / Desc</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right' }}>Paid</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ border: '1px solid #cbd5e1', padding: '14px', textAlign: 'center', color: '#64748b' }}>
                      No transactions in this selection.
                    </td>
                  </tr>
                ) : (
                  transactions.map(tx => (
                    <tr key={tx.id}>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', fontWeight: 700 }}>{tx.receipt_number}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px' }}>{formatDate(tx.payment_date)}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px' }}>{tx.vendor_name}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px' }}>{tx.payment_method}</td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px' }}>
                        {[tx.transaction_ref, tx.invoice_ref, tx.description].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td style={{ border: '1px solid #cbd5e1', padding: '5px 8px', textAlign: 'right', fontWeight: 700, color: '#15803d' }}>
                        {formatCurrency(tx.amount_paid, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
