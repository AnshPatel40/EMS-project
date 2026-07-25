import { db, type Company, type Employee, type Attendance, type Transaction } from './EMSDatabase';
import { computeSalaryBreakdown, type SalaryBreakdown } from '../utils/salaryCalculator';

// ==========================================
// CRUD Operations: Companies (all)
// ==========================================

export const getCompanies = async (): Promise<Company[]> => {
  return await db.companies.toArray();
};

// ==========================================
// CRUD Operations: Companies
// ==========================================

export const getCompaniesPaginated = async (page: number, pageSize: number): Promise<{items: Company[], total: number}> => {
  const total = await db.companies.count();
  const items = await db.companies.offset((page - 1) * pageSize).limit(pageSize).toArray();
  return { items, total };
};

export const getCompany = async (id: number): Promise<Company | undefined> => {
  return await db.companies.get(id);
};

export const createCompany = async (company: Omit<Company, 'id'>): Promise<number> => {
  // Normalise GST to uppercase
  const normalised = {
    ...company,
    gstNumber: company.gstNumber ? company.gstNumber.trim().toUpperCase() : undefined,
  };
  // Uniqueness check on GST number
  if (normalised.gstNumber) {
    const existing = await db.companies.where('gstNumber').equals(normalised.gstNumber).first();
    if (existing) {
      throw new Error(`GST number ${normalised.gstNumber} is already registered to company: "${existing.name}".`);
    }
  }
  return await db.companies.add(normalised);
};

export const updateCompany = async (id: number, updates: Partial<Company>): Promise<number> => {
  if (updates.gstNumber) {
    const normalised = updates.gstNumber.trim().toUpperCase();
    const existing = await db.companies.where('gstNumber').equals(normalised).first();
    if (existing && existing.id !== id) {
      throw new Error(`GST number ${normalised} is already registered to: "${existing.name}".`);
    }
    updates = { ...updates, gstNumber: normalised };
  }
  return await db.companies.update(id, updates);
};


export const deleteCompany = async (id: number): Promise<void> => {
  await db.transaction('rw', [db.companies, db.employees, db.attendance, db.transactions], async () => {
    // Cascade delete employees of the company
    const employees = await db.employees.where('companyId').equals(id).toArray();
    for (const emp of employees) {
      if (emp.id) {
        await deleteEmployee(emp.id);
      }
    }
    await db.companies.delete(id);
  });
};

// ==========================================
// CRUD Operations: Employees
// ==========================================

export const getEmployeesPaginated = async (companyId: number | undefined, page: number, pageSize: number): Promise<{items: Employee[], total: number}> => {
  if (companyId !== undefined) {
    const collection = db.employees.where('companyId').equals(companyId);
    const total = await collection.count();
    const items = await collection.offset((page - 1) * pageSize).limit(pageSize).toArray();
    return { items, total };
  }
  const total = await db.employees.count();
  const items = await db.employees.offset((page - 1) * pageSize).limit(pageSize).toArray();
  return { items, total };
};

export const getEmployee = async (id: number): Promise<Employee | undefined> => {
  return await db.employees.get(id);
};

export const createEmployee = async (employee: Omit<Employee, 'id'>): Promise<number> => {
  // Validate that the company exists
  const company = await db.companies.get(employee.companyId);
  if (!company) {
    throw new Error(`Company with ID ${employee.companyId} does not exist.`);
  }
  // Validate Aadhar card is exactly 12 digits
  if (employee.aadharCard && !/^\d{12}$/.test(employee.aadharCard)) {
    throw new Error('Aadhar Card must be exactly 12 digits.');
  }
  if (employee.baseSalary < 0) {
    throw new Error('Base salary cannot be negative.');
  }
  return await db.employees.add(employee);
};

export const updateEmployee = async (id: number, updates: Partial<Employee>): Promise<number> => {
  if (updates.aadharCard && !/^\d{12}$/.test(updates.aadharCard)) {
    throw new Error('Aadhar Card must be exactly 12 digits.');
  }
  if (updates.baseSalary !== undefined && updates.baseSalary < 0) {
    throw new Error('Base salary cannot be negative.');
  }
  return await db.employees.update(id, updates);
};

export const deleteEmployee = async (id: number): Promise<void> => {
  await db.transaction('rw', [db.employees, db.attendance, db.transactions], async () => {
    // Delete all attendance records and transactions of this employee
    await db.attendance.where('employeeId').equals(id).delete();
    await db.transactions.where('employeeId').equals(id).delete();
    await db.employees.delete(id);
  });
};

// ==========================================
// Attendance & Transactions Helpers
// ==========================================

export const saveAttendance = async (attendance: Omit<Attendance, 'id'>): Promise<number> => {
  // Check if attendance already exists for this employee on this date
  const existing = await db.attendance
    .where('[employeeId+date]')
    .equals([attendance.employeeId, attendance.date])
    .first();

  if (existing && existing.id !== undefined) {
    await db.attendance.update(existing.id, { status: attendance.status });
    return existing.id;
  }
  return await db.attendance.add(attendance);
};

export const getAttendanceForMonth = async (employeeId: number, monthStr: string): Promise<Attendance[]> => {
  return await db.attendance
    .where('employeeId')
    .equals(employeeId)
    .and(rec => rec.date.startsWith(monthStr))
    .toArray();
};

export const getAttendanceForMonthPaginated = async (employeeId: number, monthStr: string, page: number, pageSize: number): Promise<{items: Attendance[], total: number}> => {
  const query = db.attendance.where('employeeId').equals(employeeId).and(rec => rec.date.startsWith(monthStr));
  const total = await query.count();
  const items = await query.offset((page - 1) * pageSize).limit(pageSize).toArray();
  return { items, total };
};

export const addTransaction = async (tx: Omit<Transaction, 'id'>): Promise<number> => {
  if (tx.advanceAmount <= 0) {
    throw new Error('Advance amount must be positive.');
  }
  return await db.transactions.add(tx);
};

export const deleteTransaction = async (id: number): Promise<void> => {
  await db.transactions.delete(id);
};

export const getTransactionsForMonth = async (employeeId: number, monthStr: string): Promise<Transaction[]> => {
  return await db.transactions
    .where('[employeeId+monthPaid]')
    .equals([employeeId, monthStr])
    .toArray();
};

// ==========================================
// Data Hydration Queries
// ==========================================

export interface HydratedEmployeeProfile {
  employee: Employee;
  attendance: Attendance[];
  transactions: Transaction[];
  salaryBreakdown: SalaryBreakdown;
}

/**
 * Hydrates a single employee with complete attendance, transactions, and salary breakdown.
 */
export const hydrateEmployeeProfile = async (
  employeeId: number,
  monthStr: string // YYYY-MM
): Promise<HydratedEmployeeProfile | undefined> => {
  const employee = await db.employees.get(employeeId);
  if (!employee) return undefined;

  const attendance = await getAttendanceForMonth(employeeId, monthStr);
  const transactions = await getTransactionsForMonth(employeeId, monthStr);

  const salaryBreakdown = computeSalaryBreakdown(
    employee.baseSalary,
    monthStr,
    attendance,
    transactions
  );

  return {
    employee,
    attendance,
    transactions,
    salaryBreakdown,
  };
};

export interface CompanyDashboardMetrics {
  totalEmployees: number;
  totalBasePayout: number; // Sum of base salaries
  totalActualPayout: number; // Sum of final net salaries
  averageAttendanceRate: number; // Percentage
  totalAdvancesGiven: number; // Sum of advanceAmount
}

export interface HydratedCompanyProfile {
  company: Company;
  monthStr: string;
  employees: HydratedEmployeeProfile[];
  metrics: CompanyDashboardMetrics;
}

/**
 * Gathers all company employees and aggregates metrics for the dashboard view.
 */
export const hydrateCompanyProfile = async (
  companyId: number,
  monthStr: string, // YYYY-MM
  page: number = 1,
  pageSize: number = 50
): Promise<HydratedCompanyProfile | undefined> => {
  const company = await db.companies.get(companyId);
  if (!company) return undefined;

  const { items: employees, total: totalEmployees } = await getEmployeesPaginated(companyId, page, pageSize);
  const hydratedEmployees: HydratedEmployeeProfile[] = [];

  let totalActualPayout = 0;
  let totalBasePayout = 0;
  let totalAdvancesGiven = 0;
  let totalAttendedDays = 0;

  for (const emp of employees) {
    if (emp.id) {
      const profile = await hydrateEmployeeProfile(emp.id, monthStr);
      if (profile) {
        hydratedEmployees.push(profile);
        totalActualPayout += profile.salaryBreakdown.netSalary;
        totalBasePayout += emp.baseSalary;
        totalAdvancesGiven += profile.salaryBreakdown.totalAdvances;
        totalAttendedDays += profile.salaryBreakdown.daysAttended;
      }
    }
  }

  // Calculate average attendance rate as a percentage of total calendar days
  let averageAttendanceRate = 0;
  if (totalEmployees > 0 && hydratedEmployees.length > 0) {
    const daysInMonth = hydratedEmployees[0].salaryBreakdown.totalDaysInMonth;
    const maxPossibleDays = totalEmployees * daysInMonth;
    averageAttendanceRate = maxPossibleDays > 0 ? (totalAttendedDays / maxPossibleDays) * 100 : 0;
  }

  return {
    company,
    monthStr,
    employees: hydratedEmployees,
    metrics: {
      totalEmployees,
      totalBasePayout,
      totalActualPayout,
      averageAttendanceRate,
      totalAdvancesGiven,
    },
  };
};
