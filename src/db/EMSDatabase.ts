import Dexie, { type Table } from 'dexie';

export interface Agency {
  id?: number;
  name: string;
}

export interface Company {
  id?: number;
  name: string;
  details?: string; // kept optional for backward compatibility
  gstNumber?: string; // Optional Indian GST number (15-char)
}

export interface Employee {
  id?: number;
  companyId: number;
  name: string;
  address: string;
  aadharCard: string;
  photoUri: string;
  baseSalary: number; // Monthly Base Salary
}

export interface Attendance {
  id?: number;
  employeeId: number;
  date: string; // YYYY-MM-DD
  status: 'Present' | 'Absent' | 'Half Day';
}

export interface Transaction {
  id?: number;
  employeeId: number;
  date: string; // YYYY-MM-DD
  advanceAmount: number; // Amount given as advance
  monthPaid: string; // YYYY-MM (the month this advance is deducted from)
}

export class EMSDatabase extends Dexie {
  agencies!: Table<Agency, number>;
  companies!: Table<Company, number>;
  employees!: Table<Employee, number>;
  attendance!: Table<Attendance, number>;
  transactions!: Table<Transaction, number>;

  constructor() {
    super('EMSDatabase');

    // Version 1 — original schema
    this.version(1).stores({
      agencies: '++id, name',
      companies: '++id, name',
      employees: '++id, companyId, name, aadharCard',
      attendance: '++id, employeeId, date, [employeeId+date]',
      transactions: '++id, employeeId, date, monthPaid, [employeeId+monthPaid]'
    });

    // Version 2 — adds gstNumber index on companies
    this.version(2).stores({
      agencies: '++id, name',
      companies: '++id, name, gstNumber',
      employees: '++id, companyId, name, aadharCard',
      attendance: '++id, employeeId, date, [employeeId+date]',
      transactions: '++id, employeeId, date, monthPaid, [employeeId+monthPaid]'
    });
  }
}

export const db = new EMSDatabase();
