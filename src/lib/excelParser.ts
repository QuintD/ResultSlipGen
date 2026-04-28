import * as xlsx from 'xlsx';

export interface ParsedCourseResult {
  courseCode: string;
  creditUnit: number;
  grade: string;
}

export interface ParsedStudentRow {
  matricNo: string;
  tcl: number;
  gp: number;
  gpa: number;
  srt: string;
  cgpa: number;
  remarks: string;
  carryOver: string;
  courses: ParsedCourseResult[];
}

export function parseExcelBuffer(buffer: Buffer): ParsedStudentRow[] {
  const workbook = xlsx.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  
  // Convert sheet to JSON array, raw: false to get formatted strings
  const rawData = xlsx.utils.sheet_to_json<any>(sheet, { raw: false, defval: '' });
  
  const parsedRows: ParsedStudentRow[] = [];

  const fixedColumns = [
    'S/N', 'S/NO', 'SN', '#', 
    'NAME', 'NAMES', 'STUDENT NAME', 
    'REG. NO', 'REG NO', 'MATRIC NO',
    'CARRY OVER', 'TCL', 'GP', 'GPA', 'SRT', 'CGPA', 'REMARKS'
  ];

  for (const row of rawData) {
    const matricNo = (row['REG. NO'] || row['REG NO'] || row['MATRIC NO'] || row['REG.NO'])?.toString().trim();
    if (!matricNo) continue; // Skip empty rows

    const studentRow: ParsedStudentRow = {
      matricNo,
      tcl: parseFloat(row['TCL']) || 0,
      gp: parseFloat(row['GP']) || 0,
      gpa: parseFloat(row['GPA']) || 0,
      srt: row['SRT']?.toString() || '',
      cgpa: parseFloat(row['CGPA']) || 0,
      remarks: row['REMARKS']?.toString() || '',
      carryOver: row['CARRY OVER']?.toString() || '',
      courses: []
    };

    // Iterate over all keys in the row
    for (const key of Object.keys(row)) {
      // Check if key (uppercase) is in fixedColumns to be case-insensitive
      const upperKey = key.toUpperCase().trim();
      
      if (!fixedColumns.includes(upperKey)) {
        const grade = row[key]?.toString().trim();
        // Only consider it a course if there's a grade
        if (grade && grade !== '') {
          // Parse course code and credit unit from the header "key"
          // e.g. "CSC 211 (3)" or "MTH 211"
          let courseCode = key;
          let creditUnit = 0; // Default if not found

          const match = key.match(/(.*?)\s*\((\d+)\)/);
          if (match) {
            courseCode = match[1].trim();
            creditUnit = parseInt(match[2], 10);
          } else {
            courseCode = key.trim();
          }

          studentRow.courses.push({
            courseCode,
            creditUnit,
            grade
          });
        }
      }
    }
    parsedRows.push(studentRow);
  }
  
  return parsedRows;
}
