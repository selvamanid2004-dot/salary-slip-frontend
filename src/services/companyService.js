/**
 * @file companyService.js
 * @description Frontend API service for Company Profile & Letterhead settings.
 */

import { apiRequest } from './api';

export const companyService = {
  /**
   * Fetch all saved company profiles
   */
  async getCompanies() {
    const res = await apiRequest('/company/list');
    return res.data || [];
  },

  /**
   * Fetch specific company profile by ID
   */
  async getCompanyById(id) {
    const res = await apiRequest(`/company/${id}`);
    return res.data;
  },

  /**
   * Fetch default/active company profile
   */
  async getCompany() {
    const res = await apiRequest('/company');
    return res.data;
  },

  /**
   * Create a new company profile
   */
  async createCompany(data) {
    const res = await apiRequest('/company', {
      method: 'POST',
      body: data
    });
    return res.data;
  },

  /**
   * Update an existing company profile by ID (or default if no ID provided)
   */
  async updateCompany(data, id = null) {
    const targetId = id || data?.id || null;
    const path = targetId ? `/company/${targetId}` : '/company';
    const res = await apiRequest(path, {
      method: 'PUT',
      body: data
    });
    return res.data;
  },

  /**
   * Mark a company profile as default
   */
  async setDefaultCompany(id) {
    const res = await apiRequest(`/company/${id}/default`, {
      method: 'PATCH'
    });
    return res.data;
  },

  /**
   * Delete a company profile
   */
  async deleteCompany(id) {
    const res = await apiRequest(`/company/${id}`, {
      method: 'DELETE'
    });
    return res;
  }
};
