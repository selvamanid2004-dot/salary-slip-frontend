/**
 * @file permissions.js
 * @description Frontend module & CRUD permission helpers matching backend RBAC rules.
 */

export const APP_MODULES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'employees', label: 'Employees' },
  { key: 'occasions', label: 'Occasions Calendar' },
  { key: 'payroll', label: 'Payroll & Payslips' },
  { key: 'billing', label: 'Quotations & Billing' },
  { key: 'vendors', label: 'Vendor Payment Record' },
  { key: 'vehicles', label: 'Vehicle Management' },
  { key: 'settings', label: 'Company & Settings' }
];

export const PERMISSION_ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Add / Create' },
  { key: 'edit', label: 'Edit / Update' },
  { key: 'delete', label: 'Delete' }
];

export function createFullPermissions() {
  const map = {};
  APP_MODULES.forEach((m) => {
    map[m.key] = { view: true, create: true, edit: true, delete: true };
  });
  return map;
}

export function createViewOnlyPermissions() {
  const map = {};
  APP_MODULES.forEach((m) => {
    map[m.key] = { view: true, create: false, edit: false, delete: false };
  });
  return map;
}

export function createEmptyPermissions() {
  const map = {};
  APP_MODULES.forEach((m) => {
    map[m.key] = { view: false, create: false, edit: false, delete: false };
  });
  return map;
}

export function isSuperAdmin(user) {
  return Boolean(user && user.role === 'super_admin');
}

export function hasPermission(user, moduleKey, action = 'view') {
  if (!user) return false;
  if (user.is_active === false || user.is_active === 0) return false;
  if (user.role === 'super_admin') return true;
  if (moduleKey === 'users') return false;
  if (moduleKey === 'change-password') return true;

  const perms = user.permissions || {};
  const mod = perms[moduleKey] || {};
  if (action === 'view') {
    return Boolean(mod.view || mod.create || mod.edit || mod.delete);
  }
  return Boolean(mod[action]);
}

export function getFirstAllowedTab(user) {
  if (!user) return 'dashboard';
  if (isSuperAdmin(user)) return 'dashboard';
  for (const mod of APP_MODULES) {
    if (hasPermission(user, mod.key, 'view')) return mod.key;
  }
  return 'change-password';
}
