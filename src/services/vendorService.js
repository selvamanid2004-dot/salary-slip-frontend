/**
 * @file vendorService.js
 * @description API service for saving, filtering, updating, and tracking installments
 * on Vendor Payment Records.
 */

import { apiRequest } from './api';

export const vendorService = {
  async getRecords(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== '' && val !== 'All') {
        params.set(key, String(val).trim());
      }
    });
    const qs = params.toString();
    const res = await apiRequest(qs ? `/vendors?${qs}` : '/vendors');
    return res.data || [];
  },

  async getRecord(id) {
    const res = await apiRequest(`/vendors/${id}`);
    return res.data;
  },

  async createRecord(payload) {
    const res = await apiRequest('/vendors', {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async updateRecord(id, payload) {
    const res = await apiRequest(`/vendors/${id}`, {
      method: 'PUT',
      body: payload
    });
    return res.data;
  },

  async addPayment(id, payload) {
    const res = await apiRequest(`/vendors/${id}/payments`, {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async deleteRecord(id) {
    return apiRequest(`/vendors/${id}`, {
      method: 'DELETE'
    });
  }
};
