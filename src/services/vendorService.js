/**
 * @file vendorService.js
 * @description Simple API service for saving and retrieving Vendor Payment Records.
 */

import { apiRequest } from './api';

export const vendorService = {
  async getRecords() {
    const res = await apiRequest('/vendors');
    return res.data || [];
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

  async deleteRecord(id) {
    return apiRequest(`/vendors/${id}`, {
      method: 'DELETE'
    });
  }
};
