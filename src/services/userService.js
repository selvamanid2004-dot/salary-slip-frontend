/**
 * @file userService.js
 * @description API service for Super Admin User Management & Permission Control.
 */

import { apiRequest } from './api';

export const userService = {
  async getUsers() {
    const res = await apiRequest('/users');
    return res.data || [];
  },

  async createUser(payload) {
    const res = await apiRequest('/users', {
      method: 'POST',
      body: payload
    });
    return res.data;
  },

  async updateUser(id, payload) {
    const res = await apiRequest(`/users/${id}`, {
      method: 'PUT',
      body: payload
    });
    return res.data;
  },

  async deleteUser(id) {
    return apiRequest(`/users/${id}`, {
      method: 'DELETE'
    });
  }
};
