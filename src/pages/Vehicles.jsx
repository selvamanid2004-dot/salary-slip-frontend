/**
 * @file Vehicles.jsx
 * @description Single-place Vehicle Management Module:
 * Displays total fleet count, vehicle profiles & images, registration info,
 * service schedules, insurance details & expiry dates, and automatic reminders.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Car,
  Plus,
  Search,
  Wrench,
  ShieldCheck,
  ShieldAlert,
  Bell,
  Calendar,
  Eye,
  Edit,
  Trash2,
  Upload,
  X,
  Image as ImageIcon,
  Star,
  User,
  Phone,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileText,
  Gauge
} from 'lucide-react';
import { vehicleService } from '../services/vehicleService';
import { formatCurrency } from '../utils/formatters';

const VEHICLE_TYPES = ['Car', 'SUV', 'Van', 'Bike / Scooter', 'Truck / Commercial', 'Bus', 'Other'];
const FUEL_TYPES = ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'];
const STATUS_OPTIONS = ['Available', 'In Use', 'Under Service', 'Inactive'];
const INSURANCE_TYPES = ['Comprehensive', 'Third Party', 'Zero Dep', 'Commercial'];

const EMPTY_VEHICLE_FORM = {
  vehicle_number: '',
  vehicle_name: '',
  vehicle_type: 'Car',
  brand: '',
  model: '',
  manufacture_year: '',
  color: '',
  fuel_type: 'Diesel',
  status: 'Available',
  company_id: '',
  registration_number: '',
  registration_date: '',
  registration_valid_upto: '',
  owner_name: '',
  rto_location: '',
  chassis_number: '',
  engine_number: '',
  seating_capacity: '',
  assigned_driver: '',
  driver_phone: '',
  last_service_date: '',
  next_service_due_date: '',
  current_odometer: '',
  next_service_odometer: '',
  service_center: '',
  service_notes: '',
  insurance_provider: '',
  insurance_policy_number: '',
  insurance_type: 'Comprehensive',
  insurance_start_date: '',
  insurance_expiry_date: '',
  insurance_premium: '',
  insurance_notes: '',
  reminder_days_before: 30,
  notes: ''
};

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function getStatusColors(status) {
  if (status === 'Available') return { bg: '#dcfce7', color: '#166534', border: '#86efac' };
  if (status === 'In Use') return { bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' };
  if (status === 'Under Service') return { bg: '#fef3c7', color: '#92400e', border: '#fde68a' };
  return { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
}

function getSeverityStyle(severity) {
  if (severity === 'danger') return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', dot: '#dc2626' };
  if (severity === 'warning') return { bg: '#fffbeb', color: '#b45309', border: '#fde68a', dot: '#d97706' };
  if (severity === 'ok') return { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', dot: '#10b981' };
  return { bg: '#f8fafc', color: '#64748b', border: '#e2e8f0', dot: '#94a3b8' };
}

export default function Vehicles({
  companies = [],
  showToast,
  refreshTrigger = 0,
  openCreateSignal = 0
}) {
  const [vehicles, setVehicles] = useState([]);
  const [summary, setSummary] = useState({
    totalVehicles: 0,
    availableCount: 0,
    inUseCount: 0,
    underServiceCount: 0,
    inactiveCount: 0,
    serviceDueCount: 0,
    serviceOverdueCount: 0,
    insuranceExpiringCount: 0,
    insuranceExpiredCount: 0,
    totalAlerts: 0,
    upcomingReminders: []
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [reminderFilter, setReminderFilter] = useState('all'); // all, any_alert, service_due, insurance_expiring

  // Add/Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formData, setFormData] = useState({ ...EMPTY_VEHICLE_FORM });
  const [existingImages, setExistingImages] = useState([]);
  const [deletedImageIds, setDeletedImageIds] = useState([]);
  const [primaryImageId, setPrimaryImageId] = useState(null);
  const [pendingImages, setPendingImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const imageInputRef = useRef(null);

  // Detail & Gallery Modal State
  const [viewingVehicle, setViewingVehicle] = useState(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadVehicles();
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [search, statusFilter, reminderFilter, refreshTrigger]);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openAddModal();
    }
  }, [openCreateSignal]);

  const loadVehicles = async () => {
    try {
      setLoading(true);
      const res = await vehicleService.getVehicles({
        search,
        status: statusFilter,
        reminder_filter: reminderFilter
      });
      setVehicles(res.vehicles || []);
      if (res.summary) setSummary(res.summary);
    } catch (err) {
      showToast?.('Failed to load vehicles', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingVehicle(null);
    setFormData({ ...EMPTY_VEHICLE_FORM });
    setExistingImages([]);
    setDeletedImageIds([]);
    setPrimaryImageId(null);
    setPendingImages([]);
    setIsFormOpen(true);
  };

  const openEditModal = (v) => {
    setEditingVehicle(v);
    setFormData({
      vehicle_number: v.vehicle_number || '',
      vehicle_name: v.vehicle_name || '',
      vehicle_type: v.vehicle_type || 'Car',
      brand: v.brand || '',
      model: v.model || '',
      manufacture_year: v.manufacture_year || '',
      color: v.color || '',
      fuel_type: v.fuel_type || 'Diesel',
      status: v.status || 'Available',
      company_id: v.company_id ? String(v.company_id) : '',
      registration_number: v.registration_number || '',
      registration_date: v.registration_date || '',
      registration_valid_upto: v.registration_valid_upto || '',
      owner_name: v.owner_name || '',
      rto_location: v.rto_location || '',
      chassis_number: v.chassis_number || '',
      engine_number: v.engine_number || '',
      seating_capacity: v.seating_capacity || '',
      assigned_driver: v.assigned_driver || '',
      driver_phone: v.driver_phone || '',
      last_service_date: v.last_service_date || '',
      next_service_due_date: v.next_service_due_date || '',
      current_odometer: v.current_odometer || '',
      next_service_odometer: v.next_service_odometer || '',
      service_center: v.service_center || '',
      service_notes: v.service_notes || '',
      insurance_provider: v.insurance_provider || '',
      insurance_policy_number: v.insurance_policy_number || '',
      insurance_type: v.insurance_type || 'Comprehensive',
      insurance_start_date: v.insurance_start_date || '',
      insurance_expiry_date: v.insurance_expiry_date || '',
      insurance_premium: v.insurance_premium || '',
      insurance_notes: v.insurance_notes || '',
      reminder_days_before: v.reminder_days_before || 30,
      notes: v.notes || ''
    });
    const imgs = Array.isArray(v.images) ? v.images : [];
    setExistingImages(imgs);
    setDeletedImageIds([]);
    const curPrimary = imgs.find(i => Number(i.is_primary) === 1) || imgs[0];
    setPrimaryImageId(curPrimary ? curPrimary.id : null);
    setPendingImages([]);
    setIsFormOpen(true);
  };

  const openDetailModal = (v) => {
    setViewingVehicle(v);
    setActivePhotoIdx(0);
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        showToast?.(`"${file.name}" is not a supported image format.`, 'error');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast?.(`"${file.name}" exceeds the 5 MB image limit.`, 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        setPendingImages(prev => [
          ...prev,
          {
            localId: `${Date.now()}-${Math.random()}`,
            file_name: file.name,
            mime_type: file.type,
            file_size: file.size,
            is_primary: prev.length === 0 && existingImages.length === 0,
            image_data: ev.target.result
          }
        ]);
      };
      reader.readAsDataURL(file);
    });

    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleRemoveExistingImage = (imgId) => {
    setExistingImages(prev => prev.filter(i => i.id !== imgId));
    setDeletedImageIds(prev => [...prev, imgId]);
    if (primaryImageId === imgId) setPrimaryImageId(null);
  };

  const handleRemovePendingImage = (localId) => {
    setPendingImages(prev => prev.filter(i => i.localId !== localId));
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    if (!String(formData.vehicle_number || '').trim() || !String(formData.vehicle_name || '').trim()) {
      showToast?.('Vehicle Number and Vehicle Name are required.', 'error');
      return;
    }

    try {
      setSaving(true);
      const cleanImagesPayload = pendingImages.map(({ file_name, mime_type, file_size, is_primary, image_data }) => ({
        file_name,
        mime_type,
        file_size,
        is_primary,
        image_data
      }));

      if (editingVehicle) {
        await vehicleService.updateVehicle(editingVehicle.id, {
          ...formData,
          deleted_image_ids: deletedImageIds,
          new_images: cleanImagesPayload,
          primary_image_id: primaryImageId
        });
        showToast?.(`Vehicle ${formData.vehicle_number.toUpperCase()} updated successfully.`, 'success');
      } else {
        await vehicleService.createVehicle({
          ...formData,
          images: cleanImagesPayload
        });
        showToast?.(`Vehicle ${formData.vehicle_number.toUpperCase()} added successfully.`, 'success');
      }

      setIsFormOpen(false);
      await loadVehicles();
    } catch (err) {
      showToast?.(err.message || 'Failed to save vehicle details', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVehicle = async (v) => {
    if (!window.confirm(`Delete vehicle "${v.vehicle_name} (${v.vehicle_number})" and all its uploaded photos?`)) {
      return;
    }
    try {
      await vehicleService.deleteVehicle(v.id);
      showToast?.(`Vehicle ${v.vehicle_number} removed.`, 'success');
      if (viewingVehicle?.id === v.id) setViewingVehicle(null);
      await loadVehicles();
    } catch (err) {
      showToast?.(err.message || 'Failed to delete vehicle', 'error');
    }
  };

  const getCompanyName = (compId) => {
    if (!compId) return '';
    const match = companies.find(c => Number(c.id) === Number(compId));
    return match ? match.company_name : '';
  };

  return (
    <div className="page-container animate-fade-in">
      {/* 1. Header & Add Action */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="page-title">Vehicle Management</h1>
          <p className="page-subtitle">
            Manage fleet inventory, vehicle photos, registration records, service schedules, insurance policies, and automatic expiry reminders
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={loadVehicles} title="Refresh vehicles & reminders">
            <RefreshCw size={15} />
            Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={16} />
            Add Vehicle
          </button>
        </div>
      </div>

      {/* 2. Fleet Summary & Reminder Stat Cards */}
      <div className="stats-grid" style={{ marginBottom: '22px' }}>
        <div
          className="stat-card"
          style={{ borderTop: '3px solid #2563eb', cursor: 'pointer' }}
          onClick={() => setReminderFilter('all')}
          title="Click to show all vehicles"
        >
          <div className="stat-info">
            <span className="stat-label">Total Vehicles Available</span>
            <span className="stat-value" style={{ color: '#1d4ed8' }}>{summary.totalVehicles}</span>
            <span className="stat-subtext">
              {summary.availableCount} Available • {summary.inUseCount} In Use
            </span>
          </div>
          <div className="stat-icon-box stat-icon-blue">
            <Car size={24} />
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: `3px solid ${summary.serviceDueCount > 0 ? '#d97706' : '#10b981'}`, cursor: 'pointer' }}
          onClick={() => setReminderFilter(prev => (prev === 'service_due' ? 'all' : 'service_due'))}
          title="Click to filter vehicles needing service"
        >
          <div className="stat-info">
            <span className="stat-label">Service Reminders</span>
            <span className="stat-value" style={{ color: summary.serviceDueCount > 0 ? '#b45309' : '#059669' }}>
              {summary.serviceDueCount}
            </span>
            <span className="stat-subtext">
              {summary.serviceOverdueCount > 0
                ? `${summary.serviceOverdueCount} overdue • Next 30d alerts`
                : 'Upcoming & overdue services'}
            </span>
          </div>
          <div className={`stat-icon-box ${summary.serviceDueCount > 0 ? 'stat-icon-amber' : 'stat-icon-green'}`}>
            <Wrench size={24} />
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: `3px solid ${summary.insuranceExpiringCount > 0 ? '#dc2626' : '#10b981'}`, cursor: 'pointer' }}
          onClick={() => setReminderFilter(prev => (prev === 'insurance_expiring' ? 'all' : 'insurance_expiring'))}
          title="Click to filter vehicles with expiring/expired insurance"
        >
          <div className="stat-info">
            <span className="stat-label">Insurance Reminders</span>
            <span className="stat-value" style={{ color: summary.insuranceExpiringCount > 0 ? '#b91c1c' : '#059669' }}>
              {summary.insuranceExpiringCount}
            </span>
            <span className="stat-subtext">
              {summary.insuranceExpiredCount > 0
                ? `${summary.insuranceExpiredCount} expired • Renew immediately`
                : 'Policies expiring within 30 days'}
            </span>
          </div>
          <div className={`stat-icon-box ${summary.insuranceExpiringCount > 0 ? 'stat-icon-purple' : 'stat-icon-green'}`}>
            {summary.insuranceExpiringCount > 0 ? <ShieldAlert size={24} /> : <ShieldCheck size={24} />}
          </div>
        </div>

        <div
          className="stat-card"
          style={{ borderTop: '3px solid #10b981', cursor: 'pointer' }}
          onClick={() => setStatusFilter(prev => (prev === 'Under Service' ? 'All' : 'Under Service'))}
          title="Click to filter vehicles currently under service"
        >
          <div className="stat-info">
            <span className="stat-label">Ready Fleet / Maintenance</span>
            <span className="stat-value" style={{ color: '#059669' }}>{summary.availableCount}</span>
            <span className="stat-subtext">
              {summary.underServiceCount} Under Service • {summary.inactiveCount} Inactive
            </span>
          </div>
          <div className="stat-icon-box stat-icon-green">
            <CheckCircle2 size={24} />
          </div>
        </div>
      </div>

      {/* 3. Automatic Service & Insurance Reminders Banner */}
      <div className="card" style={{ marginBottom: '22px', borderLeft: `4px solid ${summary.upcomingReminders.length > 0 ? '#f59e0b' : '#10b981'}` }}>
        <div className="card-header" style={{ padding: '14px 20px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                backgroundColor: summary.upcomingReminders.length > 0 ? '#fef3c7' : '#dcfce7',
                color: summary.upcomingReminders.length > 0 ? '#b45309' : '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Bell size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '15px', margin: 0 }}>
                Automatic Service &amp; Insurance Expiry Reminders ({summary.upcomingReminders.length})
              </h2>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                Automatically flags vehicles with upcoming (within reminder window) or overdue service dates, insurance expirations, and RC renewals
              </p>
            </div>
          </div>
        </div>

        {summary.upcomingReminders.length > 0 ? (
          <div className="card-body" style={{ padding: '14px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '10px' }}>
            {summary.upcomingReminders.map((rem, idx) => {
              const st = getSeverityStyle(rem.severity);
              return (
                <div
                  key={`${rem.vehicle_id}-${rem.type}-${idx}`}
                  style={{
                    padding: '11px 14px',
                    borderRadius: '8px',
                    backgroundColor: st.bg,
                    border: `1px solid ${st.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          backgroundColor: '#ffffff',
                          color: st.color,
                          border: `1px solid ${st.border}`
                        }}
                      >
                        {rem.label}
                      </span>
                      <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                        {rem.vehicle_number}
                      </strong>
                      <span style={{ fontSize: '12px', color: '#475569' }}>({rem.vehicle_name})</span>
                    </div>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: st.color, marginTop: '4px' }}>
                      <AlertTriangle size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      {rem.message} • Due: {formatDisplayDate(rem.due_date)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ backgroundColor: '#ffffff', flexShrink: 0 }}
                    onClick={() => {
                      const target = vehicles.find(v => Number(v.id) === Number(rem.vehicle_id));
                      if (target) openEditModal(target);
                    }}
                  >
                    Update
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card-body" style={{ padding: '12px 20px', fontSize: '13px', color: '#047857', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} />
            All tracked vehicle service schedules, insurance policies, and registration validity dates are up to date.
          </div>
        )}
      </div>

      {/* 4. Filter & Search Bar */}
      <div className="card" style={{ marginBottom: '22px' }}>
        <div className="card-body" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 'min(100%, 220px)' }}>
              <Search size={15} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '34px' }}
                placeholder="Search vehicle number, name, owner, driver, insurance policy..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <select
                className="form-select form-select-sm"
                style={{ minWidth: '150px' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <div className="billing-filter-pills">
                {[
                  { id: 'all', label: 'All Vehicles' },
                  { id: 'any_alert', label: 'Due / Expiring' },
                  { id: 'service_due', label: 'Service Due' },
                  { id: 'insurance_expiring', label: 'Insurance Expiry' }
                ].map(pill => (
                  <button
                    key={pill.id}
                    type="button"
                    className={`btn btn-sm ${reminderFilter === pill.id ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => setReminderFilter(pill.id)}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Unified Vehicle Directory Grid */}
      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
            Loading vehicles and reminder schedules...
          </div>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: '52px 24px' }}>
            <Car size={44} style={{ color: 'var(--text-muted)', opacity: 0.4, margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0' }}>No vehicles found</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 18px 0' }}>
              {search || statusFilter !== 'All' || reminderFilter !== 'all'
                ? 'Try clearing your search or filter criteria.'
                : 'Add your first company or fleet vehicle to track photos, registration, service dates, and insurance expiry reminders.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={openAddModal}>
              <Plus size={16} />
              Add First Vehicle
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))', gap: '20px' }}>
          {vehicles.map((v) => {
            const stStyle = getStatusColors(v.status);
            const svcStyle = getSeverityStyle(v.reminders?.service_severity);
            const insStyle = getSeverityStyle(v.reminders?.insurance_severity);
            const compName = getCompanyName(v.company_id);

            return (
              <div
                key={v.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  border: v.reminders?.has_alert ? '1px solid #fcd34d' : '1px solid var(--border-color)'
                }}
              >
                {/* Vehicle Photo Banner */}
                <div
                  style={{
                    position: 'relative',
                    height: '185px',
                    backgroundColor: '#f1f5f9',
                    borderBottom: '1px solid var(--border-light)',
                    cursor: 'pointer',
                    overflow: 'hidden'
                  }}
                  onClick={() => openDetailModal(v)}
                >
                  {v.primary_image ? (
                    <img
                      src={v.primary_image}
                      alt={`${v.vehicle_name} (${v.vehicle_number})`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '6px' }}>
                      <Car size={40} style={{ opacity: 0.45 }} />
                      <span style={{ fontSize: '11.5px' }}>No vehicle photo uploaded</span>
                    </div>
                  )}

                  {/* Status Pill */}
                  <span
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      backgroundColor: stStyle.bg,
                      color: stStyle.color,
                      border: `1px solid ${stStyle.border}`,
                      boxShadow: '0 2px 6px rgba(15,23,42,0.12)'
                    }}
                  >
                    {v.status}
                  </span>

                  {/* Photo Count Badge */}
                  {v.images?.length > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '10px',
                        right: '10px',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(15, 23, 42, 0.78)',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <ImageIcon size={12} />
                      {v.images.length} photo{v.images.length > 1 ? 's' : ''}
                    </span>
                  )}

                  {/* Active Reminder Alert Badge */}
                  {v.reminders?.has_alert && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: '999px',
                        backgroundColor: '#fef2f2',
                        color: '#b91c1c',
                        border: '1px solid #fca5a5',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Bell size={11} />
                      {v.reminders.alerts.length} Alert{v.reminders.alerts.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {/* Vehicle Header & Registration Info */}
                <div className="card-body" style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontFamily: 'monospace',
                          fontSize: '12.5px',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: '5px',
                          backgroundColor: '#0f172a',
                          color: '#ffffff',
                          letterSpacing: '0.04em'
                        }}
                      >
                        {v.vehicle_number}
                      </span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {v.vehicle_type} • {v.fuel_type}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '8px 0 2px 0', color: 'var(--text-main)' }}>
                      {v.vehicle_name}
                    </h3>
                    {(v.brand || v.model || v.manufacture_year || compName) && (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {[v.brand, v.model, v.manufacture_year].filter(Boolean).join(' • ')}
                        {compName ? ` • ${compName}` : ''}
                      </div>
                    )}
                  </div>

                  {/* Registration & Driver Mini Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '8px',
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid var(--border-light)',
                      fontSize: '11.5px'
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '10.5px' }}>Reg. Number / Date</span>
                      <strong style={{ color: 'var(--text-main)' }}>{v.registration_number || v.vehicle_number}</strong>
                      {v.registration_date && (
                        <div style={{ color: 'var(--text-secondary)' }}>Reg: {formatDisplayDate(v.registration_date)}</div>
                      )}
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '10.5px' }}>Owner / Driver</span>
                      <strong style={{ color: 'var(--text-main)' }}>{v.assigned_driver || v.owner_name || '—'}</strong>
                      {v.driver_phone && (
                        <div style={{ color: 'var(--text-secondary)' }}>{v.driver_phone}</div>
                      )}
                    </div>
                  </div>

                  {/* Service Schedule Reminder Card */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: svcStyle.bg,
                      border: `1px solid ${svcStyle.border}`,
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, color: svcStyle.color, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Wrench size={13} />
                        Service Schedule
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: svcStyle.color }}>
                        {v.reminders?.service_message}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontSize: '11.5px', flexWrap: 'wrap', gap: '6px' }}>
                      <span>Last: <strong>{formatDisplayDate(v.last_service_date)}</strong></span>
                      <span>Next Due: <strong>{formatDisplayDate(v.next_service_due_date)}</strong></span>
                    </div>
                  </div>

                  {/* Insurance Expiry Reminder Card */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: insStyle.bg,
                      border: `1px solid ${insStyle.border}`,
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, color: insStyle.color, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <ShieldCheck size={13} />
                        Insurance Details
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: insStyle.color }}>
                        {v.reminders?.insurance_message}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontSize: '11.5px', flexWrap: 'wrap', gap: '6px' }}>
                      <span>{v.insurance_provider || 'Provider not set'}{v.insurance_policy_number ? ` (#${v.insurance_policy_number})` : ''}</span>
                      <span>Expiry: <strong>{formatDisplayDate(v.insurance_expiry_date)}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div
                  style={{
                    padding: '10px 16px',
                    backgroundColor: '#f8fafc',
                    borderTop: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px'
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => openDetailModal(v)}
                  >
                    <Eye size={14} />
                    View Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEditModal(v)}
                    title="Edit vehicle details, images, service & insurance"
                  >
                    <Edit size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ color: 'var(--color-danger)' }}
                    onClick={() => handleDeleteVehicle(v)}
                    title="Delete Vehicle"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Add / Edit Vehicle Modal */}
      {isFormOpen && (
        <div className="modal-overlay" onClick={() => setIsFormOpen(false)}>
          <div
            className="modal-box large"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '920px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
          >
            <div className="modal-header" style={{ padding: '16px 24px' }}>
              <div>
                <h2 style={{ fontSize: '18px', margin: 0 }}>
                  {editingVehicle ? `Edit Vehicle — ${editingVehicle.vehicle_number}` : 'Add New Vehicle'}
                </h2>
                <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Enter vehicle profile, registration information, photos, service schedule, and insurance details
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setIsFormOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
                {/* Section 1: Basic Info & Registration */}
                <h3 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  1. Vehicle Identity &amp; Registration Information
                </h3>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Vehicle Number (Plate #) <span className="req">*</span></label>
                    <input
                      type="text"
                      name="vehicle_number"
                      className="form-control"
                      placeholder="e.g. TN-09-AB-1234"
                      value={formData.vehicle_number}
                      onChange={handleFieldChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Vehicle Name <span className="req">*</span></label>
                    <input
                      type="text"
                      name="vehicle_name"
                      className="form-control"
                      placeholder="e.g. Toyota Innova Crysta"
                      value={formData.vehicle_name}
                      onChange={handleFieldChange}
                      required
                    />
                  </div>
                </div>

                <div className="invoice-grid-3" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Type</label>
                    <select name="vehicle_type" className="form-select" value={formData.vehicle_type} onChange={handleFieldChange}>
                      {VEHICLE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Fuel Type</label>
                    <select name="fuel_type" className="form-select" value={formData.fuel_type} onChange={handleFieldChange}>
                      {FUEL_TYPES.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Availability Status</label>
                    <select name="status" className="form-select" value={formData.status} onChange={handleFieldChange}>
                      {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="invoice-grid-4" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Brand / Make</label>
                    <input type="text" name="brand" className="form-control" placeholder="e.g. Toyota" value={formData.brand} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Model</label>
                    <input type="text" name="model" className="form-control" placeholder="e.g. VX 7-Seater" value={formData.model} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Year</label>
                    <input type="number" name="manufacture_year" className="form-control" placeholder="2024" value={formData.manufacture_year} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color</label>
                    <input type="text" name="color" className="form-control" placeholder="White" value={formData.color} onChange={handleFieldChange} />
                  </div>
                </div>

                <div className="invoice-grid-3" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">RC / Registration Number</label>
                    <input type="text" name="registration_number" className="form-control" placeholder="Same as Vehicle # if blank" value={formData.registration_number} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Registration Date</label>
                    <input type="date" name="registration_date" className="form-control" value={formData.registration_date} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">RC Valid Upto</label>
                    <input type="date" name="registration_valid_upto" className="form-control" value={formData.registration_valid_upto} onChange={handleFieldChange} />
                  </div>
                </div>

                <div className="invoice-grid-3" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Registered Owner Name</label>
                    <input type="text" name="owner_name" className="form-control" placeholder="Owner / Company name" value={formData.owner_name} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">RTO Authority / Location</label>
                    <input type="text" name="rto_location" className="form-control" placeholder="e.g. Chennai South RTO" value={formData.rto_location} onChange={handleFieldChange} />
                  </div>
                  {companies.length > 0 && (
                    <div className="form-group">
                      <label className="form-label">Linked Company (Optional)</label>
                      <select name="company_id" className="form-select" value={formData.company_id} onChange={handleFieldChange}>
                        <option value="">Not linked / General Fleet</option>
                        {companies.map(c => (
                          <option key={c.id} value={String(c.id)}>{c.company_name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="invoice-grid-4" style={{ marginBottom: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Chassis Number</label>
                    <input type="text" name="chassis_number" className="form-control" value={formData.chassis_number} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Engine Number</label>
                    <input type="text" name="engine_number" className="form-control" value={formData.engine_number} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Assigned Driver</label>
                    <input type="text" name="assigned_driver" className="form-control" value={formData.assigned_driver} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Driver Phone</label>
                    <input type="text" name="driver_phone" className="form-control" value={formData.driver_phone} onChange={handleFieldChange} />
                  </div>
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '18px 0' }} />

                {/* Section 2: Service & Maintenance Schedule */}
                <h3 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  2. Service Dates &amp; Maintenance Tracking
                </h3>
                <div className="invoice-grid-3" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Last Service Date</label>
                    <input type="date" name="last_service_date" className="form-control" value={formData.last_service_date} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Next Service Due Date</label>
                    <input type="date" name="next_service_due_date" className="form-control" value={formData.next_service_due_date} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Remind Before (Days)</label>
                    <input type="number" min="1" max="365" name="reminder_days_before" className="form-control" value={formData.reminder_days_before} onChange={handleFieldChange} />
                  </div>
                </div>

                <div className="invoice-grid-3" style={{ marginBottom: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Current Odometer (km)</label>
                    <input type="text" name="current_odometer" className="form-control" placeholder="e.g. 42,500 km" value={formData.current_odometer} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Next Service Odometer (km)</label>
                    <input type="text" name="next_service_odometer" className="form-control" placeholder="e.g. 50,000 km" value={formData.next_service_odometer} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Authorized Service Center</label>
                    <input type="text" name="service_center" className="form-control" placeholder="Workshop / Dealer name" value={formData.service_center} onChange={handleFieldChange} />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label className="form-label">Service Notes</label>
                  <input type="text" name="service_notes" className="form-control" placeholder="Oil change, brake pads, general inspection notes..." value={formData.service_notes} onChange={handleFieldChange} />
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '18px 0' }} />

                {/* Section 3: Insurance Details */}
                <h3 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  3. Insurance Details &amp; Expiry Tracking
                </h3>
                <div className="invoice-grid-3" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Insurance Provider / Company</label>
                    <input type="text" name="insurance_provider" className="form-control" placeholder="e.g. ICICI Lombard, HDFC ERGO" value={formData.insurance_provider} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Policy Number</label>
                    <input type="text" name="insurance_policy_number" className="form-control" placeholder="e.g. POL-987654321" value={formData.insurance_policy_number} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Policy Type</label>
                    <select name="insurance_type" className="form-select" value={formData.insurance_type} onChange={handleFieldChange}>
                      {INSURANCE_TYPES.map(it => <option key={it} value={it}>{it}</option>)}
                    </select>
                  </div>
                </div>

                <div className="invoice-grid-3" style={{ marginBottom: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Insurance Start Date</label>
                    <input type="date" name="insurance_start_date" className="form-control" value={formData.insurance_start_date} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Insurance Expiry Date</label>
                    <input type="date" name="insurance_expiry_date" className="form-control" value={formData.insurance_expiry_date} onChange={handleFieldChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Annual Premium (₹)</label>
                    <input type="number" min="0" step="any" name="insurance_premium" className="form-control" placeholder="0.00" value={formData.insurance_premium} onChange={handleFieldChange} />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label className="form-label">Insurance Notes</label>
                  <input type="text" name="insurance_notes" className="form-control" placeholder="Agent contact, zero dep add-ons, claim history..." value={formData.insurance_notes} onChange={handleFieldChange} />
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '18px 0' }} />

                {/* Section 4: Vehicle Image Uploads */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', margin: 0 }}>
                      4. Vehicle Photos &amp; Images ({existingImages.length + pendingImages.length})
                    </h3>
                    <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                      Upload multiple JPG, PNG, or WebP images (max 5 MB each). Saved permanently with the vehicle profile.
                    </p>
                  </div>
                  <div>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={handleImageSelect}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <Upload size={14} />
                      Upload Vehicle Images
                    </button>
                  </div>
                </div>

                {(existingImages.length > 0 || pendingImages.length > 0) ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: '10px', marginBottom: '18px' }}>
                    {existingImages.map((img) => {
                      const isPrimary = Number(primaryImageId) === Number(img.id);
                      return (
                        <div
                          key={img.id}
                          style={{
                            borderRadius: '8px',
                            border: isPrimary ? '2px solid var(--color-primary)' : '1px solid var(--border-color)',
                            overflow: 'hidden',
                            backgroundColor: '#f8fafc'
                          }}
                        >
                          <img src={img.image_data} alt={img.file_name} style={{ width: '100%', height: '96px', objectFit: 'cover', display: 'block' }} />
                          <div style={{ padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isPrimary ? 'btn-primary' : 'btn-outline'}`}
                              style={{ padding: '2px 6px', fontSize: '10px' }}
                              onClick={() => setPrimaryImageId(img.id)}
                            >
                              <Star size={10} />
                              {isPrimary ? 'Primary' : 'Set Cover'}
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--color-danger)', padding: '2px' }}
                              onClick={() => handleRemoveExistingImage(img.id)}
                              title="Remove image"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {pendingImages.map((img) => (
                      <div
                        key={img.localId}
                        style={{
                          borderRadius: '8px',
                          border: '1px dashed #3b82f6',
                          overflow: 'hidden',
                          backgroundColor: '#eff6ff'
                        }}
                      >
                        <img src={img.image_data} alt={img.file_name} style={{ width: '100%', height: '96px', objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                          <span style={{ fontSize: '10px', fontWeight: 700, color: '#1d4ed8' }}>New Photo</span>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--color-danger)', padding: '2px' }}
                            onClick={() => handleRemovePendingImage(img.localId)}
                            title="Remove photo"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    onClick={() => imageInputRef.current?.click()}
                    style={{
                      padding: '18px',
                      borderRadius: '8px',
                      border: '1px dashed var(--border-medium)',
                      backgroundColor: '#f8fafc',
                      textAlign: 'center',
                      fontSize: '12.5px',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      marginBottom: '18px'
                    }}
                  >
                    <ImageIcon size={24} style={{ margin: '0 auto 6px', opacity: 0.55 }} />
                    Click here to upload vehicle photos (front, side, RC card, or interior)
                  </div>
                )}

                {/* General Notes */}
                <div className="form-group">
                  <label className="form-label">Additional Vehicle Notes (Optional)</label>
                  <textarea
                    rows={2}
                    name="notes"
                    className="form-control"
                    placeholder="Permit details, FASTag info, toll/parking notes..."
                    value={formData.notes}
                    onChange={handleFieldChange}
                  />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '14px 24px', backgroundColor: '#f8fafc', borderTop: '1px solid var(--border-light)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsFormOpen(false)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <CheckCircle2 size={16} />
                  {saving ? 'Saving...' : editingVehicle ? 'Update Vehicle' : 'Save Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Full Vehicle Details & Gallery Modal */}
      {viewingVehicle && (() => {
        const imgs = viewingVehicle.images || [];
        const currentPhoto = imgs[activePhotoIdx] || imgs[0] || null;
        const svcStyle = getSeverityStyle(viewingVehicle.reminders?.service_severity);
        const insStyle = getSeverityStyle(viewingVehicle.reminders?.insurance_severity);

        return (
          <div className="modal-overlay" onClick={() => setViewingVehicle(null)}>
            <div
              className="modal-box large"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: '880px', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
            >
              <div className="modal-header" style={{ padding: '16px 24px' }}>
                <div>
                  <h2 style={{ fontSize: '18px', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>{viewingVehicle.vehicle_name}</span>
                    <span style={{ fontFamily: 'monospace', fontSize: '13px', padding: '2px 8px', borderRadius: '5px', backgroundColor: '#0f172a', color: '#ffffff' }}>
                      {viewingVehicle.vehicle_number}
                    </span>
                  </h2>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {[viewingVehicle.brand, viewingVehicle.model, viewingVehicle.manufacture_year, viewingVehicle.vehicle_type, viewingVehicle.fuel_type].filter(Boolean).join(' • ')}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const target = viewingVehicle;
                      setViewingVehicle(null);
                      openEditModal(target);
                    }}
                  >
                    <Edit size={14} />
                    Edit Vehicle
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setViewingVehicle(null)}>
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
                {/* Gallery Showcase */}
                {imgs.length > 0 && (
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-color)', backgroundColor: '#f1f5f9', maxHeight: '320px' }}>
                      <img
                        src={currentPhoto.image_data}
                        alt={currentPhoto.file_name}
                        style={{ width: '100%', maxHeight: '320px', objectFit: 'contain', display: 'block', backgroundColor: '#0f172a' }}
                      />
                    </div>
                    {imgs.length > 1 && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', overflowX: 'auto', paddingBottom: '4px' }}>
                        {imgs.map((im, i) => (
                          <img
                            key={im.id}
                            src={im.image_data}
                            alt={im.file_name}
                            onClick={() => setActivePhotoIdx(i)}
                            style={{
                              width: '72px',
                              height: '54px',
                              objectFit: 'cover',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              border: i === activePhotoIdx ? '2px solid var(--color-primary)' : '1px solid var(--border-color)'
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Registration & Specifications */}
                <div style={{ marginBottom: '18px', padding: '14px 16px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={14} color="var(--color-primary)" />
                    Registration &amp; Fleet Information
                  </h4>
                  <div className="invoice-grid-3" style={{ fontSize: '12.5px' }}>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>RC Number</span><strong>{viewingVehicle.registration_number || viewingVehicle.vehicle_number}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Registration Date</span><strong>{formatDisplayDate(viewingVehicle.registration_date)}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>RC Valid Upto</span><strong>{formatDisplayDate(viewingVehicle.registration_valid_upto)}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Owner Name</span><strong>{viewingVehicle.owner_name || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>RTO Location</span><strong>{viewingVehicle.rto_location || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Chassis / Engine #</span><strong>{[viewingVehicle.chassis_number, viewingVehicle.engine_number].filter(Boolean).join(' / ') || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Assigned Driver</span><strong><User size={11} style={{ marginRight: '3px' }} />{viewingVehicle.assigned_driver || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Driver Phone</span><strong><Phone size={11} style={{ marginRight: '3px' }} />{viewingVehicle.driver_phone || '—'}</strong></div>
                    <div><span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '11px' }}>Current Odometer</span><strong><Gauge size={11} style={{ marginRight: '3px' }} />{viewingVehicle.current_odometer || '—'}</strong></div>
                  </div>
                </div>

                {/* Service & Insurance Dual Cards */}
                <div className="form-row">
                  <div style={{ padding: '14px 16px', borderRadius: '8px', backgroundColor: svcStyle.bg, border: `1px solid ${svcStyle.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '13px', color: svcStyle.color, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Wrench size={14} /> Service Tracking
                      </strong>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: svcStyle.color }}>{viewingVehicle.reminders?.service_message}</span>
                    </div>
                    <div style={{ fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '4px', color: '#1e293b' }}>
                      <div>Last Service Date: <strong>{formatDisplayDate(viewingVehicle.last_service_date)}</strong></div>
                      <div>Next Service Due: <strong>{formatDisplayDate(viewingVehicle.next_service_due_date)}</strong></div>
                      {viewingVehicle.next_service_odometer && <div>Next Odometer: <strong>{viewingVehicle.next_service_odometer}</strong></div>}
                      {viewingVehicle.service_center && <div>Service Center: <strong>{viewingVehicle.service_center}</strong></div>}
                      {viewingVehicle.service_notes && <div style={{ color: '#475569', marginTop: '4px' }}>{viewingVehicle.service_notes}</div>}
                    </div>
                  </div>

                  <div style={{ padding: '14px 16px', borderRadius: '8px', backgroundColor: insStyle.bg, border: `1px solid ${insStyle.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '13px', color: insStyle.color, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ShieldCheck size={14} /> Insurance Details
                      </strong>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: insStyle.color }}>{viewingVehicle.reminders?.insurance_message}</span>
                    </div>
                    <div style={{ fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '4px', color: '#1e293b' }}>
                      <div>Provider: <strong>{viewingVehicle.insurance_provider || '—'}</strong> ({viewingVehicle.insurance_type})</div>
                      <div>Policy #: <strong>{viewingVehicle.insurance_policy_number || '—'}</strong></div>
                      <div>Start Date: <strong>{formatDisplayDate(viewingVehicle.insurance_start_date)}</strong></div>
                      <div>Expiry Date: <strong>{formatDisplayDate(viewingVehicle.insurance_expiry_date)}</strong></div>
                      {Number(viewingVehicle.insurance_premium) > 0 && <div>Premium: <strong>{formatCurrency(viewingVehicle.insurance_premium)}</strong></div>}
                      {viewingVehicle.insurance_notes && <div style={{ color: '#475569', marginTop: '4px' }}>{viewingVehicle.insurance_notes}</div>}
                    </div>
                  </div>
                </div>

                {viewingVehicle.notes && (
                  <div style={{ marginTop: '14px', padding: '12px 14px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid var(--border-light)', fontSize: '12.5px', color: '#334155' }}>
                    <strong>Notes:</strong> {viewingVehicle.notes}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
