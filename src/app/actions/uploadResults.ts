'use server';

import { parseExcelBuffer } from '@/lib/excelParser';
import { prisma } from '@/lib/prisma';


function getGradePoints(grade: string): number {
  const g = grade.toUpperCase().trim();
  switch (g) {
    case 'A': return 5;
    case 'B': return 4;
    case 'C': return 3;
    case 'D': return 2;
    case 'E': return 1;
    case 'F': return 0;
    default: return 0;
  }
}

export async function uploadExcelResults(formData: FormData) {
  try {
    const file = formData.get('file') as File;
    const session = formData.get('session') as string;
    const semester = formData.get('semester') as string;
    const college = formData.get('college') as string;
    const department = formData.get('department') as string;

    if (!file) {
      return { success: false, error: 'No file provided' };
    }
    if (!session || !semester || !college || !department) {
      return { success: false, error: 'Session, Semester, College, and Department must be provided' };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parseResult = parseExcelBuffer(buffer);

    if (!parseResult.success || !parseResult.data || parseResult.data.length === 0) {
      return { 
        success: false, 
        error: parseResult.diagnostics || 'Empty or invalid Excel file. Please ensure your Excel sheet has a Matric/Reg No column and student rows.' 
      };
    }

    const data = parseResult.data;


    // Process the data in a transaction to ensure integrity
    await prisma.$transaction(async (tx) => {
      for (const row of data) {
        // Upsert StudentProfile
        const student = await tx.studentProfile.upsert({
          where: { matricNo: row.matricNo },
          update: {
            name: row.name || undefined,
            college: college,
            department: department,
            courseOfStudy: department, // Same as department
            admissionMode: 'Regular', // Hardcoded as requested
          },
          create: {
            matricNo: row.matricNo,
            name: row.name || null,
            college: college,
            department: department,
            courseOfStudy: department,
            admissionMode: 'Regular',
          },
        });


        // Determine class of degree loosely based on CGPA for remarks/slip if not explicitly provided
        // We will just use standard Nigerian University CGPA logic if needed, or leave blank.
        let classOfDegree = 'N/A';
        if (row.cgpa >= 4.50) classOfDegree = 'FIRST CLASS HONOURS';
        else if (row.cgpa >= 3.50) classOfDegree = 'SECOND CLASS HONOURS (UPPER DIVISION)';
        else if (row.cgpa >= 2.40) classOfDegree = 'SECOND CLASS HONOURS (LOWER DIVISION)';
        else if (row.cgpa >= 1.50) classOfDegree = 'THIRD CLASS HONOURS';

        // Upsert ResultRecord
        const resultRecord = await tx.resultRecord.upsert({
          where: {
            studentId_session_semester: {
              studentId: student.id,
              session: session,
              semester: semester,
            },
          },
          update: {
            gpa: row.gpa,
            cgpa: row.cgpa,
            classOfDegree: classOfDegree,
            totalCreditUnits: row.tcl,
            totalGradePoints: row.gp,
          },
          create: {
            studentId: student.id,
            session: session,
            semester: semester,
            gpa: row.gpa,
            cgpa: row.cgpa,
            classOfDegree: classOfDegree,
            totalCreditUnits: row.tcl,
            totalGradePoints: row.gp,
          },
        });

        // Process individual courses
        for (const course of row.courses) {
          const calculatedPoints = getGradePoints(course.grade) * course.creditUnit;
          
          const existingCourse = await tx.courseResult.findFirst({
            where: {
              resultRecordId: resultRecord.id,
              courseCode: course.courseCode,
            },
          });

          if (existingCourse) {
            await tx.courseResult.update({
              where: { id: existingCourse.id },
              data: {
                creditUnit: course.creditUnit,
                grade: course.grade,
                gradePoints: calculatedPoints,
              },
            });
          } else {
            await tx.courseResult.create({
              data: {
                resultRecordId: resultRecord.id,
                courseCode: course.courseCode,
                courseTitle: '', // Ignored for now based on user feedback
                creditUnit: course.creditUnit,
                grade: course.grade,
                gradePoints: calculatedPoints,
              },
            });
          }
        }

        // Delete any courses that belong to this resultRecord but are not in the current Excel upload
        // This cleans up mistakenly added courses from previous uploads (like SN, NAME, etc.)
        const currentCourseCodes = row.courses.map(c => c.courseCode);
        await tx.courseResult.deleteMany({
          where: {
            resultRecordId: resultRecord.id,
            courseCode: {
              notIn: currentCourseCodes,
            },
          },
        });
      }
    });

    return { success: true };
  } catch (error: any) {
    console.error('Error uploading excel results:', error);
    return { success: false, error: error.message || 'An error occurred during upload' };
  }
}
