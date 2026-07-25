/**
 * EMS — Centralised Validation Utilities
 * All business-rule validators return { valid: boolean; error?: string }
 */

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const ok = (): ValidationResult => ({ valid: true });
const fail = (error: string): ValidationResult => ({ valid: false, error });

// ─── Date helpers ────────────────────────────────────────────────────────────

/** Returns today's date string in YYYY-MM-DD */
export const todayDateStr = (): string => new Date().toISOString().split('T')[0];

/** Returns current month string in YYYY-MM */
export const currentMonthStr = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** True if date string (YYYY-MM-DD) is in the future relative to today */
export const isFutureDate = (dateStr: string): boolean => dateStr > todayDateStr();

/** True if date string (YYYY-MM-DD) is a real calendar date */
export const isValidDate = (dateStr: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) && d.toISOString().split('T')[0] === dateStr;
};

/** True if month string (YYYY-MM) is valid */
export const isValidMonth = (monthStr: string): boolean => {
  if (!/^\d{4}-\d{2}$/.test(monthStr)) return false;
  const [year, month] = monthStr.split('-').map(Number);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
};

// ─── Company Validators ───────────────────────────────────────────────────────

/**
 * Indian GST number format: 15 characters
 * 2-digit state code + 10-char PAN + 1 entity digit + 1 char (Z) + 1 check char
 * Example: 27AAPFU0939F1ZV
 */
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const validateCompanyName = (name: string): ValidationResult => {
  const trimmed = name.trim();
  if (!trimmed) return fail('Company name is required.');
  if (trimmed.length < 2) return fail('Company name must be at least 2 characters.');
  if (trimmed.length > 100) return fail('Company name cannot exceed 100 characters.');
  if (!/^[a-zA-Z0-9 &.,\-()/']+$/.test(trimmed))
    return fail('Company name contains invalid characters. Allowed: letters, numbers, spaces, & . , - ( ) / \'');
  return ok();
};

export const validateGstNumber = (gst: string): ValidationResult => {
  const trimmed = gst.trim().toUpperCase();
  if (!trimmed) return fail('GST Number is required.');
  if (trimmed.length !== 15) return fail('GST number must be exactly 15 characters.');
  if (!GST_REGEX.test(trimmed)) return fail('Invalid GST format. Expected: 27AAPFU0939F1ZV (state code + PAN + suffix).');
  return ok();
};

export const validateCompanyDetails = (details: string): ValidationResult => {
  if (details.length > 500) return fail('Description cannot exceed 500 characters.');
  return ok();
};

// ─── Employee Validators ──────────────────────────────────────────────────────

export const validateEmployeeName = (name: string): ValidationResult => {
  const trimmed = name.trim();
  if (!trimmed) return fail('Employee name is required.');
  if (trimmed.length < 2) return fail('Employee name must be at least 2 characters.');
  if (trimmed.length > 100) return fail('Employee name cannot exceed 100 characters.');
  if (!/^[a-zA-Z\s.\-]+$/.test(trimmed))
    return fail('Employee name can only contain letters, spaces, dots, and hyphens.');
  return ok();
};

export const validateAadharCard = (aadhar: string): ValidationResult => {
  if (!aadhar) return fail('Aadhar Card number is required.');
  if (!/^\d{12}$/.test(aadhar)) return fail('Aadhar Card must be exactly 12 numeric digits (no spaces or dashes).');
  // Verhoeff algorithm check is complex; basic format check is sufficient for this app
  return ok();
};

export const validateBaseSalary = (salary: string): ValidationResult => {
  if (!salary.trim()) return fail('Base monthly salary is required.');
  const num = Number(salary);
  if (isNaN(num)) return fail('Salary must be a valid number.');
  if (num <= 0) return fail('Salary must be greater than ₹0.');
  if (num > 10_000_000) return fail('Salary cannot exceed ₹1,00,00,000 (1 Crore).');
  if (!/^\d+(\.\d{1,2})?$/.test(salary.trim())) return fail('Salary can have at most 2 decimal places.');
  return ok();
};

export const validatePhotoUrl = (url: string): ValidationResult => {
  if (!url.trim()) return ok(); // Optional
  try {
    const parsed = new URL(url.trim());
    if (!['http:', 'https:'].includes(parsed.protocol))
      return fail('Photo URL must start with http:// or https://');
    const ext = parsed.pathname.split('.').pop()?.toLowerCase();
    if (ext && !['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif'].includes(ext)) {
      // Not a hard error, some URLs don't have extensions
    }
  } catch {
    return fail('Photo URL is not a valid URL. Example: https://example.com/photo.jpg');
  }
  return ok();
};

export const validateAddress = (address: string): ValidationResult => {
  if (address.trim().length > 500) return fail('Address cannot exceed 500 characters.');
  return ok();
};

// ─── Advance / Transaction Validators ────────────────────────────────────────

export const validateAdvanceAmount = (amount: string, maxSalary?: number): ValidationResult => {
  if (!amount.trim()) return fail('Advance amount is required.');
  const num = Number(amount);
  if (isNaN(num) || !isFinite(num)) return fail('Advance amount must be a valid number.');
  if (num <= 0) return fail('Advance amount must be greater than ₹0.');
  if (num > 1_000_000) return fail('Advance amount cannot exceed ₹10,00,000 per transaction.');
  if (maxSalary !== undefined && num > maxSalary)
    return fail(`Advance (₹${num.toFixed(2)}) cannot exceed the employee's base salary (₹${maxSalary.toFixed(2)}).`);
  if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) return fail('Amount can have at most 2 decimal places.');
  return ok();
};

export const validateTransactionDate = (dateStr: string): ValidationResult => {
  if (!dateStr) return fail('Transaction date is required.');
  if (!isValidDate(dateStr)) return fail('Transaction date is not a valid calendar date.');
  if (isFutureDate(dateStr)) return fail('Transaction date cannot be in the future.');
  const year = Number(dateStr.split('-')[0]);
  if (year < 2000) return fail('Transaction date cannot be before the year 2000.');
  return ok();
};

export const validateDeductionMonth = (monthStr: string, txDateStr: string): ValidationResult => {
  if (!monthStr) return fail('Deduction payroll month is required.');
  if (!isValidMonth(monthStr)) return fail('Deduction month is not a valid YYYY-MM value.');
  const txMonth = txDateStr.substring(0, 7); // YYYY-MM from the transaction date
  if (monthStr < txMonth)
    return fail('Deduction month cannot be earlier than the transaction date month.');
  // Optionally: warn if deduction month is more than 6 months ahead
  const txDate = new Date(txDateStr);
  const maxFuture = new Date(txDate);
  maxFuture.setMonth(maxFuture.getMonth() + 6);
  const [y, m] = monthStr.split('-').map(Number);
  const deductionDate = new Date(y, m - 1);
  if (deductionDate > maxFuture)
    return fail('Deduction month cannot be more than 6 months after the advance date.');
  return ok();
};

// ─── Run multiple validators and return the first failure ────────────────────
export const runValidations = (...results: ValidationResult[]): ValidationResult => {
  for (const r of results) {
    if (!r.valid) return r;
  }
  return ok();
};
