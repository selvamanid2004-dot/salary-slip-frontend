/**
 * @file vendorRecordPdf.js
 * @description Generates a detailed, print-ready A4 PDF for an Enhanced Vendor Payment Record,
 * including complete vendor details, detailed transaction/payment/due date timeline,
 * quantity & pricing summary, installment payment history table, and notes.
 */

import jsPDF from 'jspdf';
import { formatDetailedDate, formatDateTime, getDueDateStatusText } from './formatters';

function formatAmount(amount) {
  const num = Number(amount) || 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
  return `Rs. ${formatted}`;
}

export function downloadVendorRecordPdf(record) {
  if (!record) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2; // 178mm
  const labelColWidth = 56;
  const valueColWidth = contentWidth - labelColWidth; // 122mm
  const cellPadX = 4;
  const lineHeight = 5;

  let cursorY = 18;

  const ensureSpace = (needed) => {
    if (cursorY + needed > pageHeight - 18) {
      doc.addPage();
      cursorY = 18;
    }
  };

  // Document Header Banner
  doc.setFillColor(30, 58, 138); // #1e3a8a
  doc.rect(marginX, cursorY, contentWidth, 18, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('VENDOR PAYMENT RECORD', marginX + 6, cursorY + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(219, 234, 254);
  const statusLabel = record.is_overdue ? `OVERDUE (${record.days_overdue}d)` : String(record.payment_status || 'Pending').toUpperCase();
  doc.text(`Record #VPR-${record.id || 'NEW'}   |   Bill Ref: ${record.bill_reference || 'N/A'}`, marginX + 6, cursorY + 14);
  doc.setFont('helvetica', 'bold');
  doc.text(`STATUS: ${statusLabel}`, pageWidth - marginX - 6, cursorY + 11, { align: 'right' });

  cursorY += 24;

  const drawSectionHeader = (title) => {
    ensureSpace(12);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.rect(marginX, cursorY, contentWidth, 8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138);
    doc.text(title.toUpperCase(), marginX + cellPadX, cursorY + 5.5);
    cursorY += 8;
  };

  const drawKeyValueRows = (rows) => {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);

    rows.forEach((row) => {
      doc.setFont('helvetica', row.highlight || row.isAmount ? 'bold' : 'normal');
      doc.setFontSize(row.highlight ? 10.5 : 9.5);

      const wrappedLines = doc.splitTextToSize(String(row.value || '—'), valueColWidth - cellPadX * 2);
      const rowHeight = Math.max(9.5, wrappedLines.length * lineHeight + 4.5);

      ensureSpace(rowHeight);

      doc.setFillColor(row.highlight ? 241 : 248, row.highlight ? 245 : 250, row.highlight ? 249 : 252);
      doc.rect(marginX, cursorY, labelColWidth, rowHeight, 'FD');

      if (row.highlight) {
        if (row.highlightRed) {
          doc.setFillColor(254, 242, 242);
        } else {
          doc.setFillColor(236, 253, 245);
        }
      } else {
        doc.setFillColor(255, 255, 255);
      }
      doc.rect(marginX + labelColWidth, cursorY, valueColWidth, rowHeight, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(row.label, marginX + cellPadX, cursorY + 6);

      doc.setFont('helvetica', row.highlight || row.isAmount ? 'bold' : 'normal');
      doc.setFontSize(row.highlight ? 10.5 : 9.5);
      if (row.color) {
        doc.setTextColor(row.color[0], row.color[1], row.color[2]);
      } else {
        doc.setTextColor(15, 23, 42);
      }

      wrappedLines.forEach((line, idx) => {
        doc.text(line, marginX + labelColWidth + cellPadX, cursorY + 6 + idx * lineHeight);
      });

      cursorY += rowHeight;
    });
  };

  const productPrice = Number(record.product_price) || 0;
  const gstEnabled = Boolean(record.gst_enabled);
  const gstPercentage = gstEnabled ? (Number(record.gst_percentage) || 0) : 0;
  const gstAmount = gstEnabled
    ? (record.gst_amount !== undefined ? Number(record.gst_amount) : Math.round((productPrice * gstPercentage) / 100 * 100) / 100)
    : 0;
  const finalTotal = record.final_total !== undefined && record.final_total !== null
    ? Number(record.final_total)
    : Math.round((productPrice + gstAmount) * 100) / 100;
  const advancePaid = Number(record.advance_paid_amount) || 0;
  const outstandingBalance =
    record.outstanding_balance !== undefined && record.outstanding_balance !== null
      ? Number(record.outstanding_balance)
      : Math.max(0, finalTotal - advancePaid);
  const qty = Number(record.quantity) || 1;
  const unit = record.unit || 'Unit';
  const unitPrice = Number(record.unit_price) || (qty > 0 ? productPrice / qty : productPrice);

  // 1. Vendor Information
  drawSectionHeader('Vendor Details');
  drawKeyValueRows([
    {
      label: 'Vendor Name',
      value: record.vendor_company
        ? `${record.vendor_name || '—'}  (${record.vendor_company})`
        : String(record.vendor_name || '—')
    },
    {
      label: 'Contact Details',
      value: [record.mobile_number ? `Mobile: ${record.mobile_number}` : '', record.email ? `Email: ${record.email}` : '']
        .filter(Boolean)
        .join('   |   ') || '—'
    },
    {
      label: 'GSTIN / Bill Ref',
      value: `GSTIN: ${record.gst_number || 'Not Provided'}   |   Vendor Bill Ref: ${record.bill_reference || 'N/A'}`
    },
    {
      label: 'Vendor Address',
      value: String(record.address || '—')
    }
  ]);

  cursorY += 5;

  // 2. Detailed Dates & Timeline
  const dueStatusText = getDueDateStatusText(record);
  drawSectionHeader('Detailed Date Tracking');
  drawKeyValueRows([
    {
      label: 'Transaction Date',
      value: record.transaction_date
        ? `${formatDetailedDate(record.transaction_date)}  (${record.transaction_date})`
        : '—'
    },
    {
      label: 'Latest Payment Date',
      value: record.payment_date
        ? `${formatDetailedDate(record.payment_date)}  (${record.payment_date})`
        : 'No payment recorded yet'
    },
    {
      label: 'Payment Due Date',
      value: record.due_date
        ? `${formatDetailedDate(record.due_date)}  (${record.due_date})${dueStatusText ? `  —  ${dueStatusText}` : ''}`
        : `Not Specified${dueStatusText ? ` (${dueStatusText})` : ''}`,
      color: record.is_overdue ? [185, 28, 28] : [15, 23, 42]
    },
    {
      label: 'Record Audit Timestamps',
      value: `Created: ${formatDateTime(record.created_at)}   |   Updated: ${formatDateTime(record.updated_at || record.created_at)}`
    }
  ]);

  cursorY += 5;

  // 3. Transaction & Financial Breakdown
  drawSectionHeader('Product, GST & Payment Summary');
  drawKeyValueRows([
    { label: 'Product / Service', value: String(record.product_name || '—') },
    {
      label: 'Quantity & Unit Price',
      value: `${qty} ${unit}   @   ${formatAmount(unitPrice)} / ${unit}`
    },
    {
      label: 'Payment Mode & Ref',
      value: `${record.payment_mode || 'Bank Transfer'}${record.payment_reference ? `   |   Ref / UTR: ${record.payment_reference}` : ''}`
    },
    { label: 'Product Price (Base)', value: formatAmount(productPrice), isAmount: true, color: [15, 23, 42] },
    {
      label: 'GST Option & Rate',
      value: gstEnabled ? `Enabled  (${gstPercentage}% GST Applied)` : 'Disabled (No GST Applied)',
      color: gstEnabled ? [30, 58, 138] : [100, 116, 139]
    },
    {
      label: 'GST Amount',
      value: gstEnabled ? formatAmount(gstAmount) : 'Rs. 0.00',
      isAmount: true,
      color: gstEnabled ? [30, 58, 138] : [100, 116, 139]
    },
    { label: 'Final Total Amount', value: formatAmount(finalTotal), isAmount: true, color: [15, 23, 42] },
    { label: 'Total Paid / Advance', value: formatAmount(advancePaid), isAmount: true, color: [6, 95, 70] },
    {
      label: 'Outstanding Balance',
      value: formatAmount(outstandingBalance),
      isAmount: true,
      highlight: true,
      highlightRed: outstandingBalance > 0,
      color: outstandingBalance > 0 ? [185, 28, 28] : [6, 95, 70]
    }
  ]);

  // 4. Installment / Payment History Table
  const history = Array.isArray(record.payment_history) ? record.payment_history : [];
  if (history.length > 0) {
    cursorY += 6;
    drawSectionHeader(`Payment Transaction History (${history.length} ${history.length === 1 ? 'Entry' : 'Entries'})`);

    const cols = [
      { title: '#', width: 10, align: 'center' },
      { title: 'Payment Date', width: 36, align: 'left' },
      { title: 'Mode', width: 28, align: 'left' },
      { title: 'Reference / UTR', width: 34, align: 'left' },
      { title: 'Notes', width: 38, align: 'left' },
      { title: 'Amount', width: 32, align: 'right' }
    ];

    ensureSpace(16);
    doc.setFillColor(30, 41, 59);
    doc.setDrawColor(148, 163, 184);
    let colX = marginX;
    cols.forEach((c) => {
      doc.rect(colX, cursorY, c.width, 8, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      const tx = c.align === 'right' ? colX + c.width - 3 : c.align === 'center' ? colX + c.width / 2 : colX + 3;
      doc.text(c.title, tx, cursorY + 5.5, { align: c.align === 'left' ? undefined : c.align });
      colX += c.width;
    });
    cursorY += 8;

    history.forEach((item, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const noteLines = doc.splitTextToSize(String(item.notes || '—'), cols[4].width - 6);
      const refLines = doc.splitTextToSize(String(item.reference || '—'), cols[3].width - 6);
      const maxLines = Math.max(1, noteLines.length, refLines.length);
      const rHeight = Math.max(9, maxLines * 4.5 + 4);

      ensureSpace(rHeight);
      colX = marginX;
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.setDrawColor(203, 213, 225);

      cols.forEach((c) => {
        doc.rect(colX, cursorY, c.width, rHeight, 'FD');
        colX += c.width;
      });

      doc.setTextColor(15, 23, 42);
      colX = marginX;
      doc.text(String(idx + 1), colX + cols[0].width / 2, cursorY + 5.5, { align: 'center' });
      colX += cols[0].width;

      doc.text(formatDetailedDate(item.date), colX + 3, cursorY + 5.5);
      colX += cols[1].width;

      doc.text(String(item.mode || 'Bank Transfer'), colX + 3, cursorY + 5.5);
      colX += cols[2].width;

      refLines.forEach((l, li) => doc.text(l, colX + 3, cursorY + 5.5 + li * 4.5));
      colX += cols[3].width;

      noteLines.forEach((l, li) => doc.text(l, colX + 3, cursorY + 5.5 + li * 4.5));
      colX += cols[4].width;

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(6, 95, 70);
      doc.text(formatAmount(item.amount), colX + cols[5].width - 3, cursorY + 5.5, { align: 'right' });

      cursorY += rHeight;
    });
  }

  // 5. Attached Vendor Bills & Invoices Table
  const attachedBills = Array.isArray(record.bills) ? record.bills : [];
  if (attachedBills.length > 0) {
    cursorY += 6;
    drawSectionHeader(`Attached Vendor Bills & Invoices (${attachedBills.length} ${attachedBills.length === 1 ? 'Document' : 'Documents'})`);

    const bCols = [
      { title: '#', width: 10, align: 'center' },
      { title: 'Document File Name', width: 58, align: 'left' },
      { title: 'Format', width: 20, align: 'center' },
      { title: 'Bill Date', width: 32, align: 'left' },
      { title: 'Bill Ref #', width: 32, align: 'left' },
      { title: 'Uploaded', width: 26, align: 'left' }
    ];

    ensureSpace(16);
    doc.setFillColor(30, 41, 59);
    doc.setDrawColor(148, 163, 184);
    let bColX = marginX;
    bCols.forEach((c) => {
      doc.rect(bColX, cursorY, c.width, 8, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      const tx = c.align === 'center' ? bColX + c.width / 2 : bColX + 3;
      doc.text(c.title, tx, cursorY + 5.5, { align: c.align === 'left' ? undefined : c.align });
      bColX += c.width;
    });
    cursorY += 8;

    attachedBills.forEach((b, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const nameLines = doc.splitTextToSize(String(b.file_name || 'Document'), bCols[1].width - 6);
      const refLines = doc.splitTextToSize(String(b.bill_reference || '—'), bCols[4].width - 6);
      const maxLines = Math.max(1, nameLines.length, refLines.length);
      const rHeight = Math.max(9, maxLines * 4.2 + 4);

      ensureSpace(rHeight);
      bColX = marginX;
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.setDrawColor(203, 213, 225);

      bCols.forEach((c) => {
        doc.rect(bColX, cursorY, c.width, rHeight, 'FD');
        bColX += c.width;
      });

      const fmtLabel = b.mime_type === 'application/pdf' ? 'PDF' : b.mime_type === 'image/png' ? 'PNG' : 'JPG';

      doc.setTextColor(15, 23, 42);
      bColX = marginX;
      doc.text(String(idx + 1), bColX + bCols[0].width / 2, cursorY + 5.5, { align: 'center' });
      bColX += bCols[0].width;

      nameLines.forEach((l, li) => doc.text(l, bColX + 3, cursorY + 5.5 + li * 4.2));
      bColX += bCols[1].width;

      doc.setFont('helvetica', 'bold');
      doc.text(fmtLabel, bColX + bCols[2].width / 2, cursorY + 5.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      bColX += bCols[2].width;

      doc.text(formatDetailedDate(b.bill_date), bColX + 3, cursorY + 5.5);
      bColX += bCols[3].width;

      refLines.forEach((l, li) => doc.text(l, bColX + 3, cursorY + 5.5 + li * 4.2));
      bColX += bCols[4].width;

      doc.text(b.created_at ? formatDetailedDate(b.created_at) : '—', bColX + 3, cursorY + 5.5);

      cursorY += rHeight;
    });
  }

  // Notes section
  if (record.notes && String(record.notes).trim()) {
    cursorY += 5;
    drawSectionHeader('Remarks / Notes');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const wrappedNotes = doc.splitTextToSize(String(record.notes).trim(), contentWidth - 8);
    const notesH = Math.max(11, wrappedNotes.length * 4.8 + 5);
    ensureSpace(notesH);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, cursorY, contentWidth, notesH, 'FD');
    doc.setTextColor(51, 65, 85);
    wrappedNotes.forEach((line, i) => doc.text(line, marginX + 4, cursorY + 6 + i * 4.8));
    cursorY += notesH;
  }

  // Footer
  ensureSpace(12);
  cursorY += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on ${formatDateTime(new Date().toISOString())}`, marginX, cursorY);
  doc.text('Authorized Vendor Ledger Record', pageWidth - marginX, cursorY, { align: 'right' });

  const safeName = String(record.vendor_name || 'Vendor')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Vendor';

  doc.save(`Vendor_Payment_Record_${safeName}_VPR-${record.id || '0'}.pdf`);
}
