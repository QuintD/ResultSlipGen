'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './search.module.css';

export default function StudentSearchPage() {
  const [matricNo, setMatricNo] = useState('');
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (matricNo.trim()) {
      router.push(`/results/${encodeURIComponent(matricNo.trim())}`);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.searchCard}>
        <div className={styles.iconWrapper}>
          🎓
        </div>
        <h1 className={styles.title}>Check Your Results</h1>
        <p className={styles.subtitle}>Enter your Matriculation Number to view your official result slip.</p>
        
        <form onSubmit={handleSearch} className={styles.form}>
          <div className={styles.inputGroup}>
            <input 
              type="text" 
              placeholder="e.g. MOUA/19/12345" 
              value={matricNo}
              onChange={(e) => setMatricNo(e.target.value)}
              className={styles.input}
              required
            />
          </div>
          <button type="submit" className={styles.searchButton}>
            Check Results
          </button>
        </form>
      </div>
    </div>
  );
}
