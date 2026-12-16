import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  PlusCircle,
  List,
  PieChart,
  CloudUpload,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Download,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  logout as googleLogout,
  clearAccessToken,
} from './services/googleAuth';
import {
  createMahfilSpreadsheet,
  connectExistingSpreadsheet,
  fetchDonations,
  appendDonationEntry,
  appendDonationsBatch,
  updateDonationRow,
  deleteDonationRow,
  SheetsAuthError,
} from './services/sheetsService';
import {
  subscribeDonations,
  saveDonationToFirestore,
  saveDonationsBatchToFirestore,
  updateDonationFieldsInFirestore,
  deleteDonationFromFirestore,
  testFirestoreConnection,
  isPermissionDeniedError,
} from './services/firestoreService';
import { DonationEntry, DonationFormValues, ScannedDonationItem, SheetConfig } from './types';
import {
  exportDonationsToCsv,
  exportDonationsToJson,
  formatCurrentDateTime,
  formatTaka,
} from './utils/format';
import { isSessionUnlocked, setSessionUnlocked } from './utils/passcode';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SheetBackupModal } from './components/SheetBackupModal';
import { DonationEntryForm } from './components/DonationEntryForm';
import { CollectionList } from './components/CollectionList';
import { SummaryBreakdown } from './components/SummaryBreakdown';
import { EditEntryModal } from './components/EditEntryModal';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { UndoPaidModal } from './components/UndoPaidModal';
import { ScanListModal } from './components/ScanListModal';

type MobileTab = 'entry' | 'list' | 'summary';
type DesktopRightTab = 'list' | 'summary';

const LOCAL_ENTRIES_KEY = 'mahfil_2026_donations_v1';
const FIRESTORE_MIGRATED_KEY = 'mahfil_2026_firestore_migrated_v1';

function loadLocalEntries(): DonationEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DonationEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      paid: Boolean(item.paid),
      workAmount: Number(item.workAmount) || 0,
    }));
  } catch {
    return [];
  }
}

function saveLocalEntries(entries: DonationEntry[]): void {
  localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries));
}

function getSheetStorageKey(email: string | null | undefined): string {
  return `mahfil_sheet_config_${(email || 'default').toLowerCase()}`;
}

function loadSavedSheetConfig(email: string | null | undefined): SheetConfig | null {
  try {
    const raw = localStorage.getItem(getSheetStorageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SheetConfig;
    if (parsed?.spreadsheetId && parsed?.sheetName) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  // Mahfil 2026 password lock state
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => isSessionUnlocked());

  // Instant in-app donation records (always saved in localStorage)
  const [entries, setEntries] = useState<DonationEntry[]>(() => loadLocalEntries());

  // Optional Google Sheets backup auth & config state
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [sheetConfig, setSheetConfig] = useState<SheetConfig | null>(null);

  // UI & Sync states
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [mobileTab, setMobileTab] = useState<MobileTab>('entry');
  const [desktopRightTab, setDesktopRightTab] = useState<DesktopRightTab>('list');

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [selectedCollector, setSelectedCollector] = useState('');

  // Edit / Delete / Undo Paid modal states
  const [editingEntry, setEditingEntry] = useState<DonationEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<DonationEntry | null>(null);
  const [undoPaidTarget, setUndoPaidTarget] = useState<DonationEntry | null>(null);
  const [isMutatingRow, setIsMutatingRow] = useState(false);

  // Persist entries to localStorage cache on every change
  useEffect(() => {
    saveLocalEntries(entries);
  }, [entries]);

  // Real-time Firebase Firestore sync across all phones
  useEffect(() => {
    if (!isUnlocked) return;

    let cancelled = false;
    void testFirestoreConnection().then((res) => {
      if (!cancelled && res.permissionDenied) {
        setSyncError(
          'Firebase Firestore Rules থেকে অনুমতি দেওয়া নেই। Firebase Console > Firestore Database > Rules-এ অনুমোদন দিন।'
        );
      }
    });

    const unsubscribe = subscribeDonations(
      (cloudEntries, fromCache) => {
        if (cancelled) return;

        if (!fromCache) {
          const alreadyMigrated = localStorage.getItem(FIRESTORE_MIGRATED_KEY) === '1';
          if (!alreadyMigrated) {
            const localExisting = loadLocalEntries();
            const cloudIds = new Set(cloudEntries.map((item) => item.localId));
            const missingLocal = localExisting.filter((item) => !cloudIds.has(item.localId));

            localStorage.setItem(FIRESTORE_MIGRATED_KEY, '1');
            if (missingLocal.length > 0) {
              const nowBase = Date.now();
              const preparedMissing = missingLocal.map((item, idx) => ({
                ...item,
                createdAtMs: item.createdAtMs || nowBase - idx,
              }));
              void saveDonationsBatchToFirestore(preparedMissing).catch((err) => {
                console.error('Failed to migrate local entries to Firestore:', err);
              });
              setEntries([...preparedMissing, ...cloudEntries]);
              return;
            }
          }
          setEntries(cloudEntries);
        } else if (cloudEntries.length > 0) {
          setEntries(cloudEntries);
        }
      },
      (err) => {
        if (cancelled) return;
        if (isPermissionDeniedError(err)) {
          setSyncError(
            'Firebase Firestore Rules থেকে অনুমতি দেওয়া নেই। Firebase Console > Firestore Database > Rules-এ অনুমোদন দিন।'
          );
        }
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isUnlocked]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3400);
  }, []);

  const handleGoogleSessionExpired = useCallback((message?: string) => {
    clearAccessToken();
    setToken(null);
    setAuthNotice(
      message ||
        'Google ব্যাকআপ সেশনের মেয়াদ শেষ হয়েছে। ব্যাকআপ চালু রাখতে আবার Sign in with Google করুন।'
    );
  }, []);

  // Listen to optional Google backup auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setSheetConfig(loadSavedSheetConfig(signedInUser.email));
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn('mahfil2026@gmail.com');
      setUser(result.user);
      setToken(result.accessToken);
      const saved = loadSavedSheetConfig(result.user.email);
      setSheetConfig(saved);
      showToast('Google অ্যাকাউন্ট ব্যাকআপের জন্য সংযুক্ত হয়েছে!');
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setAuthNotice(
        'Google সাইন ইন বাতিল বা ব্লক হয়েছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    await googleLogout();
    setUser(null);
    setToken(null);
    setSheetConfig(null);
    showToast('Google Sheet ব্যাকআপ সংযোগ বিচ্ছিন্ন করা হয়েছে।');
  };

  const handleLockApp = () => {
    setSessionUnlocked(false);
    setIsUnlocked(false);
  };

  const persistSheetConfig = (config: SheetConfig) => {
    localStorage.setItem(getSheetStorageKey(user?.email), JSON.stringify(config));
    setSheetConfig(config);
  };

  const handleCreateBackupSheet = async (title: string) => {
    if (!token) {
      handleGoogleSessionExpired();
      return;
    }
    try {
      const created = await createMahfilSpreadsheet(token, title);
      persistSheetConfig(created);
      showToast('নতুন ব্যাকআপ Google Sheet তৈরি হয়েছে!');
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        handleGoogleSessionExpired(err.message);
        return;
      }
      throw err;
    }
  };

  const handleConnectBackupSheet = async (urlOrId: string) => {
    if (!token) {
      handleGoogleSessionExpired();
      return;
    }
    try {
      const connected = await connectExistingSpreadsheet(token, urlOrId);
      persistSheetConfig(connected);
      showToast('ব্যাকআপ Google Sheet সফলভাবে সংযুক্ত হয়েছে!');
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        handleGoogleSessionExpired(err.message);
        return;
      }
      throw err;
    }
  };

  const handleClearSheetConfig = () => {
    localStorage.removeItem(getSheetStorageKey(user?.email));
    setSheetConfig(null);
  };

  // Instant in-app save + automatic background backup to Google Sheet if connected
  const handleAddDonation = async (values: DonationFormValues) => {
    setIsSubmitting(true);
    setSyncError(null);

    const nextSerial = entries.length + 1;
    const newEntry: DonationEntry = {
      localId:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      id: `M-${String(nextSerial).padStart(3, '0')}`,
      dateTime: formatCurrentDateTime(),
      donorName: values.donorName.trim(),
      village: values.village.trim(),
      amount: values.amount,
      workAmount: values.workAmount || 0,
      collector: values.collector.trim(),
      note: values.note.trim(),
      paid: false,
      syncedToSheet: false,
      createdAtMs: Date.now(),
    };

    const toastSummary =
      newEntry.amount > 0
        ? formatTaka(newEntry.amount)
        : `কাজের টাকা ${formatTaka(newEntry.workAmount)}`;

    // 1. Save immediately in the app & Firebase Firestore
    setEntries((prev) => [newEntry, ...prev]);

    try {
      await saveDonationToFirestore(newEntry);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        setSyncError(
          'Firebase Firestore Rules অনুমতি না থাকায় অন্য ফোনে সিঙ্ক হয়নি, তবে এই ফোনে সেভ হয়েছে।'
        );
      } else {
        setSyncError(
          'অ্যাপে এন্ট্রি সেভ হয়েছে, তবে অনলাইন Firebase সিঙ্কে সাময়িক সমস্যা হয়েছে।'
        );
      }
    }

    // 2. Auto-backup to Google Sheets if connected
    if (token && sheetConfig) {
      try {
        const rowNumber = await appendDonationEntry(token, sheetConfig, newEntry);
        const syncedEntry: DonationEntry = {
          ...newEntry,
          syncedToSheet: true,
          rowNumber,
        };
        setEntries((prev) =>
          prev.map((item) => (item.localId === newEntry.localId ? syncedEntry : item))
        );
        void updateDonationFieldsInFirestore(newEntry.localId, {
          syncedToSheet: true,
          rowNumber,
        }).catch(() => {});
        showToast(`${newEntry.donorName} — ${toastSummary} সেভ ও শিটে ব্যাকআপ হয়েছে!`);
      } catch (err) {
        if (err instanceof SheetsAuthError) {
          handleGoogleSessionExpired(err.message);
        } else {
          setSyncError(
            'অ্যাপ ও Firebase-এ এন্ট্রি সেভ হয়েছে, তবে Google Sheet ব্যাকআপে সাময়িক সমস্যা হয়েছে।'
          );
        }
        showToast(`${newEntry.donorName} — ${toastSummary} সেভ হয়েছে!`);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      showToast(`${newEntry.donorName} — ${toastSummary} সেভ হয়েছে!`);
      setIsSubmitting(false);
    }
  };

  // Import scanned items from khata/list photo
  const handleImportScannedDonations = async (
    items: ScannedDonationItem[],
    collectorName: string
  ) => {
    setSyncError(null);
    const nowFormatted = formatCurrentDateTime();
    const baseSerial = entries.length + 1;
    const baseNowMs = Date.now();

    const newEntries: DonationEntry[] = items.map((item, idx) => ({
      localId:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `scan-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      id: `M-${String(baseSerial + idx).padStart(3, '0')}`,
      dateTime: nowFormatted,
      donorName: item.donorName,
      village: item.village,
      amount: item.amount,
      workAmount: item.workAmount || 0,
      collector: collectorName,
      note: item.note,
      paid: item.paid,
      syncedToSheet: false,
      createdAtMs: baseNowMs + idx,
    }));

    // Display newest imported entries at the top
    const reversedForTop = [...newEntries].reverse();
    setEntries((prev) => [...reversedForTop, ...prev]);

    try {
      await saveDonationsBatchToFirestore(reversedForTop);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        setSyncError(
          'Firebase Firestore Rules অনুমতি না থাকায় অন্য ফোনে সিঙ্ক হয়নি, তবে এই ফোনে সেভ হয়েছে।'
        );
      } else {
        setSyncError('এন্ট্রিগুলো অ্যাপে যোগ হয়েছে, তবে Firebase সিঙ্কে সমস্যা হয়েছে।');
      }
    }

    if (token && sheetConfig) {
      try {
        const result = await appendDonationsBatch(token, sheetConfig, reversedForTop);
        const orderedIds = newEntries.map((e) => e.localId);
        const syncedEntries = reversedForTop.map((item) => {
          const idx = orderedIds.indexOf(item.localId);
          if (idx === -1) return item;
          return {
            ...item,
            syncedToSheet: true,
            rowNumber: result.startRowNumber ? result.startRowNumber + idx : item.rowNumber,
          };
        });
        setEntries((prev) =>
          prev.map((item) => {
            const match = syncedEntries.find((s) => s.localId === item.localId);
            return match || item;
          })
        );
        void saveDonationsBatchToFirestore(syncedEntries).catch(() => {});
        showToast(`খাতা থেকে ${newEntries.length} টি এন্ট্রি যোগ ও শিটে ব্যাকআপ হয়েছে!`);
      } catch (err) {
        if (err instanceof SheetsAuthError) {
          handleGoogleSessionExpired(err.message);
        } else {
          setSyncError(
            'স্ক্যান করা এন্ট্রিগুলো সেভ হয়েছে, তবে Google Sheet ব্যাকআপে সমস্যা হয়েছে।'
          );
        }
        showToast(`খাতা থেকে ${newEntries.length} টি এন্ট্রি যোগ হয়েছে!`);
      }
    } else {
      showToast(`খাতা থেকে ${newEntries.length} টি এন্ট্রি তালিকায় যোগ হয়েছে!`);
    }

    setMobileTab('list');
    setDesktopRightTab('list');
  };

  // 1-Click backup all unsynced local entries to Google Sheets
  const handleBackupAllPending = async () => {
    if (!token || !sheetConfig) {
      setIsBackupModalOpen(true);
      return;
    }

    const pending = entries.filter((e) => !e.syncedToSheet);
    if (pending.length === 0) {
      showToast('সব এন্ট্রি ইতিমধ্যেই Google Sheet-এ ব্যাকআপ করা আছে।');
      return;
    }

    setIsBackingUp(true);
    setSyncError(null);
    try {
      const result = await appendDonationsBatch(token, sheetConfig, pending);
      const pendingOrderedIds = [...pending].reverse().map((e) => e.localId);

      const updatedSyncedItems: DonationEntry[] = [];
      setEntries((prev) =>
        prev.map((item) => {
          const idx = pendingOrderedIds.indexOf(item.localId);
          if (idx === -1) return item;
          const updatedItem: DonationEntry = {
            ...item,
            syncedToSheet: true,
            rowNumber: result.startRowNumber ? result.startRowNumber + idx : item.rowNumber,
          };
          updatedSyncedItems.push(updatedItem);
          return updatedItem;
        })
      );
      if (updatedSyncedItems.length > 0) {
        void saveDonationsBatchToFirestore(updatedSyncedItems).catch(() => {});
      }
      showToast(`${result.count} টি এন্ট্রি Google Sheet-এ সফলভাবে ব্যাকআপ হয়েছে!`);
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        handleGoogleSessionExpired(err.message);
        return;
      }
      setSyncError(
        err instanceof Error ? err.message : 'Google Sheet-এ ব্যাকআপ করতে সমস্যা হয়েছে।'
      );
    } finally {
      setIsBackingUp(false);
    }
  };

  // Pull & merge entries from Google Sheet into the app without losing unsynced local entries
  const handlePullFromSheet = async () => {
    if (!token || !sheetConfig) {
      setIsBackupModalOpen(true);
      return;
    }

    setIsPulling(true);
    setSyncError(null);
    try {
      const sheetRows = await fetchDonations(token, sheetConfig);
      const nowBase = Date.now();
      const preparedSheetRows = sheetRows.map((row, idx) => ({
        ...row,
        createdAtMs: row.createdAtMs || nowBase - idx,
      }));
      setEntries((prev) => {
        const unsyncedLocal = prev.filter((item) => !item.syncedToSheet);
        return [...unsyncedLocal, ...preparedSheetRows];
      });
      await saveDonationsBatchToFirestore(preparedSheetRows);
      showToast(`Google Sheet থেকে ${sheetRows.length} টি এন্ট্রি সিঙ্ক হয়েছে।`);
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        handleGoogleSessionExpired(err.message);
        return;
      }
      setSyncError(
        err instanceof Error ? err.message : 'Google Sheet থেকে তথ্য আনতে সমস্যা হয়েছে।'
      );
    } finally {
      setIsPulling(false);
    }
  };

  const handleConfirmUpdate = async (updated: DonationEntry) => {
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      // Update in Google Sheet if already synced and connected
      if (token && sheetConfig && updated.syncedToSheet && updated.rowNumber) {
        await updateDonationRow(token, sheetConfig, updated);
      }

      const finalEntry: DonationEntry = {
        ...updated,
        syncedToSheet:
          token && sheetConfig && updated.syncedToSheet && updated.rowNumber ? true : false,
      };

      await updateDonationFieldsInFirestore(
        finalEntry.localId,
        {
          donorName: finalEntry.donorName,
          village: finalEntry.village,
          amount: finalEntry.amount,
          workAmount: finalEntry.workAmount,
          collector: finalEntry.collector,
          note: finalEntry.note,
          paid: finalEntry.paid,
          syncedToSheet: finalEntry.syncedToSheet,
          rowNumber: finalEntry.rowNumber ?? null,
        },
        finalEntry
      );
      setEntries((prev) =>
        prev.map((item) => (item.localId === updated.localId ? finalEntry : item))
      );
      setEditingEntry(null);
      showToast('তথ্য সফলভাবে আপডেট হয়েছে।');
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setEditingEntry(null);
        handleGoogleSessionExpired(err.message);
        return;
      }
      setSyncError(err instanceof Error ? err.message : 'তথ্য আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setIsMutatingRow(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingEntry) return;
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      const target = deletingEntry;
      if (token && sheetConfig && target.syncedToSheet && target.rowNumber) {
        await deleteDonationRow(token, sheetConfig, target.rowNumber);
        await deleteDonationFromFirestore(target.localId);
        // Re-fetch synced rows so remaining sheet rowNumbers stay exact
        const sheetRows = await fetchDonations(token, sheetConfig);
        const nowBase = Date.now();
        const preparedRows = sheetRows.map((row, idx) => ({
          ...row,
          createdAtMs: row.createdAtMs || nowBase - idx,
        }));
        await saveDonationsBatchToFirestore(preparedRows);
        setEntries((prev) => {
          const unsyncedLocal = prev.filter(
            (item) => !item.syncedToSheet && item.localId !== target.localId
          );
          return [...unsyncedLocal, ...preparedRows];
        });
      } else {
        await deleteDonationFromFirestore(target.localId);
        setEntries((prev) => prev.filter((item) => item.localId !== target.localId));
      }

      setDeletingEntry(null);
      showToast('এন্ট্রি মুছে ফেলা হয়েছে।');
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setDeletingEntry(null);
        handleGoogleSessionExpired(err.message);
        return;
      }
      setSyncError(err instanceof Error ? err.message : 'এন্ট্রি মুছে ফেলতে সমস্যা হয়েছে।');
    } finally {
      setIsMutatingRow(false);
    }
  };

  const handleTogglePaidClick = (entry: DonationEntry) => {
    if (entry.paid) {
      // Already marked paid -> show small popup asking if clicked by mistake
      setUndoPaidTarget(entry);
      return;
    }

    // 1-click mark as Paid (turns donor name & amount red + shows টাকা প্রদান করেছেন)
    const updatedEntry: DonationEntry = { ...entry, paid: true };
    setEntries((prev) =>
      prev.map((item) => (item.localId === entry.localId ? updatedEntry : item))
    );
    void updateDonationFieldsInFirestore(entry.localId, { paid: true }).catch(() => {
      void saveDonationToFirestore(updatedEntry).catch((err) => {
        if (isPermissionDeniedError(err)) {
          setSyncError(
            'Firebase Firestore Rules অনুমতি না থাকায় পরিবর্তন অন্য ফোনে সিঙ্ক হয়নি।'
          );
        }
      });
    });
    showToast(`${entry.donorName} — টাকা প্রদান করেছেন চিহ্নিত হয়েছে।`);
  };

  const handleConfirmUndoPaid = async () => {
    if (!undoPaidTarget) return;
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      const updated: DonationEntry = { ...undoPaidTarget, paid: false };
      if (token && sheetConfig && updated.syncedToSheet && updated.rowNumber) {
        await updateDonationRow(token, sheetConfig, updated);
      }
      await updateDonationFieldsInFirestore(updated.localId, { paid: false }, updated);
      setEntries((prev) =>
        prev.map((item) => (item.localId === updated.localId ? updated : item))
      );
      setUndoPaidTarget(null);
      showToast(`${updated.donorName}-এর টাকা প্রদানের চিহ্ন বাতিল করা হয়েছে।`);
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setUndoPaidTarget(null);
        handleGoogleSessionExpired(err.message);
        return;
      }
      setSyncError(err instanceof Error ? err.message : 'তথ্য আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setIsMutatingRow(false);
    }
  };

  const stats = useMemo(() => {
    const mahfilTotal = entries.reduce((sum, e) => sum + e.amount, 0);
    const totalWorkAmount = entries.reduce((sum, e) => sum + (Number(e.workAmount) || 0), 0);
    const grandTotal = mahfilTotal + totalWorkAmount;
    const paidAmount = entries.reduce(
      (sum, e) => (e.paid ? sum + e.amount + (Number(e.workAmount) || 0) : sum),
      0
    );
    const paidCount = entries.filter((e) => e.paid).length;
    const unpaidAmount = grandTotal - paidAmount;
    const unpaidCount = entries.length - paidCount;
    const workEntryCount = entries.filter((e) => (Number(e.workAmount) || 0) > 0).length;
    const villageCount = new Set(entries.map((e) => e.village).filter(Boolean)).size;
    const collectorCount = new Set(entries.map((e) => e.collector).filter(Boolean)).size;
    const unsyncedCount = entries.filter((e) => !e.syncedToSheet).length;
    return {
      mahfilTotal,
      grandTotal,
      paidAmount,
      paidCount,
      unpaidAmount,
      unpaidCount,
      totalWorkAmount,
      workEntryCount,
      donorCount: entries.length,
      villageCount,
      collectorCount,
      unsyncedCount,
    };
  }, [entries]);

  const knownCollectors = useMemo(
    () => Array.from(new Set(entries.map((e) => e.collector).filter(Boolean))),
    [entries]
  );

  // Only Mahfil 2026 password screen gates entry into the app
  if (!isUnlocked) {
    return (
      <SignedOutLanding
        onUnlock={() => {
          setSessionUnlocked(true);
          setIsUnlocked(true);
        }}
      />
    );
  }

  const defaultCollectorName = user?.displayName?.trim() || '';
  const isSheetReady = Boolean(token && sheetConfig);

  return (
    <div className="min-h-dvh bg-[#F6F7F5] pb-[68px] lg:pb-10">
      {/* Top Bar (3-zone contract on desktop, compact 48px bar on mobile) */}
      <header className="bg-white border-b border-stone-200/90">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-12 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Title */}
          <span className="text-base sm:text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0">
            Mahfil 2026
          </span>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-stone-600">
            <button
              type="button"
              onClick={() => setDesktopRightTab('list')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopRightTab === 'list'
                  ? 'border-emerald-800 text-stone-900 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              আদায়ের তালিকা
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('summary')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopRightTab === 'summary'
                  ? 'border-emerald-800 text-stone-900 font-semibold'
                  : 'border-transparent hover:text-stone-900'
              }`}
            >
              গ্রাম ও আদায়কারী হিসাব
            </button>
            <button
              type="button"
              onClick={handleLockApp}
              className="py-1 border-b-2 border-transparent hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              লক করুন
            </button>
          </nav>

          {/* Zone 3: Single Primary Action (Google Sheet Backup) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsBackupModalOpen(true)}
              className="h-9 lg:h-10 px-3 lg:px-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>
                {stats.unsyncedCount > 0
                  ? `Sheet ব্যাকআপ (${stats.unsyncedCount})`
                  : 'Sheet ব্যাকআপ'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-2.5 lg:pt-5 space-y-2.5 lg:space-y-5">
        {/* Clean Unboxed Backup Status Line (Hidden on mobile Entry tab to keep form in 1 screen) */}
        <div
          className={`${
            mobileTab === 'entry' ? 'hidden lg:flex' : 'flex'
          } flex-wrap items-center justify-between gap-2 text-xs text-stone-600`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span className="font-semibold text-stone-900">মাহফিল ফান্ড কালেকশন</span>
            <span aria-hidden="true">·</span>
            {isSheetReady && sheetConfig ? (
              <span>
                ব্যাকআপ শিট: <strong className="text-emerald-800">{sheetConfig.spreadsheetTitle}</strong>
              </span>
            ) : (
              <span>Google Sheet ব্যাকআপ সংযুক্ত নয়</span>
            )}
          </div>

          {isSheetReady && stats.unsyncedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleBackupAllPending()}
              disabled={isBackingUp}
              className="text-xs font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isBackingUp ? 'ব্যাকআপ হচ্ছে...' : 'বাকিগুলো এখনই ব্যাকআপ করুন'}</span>
            </button>
          )}
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl bg-emerald-900 text-white px-4 py-3 text-sm font-medium shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Inline Error Banner */}
        {syncError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {/* Mobile Compact 1-Line Total Strip on Entry Tab (keeps form inside 1 phone screen) */}
        {mobileTab === 'entry' && (
          <div className="lg:hidden flex items-center justify-between gap-2 bg-white rounded-xl border border-stone-200/90 px-3.5 py-2">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-xs font-medium text-stone-500">মোট</span>
              <span className="text-base font-bold font-num text-emerald-800 truncate">
                {formatTaka(stats.grandTotal)}
              </span>
              {stats.totalWorkAmount > 0 && (
                <span className="text-[11px] font-medium text-stone-500 truncate">
                  · কাজ <strong className="font-num text-stone-800">{formatTaka(stats.totalWorkAmount)}</strong>
                </span>
              )}
            </div>
            <span className="text-xs text-stone-600 font-medium whitespace-nowrap shrink-0">
              <span className="font-num font-semibold text-stone-900">{stats.donorCount}</span> জন
            </span>
          </div>
        )}

        {/* Full KPI Summary Strip (Always visible on Desktop, and on Mobile List/Summary tabs) */}
        <section
          aria-label="মোট হিসাবের সারসংক্ষেপ"
          className={`${
            mobileTab === 'entry' ? 'hidden lg:grid' : 'grid'
          } grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4`}
        >
          <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
            <p className="text-xs font-medium text-stone-500">মোট আদায়</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-num text-emerald-800 truncate">
              {formatTaka(stats.grandTotal)}
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5 truncate">
              {stats.totalWorkAmount > 0 ? (
                <>
                  মাহফিল <strong className="font-num text-stone-700">{formatTaka(stats.mahfilTotal)}</strong> · কাজ{' '}
                  <strong className="font-num text-stone-700">{formatTaka(stats.totalWorkAmount)}</strong>
                </>
              ) : (
                `${stats.villageCount} গ্রাম · ${stats.collectorCount} আদায়কারী`
              )}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
            <p className="text-xs font-medium text-stone-500">মোট কতজন দিয়েছে</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-num text-stone-900">
              {stats.donorCount} <span className="text-base font-semibold text-stone-600">জন</span>
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              সর্বমোট তালিকাভুক্ত দাতা
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-red-200/80 p-4 sm:p-5">
            <p className="text-xs font-medium text-red-700">প্রদান করেছে</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-num text-red-700 truncate">
              {formatTaka(stats.paidAmount)}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              <span className="font-num font-semibold text-red-700">{stats.paidCount}</span> জন প্রদান করেছে
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-amber-200/90 p-4 sm:p-5">
            <p className="text-xs font-medium text-amber-800">বাকি আছে</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-num text-amber-700 truncate">
              {formatTaka(stats.unpaidAmount)}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              <span className="font-num font-semibold text-amber-800">{stats.unpaidCount}</span> জন বাকি আছে
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
            <p className="text-xs font-medium text-stone-500">কাজের টাকা</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-num text-stone-900 truncate">
              {formatTaka(stats.totalWorkAmount)}
            </p>
            <p className="text-[11px] text-stone-500 mt-0.5">
              <span className="font-num font-semibold text-stone-800">{stats.workEntryCount}</span> জন কাজে দিয়েছেন
            </p>
          </div>
        </section>

        {/* Responsive Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Instant Entry Form */}
          <div
            className={`lg:col-span-5 ${
              mobileTab === 'entry' ? 'block' : 'hidden lg:block'
            }`}
          >
            <DonationEntryForm
              defaultCollector={defaultCollectorName}
              knownCollectors={knownCollectors}
              onSubmit={handleAddDonation}
              onOpenScan={() => setIsScanModalOpen(true)}
              isSubmitting={isSubmitting}
            />
          </div>

          {/* Right Column: All Donor Names, Villages, Collectors, Amounts + Breakdown */}
          <div
            className={`lg:col-span-7 space-y-5 ${
              mobileTab !== 'entry' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Desktop Segmented Control */}
            <div className="hidden lg:flex items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setDesktopRightTab('list')}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    desktopRightTab === 'list'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  আদায়ের তালিকা ({entries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDesktopRightTab('summary')}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    desktopRightTab === 'summary'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  গ্রাম ও আদায়কারী হিসাব
                </button>
              </div>
            </div>

            {/* List View */}
            <div
              className={`${
                mobileTab === 'list' ? 'block' : 'hidden'
              } ${desktopRightTab === 'list' ? 'lg:block' : 'lg:hidden'}`}
            >
              <CollectionList
                entries={entries}
                isLoading={isPulling}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedVillage={selectedVillage}
                onVillageFilterChange={setSelectedVillage}
                selectedCollector={selectedCollector}
                onCollectorFilterChange={setSelectedCollector}
                onTogglePaidClick={handleTogglePaidClick}
                onEditEntry={(entry) => setEditingEntry(entry)}
                onDeleteEntry={(entry) => setDeletingEntry(entry)}
                onExportCsv={() => exportDonationsToCsv(entries, 'Mahfil_2026_Collection')}
                onOpenScan={() => setIsScanModalOpen(true)}
              />
            </div>

            {/* Summary View + Downloads */}
            <div
              className={`space-y-5 ${
                mobileTab === 'summary' ? 'block' : 'hidden'
              } ${desktopRightTab === 'summary' ? 'lg:block' : 'lg:hidden'}`}
            >
              <SummaryBreakdown
                entries={entries}
                onSelectVillageFilter={(village) => {
                  setSelectedVillage(village);
                  setSelectedCollector('');
                  setMobileTab('list');
                  setDesktopRightTab('list');
                }}
                onSelectCollectorFilter={(collector) => {
                  setSelectedCollector(collector);
                  setSelectedVillage('');
                  setMobileTab('list');
                  setDesktopRightTab('list');
                }}
              />

              {/* Download & Backup Section (Visible on both Mobile & Desktop inside Hishab) */}
              <div className="bg-white rounded-2xl border border-stone-200/90 p-5 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-stone-900">ডাউনলোড ও ব্যাকআপ</h3>
                  <span className="text-xs text-stone-500">
                    মোট <strong className="font-num text-stone-900">{stats.donorCount}</strong> জন দিয়েছে ·{' '}
                    <strong className="font-num text-emerald-800">{formatTaka(stats.grandTotal)}</strong>
                    {stats.totalWorkAmount > 0 && (
                      <>
                        {' '}
                        (মাহফিল{' '}
                        <strong className="font-num text-stone-800">
                          {formatTaka(stats.mahfilTotal)}
                        </strong>{' '}
                        · কাজ{' '}
                        <strong className="font-num text-stone-800">
                          {formatTaka(stats.totalWorkAmount)}
                        </strong>
                        )
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-stone-600">
                  {isSheetReady && sheetConfig
                    ? `সংযুক্ত Google Sheet: ${sheetConfig.spreadsheetTitle}`
                    : 'অ্যাপের সব হিসাব শিট (CSV) বা JSON ফাইল হিসেবে ডাউনলোড করুন অথবা Google Sheet-এ ব্যাকআপ রাখুন।'}
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      exportDonationsToCsv(entries, 'Mahfil_2026_Collection');
                      showToast('শিট (CSV) ডাউনলোড শুরু হয়েছে।');
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-semibold text-stone-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                    <span>Sheet ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportDonationsToJson(entries, 'Mahfil_2026_Collection');
                      showToast('JSON ব্যাকআপ ডাউনলোড শুরু হয়েছে।');
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-semibold text-stone-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                    <span>JSON ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsBackupModalOpen(true)}
                    className="col-span-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                    <span>Google Sheet ব্যাকআপ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLockApp}
                    className="lg:hidden col-span-2 min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-semibold text-stone-800 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>অ্যাপ লক করুন</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-14">
          <button
            type="button"
            onClick={() => setMobileTab('entry')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              mobileTab === 'entry'
                ? 'text-emerald-800 font-bold'
                : 'text-stone-500 font-medium'
            }`}
          >
            <PlusCircle className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] leading-none">নতুন এন্ট্রি</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('list')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              mobileTab === 'list'
                ? 'text-emerald-800 font-bold'
                : 'text-stone-500 font-medium'
            }`}
          >
            <List className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] leading-none">তালিকা ({entries.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('summary')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              mobileTab === 'summary'
                ? 'text-emerald-800 font-bold'
                : 'text-stone-500 font-medium'
            }`}
          >
            <PieChart className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] leading-none">হিসাব</span>
          </button>
        </div>
      </nav>

      {/* Google Sheet Backup Modal */}
      {isBackupModalOpen && (
        <SheetBackupModal
          isGoogleConnected={Boolean(token)}
          userEmail={user?.email || null}
          sheetConfig={sheetConfig}
          totalEntries={entries.length}
          unsyncedCount={stats.unsyncedCount}
          isSigningIn={isSigningIn}
          isBackingUp={isBackingUp}
          isPulling={isPulling}
          authNotice={authNotice}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleDisconnect={handleGoogleDisconnect}
          onCreateSheet={handleCreateBackupSheet}
          onConnectSheet={handleConnectBackupSheet}
          onBackupAllPending={handleBackupAllPending}
          onPullFromSheet={handlePullFromSheet}
          onClearSheetConfig={handleClearSheetConfig}
          onClose={() => setIsBackupModalOpen(false)}
        />
      )}

      {/* Edit Row Modal (with explicit confirmation step) */}
      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          onConfirmUpdate={handleConfirmUpdate}
          onClose={() => setEditingEntry(null)}
          isUpdating={isMutatingRow}
        />
      )}

      {/* Delete Row Confirmation Modal */}
      {deletingEntry && (
        <ConfirmActionModal
          entry={deletingEntry}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingEntry(null)}
          isProcessing={isMutatingRow}
        />
      )}

      {/* Small Popup for Accidental Paid Click ("ভুলে চাপ লেগেছে?") */}
      {undoPaidTarget && (
        <UndoPaidModal
          entry={undoPaidTarget}
          onConfirmUndo={handleConfirmUndoPaid}
          onCancel={() => setUndoPaidTarget(null)}
          isProcessing={isMutatingRow}
        />
      )}

      {/* Khata / List Scanner Modal */}
      {isScanModalOpen && (
        <ScanListModal
          defaultCollector={defaultCollectorName}
          knownCollectors={knownCollectors}
          onImportItems={handleImportScannedDonations}
          onClose={() => setIsScanModalOpen(false)}
        />
      )}
    </div>
  );
}
