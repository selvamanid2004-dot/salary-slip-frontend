/**
 * @file App.jsx
 * @description Main application controller and shell. Coordinates navigation tabs,
 * global modal controllers, database status checks, and toast alerts.
 */

import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import OccasionsCalendar from './pages/OccasionsCalendar';
import Payroll from './pages/Payroll';
import Billing from './pages/Billing';
import VendorPayments from './pages/VendorPayments';
import Vehicles from './pages/Vehicles';
import Settings from './pages/Settings';
import UserManagement from './pages/UserManagement';
import ChangePassword from './pages/ChangePassword';
import Login from './pages/Login';
import EmployeeModal from './components/employee/EmployeeModal';
import OccasionPopupModal from './components/employee/OccasionPopupModal';
import GeneratePayrollModal from './components/payslip/GeneratePayrollModal';
import BulkPayrollModal from './components/payslip/BulkPayrollModal';
import PayslipPreviewModal from './components/payslip/PayslipPreviewModal';
import AnnualStatementModal from './components/payslip/AnnualStatementModal';
import InvoiceModal from './components/billing/InvoiceModal';
import InvoicePreviewModal from './components/billing/InvoicePreviewModal';
import VehicleInsurancePopupModal from './components/vehicle/VehicleInsurancePopupModal';
import { employeeService } from './services/employeeService';
import { companyService } from './services/companyService';
import { vehicleService } from './services/vehicleService';
import { invoiceService } from './services/invoiceService';
import { authService } from './services/authService';
import { checkServerHealth } from './services/api';
import { getTodaysOccasions } from './utils/occasions';
import { hasPermission, isSuperAdmin, getFirstAllowedTab } from './utils/permissions';
import { CheckCircle2, AlertTriangle, AlertCircle, X } from 'lucide-react';
import './styles/global.css';
import './styles/components.css';
import './styles/print.css';

export default function App() {
  const hasInitialToken = authService.isAuthenticated();
  const [isAuthenticated, setIsAuthenticated] = useState(hasInitialToken);
  const [currentUser, setCurrentUser] = useState(hasInitialToken ? authService.getCurrentUser() : null);
  // Fast Startup Optimization:
  // If user has no active session, skip loading spinner completely and show Login screen instantly (0ms)
  const [checkingAuth, setCheckingAuth] = useState(hasInitialToken);

  const [currentTab, setCurrentTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [dbStatus, setDbStatus] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Modals state
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);

  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [selectedEmpForGeneration, setSelectedEmpForGeneration] = useState(null);

  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewingSlip, setPreviewingSlip] = useState(null);

  const [isAnnualModalOpen, setIsAnnualModalOpen] = useState(false);
  const [selectedEmpForAnnual, setSelectedEmpForAnnual] = useState(null);

  // Billing & Quotations state
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [initialInvoiceDocType, setInitialInvoiceDocType] = useState('invoice');
  const [isInvoicePreviewOpen, setIsInvoicePreviewOpen] = useState(false);
  const [previewingInvoice, setPreviewingInvoice] = useState(null);
  const [vehicleCreateSignal, setVehicleCreateSignal] = useState(0);

  // Employee Occasions Celebration Popup state
  const [isOccasionPopupOpen, setIsOccasionPopupOpen] = useState(false);
  const [todayOccasions, setTodayOccasions] = useState([]);
  const hasAutoShownOccasionPopupRef = useRef(false);

  // Vehicle Insurance Renewal Date Startup Popup state
  const [isInsurancePopupOpen, setIsInsurancePopupOpen] = useState(false);
  const [dueTodayVehicles, setDueTodayVehicles] = useState([]);
  const hasAutoShownInsurancePopupRef = useRef(false);

  // Toast state
  const [toasts, setToasts] = useState([]);

  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Session verification on mount (only runs if an active session token exists in sessionStorage)
  useEffect(() => {
    const verifySession = async () => {
      if (authService.isAuthenticated()) {
        try {
          const user = await authService.verifyToken();
          if (user) {
            setCurrentUser(user);
            setIsAuthenticated(true);
            setCurrentTab(prev => (hasPermission(user, prev, 'view') || (prev === 'users' && isSuperAdmin(user)) ? prev : getFirstAllowedTab(user)));
          } else {
            setIsAuthenticated(false);
            setCurrentUser(null);
          }
        } catch {
          setIsAuthenticated(false);
          setCurrentUser(null);
        }
      } else {
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
      setCheckingAuth(false);
    };

    if (hasInitialToken) {
      verifySession();
    } else {
      setCheckingAuth(false);
    }
  }, []);

  // Listen for session invalidation events (e.g. login from another device)
  useEffect(() => {
    const handleSessionTerminated = (e) => {
      authService.clearSession();
      setIsAuthenticated(false);
      setCurrentUser(null);
      showToast(e.detail?.message || 'Session ended because another device logged in.', 'error');
    };

    window.addEventListener('workpulse:session_terminated', handleSessionTerminated);
    return () => {
      window.removeEventListener('workpulse:session_terminated', handleSessionTerminated);
    };
  }, []);

  // Initial data loading
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();
    }
  }, [refreshTrigger, isAuthenticated]);

  const loadInitialData = async () => {
    try {
      const user = currentUser || authService.getCurrentUser();
      const canReadCompanies = isSuperAdmin(user) || ['settings', 'dashboard', 'payroll', 'billing'].some(m => hasPermission(user, m, 'view'));
      const canReadEmployees = isSuperAdmin(user) || ['employees', 'occasions', 'payroll'].some(m => hasPermission(user, m, 'view'));
      const canReadVehicles = hasPermission(user, 'vehicles', 'view');

      const [health, compListRes, emps, vehiclesRes] = await Promise.all([
        checkServerHealth().catch(() => null),
        canReadCompanies ? companyService.getCompanies().catch(() => null) : Promise.resolve(null),
        canReadEmployees ? employeeService.getEmployees().catch(() => []) : Promise.resolve([]),
        canReadVehicles ? vehicleService.getVehicles().catch(() => ({ vehicles: [] })) : Promise.resolve({ vehicles: [] })
      ]);

      if (health?.database) {
        setDbStatus(health.database);
        if (health.database.isMySQL === false) {
          setTimeout(() => {
            checkServerHealth().then((retryHealth) => {
              if (retryHealth?.database?.isMySQL) {
                setDbStatus(retryHealth.database);
                triggerRefresh();
              }
            }).catch(() => {});
          }, 3500);
        }
      }

      const resolvedList = Array.isArray(compListRes) ? compListRes : [];
      const defaultComp = resolvedList.find(c => Number(c.is_default) === 1) || resolvedList[0] || null;
      setCompanies(resolvedList);
      if (defaultComp) setCompany(defaultComp);
      if (emps) {
        setEmployees(emps);
        const matches = getTodaysOccasions(emps);
        setTodayOccasions(matches);
        if (
          !hasAutoShownOccasionPopupRef.current &&
          matches.length > 0 &&
          (hasPermission(user, 'employees', 'view') || hasPermission(user, 'occasions', 'view'))
        ) {
          hasAutoShownOccasionPopupRef.current = true;
          setIsOccasionPopupOpen(true);
        }
      }

      const vehicleList = Array.isArray(vehiclesRes?.vehicles) ? vehiclesRes.vehicles : [];
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const dueToday = vehicleList.filter(v => String(v.insurance_expiry_date || '').slice(0, 10) === todayIso);
      setDueTodayVehicles(dueToday);
      if (!hasAutoShownInsurancePopupRef.current && dueToday.length > 0 && canReadVehicles) {
        hasAutoShownInsurancePopupRef.current = true;
        setIsInsurancePopupOpen(true);
      }
    } catch (err) {
      console.error('Initial loading error:', err);
    }
  };

  const triggerRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setCurrentTab(getFirstAllowedTab(user));
    showToast(`Welcome back, ${user?.name || user?.username || 'User'}!`, 'success');
  };

  const handleLogout = async () => {
    await authService.logout();
    hasAutoShownOccasionPopupRef.current = false;
    hasAutoShownInsurancePopupRef.current = false;
    setIsOccasionPopupOpen(false);
    setTodayOccasions([]);
    setIsInsurancePopupOpen(false);
    setDueTodayVehicles([]);
    setIsAuthenticated(false);
    setCurrentUser(null);
    showToast('Signed out successfully.', 'info');
  };

  // Modal Handlers
  const handleOpenAddEmployee = () => {
    setEditingEmployee(null);
    setIsEmployeeModalOpen(true);
  };

  const handleOpenEditEmployee = (emp) => {
    setEditingEmployee(emp);
    setIsEmployeeModalOpen(true);
  };

  const handleOpenGenerateModal = (preselectedEmp = null) => {
    setSelectedEmpForGeneration(preselectedEmp);
    setIsGenerateModalOpen(true);
  };

  const handlePreviewSlip = (slip) => {
    setPreviewingSlip(slip);
    setIsPreviewModalOpen(true);
  };

  const handleOpenAnnualStatement = (empId = null) => {
    setSelectedEmpForAnnual(empId);
    setIsAnnualModalOpen(true);
  };

  const handleOpenCreateInvoice = (docType = 'invoice') => {
    setEditingInvoice(null);
    setInitialInvoiceDocType(docType);
    setIsInvoiceModalOpen(true);
  };

  const handleOpenEditInvoice = async (doc) => {
    setEditingInvoice(doc);
    setInitialInvoiceDocType(doc.doc_type || 'invoice');
    setIsInvoiceModalOpen(true);
    if (doc?.id && !doc.company_logo) {
      try {
        const fullDoc = await invoiceService.getDocumentById(doc.id);
        if (fullDoc) setEditingInvoice(fullDoc);
      } catch {}
    }
  };

  const handleOpenPreviewInvoice = async (doc) => {
    setPreviewingInvoice(doc);
    setIsInvoicePreviewOpen(true);
    if (doc?.id && !doc.company_logo) {
      try {
        const fullDoc = await invoiceService.getDocumentById(doc.id);
        if (fullDoc) setPreviewingInvoice(fullDoc);
      } catch {}
    }
  };

  const handleConvertQuotationInPreview = async (quotation) => {
    try {
      const createdInvoice = await invoiceService.convertQuotation(quotation.id);
      showToast(`Converted to official Invoice ${createdInvoice.doc_number}!`, 'success');
      triggerRefresh();
      setPreviewingInvoice(createdInvoice);
    } catch (err) {
      showToast(err.message || 'Failed to convert quotation', 'error');
    }
  };

  // 1. Session verification loading state
  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: '#ffffff' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div className="spinner-border text-primary" role="status" style={{ width: '40px', height: '40px' }} />
          <span style={{ fontSize: '14px', color: '#94a3b8' }}>Verifying secure administrator session...</span>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: Render Login Portal Gate
  if (!isAuthenticated) {
    return (
      <>
        <Login onLoginSuccess={handleLoginSuccess} />
        <div className="toast-container">
          {toasts.map(toast => (
            <div key={toast.id} className={`toast ${toast.type}`}>
              {toast.type === 'success' && <CheckCircle2 size={18} color="var(--color-success)" />}
              {toast.type === 'error' && <AlertCircle size={18} color="var(--color-danger)" />}
              {toast.type === 'warning' && <AlertTriangle size={18} color="var(--color-warning)" />}
              <span className="toast-message">{toast.message}</span>
              <button
                onClick={() => removeToast(toast.id)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      </>
    );
  }

  // 3. Authenticated: Render Main Application Suite
  return (
    <div className="app-container">
      {/* Mobile Drawer Backdrop Overlay */}
      {mobileSidebarOpen && (
        <div
          className="sidebar-mobile-backdrop active"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 1. Collapsible Sidebar (Desktop + Mobile Drawer) */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={(tab) => {
          setCurrentTab(tab);
          setMobileSidebarOpen(false);
        }}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* 2. Main Content Area */}
      <div className={`main-content ${sidebarCollapsed ? 'expanded' : ''}`}>
        <Header
          currentTab={currentTab}
          dbStatus={dbStatus}
          currentUser={currentUser}
          onLogout={handleLogout}
          onToggleMobileMenu={() => setMobileSidebarOpen(prev => !prev)}
          onQuickAction={
            currentTab === 'employees' && hasPermission(currentUser, 'employees', 'create')
              ? handleOpenAddEmployee
              : currentTab === 'payroll' && hasPermission(currentUser, 'payroll', 'create')
              ? () => handleOpenGenerateModal(null)
              : currentTab === 'billing' && hasPermission(currentUser, 'billing', 'create')
              ? () => handleOpenCreateInvoice('invoice')
              : currentTab === 'vehicles' && hasPermission(currentUser, 'vehicles', 'create')
              ? () => setVehicleCreateSignal(prev => prev + 1)
              : undefined
          }
          onRefresh={triggerRefresh}
        />

        <main className="page-body">
          {dbStatus && dbStatus.isMySQL === false && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '12px 16px',
                marginBottom: '18px',
                borderRadius: '8px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '13px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '240px' }}>
                <AlertTriangle size={18} style={{ flexShrink: 0, color: '#dc2626' }} />
                <div>
                  <strong>Live MySQL Database Reconnecting:</strong> Showing temporary fallback data while reconnecting to cloud MySQL ({dbStatus?.lastError?.code || dbStatus?.host || 'database'}). Your saved invoices, company profile, and records are safe—click Retry Connection instead of re-entering data.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={triggerRefresh}
                style={{ borderColor: '#fca5a5', color: '#991b1b', backgroundColor: '#ffffff' }}
              >
                Retry Connection
              </button>
            </div>
          )}

          {currentTab === 'dashboard' && hasPermission(currentUser, 'dashboard', 'view') && (
            <Dashboard
              companies={companies}
              refreshTrigger={refreshTrigger}
              onNavigate={setCurrentTab}
              onCreateInvoice={hasPermission(currentUser, 'billing', 'create') ? handleOpenCreateInvoice : undefined}
              onPreviewSlip={handlePreviewSlip}
              onPreviewInvoice={handleOpenPreviewInvoice}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {currentTab === 'employees' && hasPermission(currentUser, 'employees', 'view') && (
            <Employees
              onAddEmployee={handleOpenAddEmployee}
              onEditEmployee={handleOpenEditEmployee}
              onGenerateForEmployee={handleOpenGenerateModal}
              onOpenAnnualStatement={handleOpenAnnualStatement}
              onOpenOccasionsCalendar={hasPermission(currentUser, 'occasions', 'view') ? () => setCurrentTab('occasions') : undefined}
              canCreate={hasPermission(currentUser, 'employees', 'create')}
              canEdit={hasPermission(currentUser, 'employees', 'edit')}
              canDelete={hasPermission(currentUser, 'employees', 'delete')}
              canGeneratePayroll={hasPermission(currentUser, 'payroll', 'create')}
              showToast={showToast}
              refreshTrigger={refreshTrigger}
            />
          )}

          {currentTab === 'occasions' && hasPermission(currentUser, 'occasions', 'view') && (
            <OccasionsCalendar
              employees={employees}
              onEditEmployee={hasPermission(currentUser, 'occasions', 'edit') || hasPermission(currentUser, 'employees', 'edit') ? handleOpenEditEmployee : undefined}
              onAddEmployee={hasPermission(currentUser, 'occasions', 'create') || hasPermission(currentUser, 'employees', 'create') ? handleOpenAddEmployee : undefined}
              onOpenTodayPopup={() => {
                const matches = getTodaysOccasions(employees);
                setTodayOccasions(matches);
                if (matches.length > 0) setIsOccasionPopupOpen(true);
              }}
            />
          )}

          {currentTab === 'payroll' && hasPermission(currentUser, 'payroll', 'view') && (
            <Payroll
              employees={employees}
              companies={companies}
              onOpenGenerateModal={() => handleOpenGenerateModal(null)}
              onOpenBulkModal={() => setIsBulkModalOpen(true)}
              onOpenAnnualStatement={handleOpenAnnualStatement}
              onPreviewSlip={handlePreviewSlip}
              canCreate={hasPermission(currentUser, 'payroll', 'create')}
              canDelete={hasPermission(currentUser, 'payroll', 'delete')}
              showToast={showToast}
              refreshTrigger={refreshTrigger}
            />
          )}

          {currentTab === 'billing' && hasPermission(currentUser, 'billing', 'view') && (
            <Billing
              company={company}
              companies={companies}
              showToast={showToast}
              onOpenPreview={handleOpenPreviewInvoice}
              onOpenCreateModal={handleOpenCreateInvoice}
              onOpenEditModal={handleOpenEditInvoice}
              onDocumentsChanged={triggerRefresh}
              canCreate={hasPermission(currentUser, 'billing', 'create')}
              canEdit={hasPermission(currentUser, 'billing', 'edit')}
              canDelete={hasPermission(currentUser, 'billing', 'delete')}
              refreshTrigger={refreshTrigger}
            />
          )}

          {currentTab === 'vendors' && hasPermission(currentUser, 'vendors', 'view') && (
            <VendorPayments
              showToast={showToast}
              refreshTrigger={refreshTrigger}
              canCreate={hasPermission(currentUser, 'vendors', 'create')}
              canEdit={hasPermission(currentUser, 'vendors', 'edit')}
              canDelete={hasPermission(currentUser, 'vendors', 'delete')}
            />
          )}

          {currentTab === 'vehicles' && hasPermission(currentUser, 'vehicles', 'view') && (
            <Vehicles
              showToast={showToast}
              refreshTrigger={refreshTrigger}
              openCreateSignal={vehicleCreateSignal}
              canCreate={hasPermission(currentUser, 'vehicles', 'create')}
              canEdit={hasPermission(currentUser, 'vehicles', 'edit')}
              canDelete={hasPermission(currentUser, 'vehicles', 'delete')}
              onOpenInsurancePopup={() => {
                if (dueTodayVehicles.length > 0) setIsInsurancePopupOpen(true);
              }}
            />
          )}

          {currentTab === 'settings' && hasPermission(currentUser, 'settings', 'view') && (
            <Settings
              showToast={showToast}
              canCreate={hasPermission(currentUser, 'settings', 'create')}
              canEdit={hasPermission(currentUser, 'settings', 'edit')}
              canDelete={hasPermission(currentUser, 'settings', 'delete')}
              onCompanyUpdated={(updatedDefault, allList) => {
                if (Array.isArray(allList)) setCompanies(allList);
                if (updatedDefault) setCompany(updatedDefault);
              }}
            />
          )}

          {currentTab === 'users' && isSuperAdmin(currentUser) && (
            <UserManagement
              currentUser={currentUser}
              showToast={showToast}
              refreshTrigger={refreshTrigger}
            />
          )}

          {currentTab === 'change-password' && (
            <ChangePassword
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* 3. Employee Add / Edit Modal */}
      <EmployeeModal
        isOpen={isEmployeeModalOpen}
        onClose={() => setIsEmployeeModalOpen(false)}
        employee={editingEmployee}
        onSaved={triggerRefresh}
        showToast={showToast}
      />

      {/* 4. Single Issue Salary Slip Modal */}
      <GeneratePayrollModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        employees={employees}
        companies={companies}
        company={company}
        preselectedEmployee={selectedEmpForGeneration}
        onGenerated={(newSlip) => {
          triggerRefresh();
          handlePreviewSlip(newSlip);
        }}
        onViewExisting={(existingSlip) => {
          handlePreviewSlip(existingSlip);
        }}
        showToast={showToast}
      />

      {/* 5. Bulk Run Monthly Payroll Modal */}
      <BulkPayrollModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        employees={employees}
        companies={companies}
        company={company}
        onBulkGenerated={() => {
          triggerRefresh();
        }}
        showToast={showToast}
      />

      {/* 6. Salary Slip Document Preview & Print Modal */}
      <PayslipPreviewModal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        payroll={previewingSlip}
        company={company}
        companies={companies}
      />

      {/* 7. 12-Month Annual Salary Statement Modal */}
      <AnnualStatementModal
        isOpen={isAnnualModalOpen}
        onClose={() => setIsAnnualModalOpen(false)}
        employees={employees}
        preselectedEmployeeId={selectedEmpForAnnual}
        company={company}
        companies={companies}
        showToast={showToast}
      />

      {/* 8. Billing Document Create / Edit Modal */}
      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        editingInvoice={editingInvoice}
        initialDocType={initialInvoiceDocType}
        company={company}
        companies={companies}
        onSaved={triggerRefresh}
        showToast={showToast}
      />

      {/* 9. Billing Document Preview & PDF Download Modal */}
      <InvoicePreviewModal
        isOpen={isInvoicePreviewOpen}
        onClose={() => setIsInvoicePreviewOpen(false)}
        invoice={previewingInvoice}
        company={company}
        companies={companies}
        onConvertToInvoice={handleConvertQuotationInPreview}
      />

      {/* 9b. Automatic Birthday & Wedding Anniversary Celebration Popup */}
      <OccasionPopupModal
        isOpen={isOccasionPopupOpen}
        occasions={todayOccasions}
        onClose={() => setIsOccasionPopupOpen(false)}
        onOpenCalendar={() => {
          setIsOccasionPopupOpen(false);
          setCurrentTab('occasions');
        }}
      />

      {/* 9c. Automatic Vehicle Insurance Renewal Date Startup Popup */}
      <VehicleInsurancePopupModal
        isOpen={isInsurancePopupOpen}
        vehicles={dueTodayVehicles}
        onClose={() => setIsInsurancePopupOpen(false)}
        onOpenVehicles={() => {
          setIsInsurancePopupOpen(false);
          setCurrentTab('vehicles');
        }}
      />

      {/* 10. Centralized Toast Notification Stack */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.type === 'success' && <CheckCircle2 size={18} color="var(--color-success)" />}
            {toast.type === 'error' && <AlertCircle size={18} color="var(--color-danger)" />}
            {toast.type === 'warning' && <AlertTriangle size={18} color="var(--color-warning)" />}
            <span className="toast-message">{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
