import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { HydratedCompanyProfile } from '../db/queries';

/**
 * Generates and downloads a highly styled, formula-driven Excel sheet for the company payroll.
 */
export const exportCompanyPayrollExcel = async (
  companyProfile: HydratedCompanyProfile,
  onProgress?: (percent: number) => void
): Promise<void> => {
  const { company, monthStr, employees } = companyProfile;

  // 1. Trigger Initial progress
  onProgress?.(10);
  await new Promise(r => setTimeout(r, 200));

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EMS Agentic Core';
  workbook.lastModifiedBy = 'EMS Agentic Core';
  workbook.created = new Date();
  workbook.modified = new Date();

  // 2. Setup styles and colors
  const primaryColor = 'FF1E293B'; // Dark Slate Blue / Charcoal Indigo
  const accentColor = 'FF4F46E5';  // Premium Indigo Accent
  const lightAccentColor = 'FFF0FDF4'; // Success Light Green Card
  const lightWarningColor = 'FFFDF2F8'; // Pinkish light card
  const zebraColor = 'FFFAFAFA';   // Ultra-light gray for striping

  // Define fonts
  const fontTitle = { name: 'Segoe UI', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  const fontSubtitle = { name: 'Segoe UI', size: 10, italic: true, color: { argb: 'FF94A3B8' } };
  const fontSectionHeader = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FF1E293B' } };
  const fontCardHeader = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF64748B' } };
  const fontCardValue = { name: 'Segoe UI', size: 18, bold: true, color: { argb: 'FF1E293B' } };
  const fontTableHeader = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  const fontBody = { name: 'Segoe UI', size: 10 };
  const fontBodyBold = { name: 'Segoe UI', size: 10, bold: true };
  // Define borders
  const thinBorder = {
    top: { style: 'thin' as const, color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin' as const, color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin' as const, color: { argb: 'FFE2E8F0' } }
  };
  const doubleBottomBorder = {
    bottom: { style: 'double' as const, color: { argb: 'FF1E293B' } },
    top: { style: 'thin' as const, color: { argb: 'FFE2E8F0' } }
  };

  // Define alignments
  const alignCenter = { vertical: 'middle' as const, horizontal: 'center' as const };
  const alignLeft = { vertical: 'middle' as const, horizontal: 'left' as const };
  const alignRight = { vertical: 'middle' as const, horizontal: 'right' as const };

  onProgress?.(30);
  await new Promise(r => setTimeout(r, 200));

  // =========================================================================
  // SHEET 1: DASHBOARD
  // =========================================================================
  const dashSheet = workbook.addWorksheet('Dashboard', {
    views: [{ showGridLines: false }]
  });

  // Set column widths
  dashSheet.columns = [
    { width: 3 },  // A
    { width: 22 }, // B
    { width: 22 }, // C
    { width: 5 },  // D
    { width: 22 }, // E
    { width: 22 }, // F
    { width: 3 }   // G
  ];

  // Header Banner
  dashSheet.mergeCells('B2:F3');
  const bannerCell = dashSheet.getCell('B2');
  bannerCell.value = `EMS PERFORMANCE DASHBOARD — ${company.name.toUpperCase()}`;
  bannerCell.font = fontTitle;
  bannerCell.alignment = alignCenter;
  bannerCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: primaryColor }
  };

  dashSheet.getRow(2).height = 25;
  dashSheet.getRow(3).height = 25;

  // Subtitle showing Month & Agency
  dashSheet.mergeCells('B4:F4');
  const subCell = dashSheet.getCell('B4');
  subCell.value = `Generated on ${new Date().toLocaleDateString()} | Payroll Month: ${monthStr} | Offline Synced Records`;
  subCell.font = fontSubtitle;
  subCell.alignment = alignCenter;

  // Section: Key Performance Indicators
  dashSheet.getCell('B6').value = 'Payroll & Attendance Overview';
  dashSheet.getCell('B6').font = fontSectionHeader;

  // Row heights for grid
  dashSheet.getRow(7).height = 20;
  dashSheet.getRow(8).height = 35;
  dashSheet.getRow(9).height = 20;

  // We have 4 KPI cards.
  // Card 1 (B7:C9): Total Employees
  dashSheet.mergeCells('B7:C7');
  dashSheet.getCell('B7').value = 'TOTAL STAFF';
  dashSheet.getCell('B7').font = fontCardHeader;
  dashSheet.getCell('B7').alignment = alignCenter;
  
  dashSheet.mergeCells('B8:C9');
  const card1Val = dashSheet.getCell('B8');
  // Formula: Count names on Sheet 2 starting at row 4
  card1Val.value = { formula: `COUNTA('Employee Records'!B4:B${employees.length + 3})` };
  card1Val.font = fontCardValue;
  card1Val.alignment = alignCenter;

  // Card 2 (E7:F9): Gross Budget Payout
  dashSheet.mergeCells('E7:F7');
  dashSheet.getCell('E7').value = 'GROSS BUDGETED PAYROLL';
  dashSheet.getCell('E7').font = fontCardHeader;
  dashSheet.getCell('E7').alignment = alignCenter;

  dashSheet.mergeCells('E8:F9');
  const card2Val = dashSheet.getCell('E8');
  card2Val.value = { formula: `SUM('Employee Records'!G4:G${employees.length + 3})` };
  card2Val.font = fontCardValue;
  card2Val.alignment = alignCenter;
  card2Val.numFmt = '$#,##0.00';

  // Apply card borders & backgrounds
  const applyCardStyle = (startCol: number, endCol: number, startRow: number, endRow: number, bgColor: string) => {
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const cell = dashSheet.getCell(r, c);
        cell.border = thinBorder;
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: bgColor }
        };
      }
    }
  };

  applyCardStyle(2, 3, 7, 9, 'FFFFFFFF');
  applyCardStyle(5, 6, 7, 9, 'FFFFFFFF');

  // KPI Row 2
  dashSheet.getRow(11).height = 20;
  dashSheet.getRow(12).height = 35;
  dashSheet.getRow(13).height = 20;

  // Card 3 (B11:C13): Final Actual Net Payout
  dashSheet.mergeCells('B11:C11');
  dashSheet.getCell('B11').value = 'ACTUAL DISBURSED PAYOUT (NET)';
  dashSheet.getCell('B11').font = fontCardHeader;
  dashSheet.getCell('B11').alignment = alignCenter;

  dashSheet.mergeCells('B12:C13');
  const card3Val = dashSheet.getCell('B12');
  card3Val.value = { formula: `SUM('Employee Records'!I4:I${employees.length + 3})` };
  card3Val.font = fontCardValue;
  card3Val.alignment = alignCenter;
  card3Val.numFmt = '$#,##0.00';

  // Card 4 (E11:F13): Total Deducted Advances
  dashSheet.mergeCells('E11:F11');
  dashSheet.getCell('E11').value = 'TOTAL ADVANCES / RECOVERIES';
  dashSheet.getCell('E11').font = fontCardHeader;
  dashSheet.getCell('E11').alignment = alignCenter;

  dashSheet.mergeCells('E12:F13');
  const card4Val = dashSheet.getCell('E12');
  card4Val.value = { formula: `SUM('Employee Records'!H4:H${employees.length + 3})` };
  card4Val.font = fontCardValue;
  card4Val.alignment = alignCenter;
  card4Val.numFmt = '$#,##0.00';

  applyCardStyle(2, 3, 11, 13, lightAccentColor); // Soft green for payout
  applyCardStyle(5, 6, 11, 13, lightWarningColor); // Soft pink for deductions

  // Section: Metrics & Summary Table
  dashSheet.getCell('B15').value = 'Key Metrics Analysis';
  dashSheet.getCell('B15').font = fontSectionHeader;

  // Table header
  dashSheet.getRow(16).height = 25;
  const headerCols = ['Metric Description', 'Formula Value', 'Target Status'];
  headerCols.forEach((text, i) => {
    const cell = dashSheet.getCell(16, i + 2);
    cell.value = text;
    cell.font = fontTableHeader;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: primaryColor }
    };
    cell.alignment = alignCenter;
    cell.border = thinBorder;
  });

  // Row 1: Average Attendance Days
  dashSheet.getRow(17).height = 22;
  const cMetric1 = dashSheet.getCell('B17');
  cMetric1.value = 'Average Attendance Days (Avg)';
  cMetric1.font = fontBody;
  cMetric1.alignment = alignLeft;
  cMetric1.border = thinBorder;

  const cValue1 = dashSheet.getCell('C17');
  cValue1.value = { formula: `AVERAGE('Employee Records'!E4:E${employees.length + 3})` };
  cValue1.font = fontBodyBold;
  cValue1.alignment = alignRight;
  cValue1.numFmt = '0.0 "Days"';
  cValue1.border = thinBorder;

  const cStatus1 = dashSheet.getCell('D17');
  cStatus1.value = { formula: `IF(C17>=20,"Optimal","Check Attendance")` };
  cStatus1.font = fontBody;
  cStatus1.alignment = alignCenter;
  cStatus1.border = thinBorder;

  // Row 2: Advance Recovery Rate
  dashSheet.getRow(18).height = 22;
  const cMetric2 = dashSheet.getCell('B18');
  cMetric2.value = 'Advance Recovery Rate (%)';
  cMetric2.font = fontBody;
  cMetric2.alignment = alignLeft;
  cMetric2.border = thinBorder;

  const cValue2 = dashSheet.getCell('C18');
  cValue2.value = { formula: `IF(E8>0, E12/E8, 0)` };
  cValue2.font = fontBodyBold;
  cValue2.alignment = alignRight;
  cValue2.numFmt = '0.0%';
  cValue2.border = thinBorder;

  const cStatus2 = dashSheet.getCell('D18');
  cStatus2.value = { formula: `IF(C18>0.3,"High Advances","Normal Deductions")` };
  cStatus2.font = fontBody;
  cStatus2.alignment = alignCenter;
  cStatus2.border = thinBorder;

  onProgress?.(60);
  await new Promise(r => setTimeout(r, 200));

  // =========================================================================
  // SHEET 2: EMPLOYEE RECORDS
  // =========================================================================
  const empSheet = workbook.addWorksheet('Employee Records', {
    views: [{ showGridLines: true }]
  });

  // Table setup
  empSheet.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Employee Name', key: 'name', width: 22 },
    { header: 'Base Monthly Salary', key: 'baseSalary', width: 20 },
    { header: 'Days In Month', key: 'totalDays', width: 14 },
    { header: 'Days Attended', key: 'daysAttended', width: 14 },
    { header: 'Daily Wage (Formula)', key: 'dailyWage', width: 20 },
    { header: 'Gross Salary (Formula)', key: 'grossSalary', width: 20 },
    { header: 'Advances Deducted', key: 'advances', width: 20 },
    { header: 'Net Payable (Formula)', key: 'netSalary', width: 20 },
  ];

  // Set Title Row
  empSheet.insertRow(1, []);
  empSheet.getRow(1).height = 30;
  empSheet.mergeCells('A1:I1');
  const empTitle = empSheet.getCell('A1');
  empTitle.value = `EMPLOYEE PAYROLL LEDGER — ${company.name.toUpperCase()} (${monthStr})`;
  empTitle.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FF1E293B' } };
  empTitle.alignment = alignLeft;

  // Insert spacing
  empSheet.insertRow(2, []);
  empSheet.getRow(2).height = 10;

  // Table Headers Styling
  const headerRow = empSheet.getRow(3);
  headerRow.height = 25;
  for (let col = 1; col <= 9; col++) {
    const cell = headerRow.getCell(col);
    cell.font = fontTableHeader;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: accentColor }
    };
    cell.border = thinBorder;
    cell.alignment = alignCenter;
  }

  // Populate Employee rows
  employees.forEach((profile, index) => {
    const rowNum = index + 4; // Data rows start at row 4
    const emp = profile.employee;
    const calc = profile.salaryBreakdown;

    // We write formulas for:
    // Daily Wage (F) = C / D
    // Gross Salary (G) = F * E
    // Net Salary (I) = MAX(0, G - H)

    const values = [
      emp.id || index + 1,
      emp.name,
      calc.monthlySalary,
      calc.totalDaysInMonth,
      calc.daysAttended,
      { formula: `C${rowNum}/D${rowNum}` }, // Daily Wage
      { formula: `F${rowNum}*E${rowNum}` }, // Gross Salary
      calc.totalAdvances,
      { formula: `MAX(0, G${rowNum}-H${rowNum})` } // Net Salary
    ];

    const row = empSheet.addRow(values);
    row.height = 20;

    // Apply alternate striping and alignments
    const isEven = index % 2 === 0;
    const rowBgColor = isEven ? 'FFFFFFFF' : zebraColor;

    for (let col = 1; col <= 9; col++) {
      const cell = row.getCell(col);
      cell.font = fontBody;
      cell.border = thinBorder;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: rowBgColor }
      };

      // Set formats and alignments
      if (col === 1 || col === 4 || col === 5) {
        cell.alignment = alignCenter;
      } else if (col === 2) {
        cell.alignment = alignLeft;
      } else {
        cell.alignment = alignRight;
        cell.numFmt = '$#,##0.00';
      }
    }
  });

  onProgress?.(80);
  await new Promise(r => setTimeout(r, 200));

  // Add Summary Total Row at the bottom of Sheet 2
  const totalRowNum = employees.length + 4;
  empSheet.getRow(totalRowNum).height = 24;

  const totalRowValues = [
    'TOTALS',
    '',
    { formula: `SUM(C4:C${totalRowNum - 1})` },
    '',
    { formula: `SUM(E4:E${totalRowNum - 1})` },
    '',
    { formula: `SUM(G4:G${totalRowNum - 1})` },
    { formula: `SUM(H4:H${totalRowNum - 1})` },
    { formula: `SUM(I4:I${totalRowNum - 1})` }
  ];

  const totalRow = empSheet.addRow(totalRowValues);

  for (let col = 1; col <= 9; col++) {
    const cell = totalRow.getCell(col);
    cell.font = fontBodyBold;
    cell.border = doubleBottomBorder;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' } // Light gray fill for total row
    };

    if (col === 1) {
      cell.alignment = alignLeft;
    } else if (col === 3 || col === 5 || col === 7 || col === 8 || col === 9) {
      cell.alignment = col === 5 ? alignCenter : alignRight;
      if (col !== 5) cell.numFmt = '$#,##0.00';
    } else {
      cell.alignment = alignCenter;
    }
  }

  onProgress?.(95);
  await new Promise(r => setTimeout(r, 200));

  // 3. Write Excel Workbook to Buffer and download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const filename = `${company.name.replace(/\s+/g, '_')}_Payroll_${monthStr}.xlsx`;
  saveAs(blob, filename);

  onProgress?.(100);
};
