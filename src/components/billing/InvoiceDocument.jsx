/**
 * @file InvoiceDocument.jsx
 * @description Clean, professional presentation and print component for IT Service
 * Quotations and Invoices (GST & Non-GST).
 * Formatted with Times New Roman, increased logo size, table-based layout for perfect
 * PDF rendering, single currency symbols, and without Terms and Conditions.
 */

import React from 'react';
import { formatCurrency } from '../../utils/formatters';

export default function InvoiceDocument({ invoice, company, id = 'invoice-document-to-export' }) {
  if (!invoice) return null;

  const isQuotation = invoice.doc_type === 'quotation';
  const isGst = invoice.bill_type === 'gst';

  const docTitle = isQuotation
    ? (isGst ? 'SERVICE QUOTATION' : 'QUOTATION (NON-GST)')
    : (isGst ? 'TAX INVOICE' : 'INVOICE / BILL (NON-GST)');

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
  const serviceItems = items.filter(it => it.item_type !== 'product');
  const productItems = items.filter(it => it.item_type === 'product');
  const hasServices = serviceItems.length > 0;
  const hasProducts = productItems.length > 0;
  const billingSectionTitle = hasServices && hasProducts
    ? 'Services & Products Billing'
    : (hasProducts ? 'Products Billing' : 'IT Services Billing');

  // Company details (Corporate Address & Registered Office, PAN removed)
  const compName = invoice.company_name || company?.company_name || 'Apex Global Technologies Ltd.';
  const compTagline = company?.tagline || '';
  const compRegisteredAddress = company?.registered_address || invoice.company_address || company?.address || [
    company?.address_line1,
    company?.address_line2,
    company?.city,
    company?.state,
    company?.postal_code
  ].filter(Boolean).join(', ');
  const compCorporateAddress = company?.corporate_address || '';
  const compPhone = invoice.company_phone || company?.phone || company?.mobile_number || '';
  const compEmail = invoice.company_email || company?.email || '';
  const compGstin = invoice.company_gstin || company?.gst_number || '';
  const compLogo = invoice.company_logo || company?.logo_url || '';

  // Bank details
  const bankName = invoice.bank_name || company?.bank_name || '';
  const bankAccount = invoice.bank_account_no || company?.bank_account_no || '';
  const bankIfsc = invoice.bank_ifsc || company?.bank_ifsc_code || '';
  const bankBranch = invoice.bank_branch || company?.bank_branch || '';
  const bankHolder = invoice.bank_account_holder || company?.bank_account_holder || compName;
  const bankUpi = invoice.bank_upi_id || company?.bank_upi_id || '';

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

  // Parse Terms & Conditions lines
  const termsLines = String(invoice.terms || '')
    .split(/\r?\n/)
    .map(t => t.trim())
    .filter(Boolean);

  // Parse Tenure Option ('dnt' | 'tenure' | '') & Month-wise Tenure Details
  const tenureType = String(invoice.tenure_type || '').trim().toLowerCase();
  let tenureEntries = [];
  if (tenureType === 'tenure') {
    let parsedTenure = [];
    if (Array.isArray(invoice.tenure_details)) {
      parsedTenure = invoice.tenure_details;
    } else if (typeof invoice.tenure_details === 'string' && invoice.tenure_details.trim()) {
      try {
        const json = JSON.parse(invoice.tenure_details);
        if (Array.isArray(json)) parsedTenure = json;
      } catch {
        parsedTenure = [];
      }
    }
    tenureEntries = parsedTenure.filter(
      e => e && (String(e.month_label || '').trim() || String(e.service_name || '').trim() || String(e.months ?? '').trim() || String(e.details || '').trim())
    );
  }

  // Filter unwanted sentence from notes if present
  const cleanedNotes = (invoice.notes || '')
    .replace(/Thank you for your business\.\s*Net payable within 15 days\./gi, '')
    .trim();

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
        padding: '36px 40px',
        boxSizing: 'border-box',
        lineHeight: 1.5,
        borderRadius: '6px',
        border: '1px solid #cbd5e1'
      }}
    >
      {/* 1. Header: Company Info on left, Doc Title & Meta on right */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px', ...fontStyle }}>
        <tbody>
          <tr>
            <td style={{ width: '58%', verticalAlign: 'top', paddingRight: '16px' }}>
              {compLogo && (
                <div style={{ marginBottom: '12px' }}>
                  <img
                    src={compLogo}
                    alt="Company Logo"
                    style={{
                      maxHeight: '120px',
                      maxWidth: '280px',
                      width: 'auto',
                      height: 'auto',
                      objectFit: 'contain',
                      display: 'block'
                    }}
                  />
                </div>
              )}
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0f172a', letterSpacing: '0.01em', lineHeight: 1.2 }}>
                {compName}
              </div>
              {compTagline && (
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b', fontStyle: 'italic', marginTop: '3px' }}>
                  {compTagline}
                </div>
              )}
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginTop: '8px', lineHeight: 1.55 }}>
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
                  fontSize: '23px',
                  fontWeight: 900,
                  letterSpacing: '0.04em',
                  color: isGst ? '#1e3a8a' : '#065f46',
                  textTransform: 'uppercase'
                }}
              >
                {docTitle}
              </div>
              <div style={{ marginTop: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    backgroundColor: isGst ? '#eff6ff' : '#ecfdf5',
                    color: isGst ? '#1e40af' : '#047857',
                    border: `1.5px solid ${isGst ? '#93c5fd' : '#6ee7b7'}`,
                    padding: '3px 10px',
                    borderRadius: '3px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    textTransform: 'uppercase'
                  }}
                >
                  {isGst ? 'GST Compliant' : 'Non-GST Bill'}
                </span>
              </div>

              <table style={{ marginTop: '14px', marginLeft: 'auto', borderCollapse: 'collapse', fontSize: '13.5px', ...fontStyle }}>
                <tbody>
                  <tr>
                    <td style={{ padding: '3px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      {docNumberLabel}
                    </td>
                    <td style={{ padding: '3px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right' }}>
                      {invoice.doc_number}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '3px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      {dateLabel}
                    </td>
                    <td style={{ padding: '3px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right' }}>
                      {formatDate(invoice.issue_date)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: '3px 6px', color: '#1e293b', fontWeight: 700, textAlign: 'right' }}>
                      Status:
                    </td>
                    <td style={{ padding: '3px 6px', color: '#0f172a', fontWeight: 800, textAlign: 'right', textTransform: 'capitalize' }}>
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
      <div style={{ height: '2px', backgroundColor: '#e5e7eb', margin: '14px 0 18px 0' }} />

      {/* 2. Customer & IT Service Scope Information (Table-based for 100% reliable PDF rendering) */}
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '14px 0', marginBottom: '20px', marginLeft: '-14px', marginRight: '-14px', ...fontStyle }}>
        <tbody>
          <tr>
            <td
              style={{
                width: '58%',
                verticalAlign: 'top',
                backgroundColor: '#f9fafb',
                border: '1px solid #e5e7eb',
                borderRadius: '6px',
                padding: '14px 16px'
              }}
            >
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '6px'
                }}
              >
                Bill To / Client Details
              </div>
              <div style={{ fontSize: '16.5px', fontWeight: 800, color: '#0f172a' }}>
                {invoice.client_name}
              </div>
              {invoice.client_company && (
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
                  {invoice.client_company}
                </div>
              )}
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b', marginTop: '5px', lineHeight: 1.5 }}>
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
                padding: '14px 16px'
              }}
            >
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '6px'
                }}
              >
                {billingSectionTitle}
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', lineHeight: 1.6 }}>
                <div><strong style={{ fontWeight: 800 }}>Billing Type:</strong> {isGst ? 'GST Tax Invoice' : 'Non-GST Bill'}</div>
                <div><strong style={{ fontWeight: 800 }}>Currency:</strong> {currencySymbol} INR</div>
                {isGst && (
                  hasServices && hasProducts
                    ? <div><strong style={{ fontWeight: 800 }}>Category:</strong> IT Services & Products</div>
                    : hasProducts
                      ? <div><strong style={{ fontWeight: 800 }}>Category:</strong> Product Supply</div>
                      : <div><strong style={{ fontWeight: 800 }}>SAC Code:</strong> 9983 (IT Services)</div>
                )}
                {(tenureType === 'dnt' || tenureType === 'tenure') && (
                  <div>
                    <strong style={{ fontWeight: 800 }}>Tenure Option:</strong>{' '}
                    {tenureType === 'dnt' ? 'DNT' : 'Tenure (Month-wise)'}
                  </div>
                )}
                {cleanedNotes && (
                  <div style={{ marginTop: '8px', fontStyle: 'italic', fontWeight: 700, color: '#1e293b', borderTop: '1px dashed #cbd5e1', paddingTop: '6px' }}>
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
        { kind: 'product', heading: 'Products', list: productItems, descLabel: 'Product Description', codeLabel: 'HSN / SAC Code', rateLabel: 'Price' }
      ].map((section) => {
        if (!section.list || section.list.length === 0) return null;
        const isProduct = section.kind === 'product';
        return (
          <div key={section.kind} style={{ marginBottom: '20px' }}>
            {hasServices && hasProducts && (
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '6px'
                }}
              >
                {section.heading}
              </div>
            )}
            <table style={{ width: '100%', borderCollapse: 'collapse', ...fontStyle }}>
              <thead>
                <tr style={{ backgroundColor: '#111827', color: '#ffffff' }}>
                  <th style={{ width: '6%', padding: '9px 10px', fontSize: '12px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>#</th>
                  <th style={{ width: isGst ? '48%' : '58%', padding: '9px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'left', textTransform: 'uppercase' }}>{section.descLabel}</th>
                  {isGst && (
                    <th style={{ width: '12%', padding: '9px 10px', fontSize: '12px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>{section.codeLabel}</th>
                  )}
                  <th style={{ width: '10%', padding: '9px 10px', fontSize: '12px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>Qty</th>
                  <th style={{ width: '12%', padding: '9px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>{section.rateLabel}</th>
                  <th style={{ width: '14%', padding: '9px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>Total</th>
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
                    <td style={{ padding: '10px 8px', textAlign: 'center', color: '#0f172a', fontWeight: 700, fontSize: '13.5px' }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14px' }}>
                        {item.service_title || item.product_name || item.title}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b', marginTop: '3px', whiteSpace: 'pre-line' }}>
                          {item.description}
                        </div>
                      )}
                    </td>
                    {isGst && (
                      <td style={{ padding: '10px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '12px',
                            fontWeight: 800,
                            backgroundColor: '#f1f5f9',
                            color: '#0f172a',
                            padding: '2px 7px',
                            borderRadius: '3px'
                          }}
                        >
                          {item.sac_code || '—'}
                        </span>
                      </td>
                    )}
                    <td style={{ padding: '10px 8px', textAlign: 'center', verticalAlign: 'top', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {item.qty || 1}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', verticalAlign: 'top', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {formatCurrency(item.rate || 0, currencySymbol)}
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', verticalAlign: 'top', fontWeight: 800, color: '#0f172a', fontSize: '14px' }}>
                      {formatCurrency(item.amount || 0, currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}

      {/* 3b. Month-wise Tenure Details Table */}
      {tenureType === 'tenure' && tenureEntries.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <div
            style={{
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#1e3a8a',
              marginBottom: '6px'
            }}
          >
            Tenure Schedule (Month-wise)
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', ...fontStyle }}>
            <thead>
              <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
                <th style={{ width: '6%', padding: '8px 10px', fontSize: '12px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>#</th>
                <th style={{ width: '22%', padding: '8px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'left', textTransform: 'uppercase' }}>Month / Period</th>
                <th style={{ width: '28%', padding: '8px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'left', textTransform: 'uppercase' }}>Service</th>
                <th style={{ width: '16%', padding: '8px 10px', fontSize: '12px', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' }}>Duration</th>
                <th style={{ width: '28%', padding: '8px 12px', fontSize: '12px', fontWeight: 700, textAlign: 'left', textTransform: 'uppercase' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {tenureEntries.map((entry, tIdx) => {
                const mRaw = String(entry.months ?? '').trim();
                const durationDisplay = mRaw
                  ? `${mRaw} ${Number(mRaw) === 1 ? 'Month' : 'Months'}`
                  : '—';
                return (
                  <tr
                    key={entry.id || `tenure-row-${tIdx}`}
                    style={{
                      backgroundColor: tIdx % 2 === 1 ? '#f9fafb' : '#ffffff',
                      borderBottom: '1px solid #e5e7eb'
                    }}
                  >
                    <td style={{ padding: '9px 8px', textAlign: 'center', color: '#0f172a', fontWeight: 700, fontSize: '13px' }}>
                      {tIdx + 1}
                    </td>
                    <td style={{ padding: '9px 12px', fontWeight: 800, color: '#0f172a', fontSize: '13.5px', verticalAlign: 'top' }}>
                      {entry.month_label || '—'}
                    </td>
                    <td style={{ padding: '9px 12px', fontWeight: 700, color: '#0f172a', fontSize: '13.5px', verticalAlign: 'top' }}>
                      {entry.service_name || '—'}
                    </td>
                    <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 800, color: '#1e3a8a', fontSize: '13.5px', verticalAlign: 'top' }}>
                      {durationDisplay}
                    </td>
                    <td style={{ padding: '9px 12px', fontWeight: 700, color: '#1e293b', fontSize: '13px', verticalAlign: 'top' }}>
                      {entry.details || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. Bottom Section: Bank Details & Total in Words on Left, Calculations on Right */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '14px', ...fontStyle }}>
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

                  {isGst ? (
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
                  ) : (
                    <tr>
                      <td colSpan={2} style={{ padding: '7px 14px', fontSize: '12px', color: '#047857', backgroundColor: '#ecfdf5', textAlign: 'center', fontWeight: 800 }}>
                        ✓ Non-GST Bill (Zero Tax Applied)
                      </td>
                    </tr>
                  )}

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
            marginTop: '18px',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            padding: '12px 16px',
            backgroundColor: '#f9fafb',
            ...fontStyle
          }}
        >
          <div
            style={{
              fontSize: '12px',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#1e3a8a',
              marginBottom: '6px'
            }}
          >
            Terms &amp; Conditions
          </div>
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', lineHeight: 1.55 }}>
            {termsLines.map((line, i) => (
              <div key={i} style={{ marginBottom: '3px' }}>
                {/^\d+[\).\s]|^[•\-*]/.test(line) ? line : `${i + 1}. ${line}`}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Authorized Signatory */}
      <div
        style={{
          marginTop: '36px',
          paddingTop: '20px',
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-end',
          ...fontStyle
        }}
      >
        <div style={{ textAlign: 'right', minWidth: '220px' }}>
          <div style={{ width: '180px', borderTop: '1.5px solid #1e293b', marginLeft: 'auto', marginBottom: '8px' }} />
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
            For {compName}
          </div>
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
            Authorized Signatory
          </div>
        </div>
      </div>
    </div>
  );
}
