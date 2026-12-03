/**
 * @file vendorService.js
 * @description Frontend API service for Vendor Management, Payment Recording, History, and Reports.
 */

import { apiRequest, getSessionToken, getApiOrigin } from './api';

export const vendorService = {
  async getVendors({ search, status, payment_status, category, outstanding_only } = {}) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);
    if (payment_status && payment_status !== 'all') params.append('payment_status', payment_status);
    if (category && category !== 'all') params.append('category', category);
    if (outstanding_only) params.append('outstanding_only', 'true');

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/vendors${query}`);
    return {
      vendors: res.data || [],
      summary: res.summary || {
        totalVendors: 0,
        activeVendors: 0,
        outstandingVendors: 0,
        settledVendors: 0,
        totalPayable: 0,
        totalPaid: 0,
        totalPending: 0,
        totalTransactions: 0
      }
    };
  },

  async getVendorById(id) {
    const res = await apiRequest(`/vendors/${id}`);
    return res.data;
  },

  async createVendor(payload) {
    const res = await apiRequest('/vendors', {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async updateVendor(id, payload) {
    const res = await apiRequest(`/vendors/${id}`, {
      method: 'PUT',
      body: payload
    });
    return res.data;
  },

  async deleteVendor(id) {
    return apiRequest(`/vendors/${id}`, {
      method: 'DELETE'
    });
  },

  async getPayments({ vendor_id, payment_method, search, from_date, to_date } = {}) {
    const params = new URLSearchParams();
    if (vendor_id && vendor_id !== 'all') params.append('vendor_id', vendor_id);
    if (payment_method && payment_method !== 'all') params.append('payment_method', payment_method);
    if (search) params.append('search', search);
    if (from_date) params.append('from_date', from_date);
    if (to_date) params.append('to_date', to_date);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/vendors/payments${query}`);
    return res.data || [];
  },

  async recordPayment(vendorId, payload) {
    const res = await apiRequest(`/vendors/${vendorId}/payments`, {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async updatePayment(paymentId, payload) {
    const res = await apiRequest(`/vendors/payments/${paymentId}`, {
      method: 'PUT',
      body: payload
    });
    return res.data;
  },

  async deletePayment(paymentId) {
    return apiRequest(`/vendors/payments/${paymentId}`, {
      method: 'DELETE'
    });
  },

  async getReport({ vendor_id, from_date, to_date, status } = {}) {
    const params = new URLSearchParams();
    if (vendor_id && vendor_id !== 'all') params.append('vendor_id', vendor_id);
    if (from_date) params.append('from_date', from_date);
    if (to_date) params.append('to_date', to_date);
    if (status && status !== 'all') params.append('status', status);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest(`/vendors/report${query}`);
    return res.data;
  },

  getReportPrintUrl({ vendor_id, from_date, to_date, status } = {}) {
    const token = getSessionToken();
    const origin = getApiOrigin();
    const params = new URLSearchParams();
    if (vendor_id && vendor_id !== 'all') params.append('vendor_id', vendor_id);
    if (from_date) params.append('from_date', from_date);
    if (to_date) params.append('to_date', to_date);
    if (status && status !== 'all') params.append('status', status);
    if (token) params.append('token', token);
    const query = params.toString() ? `?${params.toString()}` : '';
    return `${origin}/api/vendors/report/print${query}`;
  }
};
