import { prisma } from '@/lib/prisma';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import styles from './slip.module.css';
import PrintButton from './PrintButton';


export default async function ResultSlipPage({ params }: { params: Promise<{ matricNo: string }> }) {
  const resolvedParams = await params;
  const decodedMatricNo = decodeURIComponent(resolvedParams.matricNo);

  const student = await prisma.studentProfile.findUnique({
    where: { matricNo: decodedMatricNo },
    include: {
      results: {
        include: {
          courseResults: true,
        },
        orderBy: [
          { session: 'desc' },
          { semester: 'desc' },
        ],
        take: 1, // Get the latest result
      },
    },
  });

  if (!student || student.results.length === 0) {
    return (
      <div className={styles.notFoundContainer}>
        <h2>No Results Found</h2>
        <p>We couldn&apos;t find any official results for Matric Number: <strong>{decodedMatricNo}</strong></p>
        <a href="/results" className={styles.backLink}>Go Back</a>
      </div>
    );
  }

  const latestResult = student.results[0];
  const courses = latestResult.courseResults;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.slipWrapper}>
        <PrintButton />
        
        {/* Header Section */}
        <div className={styles.header}>
          <div className={styles.logoContainer}>
             <Image 
               src="/MOUAU_logo.jpg" 
               alt="MOUAU Logo" 
               width={100} 
               height={100} 
               className={styles.logoImage}
             />
          </div>
          <div className={styles.headerText}>
            <h1>MICHAEL OKPARA UNIVERSITY OF AGRICULTURE, UMUDIKE</h1>
            <h2>UNOFFICIAL (APPROVED) RESULT SLIP</h2>
          </div>
        </div>

        {/* Student Info Table */}
        <table className={styles.infoTable}>
          <tbody>
            <tr>
              <td className={styles.label}>Matric No:</td>
              <td className={styles.value}>{student.matricNo}</td>
              <td className={styles.label}>Name:</td>
              <td className={styles.value}>{student.name || student.gender || 'No info available'}</td>
            </tr>
            <tr>
              <td className={styles.label}>College:</td>
              <td className={styles.value}>{student.college || 'No info available'}</td>
              <td className={styles.label}>Department:</td>
              <td className={styles.value}>{student.department || 'No info available'}</td>
            </tr>
            <tr>
              <td className={styles.label}>Course of study:</td>
              <td className={styles.value}>{student.courseOfStudy || 'No info available'}</td>
              <td className={styles.label}>Admission Mode:</td>
              <td className={styles.value}>{student.admissionMode || 'No info available'}</td>
            </tr>
          </tbody>
        </table>

        {/* Session / Semester Info */}
        <table className={styles.sessionTable}>
          <tbody>
            <tr>
              <td className={styles.label}>SESSION:</td>
              <td className={styles.value}>{latestResult.session}</td>
              <td className={styles.label}>SEMESTER:</td>
              <td className={styles.value}>{latestResult.semester}</td>
            </tr>
          </tbody>
        </table>

        {/* Results Table */}
        <table className={styles.resultsTable}>
          <thead>
            <tr>
              <th>#</th>
              <th>COURSE CODE</th>
              <th>COURSE TITLE</th>
              <th>CREDIT UNIT</th>
              <th>GRADE</th>
              <th>GRADE POINTS</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course, index) => (
              <tr key={course.id}>
                <td className={styles.center}>{index + 1}.</td>
                <td>{course.courseCode}</td>
                <td>{course.courseTitle}</td>
                <td className={styles.center}>{course.creditUnit}</td>
                <td className={styles.center}>{course.grade}</td>
                <td className={styles.center}>{course.gradePoints}</td>
              </tr>
            ))}
            <tr className={styles.totalRow}>
              <td colSpan={3} className={styles.rightAlign}>TOTAL FOR SEMESTERS</td>
              <td className={styles.center}>
                {latestResult.totalCreditUnits !== null && latestResult.totalCreditUnits !== undefined && latestResult.totalCreditUnits > 0
                  ? latestResult.totalCreditUnits
                  : courses.reduce((acc, c) => acc + c.creditUnit, 0)}
              </td>
              <td></td>
              <td className={styles.center}>
                {latestResult.totalGradePoints !== null && latestResult.totalGradePoints !== undefined && latestResult.totalGradePoints > 0
                  ? latestResult.totalGradePoints
                  : courses.reduce((acc, c) => acc + c.gradePoints, 0)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Footer Summary */}
        <div className={styles.footerSection}>
          <div className={styles.disclaimer}>
            Disclaimer: This result is as approved by senate for students knowledge
          </div>
          <table className={styles.summaryTable}>
            <tbody>
              <tr>
                <td className={styles.summaryLabel}>GPA as at {latestResult.session} Session - {latestResult.semester}</td>
                <td className={styles.summaryValue}>
                  {latestResult.gpa !== null && latestResult.gpa !== undefined && !isNaN(latestResult.gpa) && latestResult.gpa > 0
                    ? latestResult.gpa.toFixed(2)
                    : (latestResult.totalCreditUnits && latestResult.totalGradePoints 
                        ? (latestResult.totalGradePoints / latestResult.totalCreditUnits).toFixed(2) 
                        : 'N/A')}
                </td>
              </tr>
              <tr>
                <td className={styles.summaryLabel}>CGPA as at {latestResult.session} Session - {latestResult.semester}</td>
                <td className={styles.summaryValue}>{latestResult.cgpa !== null && latestResult.cgpa !== undefined ? latestResult.cgpa.toFixed(2) : 'N/A'}</td>
              </tr>
              <tr>
                <td className={styles.summaryLabel}>Class of Degree as at {latestResult.session} Session - {latestResult.semester}</td>
                <td className={styles.summaryValue}>{latestResult.classOfDegree || 'N/A'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Signature & Stamp Section */}
        <div className={styles.signatureSection}>
          <div className={styles.signatureBox}>
            <div className={styles.signatureLine}></div>
            <div className={styles.designationTitle}>Level Adviser</div>
            <div className={styles.subText}>(Signature & Date)</div>
          </div>
          <div className={styles.stampBox}>
            <div className={styles.stampCircle}>
              <span>Official Stamp</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
