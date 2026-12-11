/**
 * @file InvoicePreviewModal.jsx
 * @description Modal dialog for inspecting, printing, and exporting IT Quotations and Invoices to PDF.
 */

import React, { useState } from 'react';
import { X, Printer, Download, ExternalLink, Loader2, ArrowRightLeft } from 'lucide-react';
import InvoiceDocument from './InvoiceDocument';
import { exportElementToPdf } from '../../utils/pdfExport';
import { invoiceService } from '../../services/invoiceService';

export default function InvoicePreviewModal({
  isOpen,
  onClose,
  invoice,
  company,
  companies = [],
  onConvertToInvoice
}) {
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !invoice) return null;

  const isQuotation = String(invoice.doc_type || '').trim().toLowerCase() === 'quotation';
  const safeDocNumber = String(invoice.doc_number || 'DOC').replace(/[\\/:*?"<>|]+/g, '-');
  const fileName = `${isQuotation ? 'Quotation' : 'Invoice'}_${safeDocNumber}_${(invoice.client_name || 'Client').replace(/\s+/g, '_')}.pdf`;

  // Native browser print
  const handlePrint = () => {
    window.print();
  };

  // Open dedicated server-side printable HTML page in new window
  const handleOpenPrintWindow = () => {
    if (invoice.id) {
      window.open(invoiceService.getPrintUrl(invoice.id), '_blank');
    }
  };

  // Client-Side PDF Generation via fixed-desktop off-screen clone (consistent on mobile & desktop)
  const handleDownloadPdf = async () => {
    try {
      setIsExporting(true);
      await exportElementToPdf({
        elementId: 'billing-document-to-export',
        fileName,
        desktopWidth: 800,
        marginMm: 5,
        singlePageOnly: false
      });
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Unable to generate PDF automatically. You can use the Print button to Save as PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box large"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '940px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
      >
        <div className="modal-header modal-header-responsive" style={{ padding: '16px 20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '18px', margin: 0 }}>
                {isQuotation ? 'Quotation Preview' : 'Invoice Preview'}
              </h2>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '4px',
                  backgroundColor: invoice.bill_type === 'gst' ? '#eff6ff' : '#ecfdf5',
                  color: invoice.bill_type === 'gst' ? '#1d4ed8' : '#065f46',
                  border: `1px solid ${invoice.bill_type === 'gst' ? '#bfdbfe' : '#a7f3d0'}`
                }}
              >
                {invoice.bill_type === 'gst'
                  ? (isQuotation ? 'GST Quotation' : 'GST Invoice')
                  : (isQuotation ? 'Standard Quotation' : 'Non-GST Invoice')}
              </span>
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              {invoice.doc_number} • {invoice.client_company || invoice.client_name}
            </p>
          </div>

          <div className="preview-modal-actions">
            {isQuotation && onConvertToInvoice && invoice.status !== 'accepted' && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onConvertToInvoice(invoice)}
                title="Convert this quotation into an official invoice"
              >
                <ArrowRightLeft size={14} />
                Convert to Invoice
              </button>
            )}

            <button
              className="btn btn-outline btn-sm"
              onClick={handleOpenPrintWindow}
              title="Open full page view"
            >
              <ExternalLink size={14} />
              Open Print Window
            </button>

            <button
              className="btn btn-outline btn-sm"
              onClick={handlePrint}
              title="Print document directly"
            >
              <Printer size={14} />
              Print
            </button>

            <button
              className="btn btn-primary btn-sm"
              onClick={handleDownloadPdf}
              disabled={isExporting}
            >
              {isExporting ? (
                <>
                  <Loader2 size={14} className="spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <Download size={14} />
                  Download PDF
                </>
              )}
            </button>

            <button className="icon-btn" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          className="modal-body"
          style={{
            padding: '16px',
            backgroundColor: '#f1f5f9',
            overflowY: 'auto'
          }}
        >
          <div className="mobile-scroll-hint">
            Swipe horizontally to inspect full A4 document · PDF downloads in full A4 layout
          </div>
          <div className="document-preview-wrapper">
            <InvoiceDocument
              id="billing-document-to-export"
              invoice={invoice}
              company={company}
              companies={companies}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

