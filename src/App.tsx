import React, { useState, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/EMSDatabase';
import {
  createCompany,
  deleteCompany,
  createEmployee,
  deleteEmployee,
  saveAttendance,
  addTransaction,
  deleteTransaction,
  hydrateCompanyProfile,
} from './db/queries';
import { exportCompanyPayrollExcel } from './utils/excelExporter';
import {
  validateCompanyName,
  validateGstNumber,
  validateEmployeeName,
  validateAadharCard,
  validateBaseSalary,
  validatePhotoUrl,
  validateAddress,
  validateAdvanceAmount,
  validateTransactionDate,
  validateDeductionMonth,
} from './utils/validators';
import {
  LayoutDashboard,
  Building2,
  Users,
  CalendarCheck,
  Landmark,
  Sun,
  Moon,
  Plus,
  Trash2,
  Download,
  TrendingUp,
  FileCheck,
  PiggyBank,
  Search,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PaginatedList } from './components/PaginatedList';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { ConfirmModal } from './components/ConfirmModal';
import { useIsMobile } from './hooks/useIsMobile';

// ─── Helper ───────────────────────────────────────────────────────────────────
const getDaysArray = (monthStr: string) => {
  const [year, month] = monthStr.split('-').map(Number);
  const numDays = new Date(year, month, 0).getDate();
  return Array.from({ length: numDays }, (_, i) => i + 1);
};

const todayStr = () => new Date().toISOString().split('T')[0];
const currentMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// ─── Live Attendance Map Hook ──────────────────────────────────────────────────
function useAttendanceMap(companyId: number, monthStr: string, employees: any[]) {
  const empIds = employees.map((e) => e.id).filter(Boolean);
  const empKey = empIds.join(',');

  return useLiveQuery(async () => {
    if (!companyId || !monthStr || empIds.length === 0) {
      return {};
    }
    const records = await db.attendance
      .where('employeeId')
      .anyOf(empIds)
      .toArray();

    const map: Record<string, 'Present' | 'Absent' | 'Half Day'> = {};
    records.forEach((rec) => {
      if (rec.date.startsWith(monthStr)) {
        map[`${rec.employeeId}_${rec.date}`] = rec.status;
      }
    });
    return map;
  }, [companyId, monthStr, empKey]) || {};
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const isMobile = useIsMobile();
  const [expandedEmpId, setExpandedEmpId] = useState<number | null>(null);

  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'companies' | 'employees' | 'attendance' | 'advances'>('dashboard');

  // Theme
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Month & Company selection
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr());
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | ''>('');

  // Company form
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyGst, setNewCompanyGst] = useState('');
  // Field-level error hints
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const setFieldError = (field: string, msg: string) => setFieldErrors(prev => ({ ...prev, [field]: msg }));
  const clearFieldError = (field: string) => setFieldErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
  const clearAllFieldErrors = () => setFieldErrors({});

  // Employee form
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpAddress, setNewEmpAddress] = useState('');
  const [newEmpAadhar, setNewEmpAadhar] = useState('');
  const [newEmpPhoto, setNewEmpPhoto] = useState('');
  const [newEmpSalary, setNewEmpSalary] = useState('');
  const [newEmpCompanyId, setNewEmpCompanyId] = useState<number | ''>('');

  // Employee roster pagination + search
  const [employeePage, setEmployeePage] = useState(1);
  const employeePageSize = 10;
  const [empSearch, setEmpSearch] = useState('');

  // Advances form
  const [newTxEmpId, setNewTxEmpId] = useState<number | ''>('');
  const [newTxAmount, setNewTxAmount] = useState('');
  const [newTxDate, setNewTxDate] = useState(todayStr());
  const [newTxMonth, setNewTxMonth] = useState(currentMonthStr());

  // Advances pagination + filter
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 10;
  const [txFilterEmpId, setTxFilterEmpId] = useState<number | ''>('');

  // Export progress
  const [exportProgress, setExportProgress] = useState<number | null>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Confirm modal
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  // ─── Live Reactive DB Queries ────────────────────────────────────────────────
  // 1. Companies live query
  const companies = useLiveQuery(() => db.companies.toArray()) || [];

  // Auto-select first company on load if none selected
  useEffect(() => {
    if (companies.length > 0 && selectedCompanyId === '') {
      setSelectedCompanyId(companies[0].id!);
    }
  }, [companies]);

  // 2. All Employees live query (for dropdowns)
  const allEmployeesList = useLiveQuery(() => db.employees.toArray()) || [];

  // 3. Employees live query (paginated + filtered by search & company)
  const rawEmployees = useLiveQuery(async () => {
    let collection = selectedCompanyId
      ? db.employees.where('companyId').equals(Number(selectedCompanyId))
      : db.employees.toCollection();

    const all = await collection.toArray();
    return empSearch.trim()
      ? all.filter((e) => e.name.toLowerCase().includes(empSearch.toLowerCase()))
      : all;
  }, [selectedCompanyId, empSearch]) || [];

  const employeeTotal = rawEmployees.length;
  const startEmpIdx = (employeePage - 1) * employeePageSize;
  const employees = rawEmployees.slice(startEmpIdx, startEmpIdx + employeePageSize);

  // 4. Advances live query (paginated + filtered by employee)
  const rawAdvances = useLiveQuery(async () => {
    let list = await db.transactions.orderBy('date').reverse().toArray();
    if (txFilterEmpId) {
      list = list.filter((tx) => tx.employeeId === Number(txFilterEmpId));
    }
    const enriched = await Promise.all(
      list.map(async (tx) => {
        const emp = await db.employees.get(tx.employeeId);
        return { ...tx, employeeName: emp ? emp.name : 'Unknown Employee' };
      })
    );
    return enriched;
  }, [txFilterEmpId]) || [];

  const txTotal = rawAdvances.length;
  const advancesList = rawAdvances.slice((txPage - 1) * txPageSize, txPage * txPageSize);

  // 5. Dashboard hydration live query (automatically updates metrics on any DB change!)
  const companyProfile = useLiveQuery(async () => {
    if (!selectedCompanyId) return null;
    return await hydrateCompanyProfile(Number(selectedCompanyId), selectedMonth);
  }, [selectedCompanyId, selectedMonth]) || null;


  // Theme sync
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Auto-align TX month with TX date
  useEffect(() => {
    if (newTxDate) setNewTxMonth(newTxDate.substring(0, 7));
  }, [newTxDate]);

  // ─── Notifications ──────────────────────────────────────────────────────────
  const notifyError = useCallback((msg: string) => {
    const id = Date.now().toString();
    setToasts((t) => [...t, { id, type: 'error', message: msg }]);
  }, []);

  const notifySuccess = useCallback((msg: string) => {
    const id = Date.now().toString();
    setToasts((t) => [...t, { id, type: 'success', message: msg }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.filter((toast) => toast.id !== id));
  }, []);

  // ─── Confirm helper ──────────────────────────────────────────────────────────
  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm });
  };
  const closeConfirm = () => setConfirmModal((m) => ({ ...m, isOpen: false }));

  // ─── Attendance Map ──────────────────────────────────────────────────────────
  const attendanceMap = useAttendanceMap(Number(selectedCompanyId) || 0, selectedMonth, employees);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllFieldErrors();

    // Run all field validations
    const nameV = validateCompanyName(newCompanyName);
    const gstV  = validateGstNumber(newCompanyGst);

    if (!nameV.valid) { setFieldError('companyName', nameV.error!); return notifyError(nameV.error!); }
    if (!gstV.valid)  { setFieldError('companyGst', gstV.error!);   return notifyError(gstV.error!); }

    try {
      await createCompany({
        name: newCompanyName.trim(),
        gstNumber: newCompanyGst.trim().toUpperCase() || undefined,
      });
      setNewCompanyName(''); setNewCompanyGst('');
      clearAllFieldErrors();
      setShowAddCompany(false);
      notifySuccess('Company registered successfully!');
    } catch (err: any) { notifyError(err.message); }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllFieldErrors();

    const nameV    = validateEmployeeName(newEmpName);
    const aadharV  = validateAadharCard(newEmpAadhar);
    const salaryV  = validateBaseSalary(newEmpSalary);
    const photoV   = validatePhotoUrl(newEmpPhoto);
    const addressV = validateAddress(newEmpAddress);

    if (!nameV.valid)    { setFieldError('empName', nameV.error!);       return notifyError(nameV.error!); }
    if (!newEmpCompanyId) { setFieldError('empCompany', 'Please select a company.'); return notifyError('Please select a company.'); }
    if (!aadharV.valid)  { setFieldError('empAadhar', aadharV.error!);   return notifyError(aadharV.error!); }
    if (!salaryV.valid)  { setFieldError('empSalary', salaryV.error!);   return notifyError(salaryV.error!); }
    if (!photoV.valid)   { setFieldError('empPhoto', photoV.error!);     return notifyError(photoV.error!); }
    if (!addressV.valid) { setFieldError('empAddress', addressV.error!); return notifyError(addressV.error!); }

    try {
      const existingEmp = await db.employees.where('aadharCard').equals(newEmpAadhar).first();
      if (existingEmp) {
        setFieldError('empAadhar', `Already registered to: ${existingEmp.name}`);
        return notifyError(`Aadhar ${newEmpAadhar} is already registered to: ${existingEmp.name}`);
      }

      await createEmployee({
        companyId: Number(newEmpCompanyId),
        name: newEmpName.trim(),
        address: newEmpAddress.trim(),
        aadharCard: newEmpAadhar,
        photoUri: newEmpPhoto.trim() || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120',
        baseSalary: Number(newEmpSalary)
      });

      setNewEmpName(''); setNewEmpAddress(''); setNewEmpAadhar('');
      setNewEmpPhoto(''); setNewEmpSalary(''); clearAllFieldErrors();
      setShowAddEmployee(false);
      notifySuccess('Employee profile committed to local storage.');
    } catch (err: any) { notifyError(err.message); }
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAllFieldErrors();

    if (!newTxEmpId) {
      setFieldError('txEmp', 'Please select an employee.');
      return notifyError('Please select an employee.');
    }

    // Look up employee's salary for the cap check
    const selectedEmp = allEmployeesList.find(emp => emp.id === Number(newTxEmpId));
    const amountV = validateAdvanceAmount(newTxAmount, selectedEmp?.baseSalary);
    const dateV   = validateTransactionDate(newTxDate);
    const monthV  = validateDeductionMonth(newTxMonth, newTxDate);

    if (!amountV.valid) { setFieldError('txAmount', amountV.error!); return notifyError(amountV.error!); }
    if (!dateV.valid)   { setFieldError('txDate', dateV.error!);     return notifyError(dateV.error!); }
    if (!monthV.valid)  { setFieldError('txMonth', monthV.error!);   return notifyError(monthV.error!); }

    try {
      await addTransaction({
        employeeId: Number(newTxEmpId),
        date: newTxDate,
        advanceAmount: Number(newTxAmount),
        monthPaid: newTxMonth
      });
      setNewTxAmount(''); clearAllFieldErrors();
      notifySuccess('Advance recorded in ledger.');
    } catch (err: any) { notifyError(err.message); }
  };

  const handleDeleteCompany = (id: number) => {
    showConfirm(
      'Delete Company',
      'This will permanently delete the company and CASCADE delete all associated employees, attendance records, and advances. This cannot be undone.',
      async () => {
        try {
          await deleteCompany(id);
          if (selectedCompanyId === id) setSelectedCompanyId('');
          notifySuccess('Company and all nested records removed.');
        } catch (err: any) { notifyError(err.message); }
      }
    );
  };

  const handleDeleteEmployee = (id: number, name: string) => {
    showConfirm(
      'Delete Employee',
      `This will permanently delete "${name}" and purge all their attendance and advance records.`,
      async () => {
        try {
          await deleteEmployee(id);
          notifySuccess('Employee profile purged.');
        } catch (err: any) { notifyError(err.message); }
      }
    );
  };

  const handleDeleteTransaction = (id: number) => {
    showConfirm(
      'Delete Advance',
      'Remove this advance entry from the ledger? This will affect payroll calculations for the associated month.',
      async () => {
        try {
          await deleteTransaction(id);
          notifySuccess('Advance entry removed.');
        } catch (err: any) { notifyError(err.message); }
      }
    );
  };

  const handleCellAttendanceChange = async (employeeId: number, day: number, status: 'Present' | 'Absent' | 'Half Day') => {
    const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
    try {
      await saveAttendance({ employeeId, date: dateStr, status });
    } catch (err: any) { notifyError(err.message); }
  };

  const handleMarkAllForDay = async (day: number, status: 'Present' | 'Absent') => {
    const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
    if (dateStr > todayStr()) return;
    for (const emp of employees) {
      if (emp.id) await saveAttendance({ employeeId: emp.id, date: dateStr, status });
    }
    notifySuccess(`All employees marked ${status} for Day ${day}.`);
  };

  const handleExcelExport = async () => {
    if (!companyProfile) return notifyError('No company metrics loaded to export.');
    try {
      setExportProgress(5);
      await exportCompanyPayrollExcel(companyProfile, (percent) => setExportProgress(percent));
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 }, colors: ['#4f46e5', '#10b981', '#fbbf24', '#f472b6'] });
      notifySuccess(`Excel Export Complete for ${companyProfile.company.name}!`);
      setTimeout(() => setExportProgress(null), 1000);
    } catch (err: any) {
      setExportProgress(null);
      notifyError('Failed to generate Excel: ' + err.message);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="app-container">

      {/* Floating Theme Button on Mobile */}
      <button className="floating-theme-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle Theme">
        {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
      </button>

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">E</div>
          <span className="logo-text">EMS Core</span>
        </div>

        <nav className="nav-links">
          {(
            [
              { id: 'dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard Hub' },
              { id: 'companies', icon: <Building2 size={20} />, label: 'Companies' },
              { id: 'employees', icon: <Users size={20} />, label: 'Staff Roster' },
              { id: 'attendance', icon: <CalendarCheck size={20} />, label: 'Attendance Matrix' },
              { id: 'advances', icon: <Landmark size={20} />, label: 'Advances Ledger' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              className={`nav-link ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Theme Mode</span>
          <button className="theme-toggle-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </aside>

      {/* ── Mobile Nav ── */}
      <nav className="mobile-nav">
        {(
          [
            { id: 'dashboard', icon: <LayoutDashboard size={22} />, label: 'Dashboard' },
            { id: 'companies', icon: <Building2 size={22} />, label: 'Companies' },
            { id: 'employees', icon: <Users size={22} />, label: 'Staff' },
            { id: 'attendance', icon: <CalendarCheck size={22} />, label: 'Attendance' },
            { id: 'advances', icon: <Landmark size={22} />, label: 'Advances' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            className={`mobile-nav-btn ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* ── Main Content ── */}
      <main className="main-content">

        {/* ════════════════════════════════════
            DASHBOARD TAB
            ════════════════════════════════════ */}
        {activeTab === 'dashboard' && (
          <div>
            <header className="page-header">
              <div className="header-left">
                <h1>Executive Payroll Dashboard</h1>
                <p>Real-time salary aggregation, workable day calculations, and Excel reporting.</p>
              </div>
              <div className="header-actions">
                <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} style={{ minWidth: '150px' }} />
                <select value={selectedCompanyId} onChange={(e) => setSelectedCompanyId(e.target.value ? Number(e.target.value) : '')} style={{ minWidth: '200px' }}>
                  <option value="">-- Select Company --</option>
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <span className="badge badge-present" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', padding: '0.45rem 0.8rem' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981', animation: 'pulse 1.5s infinite' }} />
                  Live Sync
                </span>
                {companyProfile && (
                  <button className="btn btn-primary" onClick={handleExcelExport}>
                    <Download size={18} />
                    <span>Export Excel</span>
                  </button>
                )}
              </div>
            </header>

            {!companyProfile && (
              <div className="empty-state">
                <div className="empty-state-icon"><Building2 size={48} /></div>
                <h3>No Company Profile Active</h3>
                <p>Select a company above or add one from the Companies tab.</p>
              </div>
            )}

            {companyProfile && (
              <>
                {/* KPI Cards */}
                <div className="dashboard-grid">
                  <div className="stats-card glass-panel">
                    <span className="card-label">Total Roster <Users size={16} style={{ color: 'var(--primary)' }} /></span>
                    <span className="card-value">{companyProfile.metrics.totalEmployees}</span>
                    <span className="card-footer">Active personnel registered</span>
                  </div>
                  <div className="stats-card glass-panel">
                    <span className="card-label">Gross Payroll <TrendingUp size={16} style={{ color: 'var(--primary)' }} /></span>
                    <span className="card-value">₹{companyProfile.metrics.totalBasePayout.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    <span className="card-footer">Deduction-free baseline</span>
                  </div>
                  <div className="stats-card glass-panel" style={{ background: 'var(--success-light)', borderColor: 'var(--success)' }}>
                    <span className="card-label" style={{ color: 'var(--success)' }}>Net Disbursed <FileCheck size={16} /></span>
                    <span className="card-value">₹{companyProfile.metrics.totalActualPayout.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    <span className="card-footer">Net pay after advance cuts</span>
                  </div>
                  <div className="stats-card glass-panel" style={{ background: 'var(--warning-light)', borderColor: 'var(--warning)' }}>
                    <span className="card-label" style={{ color: 'var(--warning)' }}>Advances Recovered <PiggyBank size={16} /></span>
                    <span className="card-value">₹{companyProfile.metrics.totalAdvancesGiven.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    <span className="card-footer">Deducted this month</span>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="dashboard-grid" style={{ gridTemplateColumns: isMobile ? '1fr' : '1fr 2fr' }}>
                  <div className="content-section" style={{ marginBottom: 0 }}>
                    <h3>Attendance Rate</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: '180px', gap: '1rem' }}>
                      <div className="attendance-rate-ring">
                        <span style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-family-title)' }}>
                          {companyProfile.metrics.averageAttendanceRate.toFixed(1)}%
                        </span>
                      </div>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'center' }}>
                        Average across {companyProfile.employees[0]?.salaryBreakdown.totalDaysInMonth ?? 30} calendar days
                      </p>
                    </div>
                  </div>

                  <div className="content-section" style={{ marginBottom: 0 }}>
                    <h3>System Status</h3>
                    <div style={{ padding: '1rem 0', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {[
                        { label: 'Selected Month', value: selectedMonth },
                        { label: 'Calendar Days', value: `${companyProfile.employees[0]?.salaryBreakdown.totalDaysInMonth ?? 30} Days` },
                        { label: 'Company', value: companyProfile.company.name },
                        { label: 'Storage Engine', value: 'IndexedDB (Dexie.js) — Offline Reactive', badge: true },
                      ].map((row, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: i < 3 ? '1px solid var(--border-color)' : 'none', paddingBottom: i < 3 ? '0.5rem' : 0 }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
                          {row.badge ? <span className="badge badge-present">{row.value}</span> : <strong>{row.value}</strong>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Payroll Ledger */}
                <div className="content-section" style={{ marginTop: '2.5rem' }}>
                  <div className="section-title-bar">
                    <h3>Employee Payroll Ledger</h3>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{companyProfile.employees.length} records</span>
                  </div>
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Employee</th>
                          <th>Base Salary</th>
                          <th>Days Attended</th>
                          <th>Daily Wage</th>
                          <th>Gross Earned</th>
                          <th>Advances</th>
                          <th>Net Payable</th>
                        </tr>
                      </thead>
                      <tbody>
                        {companyProfile.employees.map((prof) => (
                          <tr key={prof.employee.id}>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>#{prof.employee.id}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <img
                                  src={prof.employee.photoUri}
                                  className="avatar"
                                  onError={(e) => { (e.target as any).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120'; }}
                                  alt={prof.employee.name}
                                />
                                <div>
                                  <div style={{ fontWeight: 600 }}>{prof.employee.name}</div>
                                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Aadhar: {prof.employee.aadharCard || 'N/A'}</div>
                                </div>
                              </div>
                            </td>
                            <td>₹{prof.employee.baseSalary.toFixed(2)}</td>
                            <td>
                              <span className="badge badge-present">{prof.salaryBreakdown.daysAttended} / {prof.salaryBreakdown.totalDaysInMonth}</span>
                            </td>
                            <td>₹{prof.salaryBreakdown.dailyWage.toFixed(2)}</td>
                            <td>₹{prof.salaryBreakdown.grossSalary.toFixed(2)}</td>
                            <td style={{ color: 'var(--danger)', fontWeight: 500 }}>
                              {prof.salaryBreakdown.totalAdvances > 0 ? `-₹${prof.salaryBreakdown.totalAdvances.toFixed(2)}` : '—'}
                            </td>
                            <td style={{ fontWeight: 700, color: 'var(--success)' }}>
                              ₹{prof.salaryBreakdown.netSalary.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                        {companyProfile.employees.length === 0 && (
                          <tr><td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No employees found for this company.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ════════════════════════════════════
            COMPANIES TAB
            ════════════════════════════════════ */}
        {activeTab === 'companies' && (
          <div>
            <header className="page-header">
              <div className="header-left">
                <h1>Managed Companies</h1>
                <p>Register and review corporate client accounts under the agency portfolio.</p>
              </div>
              <div className="header-actions">
                <button className="btn btn-primary" onClick={() => setShowAddCompany(true)}>
                  <Plus size={18} /><span>Register Company</span>
                </button>
              </div>
            </header>

            <div className="card-grid">
              {companies.map((c) => (
                <div key={c.id} className="item-card glass-panel company-card">
                  <div className="company-card-accent" />
                  <div className="item-card-header">
                    <span className="item-card-title">{c.name}</span>
                    <button className="btn btn-secondary icon-btn danger-icon" onClick={() => c.id && handleDeleteCompany(c.id)}>
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {c.gstNumber && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Info size={12} style={{ color: 'var(--primary)' }} />
                        <span style={{ fontFamily: 'monospace', letterSpacing: '0.05em', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          GST: {c.gstNumber}
                        </span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>UID: #{c.id}</span>
                      <span className="badge badge-present" style={{ fontSize: '0.7rem' }}>Active</span>
                    </div>
                  </div>
                </div>
              ))}
              {companies.length === 0 && (
                <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                  <div className="empty-state-icon"><Building2 size={48} /></div>
                  <h3>No Companies Yet</h3>
                  <p>Click 'Register Company' to add your first client.</p>
                </div>
              )}
            </div>

            {/* Add Company Modal */}
            {showAddCompany && (
              <div className="modal-overlay" onClick={() => { setShowAddCompany(false); clearAllFieldErrors(); }}>
                <div className={`modal-content glass-panel ${isMobile ? 'bottom-sheet' : ''}`} style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
                  {isMobile && <div className="sheet-handle" />}
                  <h3>Register New Corporate Client</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    Enter client legal details. Updates sync locally and offline instantly.
                  </p>
                  <form onSubmit={handleAddCompany}>

                    {/* Company Name */}
                    <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                      <label>Company Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                      <input
                        type="text"
                        value={newCompanyName}
                        onChange={(e) => { setNewCompanyName(e.target.value); clearFieldError('companyName'); }}
                        placeholder="e.g. Acme Corp Ltd"
                        className={fieldErrors.companyName ? 'input-error' : ''}
                        maxLength={100}
                        required
                      />
                      {fieldErrors.companyName
                        ? <span className="field-error">{fieldErrors.companyName}</span>
                        : <span className="field-hint">2–100 characters. Letters, numbers, spaces & . , - ( ) / '</span>
                      }
                    </div>

                    {/* GST Number */}
                    <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                      <label>
                        GST Number <span style={{ color: 'var(--danger)' }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={newCompanyGst}
                        onChange={(e) => { setNewCompanyGst(e.target.value.toUpperCase()); clearFieldError('companyGst'); }}
                        placeholder="e.g. 27AAPFU0939F1ZV"
                        className={fieldErrors.companyGst ? 'input-error' : ''}
                        maxLength={15}
                        style={{ fontFamily: 'monospace', letterSpacing: '0.08em' }}
                        required
                      />
                      {fieldErrors.companyGst
                        ? <span className="field-error">{fieldErrors.companyGst}</span>
                        : <span className="field-hint">Required. 15-char Indian GST: State(2) + PAN(10) + Suffix(3). Auto-uppercased.</span>
                      }
                      <span style={{ fontSize: '0.75rem', marginTop: '0.2rem', color: newCompanyGst.length === 15 ? 'var(--success)' : 'var(--warning)', fontWeight: 600, display: newCompanyGst ? 'inline' : 'none' }}>
                        {newCompanyGst.length} / 15 characters
                      </span>
                    </div>


                    {/* Details */}
                    {/*  Description field removed per user request  */}

                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn btn-secondary" onClick={() => { setShowAddCompany(false); clearAllFieldErrors(); }}>Cancel</button>
                      <button type="submit" className="btn btn-primary">Commit Record</button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════
            EMPLOYEES TAB
            ════════════════════════════════════ */}
        {activeTab === 'employees' && (
          <div>
            <header className="page-header">
              <div className="header-left">
                <h1>Staff Roster Management</h1>
                <p>Register workers, verify Aadhar identities, and manage monthly base salaries.</p>
              </div>
              <div className="header-actions">
                <button className="btn btn-primary" onClick={() => setShowAddEmployee(true)}>
                  <Plus size={18} /><span>Register Employee</span>
                </button>
              </div>
            </header>

            {/* Filter & Search Bar */}
            <div className="filter-bar">
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Filter:</span>
              <select value={selectedCompanyId} onChange={(e) => { setSelectedCompanyId(e.target.value ? Number(e.target.value) : ''); setEmployeePage(1); }} style={{ maxWidth: '220px' }}>
                <option value="">All Companies</option>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <div className="search-input-wrap">
                <Search size={16} className="search-icon" />
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => { setEmpSearch(e.target.value); setEmployeePage(1); }}
                  placeholder="Search by name..."
                  className="search-input"
                />
              </div>
              <span style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{employeeTotal} employees</span>
            </div>

            <div className="content-section">
              {isMobile ? (
                <div className="mobile-card-list">
                  {employees.map((emp: any) => (
                    <div key={emp.id} className="mobile-card-item glass-panel">
                      <div className="mobile-card-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <img
                            src={emp.photoUri}
                            className="avatar"
                            style={{ width: 40, height: 40 }}
                            onError={(e) => { (e.target as any).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120'; }}
                            alt={emp.name}
                          />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{emp.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              {companies.find((c) => c.id === emp.companyId)?.name || 'Unknown Company'}
                            </div>
                          </div>
                        </div>
                        <button className="btn btn-secondary icon-btn danger-icon" onClick={() => emp.id && handleDeleteEmployee(emp.id, emp.name)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                        <div>
                          <span className="mobile-card-label">Aadhar</span>
                          <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{emp.aadharCard || 'N/A'}</div>
                        </div>
                        <div>
                          <span className="mobile-card-label">Base Salary</span>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>₹{emp.baseSalary.toFixed(2)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {employees.length === 0 && (
                    <div className="empty-state">
                      <p>{empSearch ? `No results for "${empSearch}"` : 'No employees registered.'}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Ref ID</th>
                        <th>Photo</th>
                        <th>Full Name</th>
                        <th>Address</th>
                        <th>Aadhar Verification</th>
                        <th>Base Monthly Salary</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      <PaginatedList
                        items={employees}
                        page={employeePage}
                        pageSize={employeePageSize}
                        total={employeeTotal}
                        onPageChange={setEmployeePage}
                        renderItem={(emp: any) => (
                          <tr key={emp.id}>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>#{emp.id}</td>
                            <td>
                              <img
                                src={emp.photoUri}
                                className="avatar"
                                onError={(e) => { (e.target as any).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120'; }}
                                alt={emp.name}
                              />
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{emp.name}</div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                {companies.find((c) => c.id === emp.companyId)?.name || 'Unknown'}
                              </div>
                            </td>
                            <td style={{ maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {emp.address || <span style={{ color: 'var(--text-muted)' }}>Not Registered</span>}
                            </td>
                            <td>
                              {emp.aadharCard
                                ? <span className="badge badge-present">✓ {emp.aadharCard}</span>
                                : <span className="badge badge-absent">No Aadhar</span>}
                            </td>
                            <td style={{ fontWeight: 600 }}>₹{emp.baseSalary.toFixed(2)}</td>
                            <td>
                              <button className="btn btn-secondary icon-btn danger-icon" onClick={() => emp.id && handleDeleteEmployee(emp.id, emp.name)}>
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        )}
                      />
                      {employees.length === 0 && (
                        <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                          {empSearch ? `No results for "${empSearch}"` : 'No employees registered. Click Register Employee to add one.'}
                        </td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Add Employee Modal */}
            {showAddEmployee && (
              <div className="modal-overlay" onClick={() => { setShowAddEmployee(false); clearAllFieldErrors(); }}>
                <div className={`modal-content glass-panel ${isMobile ? 'bottom-sheet' : ''}`} style={{ maxWidth: '660px' }} onClick={(e) => e.stopPropagation()}>
                  {isMobile && <div className="sheet-handle" />}
                  <h3>Register New Worker Profile</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    Enter personal and payroll identifiers. Fields marked <span style={{ color: 'var(--danger)' }}>*</span> are required.
                  </p>
                  <form onSubmit={handleAddEmployee}>
                    <div className="form-grid">
                      <div className="form-group">
                        <label>Full Name <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <input
                          type="text"
                          value={newEmpName}
                          onChange={(e) => { setNewEmpName(e.target.value); clearFieldError('empName'); }}
                          placeholder="e.g. Ramesh Kumar"
                          className={fieldErrors.empName ? 'input-error' : ''}
                          maxLength={100}
                          required
                        />
                        {fieldErrors.empName
                          ? <span className="field-error">{fieldErrors.empName}</span>
                          : <span className="field-hint">Letters, spaces, dots, hyphens only. 2–100 chars.</span>
                        }
                      </div>
                      <div className="form-group">
                        <label>Corporate Employer <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <select
                          value={newEmpCompanyId}
                          onChange={(e) => { setNewEmpCompanyId(e.target.value ? Number(e.target.value) : ''); clearFieldError('empCompany'); }}
                          className={fieldErrors.empCompany ? 'input-error' : ''}
                          required
                        >
                          <option value="">-- Choose Company --</option>
                          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        {fieldErrors.empCompany && <span className="field-error">{fieldErrors.empCompany}</span>}
                      </div>
                    </div>

                    <div className="form-grid">
                      <div className="form-group">
                        <label>Aadhar Card <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <input
                          type="text"
                          value={newEmpAadhar}
                          onChange={(e) => { setNewEmpAadhar(e.target.value.replace(/\D/g, '')); clearFieldError('empAadhar'); }}
                          placeholder="e.g. 123456789012"
                          className={fieldErrors.empAadhar ? 'input-error' : ''}
                          maxLength={12}
                          style={{ fontFamily: 'monospace', letterSpacing: '0.1em' }}
                          required
                        />
                        {fieldErrors.empAadhar
                          ? <span className="field-error">{fieldErrors.empAadhar}</span>
                          : <span className="field-hint">Exactly 12 numeric digits. Must be unique across all employees.</span>
                        }
                        {newEmpAadhar && (
                          <span style={{ fontSize: '0.75rem', color: newEmpAadhar.length === 12 ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                            {newEmpAadhar.length} / 12 digits
                          </span>
                        )}
                      </div>
                      <div className="form-group">
                        <label>Base Monthly Salary (₹) <span style={{ color: 'var(--danger)' }}>*</span></label>
                        <input
                          type="number"
                          value={newEmpSalary}
                          onChange={(e) => { setNewEmpSalary(e.target.value); clearFieldError('empSalary'); }}
                          placeholder="e.g. 15000"
                          className={fieldErrors.empSalary ? 'input-error' : ''}
                          min={1}
                          max={10000000}
                          step="0.01"
                          required
                        />
                        {fieldErrors.empSalary
                          ? <span className="field-error">{fieldErrors.empSalary}</span>
                          : <span className="field-hint">Must be &gt; ₹0 and ≤ ₹1,00,00,000. Max 2 decimal places.</span>
                        }
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label>Photo URL <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(Optional)</span></label>
                      <input
                        type="text"
                        value={newEmpPhoto}
                        onChange={(e) => { setNewEmpPhoto(e.target.value); clearFieldError('empPhoto'); }}
                        placeholder="https://example.com/avatar.jpg"
                        className={fieldErrors.empPhoto ? 'input-error' : ''}
                      />
                      {fieldErrors.empPhoto
                        ? <span className="field-error">{fieldErrors.empPhoto}</span>
                        : <span className="field-hint">Must be a valid http/https URL. Leave blank for default avatar.</span>
                      }
                    </div>

                    <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                      <label>Residential Address <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(Optional)</span></label>
                      <textarea
                        value={newEmpAddress}
                        onChange={(e) => { setNewEmpAddress(e.target.value); clearFieldError('empAddress'); }}
                        placeholder="Enter full physical address..."
                        rows={2}
                        className={fieldErrors.empAddress ? 'input-error' : ''}
                        maxLength={500}
                      />
                      {fieldErrors.empAddress
                        ? <span className="field-error">{fieldErrors.empAddress}</span>
                        : <span className="field-hint">Max 500 characters.</span>
                      }
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn btn-secondary" onClick={() => { setShowAddEmployee(false); clearAllFieldErrors(); }}>Cancel</button>
                      <button type="submit" className="btn btn-primary">Write Roster File</button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════
            ATTENDANCE TAB
            ════════════════════════════════════ */}
        {activeTab === 'attendance' && (
          <div>
            <header className="page-header">
              <div className="header-left">
                <h1>Daily Attendance Matrix</h1>
                <p>Log daily attendance. Data propagates to compute salaries dynamically.</p>
              </div>
              <div className="header-actions">
                <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
                <select value={selectedCompanyId} onChange={(e) => setSelectedCompanyId(e.target.value ? Number(e.target.value) : '')} style={{ minWidth: '200px' }}>
                  <option value="">-- Choose Company --</option>
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </header>

            {!selectedCompanyId ? (
              <div className="empty-state">
                <div className="empty-state-icon"><CalendarCheck size={48} /></div>
                <h3>No Company Selected</h3>
                <p>Select a company above to view the attendance sheet matrix.</p>
              </div>
            ) : (
              <div className="content-section">
                {/* Legend */}
                <div className="attendance-legend">
                  <span className="legend-item"><span className="legend-dot" style={{ background: '#34d399' }} /> Present (P) = 1.0 Day</span>
                  <span className="legend-item"><span className="legend-dot" style={{ background: '#fbbf24' }} /> Half Day (H) = 0.5 Day</span>
                  <span className="legend-item"><span className="legend-dot" style={{ background: '#f87171' }} /> Absent (A) = 0.0 Day</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginLeft: 'auto' }}>Changes auto-save instantly</span>
                </div>

                {isMobile ? (
                  <div className="mobile-card-list">
                    {employees.map((emp) => {
                      const isExpanded = expandedEmpId === emp.id;
                      let presentCount = 0;
                      let halfCount = 0;
                      let absentCount = 0;
                      getDaysArray(selectedMonth).forEach(day => {
                        const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                        if (dateStr <= todayStr()) {
                          const st = attendanceMap[`${emp.id}_${dateStr}`] || 'Absent';
                          if (st === 'Present') presentCount++;
                          else if (st === 'Half Day') halfCount++;
                          else if (st === 'Absent') absentCount++;
                        }
                      });

                      return (
                        <div key={emp.id} className="mobile-accordion">
                          <div
                            className="mobile-accordion-header"
                            onClick={() => setExpandedEmpId(isExpanded ? null : (emp.id ?? null))}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <img
                                src={emp.photoUri}
                                className="avatar"
                                style={{ width: 38, height: 38 }}
                                onError={(e) => { (e.target as any).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120'; }}
                                alt={emp.name}
                              />
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{emp.name}</div>
                                <div style={{ fontSize: '0.75rem', display: 'flex', gap: '0.35rem', marginTop: '0.2rem' }}>
                                  <span className="badge badge-present" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>{presentCount} P</span>
                                  <span className="badge badge-halfday" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>{halfCount} H</span>
                                  <span className="badge badge-absent" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>{absentCount} A</span>
                                </div>
                              </div>
                            </div>
                            {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                          </div>

                          {isExpanded && (
                            <div className="mobile-accordion-body">
                              <div className="mobile-day-grid">
                                {getDaysArray(selectedMonth).map((day) => {
                                  const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                                  const isFuture = dateStr > todayStr();
                                  const dbStatus = attendanceMap[`${emp.id}_${dateStr}`];
                                  const status = dbStatus || (isFuture ? '' : 'Absent');

                                  return (
                                    <div key={day} className="mobile-day-item">
                                      <span style={{ fontWeight: 700, color: dateStr === todayStr() ? 'var(--primary)' : 'var(--text-secondary)' }}>
                                        Day {day}
                                      </span>
                                      {isFuture ? (
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Future</span>
                                      ) : (
                                        <div className="att-pill-group">
                                          <button
                                            className={`att-pill att-p ${status === 'Present' ? 'active' : ''}`}
                                            onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Present')}
                                          >P</button>
                                          <button
                                            className={`att-pill att-h ${status === 'Half Day' ? 'active' : ''}`}
                                            onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Half Day')}
                                          >H</button>
                                          <button
                                            className={`att-pill att-a ${status === 'Absent' ? 'active' : ''}`}
                                            onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Absent')}
                                          >A</button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {employees.length === 0 && (
                      <div className="empty-state">
                        <p>No employees registered for this company.</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="table-responsive" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                    <table style={{ minWidth: '900px' }}>
                      <thead>
                        <tr>
                          <th className="sticky-col" style={{ minWidth: '160px' }}>Employee</th>
                          {getDaysArray(selectedMonth).map((day) => {
                            const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                            const isFuture = dateStr > todayStr();
                            const isToday = dateStr === todayStr();
                            return (
                              <th key={day} style={{ textAlign: 'center', minWidth: '52px', padding: '0.5rem 0.25rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isToday ? 'var(--primary)' : 'var(--text-secondary)' }}>{day}</span>
                                  {!isFuture && employees.length > 0 && (
                                    <div style={{ display: 'flex', gap: '2px' }}>
                                      <button
                                        className="mark-all-btn mark-p"
                                        title={`Mark all Present on Day ${day}`}
                                        onClick={() => handleMarkAllForDay(day, 'Present')}
                                      >P</button>
                                      <button
                                        className="mark-all-btn mark-a"
                                        title={`Mark all Absent on Day ${day}`}
                                        onClick={() => handleMarkAllForDay(day, 'Absent')}
                                      >A</button>
                                    </div>
                                  )}
                                </div>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {employees.map((emp) => (
                          <tr key={emp.id}>
                            <td className="sticky-col" style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <img src={emp.photoUri} className="avatar" style={{ width: 30, height: 30 }}
                                  onError={(e) => { (e.target as any).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=120'; }}
                                  alt={emp.name}
                                />
                                {emp.name}
                              </div>
                            </td>
                            {getDaysArray(selectedMonth).map((day) => {
                              const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                              const isFuture = dateStr > todayStr();
                              const dbStatus = attendanceMap[`${emp.id}_${dateStr}`];
                              const status = dbStatus || (isFuture ? '' : 'Absent');

                              return (
                                <td key={day} style={{ textAlign: 'center', padding: '0.35rem 0.2rem' }}>
                                  {isFuture ? (
                                    <span className="att-pill att-future">—</span>
                                  ) : (
                                    <div className="att-pill-group">
                                      <button
                                        className={`att-pill att-p ${status === 'Present' ? 'active' : ''}`}
                                        onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Present')}
                                        title="Present"
                                      >P</button>
                                      <button
                                        className={`att-pill att-h ${status === 'Half Day' ? 'active' : ''}`}
                                        onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Half Day')}
                                        title="Half Day"
                                      >H</button>
                                      <button
                                        className={`att-pill att-a ${status === 'Absent' ? 'active' : ''}`}
                                        onClick={() => emp.id && handleCellAttendanceChange(emp.id, day, 'Absent')}
                                        title="Absent"
                                      >A</button>
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        {employees.length === 0 && (
                          <tr><td colSpan={getDaysArray(selectedMonth).length + 1} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                            No employees for this company. Register staff first.
                          </td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════
            ADVANCES TAB
            ════════════════════════════════════ */}
        {activeTab === 'advances' && (
          <div>
            <header className="page-header">
              <div className="header-left">
                <h1>Employee Advances Ledger</h1>
                <p>Register cash advances dynamically deducted during final payroll exports.</p>
              </div>
            </header>

            <div className="dashboard-grid" style={{ gridTemplateColumns: isMobile ? '1fr' : '1fr 2fr', gap: '1.5rem' }}>

              {/* Record Advance Form */}
              <div className="content-section" style={{ height: 'fit-content' }}>
                <h3>Record Cash Advance</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  Advances deduct from the selected payroll month.
                </p>
                <form onSubmit={handleAddTransaction}>
                  <div className="form-group" style={{ marginBottom: '1rem' }}>
                    <label>Employee Name</label>
                    <select value={newTxEmpId} onChange={(e) => setNewTxEmpId(e.target.value ? Number(e.target.value) : '')} required>
                      <option value="">-- Choose Employee --</option>
                      {allEmployeesList.map((emp) => (
                        <option key={emp.id} value={emp.id}>{emp.name} (₹{emp.baseSalary}/mo)</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: '1rem' }}>
                    <label>Advance Amount (₹)</label>
                    <input type="number" value={newTxAmount} onChange={(e) => setNewTxAmount(e.target.value)} placeholder="e.g. 2000" min={1} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: '1rem' }}>
                    <label>Advance Date</label>
                    <input type="date" value={newTxDate} onChange={(e) => setNewTxDate(e.target.value)} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                    <label>Deduct From Payroll Month</label>
                    <input type="month" value={newTxMonth} onChange={(e) => setNewTxMonth(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                    Commit Advance Entry
                  </button>
                </form>
              </div>

              {/* Transactions Table */}
              <div className="content-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3>Transaction History</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                    <select
                      value={txFilterEmpId}
                      onChange={(e) => { setTxFilterEmpId(e.target.value ? Number(e.target.value) : ''); setTxPage(1); }}
                      style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
                    >
                      <option value="">All Employees</option>
                      {allEmployeesList.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Date Given</th>
                        <th>Employee</th>
                        <th>Amount</th>
                        <th>Deduction Month</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      <PaginatedList
                        items={advancesList}
                        page={txPage}
                        pageSize={txPageSize}
                        total={txTotal}
                        onPageChange={setTxPage}
                        renderItem={(tx: any) => (
                          <tr key={tx.id}>
                            <td>{tx.date}</td>
                            <td style={{ fontWeight: 600 }}>{tx.employeeName}</td>
                            <td style={{ color: 'var(--danger)', fontWeight: 600 }}>-₹{tx.advanceAmount.toFixed(2)}</td>
                            <td><span className="badge badge-halfday">{tx.monthPaid}</span></td>
                            <td>
                              <button className="btn btn-secondary icon-btn danger-icon" onClick={() => tx.id && handleDeleteTransaction(tx.id)}>
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        )}
                      />
                      {advancesList.length === 0 && (
                        <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                          No advances logged. Use the form on the left to add one.
                        </td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ── Export Progress Overlay ── */}
      {exportProgress !== null && (
        <div className="progress-overlay">
          <div className="progress-box glass-panel">
            <div className="loading-spinner" />
            <h3>Generating Premium Excel Dashboard...</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Gathering employee records, running mathematical engines, and writing formulas.
            </p>
            <div className="progress-bar-container">
              <div className="progress-bar-fill" style={{ width: `${exportProgress}%` }} />
            </div>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>
              Progress: {exportProgress}%
            </span>
          </div>
        </div>
      )}

      {/* ── Confirm Modal ── */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={closeConfirm}
      />

      {/* ── Toast Notifications ── */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

    </div>
  );
}
