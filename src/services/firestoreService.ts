import { getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  DocumentData,
} from 'firebase/firestore';
import { DonationEntry, ExpenseEntry, PaymentMethod, WalletTransfer } from '../types';

const mahfilFirebaseConfig = {
  apiKey: 'AIzaSyAVOdh9HGtHNSdbrn_Mn-8VVeKwbcP6Ayg',
  authDomain: 'mahfil-79ea5.firebaseapp.com',
  projectId: 'mahfil-79ea5',
  storageBucket: 'mahfil-79ea5.firebasestorage.app',
  messagingSenderId: '486131443792',
  appId: '1:486131443792:web:eec04da881399499dec955',
  measurementId: 'G-0TYQEXFZ9C',
};

const FIRESTORE_APP_NAME = 'mahfil-firestore';
const DONATIONS_COLLECTION = 'donations';
const EXPENSES_COLLECTION = 'expenses';
const TRANSFERS_COLLECTION = 'wallet_transfers';
const QUERY_LIMIT = 500;
const BATCH_CHUNK_SIZE = 400;

const firestoreApp =
  getApps().find((app) => app.name === FIRESTORE_APP_NAME) ??
  initializeApp(mahfilFirebaseConfig, FIRESTORE_APP_NAME);

export const db = getFirestore(firestoreApp);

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
  projectId: string;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): Error {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    operationType,
    path,
    projectId: mahfilFirebaseConfig.projectId,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return new Error(JSON.stringify(errInfo));
}

export function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export async function testFirestoreConnection(): Promise<{
  ok: boolean;
  permissionDenied?: boolean;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { ok: false, permissionDenied: true };
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is currently offline.');
    }
    return { ok: false };
  }
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampInt(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100_000_000, Math.round(num)));
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return (cleaned || `m-${Date.now()}`).slice(0, 128);
}

function normalizePaymentMethod(val: unknown): PaymentMethod | undefined {
  if (val === 'cash' || val === 'bkash' || val === 'nagad') {
    return val;
  }
  return undefined;
}

function toFirestorePayload(entry: DonationEntry, fallbackCreatedAtMs?: number) {
  const docId = sanitizeDocId(entry.localId);
  const createdAtMs =
    typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs) && entry.createdAtMs > 0
      ? Math.round(entry.createdAtMs)
      : fallbackCreatedAtMs || Date.now();

  const payload: Record<string, unknown> = {
    localId: docId,
    id: clampString(entry.id, 40, 'M-001') || 'M-001',
    dateTime: clampString(entry.dateTime, 80),
    donorName: clampString(entry.donorName, 120) || 'নামহীন',
    village: clampString(entry.village, 100) || 'অনির্ধারিত',
    amount: clampInt(entry.amount),
    workAmount: clampInt(entry.workAmount),
    collector: clampString(entry.collector, 100) || 'কমেটি',
    note: clampString(entry.note, 300),
    paid: Boolean(entry.paid),
    syncedToSheet: Boolean(entry.syncedToSheet),
    createdAtMs,
  };

  if (
    typeof entry.paidAtMs === 'number' &&
    Number.isFinite(entry.paidAtMs) &&
    entry.paidAtMs > 0
  ) {
    payload.paidAtMs = Math.round(entry.paidAtMs);
  }

  const method = normalizePaymentMethod(entry.paymentMethod);
  if (method) {
    payload.paymentMethod = method;
  }
  const paymentRef = clampString(entry.paymentRef, 120);
  if (paymentRef) {
    payload.paymentRef = paymentRef;
  }

  if (typeof entry.rowNumber === 'number' && Number.isFinite(entry.rowNumber) && entry.rowNumber >= 2) {
    payload.rowNumber = Math.round(entry.rowNumber);
  }

  return { docId, payload };
}

function fromFirestoreDoc(docId: string, data: DocumentData): DonationEntry {
  return {
    localId: typeof data.localId === 'string' && data.localId ? data.localId : docId,
    id: typeof data.id === 'string' ? data.id : 'M-001',
    dateTime: typeof data.dateTime === 'string' ? data.dateTime : '',
    donorName: typeof data.donorName === 'string' ? data.donorName : '',
    village: typeof data.village === 'string' ? data.village : '',
    amount: clampInt(data.amount),
    workAmount: clampInt(data.workAmount),
    collector: typeof data.collector === 'string' && data.collector ? data.collector : 'কমেটি',
    note: typeof data.note === 'string' ? data.note : '',
    paid: Boolean(data.paid),
    paidAtMs:
      typeof data.paidAtMs === 'number' && Number.isFinite(data.paidAtMs) && data.paidAtMs > 0
        ? data.paidAtMs
        : undefined,
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    paymentRef: typeof data.paymentRef === 'string' ? data.paymentRef : undefined,
    syncedToSheet: Boolean(data.syncedToSheet),
    rowNumber:
      typeof data.rowNumber === 'number' && Number.isFinite(data.rowNumber)
        ? data.rowNumber
        : undefined,
    createdAtMs:
      typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
        ? data.createdAtMs
        : undefined,
  };
}

export function subscribeDonations(
  onData: (entries: DonationEntry[], fromCache: boolean) => void,
  onError: (err: Error) => void
): () => void {
  const donationsQuery = query(
    collection(db, DONATIONS_COLLECTION),
    orderBy('createdAtMs', 'desc'),
    limit(QUERY_LIMIT)
  );

  return onSnapshot(
    donationsQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        fromFirestoreDoc(docSnap.id, docSnap.data())
      );
      onData(items, snapshot.metadata.fromCache);
    },
    (error) => {
      onError(handleFirestoreError(error, OperationType.LIST, DONATIONS_COLLECTION));
    }
  );
}

export async function saveDonationToFirestore(entry: DonationEntry): Promise<void> {
  const { docId, payload } = toFirestorePayload(entry);
  const path = `${DONATIONS_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, DONATIONS_COLLECTION, docId), payload, { merge: true });
  } catch (error) {
    throw handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDonationsBatchToFirestore(entries: DonationEntry[]): Promise<void> {
  if (entries.length === 0) return;

  const baseNow = Date.now();
  try {
    for (let i = 0; i < entries.length; i += BATCH_CHUNK_SIZE) {
      const chunk = entries.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((entry, idx) => {
        const fallbackTs = baseNow - (i + idx);
        const { docId, payload } = toFirestorePayload(entry, fallbackTs);
        batch.set(doc(db, DONATIONS_COLLECTION, docId), payload, { merge: true });
      });
      await batch.commit();
    }
  } catch (error) {
    throw handleFirestoreError(error, OperationType.WRITE, DONATIONS_COLLECTION);
  }
}

export async function updateDonationFieldsInFirestore(
  localId: string,
  fields: Partial<
    Pick<
      DonationEntry,
      | 'donorName'
      | 'village'
      | 'amount'
      | 'workAmount'
      | 'collector'
      | 'note'
      | 'paid'
      | 'paymentRef'
      | 'syncedToSheet'
    > & {
      rowNumber?: number | null;
      paymentMethod?: PaymentMethod | null;
      paidAtMs?: number | null;
    }
  >,
  fallbackEntry?: DonationEntry
): Promise<void> {
  const docId = sanitizeDocId(localId);
  const path = `${DONATIONS_COLLECTION}/${docId}`;
  const sanitized: Record<string, unknown> = {};

  if (fields.donorName !== undefined) {
    sanitized.donorName = clampString(fields.donorName, 120) || 'নামহীন';
  }
  if (fields.village !== undefined) {
    sanitized.village = clampString(fields.village, 100) || 'অনির্ধারিত';
  }
  if (fields.amount !== undefined) {
    sanitized.amount = clampInt(fields.amount);
  }
  if (fields.workAmount !== undefined) {
    sanitized.workAmount = clampInt(fields.workAmount);
  }
  if (fields.collector !== undefined) {
    sanitized.collector = clampString(fields.collector, 100) || 'কমেটি';
  }
  if (fields.note !== undefined) {
    sanitized.note = clampString(fields.note, 300);
  }
  if (fields.paid !== undefined) {
    sanitized.paid = Boolean(fields.paid);
  }
  if (fields.paidAtMs !== undefined) {
    sanitized.paidAtMs =
      typeof fields.paidAtMs === 'number' && Number.isFinite(fields.paidAtMs) && fields.paidAtMs > 0
        ? Math.round(fields.paidAtMs)
        : null;
  }
  if (fields.paymentMethod !== undefined) {
    sanitized.paymentMethod = normalizePaymentMethod(fields.paymentMethod) ?? null;
  }
  if (fields.paymentRef !== undefined) {
    sanitized.paymentRef = clampString(fields.paymentRef, 120);
  }
  if (fields.syncedToSheet !== undefined) {
    sanitized.syncedToSheet = Boolean(fields.syncedToSheet);
  }
  if (fields.rowNumber !== undefined) {
    sanitized.rowNumber =
      typeof fields.rowNumber === 'number' && Number.isFinite(fields.rowNumber) && fields.rowNumber >= 2
        ? Math.round(fields.rowNumber)
        : null;
  }

  try {
    await updateDoc(doc(db, DONATIONS_COLLECTION, docId), sanitized);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (fallbackEntry && (msg.includes('not-found') || msg.includes('No document to update'))) {
      await saveDonationToFirestore(fallbackEntry);
      return;
    }
    throw handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDonationFromFirestore(localId: string): Promise<void> {
  const docId = sanitizeDocId(localId);
  const path = `${DONATIONS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, DONATIONS_COLLECTION, docId));
  } catch (error) {
    throw handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function toExpensePayload(entry: ExpenseEntry, fallbackCreatedAtMs?: number) {
  const docId = sanitizeDocId(entry.localId);
  const createdAtMs =
    typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs) && entry.createdAtMs > 0
      ? Math.round(entry.createdAtMs)
      : fallbackCreatedAtMs || Date.now();

  const payload: Record<string, unknown> = {
    localId: docId,
    id: clampString(entry.id, 40, 'E-001') || 'E-001',
    dateTime: clampString(entry.dateTime, 80),
    title: clampString(entry.title, 120) || 'খরচ',
    category: clampString(entry.category, 100) || 'অন্যান্য',
    amount: clampInt(entry.amount),
    spender: clampString(entry.spender, 100) || 'কমেটি',
    note: clampString(entry.note, 300),
    createdAtMs,
  };

  return { docId, payload };
}

function fromExpenseDoc(docId: string, data: DocumentData): ExpenseEntry {
  return {
    localId: typeof data.localId === 'string' && data.localId ? data.localId : docId,
    id: typeof data.id === 'string' ? data.id : 'E-001',
    dateTime: typeof data.dateTime === 'string' ? data.dateTime : '',
    title: typeof data.title === 'string' ? data.title : '',
    category: typeof data.category === 'string' && data.category ? data.category : 'অন্যান্য',
    amount: clampInt(data.amount),
    spender: typeof data.spender === 'string' && data.spender ? data.spender : 'কমেটি',
    note: typeof data.note === 'string' ? data.note : '',
    createdAtMs:
      typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
        ? data.createdAtMs
        : undefined,
  };
}

export function subscribeExpenses(
  onData: (entries: ExpenseEntry[], fromCache: boolean) => void,
  onError: (err: Error) => void
): () => void {
  const expensesQuery = query(
    collection(db, EXPENSES_COLLECTION),
    orderBy('createdAtMs', 'desc'),
    limit(QUERY_LIMIT)
  );

  return onSnapshot(
    expensesQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        fromExpenseDoc(docSnap.id, docSnap.data())
      );
      onData(items, snapshot.metadata.fromCache);
    },
    (error) => {
      onError(handleFirestoreError(error, OperationType.LIST, EXPENSES_COLLECTION));
    }
  );
}

export async function saveExpenseToFirestore(entry: ExpenseEntry): Promise<void> {
  const { docId, payload } = toExpensePayload(entry);
  const path = `${EXPENSES_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, EXPENSES_COLLECTION, docId), payload, { merge: true });
  } catch (error) {
    throw handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpenseFromFirestore(localId: string): Promise<void> {
  const docId = sanitizeDocId(localId);
  const path = `${EXPENSES_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, EXPENSES_COLLECTION, docId));
  } catch (error) {
    throw handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function toTransferPayload(transfer: WalletTransfer, fallbackCreatedAtMs?: number) {
  const docId = sanitizeDocId(transfer.localId);
  const createdAtMs =
    typeof transfer.createdAtMs === 'number' &&
    Number.isFinite(transfer.createdAtMs) &&
    transfer.createdAtMs > 0
      ? Math.round(transfer.createdAtMs)
      : fallbackCreatedAtMs || Date.now();

  const payload: Record<string, unknown> = {
    localId: docId,
    fromMethod: transfer.fromMethod === 'nagad' ? 'nagad' : 'bkash',
    toMethod: 'cash',
    amount: clampInt(transfer.amount),
    dateTime: clampString(transfer.dateTime, 80),
    note: clampString(transfer.note, 300),
    createdAtMs,
  };

  return { docId, payload };
}

function fromTransferDoc(docId: string, data: DocumentData): WalletTransfer {
  return {
    localId: typeof data.localId === 'string' && data.localId ? data.localId : docId,
    fromMethod: data.fromMethod === 'nagad' ? 'nagad' : 'bkash',
    toMethod: 'cash',
    amount: clampInt(data.amount),
    dateTime: typeof data.dateTime === 'string' ? data.dateTime : '',
    note: typeof data.note === 'string' ? data.note : '',
    createdAtMs:
      typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
        ? data.createdAtMs
        : undefined,
  };
}

export function subscribeTransfers(
  onData: (transfers: WalletTransfer[], fromCache: boolean) => void,
  onError: (err: Error) => void
): () => void {
  const transfersQuery = query(
    collection(db, TRANSFERS_COLLECTION),
    orderBy('createdAtMs', 'desc'),
    limit(QUERY_LIMIT)
  );

  return onSnapshot(
    transfersQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        fromTransferDoc(docSnap.id, docSnap.data())
      );
      onData(items, snapshot.metadata.fromCache);
    },
    (error) => {
      onError(handleFirestoreError(error, OperationType.LIST, TRANSFERS_COLLECTION));
    }
  );
}

export async function saveTransferToFirestore(transfer: WalletTransfer): Promise<void> {
  const { docId, payload } = toTransferPayload(transfer);
  const path = `${TRANSFERS_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, TRANSFERS_COLLECTION, docId), payload, { merge: true });
  } catch (error) {
    throw handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTransferFromFirestore(localId: string): Promise<void> {
  const docId = sanitizeDocId(localId);
  const path = `${TRANSFERS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, TRANSFERS_COLLECTION, docId));
  } catch (error) {
    throw handleFirestoreError(error, OperationType.DELETE, path);
  }
}
