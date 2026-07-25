/**
 * Computes the total calendar days in a given month (YYYY-MM format).
 * E.g., "2026-06" returns 30.
 */
export const getDaysInMonth = (yearMonthStr: string): number => {
  const [year, month] = yearMonthStr.split('-').map(Number);
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return 30; // Fallback default
  }
  // Passing 0 as day returns the last day of the prior month, i.e., the target month.
  return new Date(year, month, 0).getDate();
};

/**
 * Calculates the daily wage rate.
 * Formula: Daily_Wage = Monthly_Salary / Total_Days_In_Month
 */
export const calculateDailyWage = (monthlySalary: number, totalDaysInMonth: number): number => {
  if (totalDaysInMonth <= 0) return 0;
  return monthlySalary / totalDaysInMonth;
};

/**
 * Computes total days attended based on attendance records.
 * - Present = 1.0
 * - Half Day = 0.5
 * - Absent = 0.0
 */
export const calculateDaysAttended = (attendanceRecords: { status: 'Present' | 'Absent' | 'Half Day' }[]): number => {
  return attendanceRecords.reduce((sum, record) => {
    if (record.status === 'Present') return sum + 1.0;
    if (record.status === 'Half Day') return sum + 0.5;
    return sum;
  }, 0);
};

/**
 * Calculates the gross earned salary before advance deductions.
 * Formula: Gross_Earned = Daily_Wage * Days_Attended
 */
export const calculateGrossSalary = (dailyWage: number, daysAttended: number): number => {
  return dailyWage * daysAttended;
};

/**
 * Calculates the net payable salary after advances.
 * Formula: Net_Salary = Gross_Earned - Advances
 */
export const calculateNetSalary = (grossSalary: number, totalAdvances: number): number => {
  return Math.max(0, grossSalary - totalAdvances);
};

/**
 * Master function to calculate full salary breakdown for an employee in a given month.
 */
export interface SalaryBreakdown {
  monthlySalary: number;
  totalDaysInMonth: number;
  daysAttended: number;
  dailyWage: number;
  grossSalary: number;
  totalAdvances: number;
  netSalary: number;
}

export const computeSalaryBreakdown = (
  monthlySalary: number,
  yearMonthStr: string,
  attendanceRecords: { status: 'Present' | 'Absent' | 'Half Day' }[],
  advanceTransactions: { advanceAmount: number }[]
): SalaryBreakdown => {
  const totalDaysInMonth = getDaysInMonth(yearMonthStr);
  const daysAttended = calculateDaysAttended(attendanceRecords);
  const dailyWage = calculateDailyWage(monthlySalary, totalDaysInMonth);
  const grossSalary = calculateGrossSalary(dailyWage, daysAttended);
  const totalAdvances = advanceTransactions.reduce((sum, tx) => sum + tx.advanceAmount, 0);
  const netSalary = calculateNetSalary(grossSalary, totalAdvances);

  return {
    monthlySalary,
    totalDaysInMonth,
    daysAttended,
    dailyWage,
    grossSalary,
    totalAdvances,
    netSalary,
  };
};
