/**
 * @file UserManagement.jsx
 * @description Super Admin User & Permission Management Module.
 * Create user logins with username & password, manage account active state,
 * and configure per-module View, Add/Create, Edit/Update, and Delete permissions.
 */

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Users,
  Edit,
  Trash2,
  X,
  Check,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Ban,
  Search
} from 'lucide-react';
import { userService } from '../services/userService';
import {
  APP_MODULES,
  PERMISSION_ACTIONS,
  createEmptyPermissions,
  createFullPermissions,
  createViewOnlyPermissions
} from '../utils/permissions';

export default function UserManagement({ currentUser, showToast, refreshTrigger = 0 }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    name: '',
    password: '',
    role: 'user',
    is_active: true,
    permissions: createEmptyPermissions()
  });

  useEffect(() => {
    loadUsers();
  }, [refreshTrigger]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const list = await userService.getUsers();
      setUsers(list);
    } catch (err) {
      showToast?.(err.message || 'Failed to load user accounts', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setShowPass(false);
    setFormData({
      username: '',
      name: '',
      password: '',
      role: 'user',
      is_active: true,
      permissions: createViewOnlyPermissions()
    });
    setIsModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setShowPass(false);
    setFormData({
      username: u.username || '',
      name: u.name || '',
      password: '',
      role: u.role === 'super_admin' ? 'super_admin' : 'user',
      is_active: u.is_active !== false,
      permissions: JSON.parse(JSON.stringify(u.permissions || createEmptyPermissions()))
    });
    setIsModalOpen(true);
  };

  const handleTogglePermission = (moduleKey, actionKey) => {
    setFormData((prev) => {
      const currentMod = prev.permissions?.[moduleKey] || { view: false, create: false, edit: false, delete: false };
      const nextVal = !currentMod[actionKey];
      const updatedMod = { ...currentMod, [actionKey]: nextVal };

      // If turning off View, disable Create/Edit/Delete too; if turning on Write action, auto-enable View
      if (actionKey === 'view' && !nextVal) {
        updatedMod.create = false;
        updatedMod.edit = false;
        updatedMod.delete = false;
      } else if (actionKey !== 'view' && nextVal) {
        updatedMod.view = true;
      }

      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [moduleKey]: updatedMod
        }
      };
    });
  };

  const handleToggleModuleRow = (moduleKey) => {
    setFormData((prev) => {
      const mod = prev.permissions?.[moduleKey] || {};
      const allChecked = mod.view && mod.create && mod.edit && mod.delete;
      const nextState = !allChecked;
      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [moduleKey]: {
            view: nextState,
            create: nextState,
            edit: nextState,
            delete: nextState
          }
        }
      };
    });
  };

  const handleApplyPreset = (preset) => {
    if (preset === 'full') {
      setFormData(prev => ({ ...prev, permissions: createFullPermissions() }));
    } else if (preset === 'view') {
      setFormData(prev => ({ ...prev, permissions: createViewOnlyPermissions() }));
    } else {
      setFormData(prev => ({ ...prev, permissions: createEmptyPermissions() }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username.trim() || formData.username.trim().length < 3) {
      showToast?.('Username must be at least 3 characters.', 'error');
      return;
    }
    if (!editingUser && (!formData.password || formData.password.length < 6)) {
      showToast?.('Password must be at least 6 characters for new users.', 'error');
      return;
    }
    if (editingUser && formData.password && formData.password.length < 6) {
      showToast?.('New password must be at least 6 characters.', 'error');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        username: formData.username.trim(),
        name: formData.name.trim() || formData.username.trim(),
        role: formData.role,
        is_active: formData.is_active,
        permissions: formData.role === 'super_admin' ? createFullPermissions() : formData.permissions
      };
      if (formData.password) {
        payload.password = formData.password;
      }

      if (editingUser) {
        await userService.updateUser(editingUser.id, payload);
        showToast?.(`User "${payload.username}" and permissions updated successfully.`, 'success');
      } else {
        await userService.createUser(payload);
        showToast?.(`User "${payload.username}" created successfully.`, 'success');
      }

      setIsModalOpen(false);
      loadUsers();
    } catch (err) {
      showToast?.(err.message || 'Failed to save user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete login account "${u.username}"? They will lose access immediately.`)) {
      return;
    }
    try {
      await userService.deleteUser(u.id);
      showToast?.(`User "${u.username}" deleted.`, 'success');
      loadUsers();
    } catch (err) {
      showToast?.(err.message || 'Failed to delete user', 'error');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.role || '').toLowerCase().includes(q)
    );
  });

  const superAdminCount = users.filter(u => u.role === 'super_admin').length;
  const standardUserCount = users.filter(u => u.role !== 'super_admin').length;
  const activeCount = users.filter(u => u.is_active).length;

  return (
    <div className="animate-fade-in">
      {/* 1. Super Admin Header Banner */}
      <div className="card" style={{ marginBottom: '20px', borderLeft: '4px solid #4f46e5' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #1d4ed8 0%, #4f46e5 100%)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <ShieldCheck size={22} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                  Super Admin Control Panel — Users &amp; Module Permissions
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Create separate user logins and assign granular View, Add/Create, Edit/Update, and Delete permissions per module
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', minWidth: '210px' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-control form-control-sm"
                  style={{ paddingLeft: '30px' }}
                  placeholder="Search username or name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                <UserPlus size={16} />
                Create User Login
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Summary Cards */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', marginBottom: '22px' }}>
        <div className="stat-card" style={{ borderTop: '3px solid #2563eb' }}>
          <div className="stat-info">
            <span className="stat-label">Total Accounts</span>
            <span className="stat-value" style={{ color: '#1d4ed8' }}>{users.length}</span>
            <span className="stat-subtext">{activeCount} active account(s)</span>
          </div>
          <div className="stat-icon-box stat-icon-blue">
            <Users size={22} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #4f46e5' }}>
          <div className="stat-info">
            <span className="stat-label">Super Admins</span>
            <span className="stat-value" style={{ color: '#4338ca' }}>{superAdminCount}</span>
            <span className="stat-subtext">Full unrestricted control</span>
          </div>
          <div className="stat-icon-box stat-icon-purple">
            <ShieldCheck size={22} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #10b981' }}>
          <div className="stat-info">
            <span className="stat-label">Standard Users</span>
            <span className="stat-value" style={{ color: '#059669' }}>{standardUserCount}</span>
            <span className="stat-subtext">Permission-controlled access</span>
          </div>
          <div className="stat-icon-box stat-icon-green">
            <Lock size={22} />
          </div>
        </div>
      </div>

      {/* 3. Users & Permission Overview Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2>User Accounts ({filteredUsers.length})</h2>
            <p>Manage credentials and per-module CRUD permissions</p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Username</th>
                <th>Role</th>
                <th>Status</th>
                <th>Module &amp; Action Permissions</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    Loading user accounts...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    No user accounts matched your search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSuper = u.role === 'super_admin';
                  const isSelf = Number(currentUser?.id) === Number(u.id);
                  const allowedModules = APP_MODULES.filter(m => u.permissions?.[m.key]?.view);

                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {u.name} {isSelf && <span style={{ fontSize: '11px', color: '#2563eb' }}>(You)</span>}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#334155', background: '#f1f5f9', padding: '3px 8px', borderRadius: '5px' }}>
                          {u.username}
                        </span>
                      </td>
                      <td>
                        {isSuper ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#e0e7ff', color: '#3730a3' }}>
                            <ShieldCheck size={12} /> Super Admin
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 600, padding: '3px 9px', borderRadius: '999px', background: '#f1f5f9', color: '#334155' }}>
                            User
                          </span>
                        )}
                      </td>
                      <td>
                        {u.is_active ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#047857', background: '#dcfce7', padding: '3px 9px', borderRadius: '999px' }}>
                            <CheckCircle2 size={12} /> Active
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#b91c1c', background: '#fee2e2', padding: '3px 9px', borderRadius: '999px' }}>
                            <Ban size={12} /> Disabled
                          </span>
                        )}
                      </td>
                      <td>
                        {isSuper ? (
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#4338ca' }}>
                            Full Access — All Modules (View, Add, Edit, Delete)
                          </span>
                        ) : allowedModules.length === 0 ? (
                          <span style={{ fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
                            No module permissions assigned
                          </span>
                        ) : (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                            {allowedModules.map((m) => {
                              const p = u.permissions[m.key] || {};
                              const letters = [
                                p.view ? 'V' : '',
                                p.create ? 'A' : '',
                                p.edit ? 'E' : '',
                                p.delete ? 'D' : ''
                              ].filter(Boolean).join('/');
                              return (
                                <span
                                  key={m.key}
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    padding: '2px 7px',
                                    borderRadius: '6px',
                                    background: '#eff6ff',
                                    color: '#1e40af',
                                    border: '1px solid #bfdbfe'
                                  }}
                                  title={`${m.label}: ${[p.view && 'View', p.create && 'Add', p.edit && 'Edit', p.delete && 'Delete'].filter(Boolean).join(', ')}`}
                                >
                                  {m.label} ({letters})
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="actions-cell" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditModal(u)}
                          >
                            <Edit size={13} />
                            Permissions / Edit
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--color-danger)' }}
                              onClick={() => handleDeleteUser(u)}
                              title="Delete User"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Create / Edit User & Permission Matrix Modal */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div
            className="modal-box large"
            style={{ maxWidth: '820px', width: '95vw', maxHeight: '92vh', backgroundColor: '#ffffff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 22px', borderBottom: '1px solid var(--border-light)', backgroundColor: '#ffffff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShieldCheck size={20} style={{ color: '#4f46e5' }} />
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  {editingUser ? `Edit User & Permissions — ${editingUser.username}` : 'Create New User Login'}
                </h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setIsModalOpen(false)} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div className="modal-body" style={{ padding: '20px 22px', overflowY: 'auto', flex: 1, minHeight: 0, backgroundColor: '#ffffff' }}>
                {/* Credentials & Account Info */}
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    marginBottom: '18px'
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                    Account Details &amp; Login Credentials
                  </div>

                  <div className="form-row" style={{ marginBottom: '14px', alignItems: 'start' }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="um-username">
                        Username <span className="req">*</span>
                      </label>
                      <input
                        id="um-username"
                        type="text"
                        className="form-control"
                        placeholder="e.g. accounts_user"
                        value={formData.username}
                        onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                        autoComplete="off"
                        autoFocus={!editingUser}
                        style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
                        required
                      />
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Minimum 3 characters, no spaces</span>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="um-fullname">
                        Full Name <span className="req">*</span>
                      </label>
                      <input
                        id="um-fullname"
                        type="text"
                        className="form-control"
                        placeholder="e.g. Rahul Sharma"
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        autoComplete="off"
                        style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row" style={{ marginBottom: 0, alignItems: 'start' }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="um-password">
                        {editingUser ? 'New Password (optional — leave blank to keep current)' : <>Password <span className="req">*</span></>}
                      </label>
                      <div style={{ position: 'relative', width: '100%' }}>
                        <input
                          id="um-password"
                          type={showPass ? 'text' : 'password'}
                          className="form-control"
                          placeholder={editingUser ? 'Enter new password to change' : 'Minimum 6 characters'}
                          value={formData.password}
                          onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                          autoComplete="new-password"
                          style={{ paddingRight: '40px', backgroundColor: '#ffffff', color: '#0f172a' }}
                          required={!editingUser}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            color: '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            padding: '4px'
                          }}
                          tabIndex="-1"
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                        >
                          {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="um-role">Account Role &amp; Status</label>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                          id="um-role"
                          className="form-select"
                          value={formData.role}
                          onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                          style={{ flex: 1, minWidth: '180px', backgroundColor: '#ffffff', color: '#0f172a' }}
                        >
                          <option value="user">Standard User (Custom Permissions)</option>
                          <option value="super_admin">Super Admin (Full Control)</option>
                        </select>

                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '7px',
                            height: '40px',
                            padding: '0 12px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: formData.is_active ? '#ecfdf5' : '#fef2f2',
                            color: formData.is_active ? '#047857' : '#b91c1c',
                            whiteSpace: 'nowrap',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={formData.is_active}
                            onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                          />
                          Active
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Permission Matrix */}
                {formData.role === 'super_admin' ? (
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '10px',
                      background: '#eef2ff',
                      border: '1px solid #c7d2fe',
                      color: '#3730a3',
                      fontSize: '13px',
                      fontWeight: 600
                    }}
                  >
                    Super Admin accounts automatically have unrestricted access to all modules, actions, and User Management.
                  </div>
                ) : (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
                    <div
                      style={{
                        padding: '12px 16px',
                        background: '#f8fafc',
                        borderBottom: '1px solid var(--border-light)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                          Module &amp; Action Permission Matrix
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          Select permitted modules and allowed actions (View, Add/Create, Edit/Update, Delete)
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleApplyPreset('full')}>
                          Full Access
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleApplyPreset('view')}>
                          View Only
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleApplyPreset('clear')}>
                          Clear All
                        </button>
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="table" style={{ marginBottom: 0 }}>
                        <thead>
                          <tr>
                            <th>Module Name</th>
                            {PERMISSION_ACTIONS.map((act) => (
                              <th key={act.key} style={{ textAlign: 'center' }}>{act.label}</th>
                            ))}
                            <th style={{ textAlign: 'center' }}>All</th>
                          </tr>
                        </thead>
                        <tbody>
                          {APP_MODULES.map((mod) => {
                            const mPerms = formData.permissions?.[mod.key] || { view: false, create: false, edit: false, delete: false };
                            const allSelected = mPerms.view && mPerms.create && mPerms.edit && mPerms.delete;

                            return (
                              <tr key={mod.key}>
                                <td style={{ fontWeight: 600, color: '#0f172a' }}>
                                  {mod.label}
                                </td>
                                {PERMISSION_ACTIONS.map((act) => {
                                  const checked = Boolean(mPerms[act.key]);
                                  return (
                                    <td key={act.key} style={{ textAlign: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => handleTogglePermission(mod.key, act.key)}
                                        style={{
                                          width: '28px',
                                          height: '28px',
                                          borderRadius: '7px',
                                          border: checked ? '1.5px solid #2563eb' : '1.5px solid #cbd5e1',
                                          background: checked ? '#2563eb' : '#ffffff',
                                          color: checked ? '#ffffff' : 'transparent',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          cursor: 'pointer',
                                          transition: 'all 0.12s ease'
                                        }}
                                        aria-label={`${mod.label} ${act.label}`}
                                      >
                                        <Check size={15} />
                                      </button>
                                    </td>
                                  );
                                })}
                                <td style={{ textAlign: 'center' }}>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    style={{
                                      padding: '3px 9px',
                                      fontSize: '11px',
                                      minHeight: '26px',
                                      background: allSelected ? '#eff6ff' : '#ffffff',
                                      borderColor: allSelected ? '#3b82f6' : '#cbd5e1',
                                      color: allSelected ? '#1d4ed8' : '#475569'
                                    }}
                                    onClick={() => handleToggleModuleRow(mod.key)}
                                  >
                                    {allSelected ? 'Uncheck' : 'Select All'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid var(--border-light)', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '10px', flexShrink: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingUser ? 'Save User & Permissions' : 'Create User Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
