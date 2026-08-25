import * as xlsx from 'xlsx';

export interface ParsedCourseResult {
  courseCode: string;
  creditUnit: number;
  grade: string;
}

export interface ParsedStudentRow {
  matricNo: string;
  name: string;
  tcl: number;
  gp: number;
  gpa: number;
  srt: string;
  cgpa: number;
  remarks: string;
  carryOver: string;
  courses: ParsedCourseResult[];
}

export interface ParseResult {
  success: boolean;
  data: ParsedStudentRow[];
  diagnostics?: string;
}

function scoreToGrade(val: string): string {
  const clean = val.trim().toUpperCase();
  if (['A', 'B', 'C', 'D', 'E', 'F'].includes(clean)) {
    return clean;
  }
  const num = parseFloat(clean);
  if (!isNaN(num)) {
    if (num >= 70) return 'A';
    if (num >= 60) return 'B';
    if (num >= 50) return 'C';
    if (num >= 45) return 'D';
    if (num >= 40) return 'E';
    return 'F';
  }
  return clean;
}

function isCourseHeader(headerStr: string): boolean {
  const clean = headerStr.toUpperCase().trim();
  // Match standard university course codes e.g. "MTH 211", "CSC 211 (3)", "GSS 212", "STAT 212", "PHY 212"
  if (/^[A-Z]{2,5}\s*\d{3}/i.test(clean) || /\b[A-Z]{2,5}\s*\d{3}\b/i.test(clean)) {
    return true;
  }
  return false;
}

const EXACT_METADATA_WORDS = [
  'SN', 'S/N', 'S/NO', 'NO', 'NO.', '#', 'INDEX',
  'NAME', 'NAMES', 'STUDENT NAME', 'STUDENTS NAME', 'STUDENT\'S NAME', 'FULL NAME', 'FULLNAME',
  'REG NO', 'REG. NO', 'REGNO', 'MATRIC', 'MATRIC NO', 'MATRIC. NO', 'REGISTRATION NO', 'MATRICULATION NO', 'REG. NO./CODE NO. CH', 'REG. NO./CODE NO.', 'CODE NO.',
  'GENDER', 'SEX',
  'CURRENT', 'CUMULATIVE', 'CUMMULATIVE', 'PREVIOUS', 'SUMMARY', 'TOTAL', 'SUBTOTAL',
  'TCL', 'TCU', 'T.C.L', 'T.C.U', 'TCC',
  'GP', 'TGP', 'T.G.P', 'G.P',
  'GPA', 'G.P.A', 'SGPA', 'S.G.P.A',
  'CGPA', 'C.G.P.A', 'WGPA',
  'SRT', 'S.R.T',
  'REMARK', 'REMARKS', 'CLASS OF DEGREE', 'STATUS', 'DECISION', 'PASS', 'FAIL', 'PASSED', 'FAILED',
  'CARRY OVER', 'CARRYOVER', 'C/O', 'CO', 'FAILED COURSES', 'OUTSTANDING', 'CARRY OVER COURSES',
  'SIGNATURE', 'SIGN', 'DATE'
];

function isMetadataColumn(headerStr: string, colIndex?: number): boolean {
  // Cell reference Y is 24, Z is 25, AA is 26, AE is 30
  if (colIndex === 24 || colIndex === 25 || colIndex === 26 || colIndex === 30) return true;

  const clean = headerStr.toUpperCase().trim();
  if (!clean) return true;

  // If header matches a standard course code pattern, it is a COURSE, NOT metadata
  if (isCourseHeader(clean)) {
    return false;
  }

  const normalized = clean.replace(/[\r\n\t]/g, ' ').replace(/[^A-Z0-9\/]/g, '').trim();
  if (!normalized) return true;

  for (const kw of EXACT_METADATA_WORDS) {
    const kwNorm = kw.toUpperCase().replace(/[^A-Z0-9\/]/g, '');
    if (normalized === kwNorm || (kwNorm.length >= 3 && normalized.includes(kwNorm))) {
      return true;
    }
  }

  if (/CURRENT|CUMULATIVE|CUMMULATIVE|PREVIOUS|SUMMARY|TOTAL|REMARK|DECISION|CARRY\s*OVER/i.test(clean)) {
    return true;
  }

  return false;
}

function getColumnType(headerStr: string, colIndex?: number): string {
  if (colIndex === 24) return 'TCL';  // Cell reference Y (Total Credit Load / Units)
  if (colIndex === 25) return 'GP';   // Cell reference Z (Total Grade Points)
  if (colIndex === 26) return 'GPA';  // Cell reference AA (GPA)
  if (colIndex === 30) return 'CGPA'; // Cell reference AE (CGPA)

  const clean = headerStr.toUpperCase().trim();

  if (isCourseHeader(clean)) {
    return 'COURSE';
  }

  const normalized = clean.replace(/[\r\n\t]/g, ' ').replace(/[^A-Z0-9\/]/g, '').trim();

  if (normalized.includes('CGPA') || normalized.includes('CUMULATIVE') || normalized.includes('CUMMULATIVE')) {
    return 'CGPA';
  }
  if (normalized.includes('GPA') || normalized.includes('CURRENTGPA') || normalized === 'SGPA') {
    return 'GPA';
  }
  if (['NAME', 'NAMES', 'STUDENTNAME', 'FULLNAME', 'CANDIDATENAME'].some(p => normalized.includes(p))) {
    return 'NAME';
  }
  if (['REGNO', 'REG.NO', 'MATRIC', 'MATRICNO', 'REGISTRATIONNO', 'MATRICULATIONNO', 'REG_NO', 'MATRIC_NO', 'REG'].some(p => normalized.includes(p.replace(/[^A-Z0-9\/]/g, '')))) {
    return 'MATRIC';
  }
  if (['TCL', 'TCU', 'TOTALCREDIT', 'CREDITUNITS', 'TCC'].some(p => normalized.includes(p))) {
    return 'TCL';
  }
  if (['GP', 'TGP', 'TOTALGRADEPOINTS', 'GRADEPOINTS'].some(p => normalized === p || normalized === 'CURRENTGP')) {
    return 'GP';
  }
  if (normalized === 'SRT') {
    return 'SRT';
  }
  if (normalized.includes('REMARK') || normalized.includes('DECISION') || normalized.includes('STATUS')) {
    return 'REMARKS';
  }
  if (normalized.includes('CARRYOVER') || normalized === 'CO' || normalized === 'C/O' || normalized.includes('CURRENT') || normalized.includes('PREVIOUS') || normalized.includes('SUMMARY')) {
    return 'CARRYOVER';
  }
  if (['SN', 'S/N', 'S/NO', 'NO', 'NO.', '#', 'INDEX'].some(p => normalized === p.replace(/[^A-Z0-9\/]/g, ''))) {
    return 'SN';
  }

  return 'COURSE';
}

function isSummaryOrHeaderRowText(str: string): boolean {
  const clean = str.toUpperCase().trim();
  if (!clean) return true;
  
  const rejectLabels = [
    'S/N', 'SN', 'S/NO', 'NAME', 'NAMES', 'STUDENT NAME', 'REG. NO', 'REG NO', 
    'MATRIC NO', 'MATRIC NO.', 'REG. NO./CODE NO. CH', 'REG. NO./CODE NO.', 'CODE NO.', 'REG. NO.',
    'TOTAL', 'TOTAL PASSED', 'TOTAL FAILED', 'PERCENTAGE', 'PERCENTAGE PASSED',
    'SUMMARY', 'REMARKS', 'DECISION', 'STATUS', 'HOD', 'DEAN', 'SIGNATURE',
    'MICHAEL OKPARA', 'UNIVERSITY', 'COLLEGE', 'DEPARTMENT', 'SESSION', 'SEMESTER',
    'CARRY OVER', 'CARRYOVER', 'C/O', 'CO', 'CU', 'TCL', 'GP', 'GPA', 'CGPA'
  ];

  const norm = clean.replace(/[^A-Z0-9\/]/g, '');
  for (const label of rejectLabels) {
    const labelNorm = label.toUpperCase().replace(/[^A-Z0-9\/]/g, '');
    if (norm === labelNorm) return true;
  }

  return false;
}

export function parseExcelBuffer(buffer: Buffer): ParseResult {
  try {
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return { success: false, data: [], diagnostics: 'Workbook contains no sheets.' };
    }

    let sheetName = workbook.SheetNames[0];
    for (const sName of workbook.SheetNames) {
      if (sName.toUpperCase().includes('RESULT') || sName.toUpperCase().includes('SHEET1')) {
        sheetName = sName;
        break;
      }
    }

    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      return { success: false, data: [], diagnostics: `Sheet "${sheetName}" not found.` };
    }

    const matrix: any[][] = xlsx.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
    if (!matrix || matrix.length === 0) {
      return { success: false, data: [], diagnostics: 'Sheet is empty.' };
    }

    // Step 1: Find Header Row
    let maxHeaderScore = -1;
    let headerRowIndex = -1;

    for (let r = 0; r < Math.min(25, matrix.length); r++) {
      const row = matrix[r];
      if (!Array.isArray(row)) continue;
      
      let score = 0;
      for (const cell of row) {
        const cellStr = cell?.toString().toUpperCase().trim() || '';
        if (!cellStr) continue;

        if (EXACT_METADATA_WORDS.some(p => cellStr.includes(p))) {
          score += 2;
        }
        if (/^[A-Z]{2,5}\s*\d{3}/.test(cellStr)) {
          score += 3;
        }
      }

      if (score > maxHeaderScore && score >= 2) {
        maxHeaderScore = score;
        headerRowIndex = r;
      }
    }

    if (headerRowIndex === -1) {
      headerRowIndex = 0;
    }

    const headerRow = matrix[headerRowIndex] || [];
    
    // Step 2: Check if row after header is credit units
    let creditUnitRowIndex = -1;
    if (headerRowIndex + 1 < matrix.length) {
      const nextRow = matrix[headerRowIndex + 1];
      let numCount = 0;
      for (const cell of nextRow) {
        const val = parseInt(cell?.toString().trim(), 10);
        if (!isNaN(val) && val >= 1 && val <= 12) {
          numCount++;
        }
      }
      if (numCount >= 2) {
        creditUnitRowIndex = headerRowIndex + 1;
      }
    }

    // Step 3: Classify Columns
    const columnMap: { index: number; type: string; key: string; courseCode: string; creditUnit: number }[] = [];
    
    for (let c = 0; c < headerRow.length; c++) {
      const cellVal = headerRow[c]?.toString().trim() || '';
      const isMeta = isMetadataColumn(cellVal, c);

      if (isMeta) {
        const colType = getColumnType(cellVal, c);
        columnMap.push({
          index: c,
          type: colType,
          key: cellVal,
          courseCode: '',
          creditUnit: 0
        });
      } else {
        // Course column
        let courseCode = cellVal.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        let creditUnit = 3; // Default

        const match = courseCode.match(/(.*?)\s*[\(\[\{](\d+)\s*(?:CU|U|UNIT|UNITS)?[\)\]\}]/i);
        if (match) {
          courseCode = match[1].trim();
          creditUnit = parseInt(match[2], 10);
        } else {
          if (creditUnitRowIndex !== -1 && matrix[creditUnitRowIndex]?.[c]) {
            const parsedCu = parseInt(matrix[creditUnitRowIndex][c]?.toString().trim(), 10);
            if (!isNaN(parsedCu) && parsedCu > 0) {
              creditUnit = parsedCu;
            }
          }
        }

        columnMap.push({
          index: c,
          type: 'COURSE',
          key: cellVal,
          courseCode,
          creditUnit
        });
      }
    }

    const dataStartRow = creditUnitRowIndex !== -1 ? creditUnitRowIndex + 1 : headerRowIndex + 1;
    const parsedRows: ParsedStudentRow[] = [];

    const matricCol = columnMap.find(col => col.type === 'MATRIC');

    for (let r = dataStartRow; r < matrix.length; r++) {
      const row = matrix[r];
      if (!Array.isArray(row) || row.length === 0) continue;

      let matricNo = '';

      // Priority 1: Check designated matric column
      if (matricCol && row[matricCol.index]) {
        const candidate = row[matricCol.index]?.toString().trim();
        if (candidate && !isSummaryOrHeaderRowText(candidate)) {
          matricNo = candidate;
        }
      }

      // Priority 2: Search row cells for matric pattern
      if (!matricNo) {
        for (let c = 0; c < row.length; c++) {
          const cellStr = row[c]?.toString().trim() || '';
          if (cellStr && !isSummaryOrHeaderRowText(cellStr)) {
            if (/[A-Z0-9]{2,8}\/[0-9]{2,4}\/[0-9]{3,8}/i.test(cellStr) || /\b\d{4}\/\d{4,6}\b/.test(cellStr) || /^[A-Z]{2,5}\/\d{2}\/\d{4,7}$/i.test(cellStr)) {
              matricNo = cellStr;
              break;
            }
          }
        }
      }

      // Priority 3: Fallback check column 2 or 1 for non-header student ID
      if (!matricNo) {
        for (const colIdx of [2, 1, 0, 3]) {
          if (row[colIdx]) {
            const cellStr = row[colIdx]?.toString().trim() || '';
            if (cellStr && cellStr.length >= 4 && !isSummaryOrHeaderRowText(cellStr)) {
              if (!/^\d{1,3}$/.test(cellStr) && /[0-9]/.test(cellStr)) {
                matricNo = cellStr;
                break;
              }
            }
          }
        }
      }

      // Reject non-student rows (summary lines, headers, footers)
      if (!matricNo || isSummaryOrHeaderRowText(matricNo)) continue;

      let name = '';
      let tcl = 0;
      let gp = 0;
      let gpa = 0;
      let srt = '';
      let cgpa = 0;
      let remarks = '';
      let carryOver = '';
      const courses: ParsedCourseResult[] = [];

      // Check cell references Y (24), Z (25), AA (26) and AE (30) explicitly
      if (row[24] !== undefined && row[24] !== '') {
        const parsedTcl = parseFloat(row[24]?.toString().trim());
        if (!isNaN(parsedTcl)) tcl = parsedTcl;
      }
      if (row[25] !== undefined && row[25] !== '') {
        const parsedGp = parseFloat(row[25]?.toString().trim());
        if (!isNaN(parsedGp)) gp = parsedGp;
      }
      if (row[26] !== undefined && row[26] !== '') {
        const parsedGpa = parseFloat(row[26]?.toString().trim());
        if (!isNaN(parsedGpa)) gpa = parsedGpa;
      }
      if (row[30] !== undefined && row[30] !== '') {
        const parsedCgpa = parseFloat(row[30]?.toString().trim());
        if (!isNaN(parsedCgpa)) cgpa = parsedCgpa;
      }

      for (const col of columnMap) {
        const val = row[col.index]?.toString().trim() || '';

        switch (col.type) {
          case 'NAME':
            if (val && !isSummaryOrHeaderRowText(val)) name = val;
            break;
          case 'TCL':
            if (val) {
              const pTcl = parseFloat(val);
              if (!isNaN(pTcl)) tcl = pTcl;
            }
            break;
          case 'GP':
            if (val) {
              const pGp = parseFloat(val);
              if (!isNaN(pGp)) gp = pGp;
            }
            break;
          case 'GPA':
            if (val) {
              const pGpa = parseFloat(val);
              if (!isNaN(pGpa)) gpa = pGpa;
            }
            break;
          case 'SRT':
            srt = val;
            break;
          case 'CGPA':
            if (val) {
              const pCgpa = parseFloat(val);
              if (!isNaN(pCgpa)) cgpa = pCgpa;
            }
            break;
          case 'REMARKS':
            remarks = val;
            break;
          case 'CARRYOVER':
            carryOver = val;
            break;
          case 'COURSE':
            if (val && val !== '') {
              const grade = scoreToGrade(val);
              if (grade) {
                courses.push({
                  courseCode: col.courseCode,
                  creditUnit: col.creditUnit,
                  grade: grade
                });
              }
            }
            break;
        }
      }

      parsedRows.push({
        matricNo,
        name,
        tcl,
        gp,
        gpa,
        srt,
        cgpa,
        remarks,
        carryOver,
        courses
      });
    }

    if (parsedRows.length === 0) {
      const headerColsText = headerRow.filter((h: any) => h).join(' | ');
      return {
        success: false,
        data: [],
        diagnostics: `Detected header row at line ${headerRowIndex + 1}: [${headerColsText.substring(0, 150)}...], but found no student matriculation numbers in rows below.`
      };
    }

    return {
      success: true,
      data: parsedRows
    };
  } catch (err: any) {
    return {
      success: false,
      data: [],
      diagnostics: `Excel parse error: ${err.message || String(err)}`
    };
  }
}
