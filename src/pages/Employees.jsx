/**
 * @file Employees.jsx
 * @description Employee Directory interface.
 * Shows Employee Code, Employee Name, Date of Joining, Role,
 * Basic Salary, Rent Allowance, and Medical Allowance.
 */

import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit, Trash2, FileText, FileSpreadsheet, Cake, Heart, CalendarDays, MapPin } from 'lucide-react';
import { employeeService } from '../services/employeeService';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function Employees({
  onAddEmployee,
  onEditEmployee,
  onGenerateForEmployee,
  onOpenAnnualStatement,
  onOpenOccasionsCalendar,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canGeneratePayroll = true,
  showToast,
  refreshTrigger
}) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  useEffect(() => {
    loadEmployees();
  }, [searchTerm, locationFilter, refreshTrigger]);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const data = await employeeService.getEmployees({
        search: searchTerm,
        location: locationFilter
      });
      setEmployees(data);
    } catch (err) {
      showToast('Failed to load employee list', 'error');
    } finally {
      setLoading(false);
    }
  };

  const uniqueLocations = Array.from(
    new Set(
      (employees || [])
        .map(e => String(e.location || '').trim())
        .filter(Boolean)
        .concat(['Chennai', 'Salem', 'Coimbatore', 'Pondichery', 'Kallakurichi', 'Vellore', 'Hosur', 'Nagercoil', 'Bangalore'])
    )
  ).sort();

  const handleDelete = async (id, name) => {
    if (window.confirm(`Are you sure you want to delete employee "${name}"? This will also remove associated payroll slips.`)) {
      try {
        await employeeService.deleteEmployee(id);
        showToast('Employee deleted successfully', 'success');
        loadEmployees();
      } catch (err) {
        showToast(err.message || 'Failed to delete employee', 'error');
      }
    }
  };

  return (
    <div className="animate-fade-in">
      {/* 1. Search & Add Employee Bar */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1', minWidth: 'min(100%, 280px)', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1', minWidth: 'min(100%, 220px)' }}>
                <Search
                  size={16}
                  style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by Code, Name, Location, Department, or Role..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ paddingLeft: '36px' }}
                />
              </div>

              <select
                className="form-select"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                style={{ width: 'auto', minWidth: '165px' }}
                aria-label="Filter by Location"
              >
                <option value="">All Locations</option>
                {uniqueLocations.map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {onOpenOccasionsCalendar && (
                <button
                  className="btn btn-outline"
                  onClick={onOpenOccasionsCalendar}
                  style={{ borderColor: '#f472b6', color: '#be185d', background: '#fdf2f8' }}
                >
                  <CalendarDays size={16} />
                  Occasions Calendar
                </button>
              )}
              {canCreate && (
                <button className="btn btn-primary" onClick={onAddEmployee}>
                  <Plus size={16} />
                  Add Employee
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Employee Directory Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Employees ({employees.length})</h2>
            <p>Job and Role profiles and Salary Structure</p>
          </div>
        </div>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee Code</th>
                <th>Employee Name</th>
                <th>Location</th>
                <th>Department</th>
                <th>Role</th>
                <th>Date of Joining</th>
                <th>Basic Salary</th>
                <th>HRA</th>
                <th>Conveyance Allowance</th>
                <th>Total Salary</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    {loading ? 'Loading employees...' : 'No employees matched your search.'}
                  </td>
                </tr>
              ) : (
                employees.map(emp => {
                  const empName = emp.employee_name || `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || 'Employee';
                  const empRole = emp.role || emp.designation || 'Staff';
                  const basic = Number(emp.basic_salary) || 0;
                  const hra = Number(emp.hra !== undefined ? emp.hra : emp.rent_allowance) || 0;
                  const conveyance = Number(emp.conveyance_allowance !== undefined ? emp.conveyance_allowance : emp.medical_allowance) || 0;
                  const total = basic + hra + conveyance;

                  return (
                    <tr key={emp.id}>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--color-primary)' }}>
                          {emp.employee_code}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{empName}</div>
                        {(emp.date_of_birth || emp.wedding_anniversary) && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '4px' }}>
                            {emp.date_of_birth && (
                              <span
                                title={`Birthday: ${formatDate(emp.date_of_birth)}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '10px',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: '#fce7f3',
                                  color: '#be185d',
                                  border: '1px solid #fbcfe8'
                                }}
                              >
                                <Cake size={10} /> {formatDate(emp.date_of_birth)}
                              </span>
                            )}
                            {emp.wedding_anniversary && (
                              <span
                                title={`Wedding Anniversary: ${formatDate(emp.wedding_anniversary)}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '10px',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: '#ede9fe',
                                  color: '#6d28d9',
                                  border: '1px solid #ddd6fe'
                                }}
                              >
                                <Heart size={10} /> {formatDate(emp.wedding_anniversary)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {emp.location ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              border: '1px solid #bfdbfe'
                            }}
                          >
                            <MapPin size={11} /> {emp.location}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-dept">
                          {emp.department || 'General'}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 500, color: 'var(--text-main)' }}>
                          {empRole}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px' }}>
                        {formatDate(emp.date_of_joining)}
                      </td>
                      <td>{formatCurrency(basic)}</td>
                      <td>{formatCurrency(hra)}</td>
                      <td>{formatCurrency(conveyance)}</td>
                      <td>
                        <strong style={{ color: '#059669', fontSize: '13px' }}>
                          {formatCurrency(total)}
                        </strong>
                      </td>
                      <td>
                        <div className="actions-cell">
                          {canGeneratePayroll && (
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => onGenerateForEmployee(emp)}
                              title="Generate Salary Slip for this employee"
                            >
                              <FileText size={13} />
                              Issue Slip
                            </button>
                          )}
                          {onOpenAnnualStatement && (
                            <button
                              className="icon-btn"
                              onClick={() => onOpenAnnualStatement(emp.id)}
                              title="Annual Salary Statement"
                              style={{ color: 'var(--color-primary)' }}
                            >
                              <FileSpreadsheet size={15} />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              className="icon-btn"
                              onClick={() => onEditEmployee(emp)}
                              title="Edit Employee"
                            >
                              <Edit size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="icon-btn danger"
                              onClick={() => handleDelete(emp.id, empName)}
                              title="Delete Employee"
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
    </div>
  );
}
