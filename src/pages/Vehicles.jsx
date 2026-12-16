/**
 * @file Vehicles.jsx
 * @description Clean, focused Vehicle Management Module containing strictly:
 * 1. Vehicle Name
 * 2. Vehicle Number
 * 3. Insurance Renewal Date
 * 4. Service Renewal Date
 * 5. Image Upload Option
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
  Star
} from 'lucide-react';
import { vehicleService } from '../services/vehicleService';

const EMPTY_VEHICLE_FORM = {
  vehicle_name: '',
  vehicle_number: '',
  insurance_expiry_date: '',
  next_service_due_date: ''
};

function getTodayYmd() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return 'Not Set';
  try {
    const clean = String(dateStr).slice(0, 10);
    const d = new Date(`${clean}T00:00:00`);
    if (Number.isNaN(d.getTime())) return clean;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

function getDateStatusBadge(dateStr, kind) {
  if (!dateStr) {
    return {
      text: 'Not Set',
      bg: '#f8fafc',
      color: '#64748b',
      border: '#e2e8f0'
    };
  }

  const today = getTodayYmd();
  const clean = String(dateStr).slice(0, 10);
  const a = new Date(`${today}T00:00:00Z`);
  const b = new Date(`${clean}T00:00:00Z`);
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);

  if (diff < 0) {
    const abs = Math.abs(diff);
    return {
      text: `${kind === 'insurance' ? 'Renewal Overdue' : 'Service Overdue'} (${abs}d ago)`,
      bg: '#fef2f2',
      color: '#b91c1c',
      border: '#fecaca'
    };
  }
  if (diff === 0) {
    return {
      text: kind === 'insurance' ? 'Renewal Due Today!' : 'Service Due Today!',
      bg: '#fef2f2',
      color: '#b91c1c',
      border: '#f87171'
    };
  }
  if (diff <= 30) {
    return {
      text: `Due in ${diff} day${diff === 1 ? '' : 's'}`,
      bg: '#fffbeb',
      color: '#b45309',
      border: '#fde68a'
    };
  }
  return {
    text: `In ${diff} days`,
    bg: '#ecfdf5',
    color: '#047857',
    border: '#a7f3d0'
  };
}

export default function Vehicles({
  showToast,
  refreshTrigger = 0,
  openCreateSignal = 0,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  onOpenInsurancePopup
}) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formData, setFormData] = useState(EMPTY_VEHICLE_FORM);
  const [existingImages, setExistingImages] = useState([]);
  const [deletedImageIds, setDeletedImageIds] = useState([]);
  const [primaryImageId, setPrimaryImageId] = useState(null);
  const [pendingImages, setPendingImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const imageInputRef = useRef(null);

  // View Images Modal State
  const [viewingVehicle, setViewingVehicle] = useState(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadVehicles();
    }, search ? 180 : 0);
    return () => clearTimeout(timer);
  }, [refreshTrigger, search]);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openAddModal();
    }
  }, [openCreateSignal]);

  const loadVehicles = async () => {
    try {
      setLoading(true);
      const res = await vehicleService.getVehicles({ search });
      setVehicles(res.vehicles || []);
    } catch (err) {
      showToast?.(err.message || 'Failed to load vehicles', 'error');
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
      vehicle_name: v.vehicle_name || '',
      vehicle_number: v.vehicle_number || '',
      insurance_expiry_date: v.insurance_expiry_date ? String(v.insurance_expiry_date).slice(0, 10) : '',
      next_service_due_date: v.next_service_due_date ? String(v.next_service_due_date).slice(0, 10) : ''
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
    setFormData(prev => ({
      ...prev,
      [name]: name === 'vehicle_number' ? value.toUpperCase() : value
    }));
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
    if (!String(formData.vehicle_name || '').trim() || !String(formData.vehicle_number || '').trim()) {
      showToast?.('Vehicle Name and Vehicle Number are required.', 'error');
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

      const payload = {
        vehicle_name: formData.vehicle_name.trim(),
        vehicle_number: formData.vehicle_number.trim().toUpperCase(),
        insurance_expiry_date: formData.insurance_expiry_date || '',
        next_service_due_date: formData.next_service_due_date || ''
      };

      if (editingVehicle) {
        await vehicleService.updateVehicle(editingVehicle.id, {
          ...payload,
          deleted_image_ids: deletedImageIds,
          new_images: cleanImagesPayload,
          primary_image_id: primaryImageId
        });
        showToast?.(`Vehicle ${payload.vehicle_number} updated successfully.`, 'success');
      } else {
        await vehicleService.createVehicle({
          ...payload,
          images: cleanImagesPayload
        });
        showToast?.(`Vehicle ${payload.vehicle_number} added successfully.`, 'success');
      }

      setIsFormOpen(false);
      await loadVehicles();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('workpulse:vehicles_updated'));
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to save vehicle', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVehicle = async (v) => {
    if (!window.confirm(`Delete vehicle "${v.vehicle_name}" (${v.vehicle_number}) and its uploaded images?`)) {
      return;
    }
    try {
      await vehicleService.deleteVehicle(v.id);
      showToast?.(`Vehicle ${v.vehicle_number} deleted.`, 'success');
      if (viewingVehicle?.id === v.id) setViewingVehicle(null);
      await loadVehicles();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('workpulse:vehicles_updated'));
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to delete vehicle', 'error');
    }
  };

  const todayYmd = getTodayYmd();
  const insuranceDueToday = vehicles.filter(
    v => String(v.insurance_expiry_date || '').slice(0, 10) === todayYmd
  );
  const serviceDueOrSoon = vehicles.filter((v) => {
    const st = v.reminders?.service_status;
    return st === 'due_today' || st === 'due_soon' || st === 'overdue';
  });
  const insuranceDueOrSoon = vehicles.filter((v) => {
    const st = v.reminders?.insurance_status;
    return st === 'due_today' || st === 'expiring_soon' || st === 'expired';
  });

  return (
    <div className="animate-fade-in">
      {/* 1. Compact Header & Add Vehicle Toolbar */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1', minWidth: 'min(100%, 240px)' }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                className="form-control"
                placeholder="Search by Vehicle Name or Vehicle Number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: '36px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {insuranceDueToday.length > 0 && onOpenInsurancePopup && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={onOpenInsurancePopup}
                  style={{ borderColor: '#f87171', color: '#b91c1c', backgroundColor: '#fef2f2' }}
                >
                  <Bell size={16} />
                  Insurance Due Today ({insuranceDueToday.length})
                </button>
              )}

              {canCreate && (
                <button type="button" className="btn btn-primary" onClick={openAddModal}>
                  <Plus size={16} />
                  Add Vehicle
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Simple Fleet Summary KPIs */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', marginBottom: '22px' }}>
        <div className="stat-card" style={{ borderTop: '3px solid #2563eb' }}>
          <div className="stat-info">
            <span className="stat-label">Total Vehicles</span>
            <span className="stat-value" style={{ color: '#1d4ed8' }}>{vehicles.length}</span>
            <span className="stat-subtext">Registered in Vehicle Management</span>
          </div>
          <div className="stat-icon-box stat-icon-blue">
            <Car size={24} />
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #dc2626' }}>
          <div className="stat-info">
            <span className="stat-label">Insurance Renewal Alerts</span>
            <span className="stat-value" style={{ color: insuranceDueOrSoon.length > 0 ? '#b91c1c' : '#059669' }}>
              {insuranceDueOrSoon.length}
            </span>
            <span className="stat-subtext">
              {insuranceDueToday.length > 0
                ? `${insuranceDueToday.length} renewal due today!`
                : 'Due within 30 days or overdue'}
            </span>
          </div>
          <div className={`stat-icon-box ${insuranceDueOrSoon.length > 0 ? 'stat-icon-purple' : 'stat-icon-green'}`}>
            {insuranceDueOrSoon.length > 0 ? <ShieldAlert size={24} /> : <ShieldCheck size={24} />}
          </div>
        </div>

        <div className="stat-card" style={{ borderTop: '3px solid #f59e0b' }}>
          <div className="stat-info">
            <span className="stat-label">Service Renewal Alerts</span>
            <span className="stat-value" style={{ color: serviceDueOrSoon.length > 0 ? '#b45309' : '#059669' }}>
              {serviceDueOrSoon.length}
            </span>
            <span className="stat-subtext">Due within 30 days or overdue</span>
          </div>
          <div className="stat-icon-box stat-icon-amber">
            <Wrench size={24} />
          </div>
        </div>
      </div>

      {/* 3. Vehicle Directory Cards (Only the 5 Features) */}
      {loading ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
            Loading vehicles...
          </div>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: '52px 24px' }}>
            <Car size={44} style={{ color: 'var(--text-muted)', opacity: 0.4, margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0' }}>No vehicles found</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 18px 0' }}>
              Add your vehicle with Vehicle Name, Vehicle Number, Insurance Renewal Date, Service Renewal Date, and Vehicle Images.
            </p>
            {canCreate && (
              <button type="button" className="btn btn-primary" onClick={openAddModal}>
                <Plus size={16} />
                Add First Vehicle
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: '20px' }}>
          {vehicles.map((v) => {
            const insBadge = getDateStatusBadge(v.insurance_expiry_date, 'insurance');
            const svcBadge = getDateStatusBadge(v.next_service_due_date, 'service');
            const isInsDueToday = String(v.insurance_expiry_date || '').slice(0, 10) === todayYmd;

            return (
              <div
                key={v.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  border: isInsDueToday ? '2px solid #ef4444' : '1px solid var(--border-color)'
                }}
              >
                {/* Uploaded Vehicle Image Banner */}
                <div
                  style={{
                    position: 'relative',
                    height: '190px',
                    backgroundColor: '#f1f5f9',
                    borderBottom: '1px solid var(--border-light)',
                    cursor: 'pointer',
                    overflow: 'hidden'
                  }}
                  onClick={() => openDetailModal(v)}
                  title="Click to view vehicle images"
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
                      <span style={{ fontSize: '12px' }}>No image uploaded</span>
                    </div>
                  )}

                  {Array.isArray(v.images) && v.images.length > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '10px',
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 9px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(15, 23, 42, 0.78)',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <ImageIcon size={12} />
                      {v.images.length} Photo{v.images.length > 1 ? 's' : ''}
                    </span>
                  )}

                  {isInsDueToday && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        fontSize: '11px',
                        fontWeight: 800,
                        padding: '4px 10px',
                        borderRadius: '999px',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        boxShadow: '0 4px 10px rgba(220, 38, 38, 0.35)'
                      }}
                    >
                      <Bell size={12} />
                      Insurance Renewal Today!
                    </span>
                  )}
                </div>

                {/* Vehicle Core 4 Fields */}
                <div className="card-body" style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <span
                      style={{
                        fontFamily: 'monospace',
                        fontSize: '12.5px',
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: '6px',
                        backgroundColor: '#0f172a',
                        color: '#ffffff',
                        letterSpacing: '0.04em',
                        display: 'inline-block'
                      }}
                    >
                      {v.vehicle_number}
                    </span>
                    <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '8px 0 0 0', color: 'var(--text-main)' }}>
                      {v.vehicle_name}
                    </h3>
                  </div>

                  {/* Insurance Renewal Date */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: insBadge.bg,
                      border: `1px solid ${insBadge.border}`,
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, color: insBadge.color, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <ShieldCheck size={14} />
                        Insurance Renewal Date
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: insBadge.color }}>
                        {insBadge.text}
                      </span>
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={13} style={{ color: insBadge.color }} />
                      {formatDisplayDate(v.insurance_expiry_date)}
                    </div>
                  </div>

                  {/* Service Renewal Date */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: svcBadge.bg,
                      border: `1px solid ${svcBadge.border}`,
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 700, color: svcBadge.color, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Wrench size={14} />
                        Service Renewal Date
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: svcBadge.color }}>
                        {svcBadge.text}
                      </span>
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={13} style={{ color: svcBadge.color }} />
                      {formatDisplayDate(v.next_service_due_date)}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '6px', borderTop: '1px solid var(--border-light)' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => openDetailModal(v)}
                    >
                      <Eye size={14} />
                      View Photos
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => openEditModal(v)}
                        title="Edit Vehicle"
                      >
                        <Edit size={14} />
                        Edit
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ color: 'var(--color-danger)', borderColor: '#fecaca' }}
                        onClick={() => handleDeleteVehicle(v)}
                        title="Delete Vehicle"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Add / Edit Vehicle Modal (Strictly 5 Options) */}
      {isFormOpen && (
        <div className="modal-overlay" onClick={() => setIsFormOpen(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '640px', width: '94vw', maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 22px', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Car size={20} style={{ color: 'var(--color-primary)' }} />
                <h2 style={{ margin: 0, fontSize: '18px' }}>
                  {editingVehicle ? `Edit Vehicle — ${editingVehicle.vehicle_number}` : 'Add New Vehicle'}
                </h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setIsFormOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="modal-body" style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
                {/* 1. Vehicle Name & 2. Vehicle Number */}
                <div className="form-row" style={{ marginBottom: '14px' }}>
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

                  <div className="form-group">
                    <label className="form-label">Vehicle Number <span className="req">*</span></label>
                    <input
                      type="text"
                      name="vehicle_number"
                      className="form-control"
                      placeholder="e.g. TN-01-AB-1234"
                      value={formData.vehicle_number}
                      onChange={handleFieldChange}
                      style={{ textTransform: 'uppercase', fontFamily: 'monospace', fontWeight: 700 }}
                      required
                    />
                  </div>
                </div>

                {/* 3. Insurance Renewal Date & 4. Service Renewal Date */}
                <div className="form-row" style={{ marginBottom: '18px' }}>
                  <div className="form-group">
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ShieldCheck size={14} style={{ color: '#dc2626' }} />
                      Insurance Renewal Date
                    </label>
                    <input
                      type="date"
                      name="insurance_expiry_date"
                      className="form-control"
                      value={formData.insurance_expiry_date}
                      onChange={handleFieldChange}
                    />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                      Automatic popup reminder shows whenever you open the software on this date.
                    </span>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Wrench size={14} style={{ color: '#d97706' }} />
                      Service Renewal Date
                    </label>
                    <input
                      type="date"
                      name="next_service_due_date"
                      className="form-control"
                      value={formData.next_service_due_date}
                      onChange={handleFieldChange}
                    />
                  </div>
                </div>

                {/* 5. Image Upload Option */}
                <div
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    backgroundColor: '#f8fafc',
                    border: '1px dashed #cbd5e1'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ImageIcon size={16} style={{ color: 'var(--color-primary)' }} />
                        Vehicle Image Upload
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        Upload PNG, JPG, JPEG, or WebP photos (max 5 MB each). Saved permanently.
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <Upload size={14} />
                      Upload Images
                    </button>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={handleImageSelect}
                    />
                  </div>

                  {(existingImages.length > 0 || pendingImages.length > 0) ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '10px' }}>
                      {existingImages.map((img) => {
                        const isPrimary = Number(primaryImageId) === Number(img.id);
                        return (
                          <div
                            key={`ex-${img.id}`}
                            style={{
                              position: 'relative',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: isPrimary ? '2px solid var(--color-primary)' : '1px solid #cbd5e1',
                              backgroundColor: '#ffffff'
                            }}
                          >
                            <img src={img.image_data} alt={img.file_name} style={{ width: '100%', height: '86px', objectFit: 'cover', display: 'block' }} />
                            <div style={{ padding: '4px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '2px 5px', fontSize: '10.5px', color: isPrimary ? '#2563eb' : '#64748b' }}
                                onClick={() => setPrimaryImageId(img.id)}
                                title="Set as Cover Image"
                              >
                                <Star size={11} fill={isPrimary ? '#2563eb' : 'none'} />
                                {isPrimary ? 'Cover' : 'Set Cover'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveExistingImage(img.id)}
                                style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                                title="Remove photo"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {pendingImages.map((img) => (
                        <div
                          key={img.localId}
                          style={{
                            position: 'relative',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            border: '1px solid #93c5fd',
                            backgroundColor: '#eff6ff'
                          }}
                        >
                          <img src={img.image_data} alt={img.file_name} style={{ width: '100%', height: '86px', objectFit: 'cover', display: 'block' }} />
                          <div style={{ padding: '4px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', fontWeight: 700, color: '#1d4ed8' }}>New Upload</span>
                            <button
                              type="button"
                              onClick={() => handleRemovePendingImage(img.localId)}
                              style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: '2px' }}
                              title="Remove photo"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '14px', fontSize: '12px', color: 'var(--text-muted)' }}>
                      No vehicle images selected yet. Click &quot;Upload Images&quot; above to add photos.
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setIsFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingVehicle ? 'Update Vehicle' : 'Save Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. View Vehicle & Images Modal */}
      {viewingVehicle && (
        <div className="modal-overlay" onClick={() => setViewingVehicle(null)}>
          <div
            className="modal-content"
            style={{ maxWidth: '720px', width: '94vw', maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 22px', borderBottom: '1px solid var(--border-light)' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px' }}>{viewingVehicle.vehicle_name}</h2>
                <div style={{ fontSize: '12.5px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary)', marginTop: '2px' }}>
                  {viewingVehicle.vehicle_number}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      const target = viewingVehicle;
                      setViewingVehicle(null);
                      openEditModal(target);
                    }}
                  >
                    <Edit size={13} />
                    Edit / Upload Images
                  </button>
                )}
                <button type="button" className="icon-btn" onClick={() => setViewingVehicle(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="modal-body" style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
              {/* Image Gallery */}
              {Array.isArray(viewingVehicle.images) && viewingVehicle.images.length > 0 ? (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ borderRadius: '10px', overflow: 'hidden', backgroundColor: '#0f172a', height: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img
                      src={(viewingVehicle.images[activePhotoIdx] || viewingVehicle.images[0]).image_data}
                      alt={viewingVehicle.vehicle_name}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  {viewingVehicle.images.length > 1 && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '10px', overflowX: 'auto', paddingBottom: '4px' }}>
                      {viewingVehicle.images.map((im, i) => (
                        <img
                          key={im.id || i}
                          src={im.image_data}
                          alt={`Thumb ${i + 1}`}
                          onClick={() => setActivePhotoIdx(i)}
                          style={{
                            width: '66px',
                            height: '50px',
                            objectFit: 'cover',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            border: activePhotoIdx === i ? '2px solid var(--color-primary)' : '1px solid var(--border-color)'
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '28px', backgroundColor: '#f8fafc', borderRadius: '10px', marginBottom: '18px', color: 'var(--text-muted)' }}>
                  <Car size={36} style={{ opacity: 0.4, marginBottom: '6px' }} />
                  <div style={{ fontSize: '12.5px' }}>No images uploaded for this vehicle yet.</div>
                </div>
              )}

              {/* 4 Core Details Summary */}
              <div className="form-row">
                <div style={{ padding: '14px', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#b91c1c', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={14} /> Insurance Renewal Date
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    {formatDisplayDate(viewingVehicle.insurance_expiry_date)}
                  </div>
                </div>

                <div style={{ padding: '14px', borderRadius: '8px', border: '1px solid #fde68a', backgroundColor: '#fffbeb' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#b45309', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Wrench size={14} /> Service Renewal Date
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    {formatDisplayDate(viewingVehicle.next_service_due_date)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
