'use client';

import { useState } from 'react';
import { uploadExcelResults } from '@/app/actions/uploadResults';
import Link from 'next/link';
import styles from './upload.module.css';

export default function UploadResultsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [session, setSession] = useState('');
  const [semester, setSemester] = useState('');
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setMessage({ text: 'Please select an Excel file first.', type: 'error' });
      return;
    }
    if (!session || !semester || !college || !department) {
      setMessage({ text: 'Please fill in all details (Session, Semester, College, Department).', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage({ text: '', type: '' });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('session', session);
    formData.append('semester', semester);
    formData.append('college', college);
    formData.append('department', department);

    const result = await uploadExcelResults(formData);

    if (result.success) {
      setMessage({ text: 'Results uploaded successfully!', type: 'success' });
      setFile(null);
      setSession('');
      setSemester('');
      setCollege('');
      setDepartment('');
      // reset file input
      const fileInput = document.getElementById('excel-upload') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } else {
      setMessage({ text: result.error || 'Upload failed', type: 'error' });
    }

    setLoading(false);
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerLinks}>
        <Link href="/results" className={styles.navLink}>
          Go to Results Portal →
        </Link>
      </div>
      <div className={styles.uploadCard}>
        <h1 className={styles.title}>Upload Student Results</h1>
        <p className={styles.subtitle}>Upload an Excel (.xlsx) file containing student course results.</p>
        
        <form onSubmit={handleUpload} className={styles.form}>
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Session (e.g. 2023/2024)</label>
            <input 
              type="text" 
              value={session} 
              onChange={(e) => setSession(e.target.value)} 
              placeholder="2023/2024"
              className={styles.textInput}
              required 
            />
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Semester (e.g. 1ST SEMESTER)</label>
            <select 
              value={semester} 
              onChange={(e) => setSemester(e.target.value)}
              className={styles.textInput}
              required
            >
              <option value="">Select Semester</option>
              <option value="1ST SEMESTER">1ST SEMESTER</option>
              <option value="2ND SEMESTER">2ND SEMESTER</option>
            </select>
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>College</label>
            <input 
              type="text" 
              value={college} 
              onChange={(e) => setCollege(e.target.value)} 
              placeholder="e.g. COLNAS"
              className={styles.textInput}
              required 
            />
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Department</label>
            <input 
              type="text" 
              value={department} 
              onChange={(e) => setDepartment(e.target.value)} 
              placeholder="e.g. Computer Science"
              className={styles.textInput}
              required 
            />
          </div>

          <div className={styles.fileDropZone}>
            <label htmlFor="excel-upload" className={styles.fileLabel}>
              <span className={styles.icon}>📄</span>
              {file ? (
                <span className={styles.fileName}>{file.name}</span>
              ) : (
                <span className={styles.placeholder}>Click to select or drag and drop your Excel file here</span>
              )}
            </label>
            <input 
              id="excel-upload" 
              type="file" 
              accept=".xlsx, .xls" 
              onChange={handleFileChange}
              className={styles.fileInput}
            />
          </div>

          <button 
            type="submit" 
            className={styles.uploadButton}
            disabled={!file || !session || !semester || !college || !department || loading}
          >
            {loading ? 'Uploading...' : 'Upload Results'}
          </button>
        </form>

        {message.text && (
          <div className={`${styles.message} ${styles[message.type]}`}>
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}
