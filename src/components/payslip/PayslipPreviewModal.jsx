/**
 * @file PayslipPreviewModal.jsx
 * @description Interactive Modal for inspecting, printing, and exporting salary slips to PDF.
 */

import React, { useState } from 'react';
import { X, Printer, Download, ExternalLink, Loader2 } from 'lucide-react';
import PayslipDocument from './PayslipDocument';
import { exportElementToPdf } from '../../utils/pdfExport';
import { getMonthName } from '../../utils/formatters';
import { payrollService } from '../../services/payrollService';

export default function PayslipPreviewModal({ isOpen, onClose, payroll, employee, company, companies = [] }) {
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen || !payroll) return null;

  const emp = employee || payroll.employee || {};
  const monthName = getMonthName(payroll.month);
  const employeeName = (emp.employee_name || `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || payroll.employee_name || 'Employee').replace(/\s+/g, '_');
  const fileName = `Salary_Slip_${employeeName}_${monthName}_${payroll.year}.pdf`;

  // Direct Browser Native Print
  const handlePrint = () => {
    window.print();
  };

  // Open dedicated server-side printable HTML page in new window
  const handleOpenPrintWindow = () => {
    if (payroll.id) {
      window.open(payrollService.getPrintHtmlUrl(payroll.id), '_blank');
    }
  };

  // Client-Side PDF Generation via fixed-desktop off-screen clone (consistent on mobile & desktop)
  const handleDownloadPdf = async () => {
    try {
      setIsExporting(true);
      await exportElementToPdf({
        elementId: 'payslip-document-to-export',
        fileName,
        desktopWidth: 800,
        marginMm: 6,
        singlePageOnly: true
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
        style={{ maxWidth: '940px' }}
      >
        <div className="modal-header">
          <div>
            <h3>Salary Slip Preview</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {monthName} {payroll.year}
            </p>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ backgroundColor: '#f1f5f9', padding: '16px' }}>
          <div className="mobile-scroll-hint">
            Swipe horizontally to inspect full A4 payslip · PDF downloads in full A4 layout
          </div>
          <div className="document-preview-wrapper">
            <PayslipDocument payroll={payroll} employee={emp} company={company} companies={companies} />
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={handleOpenPrintWindow} title="Open standalone HTML print view">
            <ExternalLink size={16} />
            Open Fullpage
          </button>
          <button className="btn btn-outline" onClick={handlePrint}>
            <Printer size={16} />
            Print
          </button>
          <button
            className="btn btn-primary"
            onClick={handleDownloadPdf}
            disabled={isExporting}
          >
            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {isExporting ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>
    </div>
  );
}
