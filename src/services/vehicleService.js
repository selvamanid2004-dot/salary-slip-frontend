/**
 * @file vehicleService.js
 * @description Frontend API service for Vehicle Fleet Management, Images, and Reminders.
 */

import { apiRequest } from './api';

export const vehicleService = {
  async getVehicles(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'All' && v !== 'all') {
        params.set(k, String(v).trim());
      }
    });
    const qs = params.toString();
    const res = await apiRequest(qs ? `/vehicles?${qs}` : '/vehicles');
    return {
      vehicles: res.data || [],
      summary: res.summary || null
    };
  },

  async getSummary(companyId = '') {
    const qs = companyId && companyId !== 'all' ? `?company_id=${encodeURIComponent(companyId)}` : '';
    const res = await apiRequest(`/vehicles/summary${qs}`);
    return res.data;
  },

  async getVehicle(id) {
    const res = await apiRequest(`/vehicles/${id}`);
    return res.data;
  },

  async createVehicle(payload) {
    const res = await apiRequest('/vehicles', {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async updateVehicle(id, payload) {
    const res = await apiRequest(`/vehicles/${id}`, {
      method: 'PUT',
      body: payload
    });
    return res.data;
  },

  async uploadImages(id, images) {
    const res = await apiRequest(`/vehicles/${id}/images`, {
      method: 'POST',
      body: { images }
    });
    return res.data;
  },

  async setPrimaryImage(id, imageId) {
    const res = await apiRequest(`/vehicles/${id}/images/${imageId}/primary`, {
      method: 'PATCH'
    });
    return res.data;
  },

  async deleteImage(id, imageId) {
    const res = await apiRequest(`/vehicles/${id}/images/${imageId}`, {
      method: 'DELETE'
    });
    return res.data;
  },

  async deleteVehicle(id) {
    return apiRequest(`/vehicles/${id}`, {
      method: 'DELETE'
    });
  }
};
