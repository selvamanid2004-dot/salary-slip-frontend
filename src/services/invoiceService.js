/**
 * @file invoiceService.js
 * @description Frontend API service for IT Company Quotation and Billing operations.
 */

import { apiRequest, getSessionToken, getApiOrigin } from './api';

function parseDocNumberParts(docNumber) {
  const clean = String(docNumber || '').trim();
  const apMatch = clean.match(/^AP\/(\d{4})-(\d{4})\/(\d+)$/i);
  if (apMatch) {
    return {
      isStandard: true,
      fyStart: parseInt(apMatch[1], 10) || 0,
      fyEnd: parseInt(apMatch[2], 10) || 0,
      seq: parseInt(apMatch[3], 10) || 0,
      raw: clean
    };
  }
  return { isStandard: false, raw: clean };
}

export function compareDocumentsByNumberAsc(a, b) {
  const pa = parseDocNumberParts(a?.doc_number);
  const pb = parseDocNumberParts(b?.doc_number);

  if (pa.isStandard && pb.isStandard) {
    if (pa.fyStart !== pb.fyStart) return pa.fyStart - pb.fyStart;
    if (pa.fyEnd !== pb.fyEnd) return pa.fyEnd - pb.fyEnd;
    if (pa.seq !== pb.seq) return pa.seq - pb.seq;
  } else {
    const cmp = pa.raw.localeCompare(pb.raw, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
  }

  const typeOrder = (t) => (t === 'quotation' ? 1 : 0);
  const ta = typeOrder(a?.doc_type);
  const tb = typeOrder(b?.doc_type);
  if (ta !== tb) return ta - tb;

  const da = a?.issue_date ? new Date(a.issue_date).getTime() : 0;
  const db = b?.issue_date ? new Date(b.issue_date).getTime() : 0;
  if (da !== db && !Number.isNaN(da) && !Number.isNaN(db)) return da - db;

  return (Number(a?.id) || 0) - (Number(b?.id) || 0);
}

export function sortDocumentsByNumberAsc(list) {
  if (!Array.isArray(list)) return [];
  return [...list].sort(compareDocumentsByNumberAsc);
}

export function normalizeAdditionalCharges(rawDetails, rawTotal) {
  let parsed = [];
  if (Array.isArray(rawDetails)) {
    parsed = rawDetails;
  } else if (typeof rawDetails === 'string' && rawDetails.trim()) {
    try {
      const json = JSON.parse(rawDetails);
      if (Array.isArray(json)) parsed = json;
    } catch {
      parsed = [];
    }
  }

  let details = parsed
    .map((entry, idx) => ({
      id: entry?.id || `charge-${idx + 1}`,
      label: String(entry?.label ?? entry?.title ?? entry?.name ?? '').trim(),
      amount: Math.round(Math.max(0, parseFloat(entry?.amount) || 0) * 100) / 100
    }))
    .filter(e => e.amount > 0);

  if (details.length === 0) {
    const flatVal = Math.round(Math.max(0, parseFloat(rawTotal) || 0) * 100) / 100;
    if (flatVal > 0) {
      details = [{ id: 'charge-1', label: 'Additional Charges', amount: flatVal }];
    }
  }

  const total = Math.round(details.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;
  return { additional_charges: total, additional_charges_details: details };
}

export const invoiceService = {
  /**
   * Fetch documents with optional filtering
   */
  async getDocuments({ doc_type, bill_type, status, search, company_id } = {}) {
    const params = new URLSearchParams();
    if (doc_type && doc_type !== 'all') params.append('doc_type', doc_type);
    if (bill_type && bill_type !== 'all') params.append('bill_type', bill_type);
    if (status && status !== 'all') params.append('status', status);
    if (company_id && company_id !== 'all') params.append('company_id', company_id);
    if (search) params.append('search', search);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/billing${query}`);
    return sortDocumentsByNumberAsc(res.data);
  },

  /**
   * Fetch aggregated sales & revenue breakdown (Product Sales, IT Services, Bill Amount, Quotation Amount)
   */
  async getSalesSummary({ company_id } = {}) {
    const params = new URLSearchParams();
    if (company_id && company_id !== 'all') params.append('company_id', company_id);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/billing/summary${query}`);
    return res.data;
  },

  /**
   * Fetch IT services preset catalog
   */
  async getCatalog() {
    const res = await apiRequest('/billing/catalog');
    return res.data;
  },

  /**
   * Fetch next available document number
   */
  async getNextNumber(docType = 'invoice', issueDate = '', companyId = null) {
    const params = new URLSearchParams({ type: docType });
    if (issueDate) params.append('issue_date', issueDate);
    if (companyId !== undefined && companyId !== null && String(companyId).trim() !== '' && companyId !== 'all') {
      params.append('company_id', String(companyId));
    }
    const res = await apiRequest(`/billing/next-number?${params.toString()}`);
    return res.data?.next_number;
  },

  /**
   * Fetch single document by ID
   */
  async getDocumentById(id) {
    const res = await apiRequest(`/billing/${id}`);
    return res.data;
  },

  /**
   * Create new Quotation or Invoice
   */
  async createDocument(payload) {
    const res = await apiRequest('/billing', {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  /**
   * Update existing Quotation or Invoice
   */
  async updateDocument(id, payload) {
    const res = await apiRequest(`/billing/${id}`, {
      method: 'PUT',
      body: payload
    });
    if (res?.data && res?.message) {
      return { ...res.data, _updateMessage: res.message, _reassigned: res.reassigned || null };
    }
    return res.data;
  },

  /**
   * Update document status
   */
  async updateStatus(id, status) {
    const res = await apiRequest(`/billing/${id}/status`, {
      method: 'PATCH',
      body: { status }
    });
    return res.data;
  },

  /**
   * Convert quotation into official invoice
   */
  async convertQuotation(id) {
    const res = await apiRequest(`/billing/${id}/convert`, {
      method: 'POST'
    });
    return res.data;
  },

  /**
   * Delete document
   */
  async deleteDocument(id) {
    const res = await apiRequest(`/billing/${id}`, {
      method: 'DELETE'
    });
    return res;
  },

  /**
   * Get direct printable HTML view URL
   */
  getPrintUrl(id) {
    const token = getSessionToken();
    const origin = getApiOrigin();
    return `${origin}/api/billing/${id}/print${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  }
};

