'use client';

import styles from './slip.module.css';

export default function PrintButton() {
  return (
    <button 
      className={`${styles.printButton} ${styles.noPrint}`} 
      onClick={() => window.print()}
    >
      Download / Print PDF
    </button>
  );
}
