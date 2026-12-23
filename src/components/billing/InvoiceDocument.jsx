/**
 * @file InvoiceDocument.jsx
 * @description Clean, professional presentation and print component for IT Service
 * Quotations and Invoices (GST & Non-GST).
 * Formatted with Times New Roman, increased logo size, table-based layout for perfect
 * PDF rendering, single currency symbols, and without Terms and Conditions.
 */

import React from 'react';
import { formatCurrency } from '../../utils/formatters';
import { normalizeAdditionalCharges } from '../../services/invoiceService';
import { formatCustomerNameWithMr, resolveServiceSacCode } from '../../utils/billingCalc';

export default function InvoiceDocument({ invoice, company, companies = [], id = 'invoice-document-to-export' }) {
  if (!invoice) return null;

  const isQuotation = String(invoice.doc_type || '').trim().toLowerCase() === 'quotation';
  const isGst = invoice.bill_type === 'gst';

  const docTitle = isQuotation
    ? (isGst ? 'SERVICE QUOTATION' : 'QUOTATION')
    : (isGst ? 'TAX INVOICE' : 'NON-GST INVOICE');

  const docNumberLabel = isQuotation ? 'Quotation No:' : 'Invoice No:';
  const dateLabel = isQuotation ? 'Date:' : 'Invoice Date:';

  const currencySymbol = invoice.currency_symbol || company?.currency_symbol || '₹';

  // Parse items safely and separate services vs products
  let items = [];
  if (Array.isArray(invoice.items)) {
    items = invoice.items;
  } else if (typeof invoice.items === 'string') {
    try {
      items = JSON.parse(invoice.items);
    } catch {
      items = [];
    }
  }
  const serviceItems = items
    .filter(it => it.item_type !== 'product')
    .map(it => ({
      ...it,
      sac_code: resolveServiceSacCode({ ...it, item_type: 'service' })
    }));
  const productItems = items
    .filter(it => it.item_type === 'product')
    .map(it => ({
      ...it,
      sac_code: resolveServiceSacCode({ ...it, item_type: 'product' })
    }));
  const hasServices = serviceItems.length > 0;
  const hasProducts = productItems.length > 0;
  const showServiceSacCol = isGst || serviceItems.some(it => Boolean(it.sac_code));
  const showProductHsnCol = isGst || productItems.some(it => Boolean(it.sac_code));
  const formattedClientName = formatCustomerNameWithMr(invoice.client_name);
  const billingSectionTitle = hasServices && hasProducts
    ? 'Services & Products Billing'
    : (hasProducts ? 'Products Billing' : 'IT Services Billing');

  // Isolated Company details: resolve matching company only so companies never mix data
  const companyList = Array.isArray(companies) ? companies : [];
  const matchedById = invoice.company_id
    ? companyList.find(c => Number(c.id) === Number(invoice.company_id))
    : null;
  const linkedCompany = matchedById || (
    company && (!invoice.company_id || Number(company.id) === Number(invoice.company_id))
      ? company
      : null
  );

  const compName = invoice.company_name || linkedCompany?.company_name || 'WorkPulse Inc.';
  const compTagline = (invoice.company_tagline !== undefined && invoice.company_tagline !== null)
    ? invoice.company_tagline
    : (linkedCompany?.tagline || '');
  const compRegisteredAddress = (invoice.company_registered_address !== undefined && invoice.company_registered_address !== null && invoice.company_registered_address !== '')
    ? invoice.company_registered_address
    : (invoice.company_address || linkedCompany?.registered_address || linkedCompany?.address || [
      linkedCompany?.address_line1,
      linkedCompany?.address_line2,
      linkedCompany?.city,
      linkedCompany?.state,
      linkedCompany?.postal_code
    ].filter(Boolean).join(', '));
  const compCorporateAddress = (invoice.company_corporate_address !== undefined && invoice.company_corporate_address !== null)
    ? invoice.company_corporate_address
    : (linkedCompany?.corporate_address || '');
  const compPhone = invoice.company_phone || linkedCompany?.phone || linkedCompany?.mobile_number || '';
  const compEmail = invoice.company_email || linkedCompany?.email || '';
  const compGstin = invoice.company_gstin || linkedCompany?.gst_number || '';
  const compLogo = (invoice.company_logo !== undefined && invoice.company_logo !== null)
    ? (invoice.company_logo || (invoice.company_id ? '' : (linkedCompany?.logo_url || '')))
    : (linkedCompany?.logo_url || '');
  const compStamp = (invoice.company_stamp !== undefined && invoice.company_stamp !== null)
    ? (invoice.company_stamp || (invoice.company_id ? '' : (linkedCompany?.stamp_url || '')))
    : (linkedCompany?.stamp_url || '');
  const compSignature = (invoice.company_signature !== undefined && invoice.company_signature !== null)
    ? (invoice.company_signature || (invoice.company_id ? '' : (linkedCompany?.signature_url || '')))
    : (linkedCompany?.signature_url || '');
  const hasStampOrSig = Boolean(compStamp || compSignature);

  // Bank details
  const bankName = invoice.bank_name || linkedCompany?.bank_name || '';
  const bankAccount = invoice.bank_account_no || linkedCompany?.bank_account_no || '';
  const bankIfsc = invoice.bank_ifsc || linkedCompany?.bank_ifsc_code || '';
  const bankBranch = invoice.bank_branch || linkedCompany?.bank_branch || '';
  const bankHolder = invoice.bank_account_holder || linkedCompany?.bank_account_holder || compName;
  const bankUpi = invoice.bank_upi_id || linkedCompany?.bank_upi_id || '';

  const hasBankDetails = Boolean(bankName || bankAccount || bankIfsc || bankBranch || bankUpi);

  // Derive CGST / SGST percentages cleanly (supports custom independent CGST / SGST rates & 0%)
  const taxableVal = Math.max(0, (Number(invoice.subtotal) || 0) - (Number(invoice.discount_amount) || 0));
  const cgstAmt = Number(invoice.cgst_amount) || 0;
  const sgstAmt = Number(invoice.sgst_amount) || 0;
  const resolvedCgstRate = invoice.cgst_rate !== undefined && invoice.cgst_rate !== null
    ? Number(invoice.cgst_rate)
    : (taxableVal > 0 && Math.abs(cgstAmt - sgstAmt) > 0.01
      ? Math.round((cgstAmt / taxableVal) * 10000) / 100
      : Math.round(((Number(invoice.gst_rate ?? 0)) / 2) * 100) / 100);
  const resolvedSgstRate = invoice.sgst_rate !== undefined && invoice.sgst_rate !== null
    ? Number(invoice.sgst_rate)
    : (taxableVal > 0 && Math.abs(cgstAmt - sgstAmt) > 0.01
      ? Math.round((sgstAmt / taxableVal) * 10000) / 100
      : Math.round(((Number(invoice.gst_rate ?? 0)) / 2) * 100) / 100);

  const { additional_charges_details: additionalChargesList } =
    normalizeAdditionalCharges(invoice.additional_charges_details, invoice.additional_charges);

  const roundOffVal = Math.round((parseFloat(invoice.round_off) || 0) * 100) / 100;
  const formatRoundOff = (val) => {
    if (val > 0) return `+${formatCurrency(val, currencySymbol)}`;
    if (val < 0) return `-${formatCurrency(Math.abs(val), currencySymbol)}`;
    return formatCurrency(0, currencySymbol);
  };

  // Parse Terms & Conditions lines
  const termsLines = String(invoice.terms || '')
    .split(/\r?\n/)
    .map(t => t.trim())
    .filter(Boolean);

  const formatServiceMetric = (item) => {
    if (item && item.metric_type === 'tenure') {
      const raw = String(item.tenure || '').trim();
      if (!raw) return 'Tenure: —';
      if (/^\d+(\.\d+)?$/.test(raw)) {
        return `Tenure: ${raw} ${Number(raw) === 1 ? 'Month' : 'Months'}`;
      }
      return `Tenure: ${raw}`;
    }
    const q = item && item.qty !== undefined && item.qty !== null && String(item.qty).trim() !== ''
      ? String(item.qty).trim()
      : '—';
    return `QNT: ${q}`;
  };

  // Filter unwanted sentence or quotation validity text from notes when converted to invoice
  let cleanedNotes = (invoice.notes || '')
    .replace(/Thank you for your business\.\s*Net payable within 15 days\./gi, '')
    .trim();
  if (!isQuotation) {
    cleanedNotes = cleanedNotes.replace(/Quotation valid for[^.\n]*\.?/gi, '').trim();
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const totalDescChars = items.reduce((acc, it) => acc + String(it.description || '').length, 0);
  const contentWeight =
    items.length * 2 +
    termsLines.length +
    (hasServices && hasProducts ? 2 : 0) +
    Math.floor(totalDescChars / 140);
  const isTight = contentWeight >= 16;
  const isCompact = !isTight && contentWeight >= 8;

  const L = isTight
    ? {
        pad: '14px 22px',
        lineHeight: 1.32,
        logoMaxH: '60px',
        logoMb: '6px',
        nameSize: '19px',
        infoSize: '11.5px',
        titleSize: '19px',
        headerMb: '6px',
        dividerM: '6px 0 8px 0',
        boxPad: '8px 10px',
        boxesMb: '10px',
        sectionGap: '10px',
        thPad: '6px 8px',
        tdPad: '5px 8px',
        fontSize: '11.5px',
        itemTitle: '12.5px',
        itemDesc: '11px',
        totalsPad: '5px 12px',
        termsMt: '8px',
        termsPad: '8px 12px',
        termsSize: '11px',
        signMt: hasStampOrSig ? '6px' : '10px',
        signPt: hasStampOrSig ? '2px' : '4px',
        stampSize: '76px',
        sigMaxH: '32px',
        sigMaxW: '120px'
      }
    : isCompact
    ? {
        pad: '18px 26px',
        lineHeight: 1.38,
        logoMaxH: '74px',
        logoMb: '8px',
        nameSize: '20.5px',
        infoSize: '12.5px',
        titleSize: '20.5px',
        headerMb: '8px',
        dividerM: '8px 0 12px 0',
        boxPad: '10px 12px',
        boxesMb: '12px',
        sectionGap: '12px',
        thPad: '7px 9px',
        tdPad: '6px 9px',
        fontSize: '12.5px',
        itemTitle: '13px',
        itemDesc: '11.5px',
        totalsPad: '6px 12px',
        termsMt: '10px',
        termsPad: '9px 14px',
        termsSize: '11.5px',
        signMt: hasStampOrSig ? '8px' : '14px',
        signPt: hasStampOrSig ? '4px' : '6px',
        stampSize: '88px',
        sigMaxH: '38px',
        sigMaxW: '132px'
      }
    : {
        pad: '24px 32px',
        lineHeight: 1.44,
        logoMaxH: '92px',
        logoMb: '10px',
        nameSize: '22px',
        infoSize: '13px',
        titleSize: '22px',
        headerMb: '12px',
        dividerM: '10px 0 14px 0',
        boxPad: '12px 14px',
        boxesMb: '14px',
        sectionGap: '14px',
        thPad: '8px 10px',
        tdPad: '8px 10px',
        fontSize: '13px',
        itemTitle: '13.5px',
        itemDesc: '12px',
        totalsPad: '7px 14px',
        termsMt: '14px',
        termsPad: '10px 14px',
        termsSize: '12px',
        signMt: hasStampOrSig ? '12px' : '20px',
        signPt: hasStampOrSig ? '6px' : '10px',
        stampSize: '104px',
        sigMaxH: '42px',
        sigMaxW: '145px'
      };

  const fontStyle = { fontFamily: '"Times New Roman", Times, serif', fontWeight: 700, color: '#0f172a' };

  return (
    <div
      id={id}
      style={{
        width: '800px',
        minWidth: '800px',
        maxWidth: '800px',
        margin: '0 auto',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        ...fontStyle,
        padding: L.pad,
        boxSizing: 'border-box',
        lineHeight: L.lineHeight,
        borderRadius: '6px',
        border: '1px solid #cbd5e1'
      }}
    >
      {/* 1. Header: Company Info on left, Doc Title & Meta on right */}
      <table data-pdf-block="header" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: L.headerMb, ...fontStyle }}>
        <tbody>
          <tr>
            <td style={{ width: '58%', verticalAlign: 'top', paddingRight: '16px' }}>
              {compLogo && (
                <div style={{ marginBottom: L.logoMb }}>
                  <img
                    src={compLogo}
                    alt="Company Logo"
                    style={{
                      maxHeight: L.logoMaxH,
                      maxWidth: '250px',
                      width: 'auto',
                      height: 'auto',
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                </div>
              )}
              <div style={{ fontSize: L.nameSize, fontWeight: 900, color: '#0f172a', letterSpacing: '0.01em', lineHeight: 1.2 }}>
                {compName}
              </div>
              {compTagline && (
                <div style={{ fontSize: L.infoSize, fontWeight: 700, color: '#1e293b', fontStyle: 'italic', marginTop: '2px' }}>
                  {compTagline}
                </div>
              )}
              <div style={{ fontSize: L.infoSize, fontWeight: 700, color: '#0f172a', marginTop: '5px', lineHeight: L.lineHeight }}>
                {compCorporateAddress && (
                  <div><strong style={{ fontWeight: 800 }}>Corporate Address:</strong> {compCorporateAddress}</div>
                )}
                {compRegisteredAddress && (
                  <div><strong style={{ fontWeight: 800 }}>Registered Office:</strong> {compRegisteredAddress}</div>
                )}
                {compPhone && <div><strong style={{ fontWeight: 800 }}>Phone:</strong> {compPhone}</div>}
                {compEmail && <div><strong style={{ fontWeight: 800 }}>Email:</strong> {compEmail}</div>}
                {isGst && compGstin && <div><strong style={{ fontWeight: 800 }}>GSTIN:</strong> {compGstin}</div>}
              </div>
            </td>

            <td style={{ width: '42%', verticalAlign: 'top', textAlign: 'right' }}>
              <div
                style={{
                  fontSize: L.titleSize,
                  fontWeight: 900,
                  letterSpacing: '0.04em',
                  color: isGst ? '#1e3a8a' : '#065f46',
                  textTransform: 'uppercase'
                }}
              >
                {docTitle}
              </div>
              <div style={{ marginTop: '4px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    backgroundColor: isGst ? '#eff6ff' : '#ecfdf5',
                    color: isGst ? '#1e40af' : '#047857',
                    border: `1.5px solid ${isGst ? '#93c5fd' : '#6ee7b7'}`,
                    padding: '2px 9px',
                    borderRadius: '3px',
                    fontSize: '11px',
                    fontWeight: 800,
                    textTransform: 'uppercase'
                  }}
                >
                  {isGst
                    ? (isQuotation ? 'GST Compliant' : 'GST Invoice')
                    : (isQuotation ? 'Standard Quotation' : 'Non-GST Invoice')}
                </span>
              </div>

              <table style={{ marginTop: '10px', marginLeft: 'auto', borderCollapse: 'collapse', fontSize: L.infoSize, ...fontStyle }}>
                <tbody>
                  <tr>
                    <td style={{ padding: '2px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      {docNumberLabel}
                    </td>
                    <td style={{ padding: '2px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right' }}>
                      {invoice.doc_number}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '2px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      {dateLabel}
                    </td>
                    <td style={{ padding: '2px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right' }}>
                      {formatDate(invoice.issue_date)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '2px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      Status:
                    </td>
                    <td style={{ padding: '2px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right', textTransform: 'capitalize' }}>
                      {invoice.status || 'Draft'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Horizontal Divider */}
      <div style={{ height: '2px', backgroundColor: '#e5e7eb', margin: L.dividerM }} />

      {/* 2. Customer & IT Service Scope Information (Table-based for 100% reliable PDF rendering) */}
      <table data-pdf-block="client" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '12px 0', marginBottom: L.boxesMb, marginLeft: '-12px', marginRight: '-12px', ...fontStyle }}>
        <tbody>
          <tr>
            <td
              style={{
                width: '58%',
                verticalAlign: 'top',
                backgroundColor: '#f9fafb',
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                padding: L.boxPad
              }}
            >
              <div
                style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '4px'
                }}
              >
                Bill To / Client Details
              </div>
              <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
                {formattedClientName}
              </div>
              {invoice.client_company && (
                <div style={{ fontSize: L.fontSize, fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
                  {invoice.client_company}
                </div>
              )}
              <div style={{ fontSize: L.infoSize, fontWeight: 700, color: '#1e293b', marginTop: '4px', lineHeight: L.lineHeight }}>
                {invoice.client_address && <div>{invoice.client_address}</div>}
                {(invoice.client_city || invoice.client_state || invoice.client_pincode) && (
                  <div>
                    {[invoice.client_city, invoice.client_state, invoice.client_pincode].filter(Boolean).join(', ')}
                  </div>
                )}
                {invoice.client_phone && <div><strong style={{ fontWeight: 800 }}>Phone:</strong> {invoice.client_phone}</div>}
                {invoice.client_email && <div><strong style={{ fontWeight: 800 }}>Email:</strong> {invoice.client_email}</div>}
                {isGst && invoice.client_gstin && <div><strong style={{ fontWeight: 800 }}>Client GSTIN:</strong> {invoice.client_gstin}</div>}
              </div>
            </td>

            <td
              style={{
                width: '42%',
                verticalAlign: 'top',
                backgroundColor: '#f9fafb',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: L.boxPad
              }}
            >
              <div
                style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '4px'
                }}
              >
                {billingSectionTitle}
              </div>
              <div style={{ fontSize: L.infoSize, fontWeight: 700, color: '#0f172a', lineHeight: L.lineHeight }}>
                <div><strong style={{ fontWeight: 800 }}>Billing Type:</strong> {isGst ? (isQuotation ? 'GST Quotation' : 'GST Invoice') : (isQuotation ? 'Standard Quotation' : 'Non-GST Invoice')}</div>
                <div><strong style={{ fontWeight: 800 }}>Currency:</strong> {currencySymbol} INR</div>
                {isGst && (
                  hasServices && hasProducts
                    ? <div><strong style={{ fontWeight: 800 }}>Category:</strong> IT Services & Products</div>
                    : hasProducts
                      ? <div><strong style={{ fontWeight: 800 }}>Category:</strong> Product Supply</div>
                      : <div><strong style={{ fontWeight: 800 }}>Category:</strong> IT Services</div>
                )}
                {cleanedNotes && (
                  <div style={{ marginTop: '6px', fontStyle: 'italic', fontWeight: 700, color: '#1e293b', borderTop: '1px dashed #cbd5e1', paddingTop: '5px' }}>
                    "{cleanedNotes}"
                  </div>
                )}
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* 3. Services & Products Line Items Tables */}
      {[
        { kind: 'service', heading: 'IT Services', list: serviceItems, descLabel: 'Service Description', codeLabel: 'SAC Code', rateLabel: 'Service Charge' },
        { kind: 'product', heading: 'Products', list: productItems, descLabel: 'Product Description', codeLabel: 'HSN Code', rateLabel: 'Price' }
      ].map((section) => {
        if (!section.list || section.list.length === 0) return null;
        const isProduct = section.kind === 'product';
        const showSacCol = isProduct ? showProductHsnCol : showServiceSacCol;
        const timesNewRomanStyle = { fontFamily: "'Times New Roman', Times, serif" };
        return (
          <div key={section.kind} style={{ marginBottom: L.sectionGap }}>
            {hasServices && hasProducts && (
              <div
                data-pdf-block="section-heading"
                style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '4px'
                }}
              >
                {section.heading}
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse', ...fontStyle }}>
              <thead>
                <tr style={{ backgroundColor: '#111827', color: '#ffffff' }}>
                  <th style={{ width: '6%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>#</th>
                  <th style={{ width: isProduct ? (showSacCol ? '44%' : '58%') : (showSacCol ? '46%' : '56%'), padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'left', textTransform: 'uppercase' }}>{section.descLabel}</th>
                  {showSacCol && (
                    <th style={{ width: isProduct ? '14%' : '12%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase', ...timesNewRomanStyle }}>{section.codeLabel}</th>
                  )}
                  {isProduct ? (
                    <>
                      <th style={{ width: '10%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>Qty</th>
                      <th style={{ width: '12%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>{section.rateLabel}</th>
                      <th style={{ width: '14%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>Total</th>
                    </>
                  ) : (
                    <>
                      <th style={{ width: showSacCol ? '18%' : '20%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>QNT / Tenure</th>
                      <th style={{ width: '18%', padding: L.thPad, fontSize: '11.5px', fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>Amount</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {section.list.map((item, idx) => (
                  <tr
                    key={item.id || `${section.kind}-${idx}`}
                    style={{
                      backgroundColor: idx % 2 === 1 ? '#f9fafb' : '#ffffff',
                      borderBottom: '1px solid #e5e7eb'
                    }}
                  >
                    <td style={{ padding: L.tdPad, textAlign: 'center', color: '#0f172a', fontWeight: 700, fontSize: L.fontSize }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: L.tdPad, verticalAlign: 'top' }}>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: L.itemTitle }}>
                        {item.service_title || item.product_name || item.title}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: L.itemDesc, fontWeight: 700, color: '#1e293b', marginTop: '2px', whiteSpace: 'pre-line' }}>
                          {item.description}
                        </div>
                      )}
                    </td>
                    {showSacCol && (
                      <td style={{ padding: L.tdPad, textAlign: 'center', verticalAlign: 'top', ...timesNewRomanStyle }}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '11.5px',
                            fontWeight: 800,
                            backgroundColor: '#f1f5f9',
                            color: '#0f172a',
                            padding: '2px 6px',
                            borderRadius: '3px',
                            whiteSpace: 'nowrap',
                            ...timesNewRomanStyle
                          }}
                        >
                          {item.sac_code || '—'}
                        </span>
                      </td>
                    )}
                    {isProduct ? (() => {
                      const pQty = item.qty !== undefined && item.qty !== null && String(item.qty).trim() !== ''
                        ? Math.max(0, parseFloat(item.qty) || 0)
                        : 1;
                      const pRate = Math.max(0, parseFloat(item.rate) || 0);
                      const pAmount = (item.amount !== undefined && item.amount !== null && !Number.isNaN(Number(item.amount)))
                        ? Number(item.amount)
                        : Math.round(pQty * pRate * 100) / 100;
                      return (
                        <>
                          <td style={{ padding: L.tdPad, textAlign: 'center', verticalAlign: 'top', fontSize: L.fontSize, fontWeight: 700, color: '#0f172a' }}>
                            {pQty}
                          </td>
                          <td style={{ padding: L.tdPad, textAlign: 'right', verticalAlign: 'top', fontSize: L.fontSize, fontWeight: 700, color: '#0f172a' }}>
                            {formatCurrency(pRate, currencySymbol)}
                          </td>
                          <td style={{ padding: L.tdPad, textAlign: 'right', verticalAlign: 'top', fontWeight: 800, color: '#0f172a', fontSize: L.itemTitle }}>
                            {formatCurrency(pAmount, currencySymbol)}
                          </td>
                        </>
                      );
                    })() : (
                      <>
                        <td style={{ padding: L.tdPad, textAlign: 'center', verticalAlign: 'top', fontSize: L.fontSize, fontWeight: 700, color: '#0f172a' }}>
                          {formatServiceMetric(item)}
                        </td>
                        <td style={{ padding: L.tdPad, textAlign: 'right', verticalAlign: 'top', fontWeight: 800, color: '#0f172a', fontSize: L.itemTitle }}>
                          {formatCurrency(item.amount ?? item.rate ?? 0, currencySymbol)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}

      {/* 4. Bottom Section: Bank Details & Total in Words on Left, Calculations on Right */}
      <table data-pdf-block="financials" style={{ width: '100%', borderCollapse: 'collapse', marginTop: '8px', ...fontStyle }}>
        <tbody>
          <tr>
            {/* Left Column: Words & Bank Account Details */}
            <td style={{ width: '56%', verticalAlign: 'top', paddingRight: '16px' }}>
              {/* Grand Total in Words */}
              <div
                style={{
                  backgroundColor: '#f3f4f6',
                  borderLeft: '4px solid #1e3a8a',
                  padding: '10px 14px',
                  borderRadius: '0 4px 4px 0',
                  marginBottom: '14px'
                }}
              >
                <div style={{ fontSize: '11.5px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#1e3a8a' }}>
                  Grand Total in Words
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                  {invoice.grand_total_in_words || 'Zero Rupees Only'}
                </div>
              </div>

              {/* Company Bank Account Details Card */}
              {hasBankDetails && (
                <div
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    padding: '12px 14px',
                    backgroundColor: '#f9fafb'
                  }}
                >
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: '#1e3a8a',
                      marginBottom: '8px'
                    }}
                  >
                    Company Bank Account Details
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', fontWeight: 700, ...fontStyle }}>
                    <tbody>
                      {bankHolder && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>Account Name:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankHolder}</td>
                        </tr>
                      )}
                      {bankName && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>Bank Name:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankName}</td>
                        </tr>
                      )}
                      {bankAccount && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>Account Number:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankAccount}</td>
                        </tr>
                      )}
                      {bankIfsc && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>IFSC Code:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankIfsc}</td>
                        </tr>
                      )}
                      {bankBranch && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>Branch Name:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankBranch}</td>
                        </tr>
                      )}
                      {bankUpi && (
                        <tr>
                          <td style={{ width: '132px', padding: '2px 0', color: '#1e293b', fontWeight: 700 }}>UPI ID:</td>
                          <td style={{ padding: '2px 0', color: '#0f172a', fontWeight: 800 }}>{bankUpi}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </td>

            {/* Right Column: Financials Calculation Table */}
            <td style={{ width: '44%', verticalAlign: 'top' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  backgroundColor: '#f9fafb',
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  ...fontStyle
                }}
              >
                <tbody>
                  <tr>
                    <td style={{ padding: '8px 14px', fontSize: '13.5px', color: '#0f172a', fontWeight: 800 }}>Subtotal:</td>
                    <td style={{ padding: '8px 14px', fontSize: '13.5px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                      {formatCurrency(invoice.subtotal || 0, currencySymbol)}
                    </td>
                  </tr>

                  {parseFloat(invoice.discount_amount) > 0 && (
                    <>
                      <tr>
                        <td style={{ padding: '6px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                          Discount {invoice.discount_rate > 0 ? `(${invoice.discount_rate}%)` : ''}:
                        </td>
                        <td style={{ padding: '6px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#dc2626' }}>
                          -{formatCurrency(invoice.discount_amount, currencySymbol)}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: '6px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 800 }}>Taxable Amount:</td>
                        <td style={{ padding: '6px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                          {formatCurrency((invoice.subtotal || 0) - (invoice.discount_amount || 0), currencySymbol)}
                        </td>
                      </tr>
                    </>
                  )}

                  {isGst && (
                    <>
                      {invoice.tax_type === 'igst' ? (
                        <tr>
                          <td style={{ padding: '6px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                            IGST ({invoice.gst_rate ?? 0}%):
                          </td>
                          <td style={{ padding: '6px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                            {formatCurrency(invoice.igst_amount ?? invoice.total_tax ?? 0, currencySymbol)}
                          </td>
                        </tr>
                      ) : (
                        <>
                          <tr>
                            <td style={{ padding: '5px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                              CGST ({resolvedCgstRate}%):
                            </td>
                            <td style={{ padding: '5px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                              {formatCurrency(invoice.cgst_amount || 0, currencySymbol)}
                            </td>
                          </tr>
                          <tr>
                            <td style={{ padding: '5px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                              SGST ({resolvedSgstRate}%):
                            </td>
                            <td style={{ padding: '5px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                              {formatCurrency(invoice.sgst_amount || 0, currencySymbol)}
                            </td>
                          </tr>
                        </>
                      )}
                      <tr>
                        <td style={{ padding: '7px 14px', fontSize: '13.5px', color: '#1e3a8a', fontWeight: 800, borderTop: '1px solid #cbd5e1' }}>
                          Total GST:
                        </td>
                        <td style={{ padding: '7px 14px', fontSize: '13.5px', textAlign: 'right', fontWeight: 800, color: '#1e3a8a', borderTop: '1px solid #cbd5e1' }}>
                          {formatCurrency(invoice.total_tax || 0, currencySymbol)}
                        </td>
                      </tr>
                    </>
                  )}

                  {additionalChargesList.map((ch, idx) => (
                    <tr key={ch.id || idx}>
                      <td style={{ padding: '6px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700, borderTop: '1px solid #e5e7eb' }}>
                        {ch.label || 'Additional Charges'}:
                      </td>
                      <td style={{ padding: '6px 14px', fontSize: '13px', textAlign: 'right', fontWeight: 800, color: '#0f172a', borderTop: '1px solid #e5e7eb' }}>
                        +{formatCurrency(ch.amount, currencySymbol)}
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td style={{ padding: '6px 14px', fontSize: '13px', color: '#0f172a', fontWeight: 700, borderTop: '1px solid #e5e7eb' }}>
                      Round Off:
                    </td>
                    <td
                      style={{
                        padding: '6px 14px',
                        fontSize: '13px',
                        textAlign: 'right',
                        fontWeight: 800,
                        color: roundOffVal < 0 ? '#dc2626' : roundOffVal > 0 ? '#047857' : '#0f172a',
                        borderTop: '1px solid #e5e7eb'
                      }}
                    >
                      {formatRoundOff(roundOffVal)}
                    </td>
                  </tr>

                  <tr style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
                    <td style={{ padding: '12px 14px', fontSize: '15.5px', fontWeight: 900 }}>
                      Grand Total:
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: '18px', fontWeight: 900, textAlign: 'right', color: '#ffffff' }}>
                      {formatCurrency(invoice.grand_total || 0, currencySymbol)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>

      {/* 5. Terms & Conditions */}
      {termsLines.length > 0 && (
        <div
          style={{
            marginTop: L.termsMt,
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            padding: L.termsPad,
            backgroundColor: '#f9fafb',
            ...fontStyle
          }}
        >
          <div
            data-pdf-block="terms-title"
            style={{
              fontSize: '11.5px',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#1e3a8a',
              marginBottom: '5px'
            }}
          >
            Terms &amp; Conditions
          </div>
          <div style={{ fontSize: L.termsSize, fontWeight: 700, color: '#0f172a', lineHeight: L.lineHeight }}>
            {termsLines.map((line, i) => (
              <div key={i} data-pdf-block="term-item" style={{ marginBottom: '2px' }}>
                {/^\d+[\).\s]|^[•\-*]/.test(line) ? line : `${i + 1}. ${line}`}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Authorized Signatory */}
      <div
        data-pdf-block="signature"
        style={{
          marginTop: L.signMt,
          paddingTop: L.signPt,
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-end',
          ...fontStyle
        }}
      >
        <div style={{ textAlign: 'right', minWidth: hasStampOrSig ? '265px' : '210px' }}>
          {hasStampOrSig && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '14px',
                marginBottom: '6px'
              }}
            >
              {compStamp && (
                <img
                  src={compStamp}
                  alt="Company Stamp"
                  style={{
                    width: L.stampSize,
                    height: L.stampSize,
                    objectFit: 'contain',
                    display: 'block',
                    flexShrink: 0
                  }}
                />
              )}
              {compSignature && (
                <img
                  src={compSignature}
                  alt="Authorized Signature"
                  style={{
                    maxHeight: L.sigMaxH,
                    maxWidth: L.sigMaxW,
                    width: 'auto',
                    height: 'auto',
                    objectFit: 'contain',
                    display: 'block',
                    flexShrink: 0
                  }}
                />
              )}
            </div>
          )}
          <div style={{ width: hasStampOrSig ? '255px' : '170px', borderTop: '1.5px solid #1e293b', marginLeft: 'auto', marginBottom: '6px' }} />
          <div style={{ fontSize: L.fontSize, fontWeight: 800, color: '#0f172a' }}>
            For {compName}
          </div>
          <div style={{ fontSize: L.infoSize, fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
            Authorized Signatory
          </div>
        </div>
      </div>
    </div>
  );
}
