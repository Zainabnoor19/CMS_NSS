import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  updateDoc
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { INITIAL_ALL_PAYMENTS } from './data';
import { Student, FeePayment } from './types';

// Simple check to see if Firebase has been configured with real credentials
export const isFirebaseConfigured = !!(
  firebaseConfig &&
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey.trim() !== '' &&
  firebaseConfig.projectId &&
  firebaseConfig.projectId.trim() !== ''
);

export let db: any = null;
let app: any = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    const dbId = firebaseConfig.firestoreDatabaseId;
    if (dbId && dbId !== '(default)' && dbId.trim() !== '') {
      db = getFirestore(app, dbId);
    } else {
      db = getFirestore(app);
    }
  } catch (error) {
    console.warn('Firebase failed to initialize:', error);
  }
}

/**
 * Ensures that the initialized firestore database is reachable.
 * If the custom database fails to connect because it is not provisioned or is unavailable,
 * we dynamically fall back to the default database on the same project.
 */
export async function ensureDatabaseConnection(): Promise<any> {
  if (!isFirebaseConfigured || !app) return null;
  
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (!dbId || dbId === '(default)' || dbId.trim() === '') {
    return db;
  }

  try {
    // Attempt a lightweight test read to verify the custom database is provisioned and reachable
    await getDoc(doc(db, 'counters', 'migration_initialized'));
  } catch (err: any) {
    const errorString = String(err);
    const errorCode = err?.code;
    
    // Fall back to default database if connection fails, database is not found, or matches are invalid
    if (
      errorCode === 'unavailable' ||
      errorCode === 'not-found' ||
      errorString.includes('not found') ||
      errorString.includes('database matches') ||
      errorString.includes('unavailable') ||
      errorString.includes('Could not reach Cloud Firestore backend')
    ) {
      console.warn(`Firestore custom database '${dbId}' is unreachable, falling back to default database. Error:`, err);
      try {
        db = getFirestore(app);
      } catch (fallbackErr) {
        console.error('Failed to initialize fallback default Firestore:', fallbackErr);
      }
    }
  }
  return db;
}


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Returns the highest sequence number from existing payments in data.ts.
 */
function getMaxInitialReceiptSuffix(): number {
  let maxNum = 0;
  if (Array.isArray(INITIAL_ALL_PAYMENTS)) {
    INITIAL_ALL_PAYMENTS.forEach((p: any) => {
      if (p.receiptNo && p.receiptNo.startsWith('RCP-')) {
        const parts = p.receiptNo.split('-');
        if (parts.length === 3) {
          const seq = parseInt(parts[2], 10);
          if (!isNaN(seq) && seq > maxNum) {
            maxNum = seq;
          }
        }
      }
    });
  }
  return maxNum;
}

/**
 * Fetches the NEXT receipt counter (auto-incremented from last saved sequence number).
 */
export async function getNextReceiptNumber(): Promise<number> {
  const defaultStartingNum = getMaxInitialReceiptSuffix(); // Usually 83

  if (isFirebaseConfigured) {
    try {
      await ensureDatabaseConnection();
      if (db) {
        const docRef = doc(db, 'counters', 'receipt_counter');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data && typeof data.lastNumber === 'number') {
            return data.lastNumber + 1;
          }
        } else {
          // Initialize counter in Firestore to the current initial master number
          await setDoc(docRef, { lastNumber: defaultStartingNum });
          return defaultStartingNum + 1;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'counters/receipt_counter');
    }
  }

  // Fallback to localStorage
  const localVal = localStorage.getItem('last_receipt_number');
  if (localVal) {
    const parsed = parseInt(localVal, 10);
    return isNaN(parsed) ? (defaultStartingNum + 1) : parsed + 1;
  }

  // If no entry in localStorage, initialize it to defaultStartingNum and return next
  localStorage.setItem('last_receipt_number', String(defaultStartingNum));
  return defaultStartingNum + 1;
}

/**
 * Updates the last saved receipt number on database / localStorage.
 */
export async function incrementReceiptNumber(newNum: number): Promise<void> {
  if (isFirebaseConfigured) {
    try {
      await ensureDatabaseConnection();
      if (db) {
        const docRef = doc(db, 'counters', 'receipt_counter');
        await setDoc(docRef, { lastNumber: newNum }, { merge: true });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'counters/receipt_counter');
    }
  }

  // Always keep localStorage in sync as local cache
  localStorage.setItem('last_receipt_number', String(newNum));
}

/**
 * Formats a receipt number using the app's standard prefix and zero-padded sequence.
 */
export function formatReceiptNumber(sequence: number, year: number = new Date().getFullYear()): string {
  return `RCP-${year}-${sequence.toString().padStart(6, '0')}`;
}

/**
 * Ensures the migration token exists without seeding demo data.
 */
export async function migrateDataIfEmpty(): Promise<void> {
  if (!isFirebaseConfigured) return;

  try {
    await ensureDatabaseConnection();
    if (!db) return;

    const migrationTokenRef = doc(db, 'counters', 'migration_initialized');
    const migrationTokenSnap = await getDoc(migrationTokenRef);
    if (migrationTokenSnap.exists()) {
      return;
    }

    const studentsSnap = await getDocs(collection(db, 'students'));
    if (studentsSnap.empty) {
      try {
        await setDoc(migrationTokenRef, { initialized: true }, { merge: true });
      } catch (e) {
        console.warn('Could not write migration token:', e);
      }
      return;
    }

    try {
      await setDoc(migrationTokenRef, { initialized: true }, { merge: true });
    } catch (e) {
      console.warn('Could not write migration token:', e);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'migration');
  }
}

/**
 * Recursively removes all `undefined` fields from an object or array so it is safe for Firestore.
 */
export function cleanUndefined(val: any): any {
  if (val === null || val === undefined) return undefined;
  if (Array.isArray(val)) {
    return val.map(cleanUndefined).filter(v => v !== undefined);
  }
  if (typeof val === 'object') {
    const res: any = {};
    for (const key in val) {
      if (Object.prototype.hasOwnProperty.call(val, key)) {
        const cleaned = cleanUndefined(val[key]);
        if (cleaned !== undefined) {
          res[key] = cleaned;
        }
      }
    }
    return res;
  }
  return val;
}

