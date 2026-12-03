/**
 * @file vendorRecordPdf.js
 * @description Generates a clean, crisp, print-ready A4 PDF for a Vendor Payment Record
 * containing strictly the 7 required fields with dynamic wrapping and zero overlap.
 */

import jsPDF from 'jspdf';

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
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2; // 174mm
  const labelColWidth = 60;
  const valueColWidth = contentWidth - labelColWidth; // 114mm
  const cellPadX = 5;
  const lineHeight = 5.5;

  let cursorY = 24;

  // Clean Document Header Banner
  doc.setFillColor(30, 58, 138); // #1e3a8a
  doc.rect(marginX, cursorY, contentWidth, 16, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text('VENDOR PAYMENT RECORD', pageWidth / 2, cursorY + 10.5, { align: 'center' });

  cursorY += 24;

  const productPrice = Number(record.product_price) || 0;
  const advancePaid = Number(record.advance_paid_amount) || 0;
  const outstandingBalance =
    record.outstanding_balance !== undefined && record.outstanding_balance !== null
      ? Number(record.outstanding_balance)
      : Math.max(0, productPrice - advancePaid);

  const rows = [
    { label: 'Vendor Name', value: String(record.vendor_name || '—'), isAmount: false },
    { label: 'Mobile Number', value: String(record.mobile_number || '—'), isAmount: false },
    { label: 'Address', value: String(record.address || '—'), isAmount: false },
    { label: 'Product Name', value: String(record.product_name || '—'), isAmount: false },
    { label: 'Product Price', value: formatAmount(productPrice), isAmount: true, color: [15, 23, 42] },
    { label: 'Advance Paid Amount', value: formatAmount(advancePaid), isAmount: true, color: [6, 95, 70] },
    {
      label: 'Outstanding Balance',
      value: formatAmount(outstandingBalance),
      isAmount: true,
      highlight: true,
      color: outstandingBalance > 0 ? [185, 28, 28] : [6, 95, 70]
    }
  ];

  // Calculate all row heights up front so table fits neatly and handles page break if extreme text
  doc.setDrawColor(203, 213, 225); // #cbd5e1
  doc.setLineWidth(0.35);

  rows.forEach((row) => {
    doc.setFont('helvetica', row.highlight || row.isAmount ? 'bold' : 'normal');
    doc.setFontSize(row.highlight ? 11.5 : 10.5);

    const wrappedLines = doc.splitTextToSize(row.value, valueColWidth - cellPadX * 2);
    const rowHeight = Math.max(13, wrappedLines.length * lineHeight + 7.5);

    // Prevent bottom cutoff on extreme multi-line input
    if (cursorY + rowHeight > pageHeight - 20) {
      doc.addPage();
      cursorY = 20;
    }

    // Label Cell Background
    if (row.highlight) {
      doc.setFillColor(241, 245, 249);
    } else {
      doc.setFillColor(248, 250, 252);
    }
    doc.rect(marginX, cursorY, labelColWidth, rowHeight, 'FD');

    // Value Cell Background
    if (row.highlight) {
      if (outstandingBalance > 0) {
        doc.setFillColor(254, 242, 242); // soft red highlight
      } else {
        doc.setFillColor(236, 253, 245); // soft green settled highlight
      }
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.rect(marginX + labelColWidth, cursorY, valueColWidth, rowHeight, 'FD');

    // Draw Label Text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85); // #334155
    doc.text(row.label, marginX + cellPadX, cursorY + 8);

    // Draw Value Text (vertically aligned with top padding, cleanly wrapped)
    doc.setFont('helvetica', row.highlight || row.isAmount ? 'bold' : 'normal');
    doc.setFontSize(row.highlight ? 11.5 : 10.5);
    if (row.color) {
      doc.setTextColor(row.color[0], row.color[1], row.color[2]);
    } else {
      doc.setTextColor(15, 23, 42); // #0f172a
    }

    wrappedLines.forEach((line, idx) => {
      doc.text(line, marginX + labelColWidth + cellPadX, cursorY + 8 + idx * lineHeight);
    });

    cursorY += rowHeight;
  });

  // Outer Table Crisp Border
  doc.setDrawColor(148, 163, 184); // #94a3b8
  doc.setLineWidth(0.45);
  // Subtle framing only around top header/table block is already drawn via rects cleanly

  const safeName = String(record.vendor_name || 'Vendor')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Vendor';

  doc.save(`Vendor_Payment_Record_${safeName}.pdf`);
}
