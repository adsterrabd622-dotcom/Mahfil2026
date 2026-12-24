import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  HandCoins,
  Home,
  BarChart3,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Download,
  FileDown,
  FileJson,
  FileSpreadsheet,
  X,
  Wallet,
  Clock,
  Check,
  ChevronRight,
  ReceiptText,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRightLeft,
  AlertTriangle,
  Loader2,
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
  subscribeExpenses,
  saveExpenseToFirestore,
  deleteExpenseFromFirestore,
  subscribeTransfers,
  saveTransferToFirestore,
  deleteTransferFromFirestore,
  testFirestoreConnection,
  isPermissionDeniedError,
} from './services/firestoreService';
import {
  DonationEntry,
  DonationFormValues,
  ExpenseEntry,
  ExpenseFormValues,
  PaymentMethod,
  ScannedDonationItem,
  SheetConfig,
  WalletTransfer,
} from './types';
import {
  exportDonationsToCsv,
  exportDonationsToJson,
  formatCurrentDateTime,
  formatTaka,
} from './utils/format';
import { buildConfirmationSms, copyTextToClipboard } from './utils/sms';
import { isSessionUnlocked, setSessionUnlocked } from './utils/passcode';
import {
  addVillageToLists,
  buildVillageOptions,
  loadCustomVillages,
  loadHiddenVillages,
  removeVillageFromLists,
} from './utils/villages';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SheetBackupModal } from './components/SheetBackupModal';
import { DonationEntryForm } from './components/DonationEntryForm';
import { CollectionList, PaymentFilter } from './components/CollectionList';
import { ExpenseEntryForm } from './components/ExpenseEntryForm';
import { ExpenseList } from './components/ExpenseList';
import { SummaryBreakdown } from './components/SummaryBreakdown';
import { EditEntryModal } from './components/EditEntryModal';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { ConfirmPaidModal } from './components/ConfirmPaidModal';
import { UndoPaidModal } from './components/UndoPaidModal';
import { ScanListModal } from './components/ScanListModal';
import { CopySmsModal } from './components/CopySmsModal';
import { TransferWalletModal } from './components/TransferWalletModal';
import { StatementModal } from './components/StatementModal';

type WorkspaceMode = 'collection' | 'expense';
type MobileTab = 'donation' | 'expense' | 'list' | 'summary';
type DesktopRightTab = 'list' | 'summary';

const LOCAL_ENTRIES_KEY = 'mahfil_2026_donations_v1';
const LOCAL_EXPENSES_KEY = 'mahfil_2026_expenses_v1';
const LOCAL_TRANSFERS_KEY = 'mahfil_2026_transfers_v1';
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

function loadLocalExpenses(): ExpenseEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_EXPENSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExpenseEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveLocalExpenses(expenses: ExpenseEntry[]): void {
  localStorage.setItem(LOCAL_EXPENSES_KEY, JSON.stringify(expenses));
}

function loadLocalTransfers(): WalletTransfer[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRANSFERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WalletTransfer[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveLocalTransfers(transfers: WalletTransfer[]): void {
  localStorage.setItem(LOCAL_TRANSFERS_KEY, JSON.stringify(transfers));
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
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => isSessionUnlocked());

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('collection');
  const [mobileTab, setMobileTab] = useState<MobileTab>('list');
  const [desktopRightTab, setDesktopRightTab] = useState<DesktopRightTab>('list');

  const [entries, setEntries] = useState<DonationEntry[]>(() => loadLocalEntries());
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(() => loadLocalExpenses());
  const [transfers, setTransfers] = useState<WalletTransfer[]>(() => loadLocalTransfers());
  const [customVillages, setCustomVillages] = useState<string[]>(() => loadCustomVillages());
  const [hiddenVillages, setHiddenVillages] = useState<string[]>(() => loadHiddenVillages());

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [sheetConfig, setSheetConfig] = useState<SheetConfig | null>(null);

  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [selectedCollector, setSelectedCollector] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');

  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
  const [selectedExpenseCategory, setSelectedExpenseCategory] = useState('');

  const [editingEntry, setEditingEntry] = useState<DonationEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<DonationEntry | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<ExpenseEntry | null>(null);
  const [confirmPaidTarget, setConfirmPaidTarget] = useState<DonationEntry | null>(null);
  const [undoPaidTarget, setUndoPaidTarget] = useState<DonationEntry | null>(null);
  const [smsTarget, setSmsTarget] = useState<DonationEntry | null>(null);
  const [transferModalFrom, setTransferModalFrom] = useState<'bkash' | 'nagad' | null>(null);
  const [isMutatingRow, setIsMutatingRow] = useState(false);

  useEffect(() => {
    saveLocalEntries(entries);
  }, [entries]);

  useEffect(() => {
    saveLocalExpenses(expenses);
  }, [expenses]);

  useEffect(() => {
    saveLocalTransfers(transfers);
  }, [transfers]);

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

    const unsubscribeDonations = subscribeDonations(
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

    const unsubscribeExpenses = subscribeExpenses(
      (cloudExpenses, fromCache) => {
        if (cancelled) return;
        if (!fromCache || cloudExpenses.length > 0) {
          setExpenses(cloudExpenses);
        }
      },
      (err) => {
        if (cancelled) return;
        console.error('Expense subscription error:', err);
      }
    );

    const unsubscribeTransfers = subscribeTransfers(
      (cloudTransfers, fromCache) => {
        if (cancelled) return;
        if (!fromCache || cloudTransfers.length > 0) {
          setTransfers(cloudTransfers);
        }
      },
      (err) => {
        if (cancelled) return;
        console.error('Transfer subscription error:', err);
      }
    );

    return () => {
      cancelled = true;
      unsubscribeDonations();
      unsubscribeExpenses();
      unsubscribeTransfers();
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

    setEntries((prev) => [newEntry, ...prev]);
    handleAddVillage(newEntry.village);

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

  const handleAddExpense = async (values: ExpenseFormValues) => {
    setIsSubmitting(true);
    setSyncError(null);

    const nextSerial = expenses.length + 1;
    const newExpense: ExpenseEntry = {
      localId:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      id: `E-${String(nextSerial).padStart(3, '0')}`,
      dateTime: formatCurrentDateTime(),
      title: values.title.trim(),
      category: values.category.trim(),
      amount: values.amount,
      spender: values.spender.trim(),
      note: values.note.trim(),
      createdAtMs: Date.now(),
    };

    setExpenses((prev) => [newExpense, ...prev]);

    try {
      await saveExpenseToFirestore(newExpense);
      showToast(`${newExpense.title} — ${formatTaka(newExpense.amount)} খরচ জমা হয়েছে!`);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        setSyncError(
          'Firebase Firestore Rules অনুমতি না থাকায় খরচ অন্য ফোনে সিঙ্ক হয়নি, তবে এই ফোনে সেভ হয়েছে।'
        );
      } else {
        setSyncError('খরচ সেভ হয়েছে, তবে অনলাইন Firebase সিঙ্কে সমস্যা হয়েছে।');
      }
      showToast(`${newExpense.title} — ${formatTaka(newExpense.amount)} খরচ সেভ হয়েছে!`);
    } finally {
      setIsSubmitting(false);
    }
  };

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
      paidAtMs: item.paid ? baseNowMs + idx : undefined,
      syncedToSheet: false,
      createdAtMs: baseNowMs + idx,
    }));

    const reversedForTop = [...newEntries].reverse();
    setEntries((prev) => [...reversedForTop, ...prev]);
    for (const item of newEntries) {
      if (item.village) handleAddVillage(item.village);
    }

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

    setWorkspaceMode('collection');
    setMobileTab('list');
    setDesktopRightTab('list');
  };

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
      handleAddVillage(finalEntry.village);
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

  const handleConfirmDeleteExpense = async () => {
    if (!deletingExpense) return;
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      await deleteExpenseFromFirestore(deletingExpense.localId);
      setExpenses((prev) => prev.filter((item) => item.localId !== deletingExpense.localId));
      setDeletingExpense(null);
      showToast('খরচের এন্ট্রি মুছে ফেলা হয়েছে।');
    } catch {
      setSyncError('খরচের এন্ট্রি মুছে ফেলতে সমস্যা হয়েছে।');
    } finally {
      setIsMutatingRow(false);
    }
  };

  const handleTogglePaidClick = (entry: DonationEntry) => {
    if (entry.paid) {
      setUndoPaidTarget(entry);
      return;
    }
    setConfirmPaidTarget(entry);
  };

  const handleConfirmPaid = async (
    method: PaymentMethod,
    paymentRef: string,
    autoCopySms: boolean,
    paidAmount: number,
    paidWorkAmount: number,
    chosenPaidAtMs: number
  ) => {
    if (!confirmPaidTarget) return;
    const target = confirmPaidTarget;
    const amountChanged =
      paidAmount !== target.amount || paidWorkAmount !== (Number(target.workAmount) || 0);
    const paidAtMs =
      typeof chosenPaidAtMs === 'number' && Number.isFinite(chosenPaidAtMs) && chosenPaidAtMs > 0
        ? Math.round(chosenPaidAtMs)
        : Date.now();
    const updatedEntry: DonationEntry = {
      ...target,
      amount: paidAmount,
      workAmount: paidWorkAmount,
      paid: true,
      paidAtMs,
      paymentMethod: method,
      paymentRef: paymentRef || undefined,
    };

    setEntries((prev) =>
      prev.map((item) => (item.localId === target.localId ? updatedEntry : item))
    );
    setConfirmPaidTarget(null);

    void updateDonationFieldsInFirestore(
      target.localId,
      {
        amount: paidAmount,
        workAmount: paidWorkAmount,
        paid: true,
        paidAtMs,
        paymentMethod: method,
        paymentRef,
      },
      updatedEntry
    ).catch(() => {
      void saveDonationToFirestore(updatedEntry).catch((err) => {
        if (isPermissionDeniedError(err)) {
          setSyncError(
            'Firebase Firestore Rules অনুমতি না থাকায় পরিবর্তন অন্য ফোনে সিঙ্ক হয়নি।'
          );
        }
      });
    });

    if (amountChanged && token && sheetConfig && target.syncedToSheet && target.rowNumber) {
      void updateDonationRow(token, sheetConfig, updatedEntry).catch(() => {
        // Keep local & Firestore update intact if sheet sync fails silently
      });
    }

    const totalPaid = paidAmount + paidWorkAmount;
    const methodText =
      method === 'bkash' ? 'বিকাশ' : method === 'nagad' ? 'নগদ' : 'ক্যাশ';

    if (autoCopySms && (method === 'bkash' || method === 'nagad')) {
      const smsText = buildConfirmationSms(updatedEntry, method, paymentRef);
      const copied = await copyTextToClipboard(smsText);
      if (copied) {
        showToast(`${target.donorName} — ${formatTaka(totalPaid)} (${methodText}) সেভ ও SMS কপি হয়েছে!`);
      } else {
        showToast(`${target.donorName} — ${formatTaka(totalPaid)} (${methodText}) সেভ হয়েছে।`);
        setSmsTarget(updatedEntry);
      }
    } else {
      showToast(`${target.donorName} — ${formatTaka(totalPaid)} (${methodText}) পরিশোধ সেভ হয়েছে।`);
    }
  };

  const handleQuickCopySms = async (entry: DonationEntry) => {
    const method: PaymentMethod = entry.paymentMethod === 'nagad' ? 'nagad' : 'bkash';
    const smsText = buildConfirmationSms(entry, method, entry.paymentRef || '');
    const copied = await copyTextToClipboard(smsText);
    if (copied) {
      const label = method === 'bkash' ? 'বিকাশ' : 'নগদ';
      showToast(`${entry.donorName}-এর ${label} কনফার্মেশন SMS কপি হয়েছে!`);
    } else {
      setSmsTarget(entry);
    }
  };

  const handleTransferToCash = async (
    fromMethod: 'bkash' | 'nagad',
    amount: number,
    note: string
  ) => {
    const newTransfer: WalletTransfer = {
      localId:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      fromMethod,
      toMethod: 'cash',
      amount,
      dateTime: formatCurrentDateTime(),
      note,
      createdAtMs: Date.now(),
    };

    setTransfers((prev) => [newTransfer, ...prev]);
    setTransferModalFrom(null);

    try {
      await saveTransferToFirestore(newTransfer);
    } catch {
      // Local state & localStorage already updated
    }

    const fromLabel = fromMethod === 'bkash' ? 'বিকাশ' : 'নগদ';
    showToast(`${fromLabel} থেকে ${formatTaka(amount)} ক্যাশে ট্রান্সফার হয়েছে!`);
  };

  const handleDeleteTransfer = async (transfer: WalletTransfer) => {
    setTransfers((prev) => prev.filter((item) => item.localId !== transfer.localId));
    try {
      await deleteTransferFromFirestore(transfer.localId);
    } catch {
      // Local state & localStorage already updated
    }
    showToast('ট্রান্সফার রেকর্ড মুছে ফেলা হয়েছে।');
  };

  const handleConfirmUndoPaid = async () => {
    if (!undoPaidTarget) return;
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      const updated: DonationEntry = {
        ...undoPaidTarget,
        paid: false,
        paidAtMs: undefined,
        paymentMethod: undefined,
        paymentRef: undefined,
      };
      if (token && sheetConfig && updated.syncedToSheet && updated.rowNumber) {
        await updateDonationRow(token, sheetConfig, updated);
      }
      await updateDonationFieldsInFirestore(
        updated.localId,
        { paid: false, paidAtMs: null, paymentMethod: null, paymentRef: '' },
        updated
      );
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

  const handleUpdatePaidDate = async (newPaidAtMs: number) => {
    if (!undoPaidTarget) return;
    setIsMutatingRow(true);
    setSyncError(null);
    try {
      const updated: DonationEntry = {
        ...undoPaidTarget,
        paid: true,
        paidAtMs: Math.round(newPaidAtMs),
      };
      await updateDonationFieldsInFirestore(
        updated.localId,
        { paid: true, paidAtMs: updated.paidAtMs },
        updated
      );
      setEntries((prev) =>
        prev.map((item) => (item.localId === updated.localId ? updated : item))
      );
      setUndoPaidTarget(null);
      showToast(`${updated.donorName}-এর টাকা পরিশোধের তারিখ আপডেট হয়েছে।`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'তারিখ আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setIsMutatingRow(false);
    }
  };

  const handleAssignTodayToEntries = async (localIds: string[]) => {
    if (localIds.length === 0) return;
    const nowMs = Date.now();
    const idSet = new Set(localIds);
    const updatedList: DonationEntry[] = entries
      .filter((item) => idSet.has(item.localId))
      .map((item) => ({
        ...item,
        paid: true,
        paidAtMs: nowMs,
      }));

    if (updatedList.length === 0) return;

    setEntries((prev) =>
      prev.map((item) =>
        idSet.has(item.localId) ? { ...item, paid: true, paidAtMs: nowMs } : item
      )
    );

    void Promise.all(
      updatedList.map((item) =>
        updateDonationFieldsInFirestore(
          item.localId,
          { paid: true, paidAtMs: nowMs },
          item
        )
      )
    ).catch((err) => {
      if (isPermissionDeniedError(err)) {
        setSyncError(
          'Firebase Firestore Rules অনুমতি না থাকায় পরিবর্তন অন্য ফোনে সিঙ্ক হয়নি।'
        );
      }
    });

    showToast(`${updatedList.length} জনের আদায় আজকের তারিখে যুক্ত হয়েছে!`);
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
    const unsyncedCount = entries.filter((e) => !e.syncedToSheet).length;

    const bkashCollected = entries.reduce(
      (sum, e) =>
        e.paid && e.paymentMethod === 'bkash'
          ? sum + e.amount + (Number(e.workAmount) || 0)
          : sum,
      0
    );
    const nagadCollected = entries.reduce(
      (sum, e) =>
        e.paid && e.paymentMethod === 'nagad'
          ? sum + e.amount + (Number(e.workAmount) || 0)
          : sum,
      0
    );
    const cashCollected = paidAmount - bkashCollected - nagadCollected;

    const bkashTransferred = transfers.reduce(
      (sum, t) => (t.fromMethod === 'bkash' ? sum + t.amount : sum),
      0
    );
    const nagadTransferred = transfers.reduce(
      (sum, t) => (t.fromMethod === 'nagad' ? sum + t.amount : sum),
      0
    );

    const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
    const bkashBalance = Math.max(0, bkashCollected - bkashTransferred);
    const nagadBalance = Math.max(0, nagadCollected - nagadTransferred);
    const cashBalance =
      cashCollected +
      (bkashCollected - bkashBalance) +
      (nagadCollected - nagadBalance) -
      totalExpense;

    const netBalance = paidAmount - totalExpense;
    const cashInHand = cashBalance;
    const collectionRate =
      grandTotal > 0 ? Math.min(100, Math.round((paidAmount / grandTotal) * 100)) : 0;

    return {
      mahfilTotal,
      grandTotal,
      paidAmount,
      paidCount,
      unpaidAmount,
      unpaidCount,
      totalWorkAmount,
      donorCount: entries.length,
      unsyncedCount,
      totalExpense,
      expenseCount: expenses.length,
      netBalance,
      cashInHand,
      cashBalance,
      bkashBalance,
      nagadBalance,
      collectionRate,
    };
  }, [entries, expenses, transfers]);

  const knownCollectors = useMemo(
    () => Array.from(new Set(entries.map((e) => e.collector).filter(Boolean))),
    [entries]
  );

  const villageOptions = useMemo(
    () =>
      buildVillageOptions(
        entries.map((e) => e.village),
        customVillages,
        hiddenVillages
      ),
    [entries, customVillages, hiddenVillages]
  );

  const handleAddVillage = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || clean === 'অনির্ধারিত') return;
      const currentCustom = loadCustomVillages();
      const currentHidden = loadHiddenVillages();
      const res = addVillageToLists(clean, currentCustom, currentHidden);
      setCustomVillages(res.custom);
      setHiddenVillages(res.hidden);
    },
    []
  );

  const handleRemoveVillage = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const currentCustom = loadCustomVillages();
    const currentHidden = loadHiddenVillages();
    const res = removeVillageFromLists(clean, currentCustom, currentHidden);
    setCustomVillages(res.custom);
    setHiddenVillages(res.hidden);
  }, []);

  const knownSpenders = useMemo(
    () => Array.from(new Set(expenses.map((e) => e.spender).filter(Boolean))),
    [expenses]
  );

  if (!isUnlocked) {
    return (
      <SignedOutLanding
        onUnlock={() => {
          setSessionUnlocked(true);
          setWorkspaceMode('collection');
          setMobileTab('list');
          setIsUnlocked(true);
        }}
      />
    );
  }

  const defaultCollectorName = user?.displayName?.trim() || '';
  const isSheetReady = Boolean(token && sheetConfig);

  return (
    <div className="min-h-dvh pb-[76px] lg:pb-12">
      {/* Frosted White Glassy Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75 text-slate-900 border-b border-slate-200/80 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.08)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 lg:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="w-7 h-7 lg:w-8 lg:h-8 rounded-xl bg-brand-gradient text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-sky-200" aria-hidden="true" />
            </span>
            <span className="font-display text-lg lg:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
              Mahfil 2026
            </span>
          </div>

          {/* Zone 2: Clean Single-line Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('collection');
                setDesktopRightTab('list');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                workspaceMode === 'collection' && desktopRightTab === 'list'
                  ? 'text-blue-700 font-bold underline decoration-blue-600 decoration-2 underline-offset-8'
                  : 'hover:text-slate-950'
              }`}
            >
              চাঁদার তালিকা
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('expense');
                setDesktopRightTab('list');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                workspaceMode === 'expense' && desktopRightTab === 'list'
                  ? 'text-rose-600 font-bold underline decoration-rose-500 decoration-2 underline-offset-8'
                  : 'hover:text-slate-950'
              }`}
            >
              খরচের তালিকা
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('summary')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                desktopRightTab === 'summary'
                  ? 'text-indigo-700 font-bold underline decoration-amber-500 decoration-2 underline-offset-8'
                  : 'hover:text-slate-950'
              }`}
            >
              সম্পূর্ণ হিসাব
            </button>
            <button
              type="button"
              onClick={handleLockApp}
              className="py-1 whitespace-nowrap shrink-0 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              লক করুন
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsBackupModalOpen(true)}
              className="h-9 lg:h-10 px-3.5 lg:px-4 rounded-xl bg-brand-gradient hover:opacity-95 active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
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
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 lg:pt-6 space-y-3 lg:space-y-5">
        {/* Floating Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            className="animate-toast-enter fixed bottom-[74px] left-3 right-3 sm:left-auto sm:right-6 lg:bottom-6 sm:max-w-sm z-50 flex items-center justify-between gap-2.5 rounded-xl bg-brand-gradient text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-xl border border-white/15"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true" />
              <span className="leading-snug">{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="বিজ্ঞপ্তি বন্ধ করুন"
              className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg text-blue-200 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline Error Banner */}
        {syncError && (
          <div
            role="alert"
            className="animate-panel-fade flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {/* Mobile Compact Live Balance & Wallet Strip */}
        {(mobileTab === 'list' || mobileTab === 'donation' || mobileTab === 'expense') && (
          <div className="lg:hidden bg-royal-gradient text-white rounded-xl px-3.5 py-2.5 shadow-sm space-y-1.5">
            <button
              type="button"
              onClick={() => setMobileTab('summary')}
              className="w-full flex items-center justify-between gap-2 active:scale-[0.99] transition-all cursor-pointer text-left"
            >
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-[11px] font-medium text-sky-200">ব্যালেন্স</span>
                <span
                  className={`text-sm font-extrabold font-num truncate ${
                    stats.netBalance >= 0 ? 'text-amber-300' : 'text-rose-300'
                  }`}
                >
                  {formatTaka(stats.netBalance)}
                </span>
                <span className="text-[11px] text-slate-300 truncate">
                  · আদায় <strong className="font-num text-white">{formatTaka(stats.paidAmount)}</strong> · খরচ{' '}
                  <strong className="font-num text-rose-300">{formatTaka(stats.totalExpense)}</strong>
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            </button>

            {(stats.bkashBalance > 0 || stats.nagadBalance > 0) && (
              <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2.5 min-w-0 truncate">
                  <span className="text-sky-200">
                    ক্যাশ <strong className="font-num text-white">{formatTaka(stats.cashBalance)}</strong>
                  </span>
                  {stats.bkashBalance > 0 && (
                    <span className="text-pink-200">
                      বিকাশ <strong className="font-num text-white">{formatTaka(stats.bkashBalance)}</strong>
                    </span>
                  )}
                  {stats.nagadBalance > 0 && (
                    <span className="text-amber-200">
                      নগদ <strong className="font-num text-white">{formatTaka(stats.nagadBalance)}</strong>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTransferModalFrom(stats.bkashBalance > 0 ? 'bkash' : 'nagad')
                  }
                  className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-amber-200 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3 h-3" aria-hidden="true" />
                  <span>ক্যাশে আনুন</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Executive Gradient KPI Card System */}
        <section
          aria-label="আর্থিক সারসংক্ষেপ ও ব্যালেন্স"
          className={mobileTab === 'summary' ? 'block' : 'hidden lg:block'}
        >
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            {/* Focal Anchor: Net Balance (Midnight Navy-Indigo Gradient Card) */}
            <button
              type="button"
              onClick={() => {
                setMobileTab('summary');
                setDesktopRightTab('summary');
              }}
              className="col-span-2 lg:col-span-1 rounded-2xl p-4 sm:p-5 text-left bg-brand-gradient text-white shadow-[0_10px_24px_-10px_rgba(30,58,138,0.5)] hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-sky-200">নেট ব্যালেন্স</p>
                <span className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-extrabold font-num truncate ${
                  stats.netBalance >= 0 ? 'text-white' : 'text-rose-300'
                }`}
              >
                {formatTaka(stats.netBalance)}
              </p>
              <p className="text-[11px] text-blue-100/85 mt-1 truncate">
                আদায় − খরচ · বাকি{' '}
                <strong className="font-num text-amber-300">{formatTaka(stats.unpaidAmount)}</strong>
              </p>
            </button>

            {/* Total Collection Received in Hand (Sapphire Blue-Sky Gradient Card) */}
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('collection');
                setPaymentFilter('paid');
                setMobileTab('list');
                setDesktopRightTab('list');
              }}
              className="rounded-2xl p-4 sm:p-5 text-left bg-collection-gradient text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,0.45)] hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-blue-100">মোট আদায়</p>
                <span className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold font-num text-white truncate">
                {formatTaka(stats.paidAmount)}
              </p>
              <p className="text-[11px] text-blue-100/90 mt-1">
                <span className="font-num font-bold text-white">{stats.paidCount}</span> জন জমা ({stats.collectionRate}%)
              </p>
            </button>

            {/* Total Expenses (Soft Coral-Rose Gradient Card) */}
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('expense');
                setMobileTab('list');
                setDesktopRightTab('list');
              }}
              className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-white p-4 sm:p-5 text-left shadow-xs hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-rose-700">মোট খরচ</p>
                <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold font-num text-rose-600 truncate">
                {formatTaka(stats.totalExpense)}
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                <span className="font-num font-bold text-rose-700">{stats.expenseCount}</span> টি খাত
              </p>
            </button>

            {/* Total Listed Amount (Soft Sky-Blue Card) */}
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('collection');
                setPaymentFilter('all');
                setMobileTab('list');
                setDesktopRightTab('list');
              }}
              className="rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/85 via-white to-white p-4 sm:p-5 text-left shadow-xs hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-sky-800">মোট তালিকাভুক্ত</p>
                <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold font-num text-sky-700 truncate">
                {formatTaka(stats.grandTotal)}
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                <span className="font-num font-bold text-sky-800">{stats.donorCount}</span> জন দাতা
              </p>
            </button>

            {/* Unpaid Amount (Soft Amber-Gold Card) */}
            <button
              type="button"
              onClick={() => {
                setWorkspaceMode('collection');
                setPaymentFilter('unpaid');
                setMobileTab('list');
                setDesktopRightTab('list');
              }}
              className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/85 via-white to-white p-4 sm:p-5 text-left shadow-xs hover:-translate-y-0.5 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-amber-800">বাকি পাওনা</p>
                <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold font-num text-amber-700 truncate">
                {formatTaka(stats.unpaidAmount)}
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                <span className="font-num font-bold text-amber-800">{stats.unpaidCount}</span> জন বাকি
              </p>
            </button>
          </div>

          {/* Desktop Wallet Status & Transfer Bar */}
          <div className="hidden lg:flex items-center justify-between gap-4 mt-3 bg-white rounded-2xl border border-slate-200/80 px-5 py-3 shadow-xs">
            <div className="flex items-center gap-6 text-sm">
              <span className="text-slate-600">
                হাতে ক্যাশ:{' '}
                <strong className="font-num text-slate-900">{formatTaka(stats.cashBalance)}</strong>
              </span>
              <span className="text-slate-600">
                বিকাশ (bKash):{' '}
                <strong className="font-num text-[#d12053]">{formatTaka(stats.bkashBalance)}</strong>
              </span>
              <span className="text-slate-600">
                নগদ (Nagad):{' '}
                <strong className="font-num text-orange-600">{formatTaka(stats.nagadBalance)}</strong>
              </span>
            </div>

            {(stats.bkashBalance > 0 || stats.nagadBalance > 0) && (
              <button
                type="button"
                onClick={() =>
                  setTransferModalFrom(stats.bkashBalance > 0 ? 'bkash' : 'nagad')
                }
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-brand-gradient hover:opacity-95 active:scale-[0.98] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>বিকাশ/নগদ → ক্যাশে আনুন</span>
              </button>
            )}
          </div>
        </section>

        {/* Desktop Workspace Toolbar */}
        <div className="hidden lg:flex items-center justify-between gap-4 pt-1">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl shadow-xs">
            <button
              type="button"
              onClick={() => setWorkspaceMode('collection')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                workspaceMode === 'collection'
                  ? 'bg-collection-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>চাঁদা কালেকশন ({entries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('expense')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                workspaceMode === 'expense'
                  ? 'bg-expense-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ReceiptText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>মাহফিল খরচ ({expenses.length})</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl shadow-xs">
            <button
              type="button"
              onClick={() => setDesktopRightTab('list')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                desktopRightTab === 'list'
                  ? 'bg-brand-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {workspaceMode === 'collection' ? 'আদায়ের তালিকা' : 'খরচের তালিকা'}
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('summary')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                desktopRightTab === 'summary'
                  ? 'bg-brand-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সম্পূর্ণ হিসাব ও বিশ্লেষণ
            </button>
          </div>
        </div>

        {/* Responsive Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Entry Forms */}
          <div
            className={`lg:col-span-5 ${
              mobileTab === 'donation' || mobileTab === 'expense'
                ? 'block animate-panel-fade lg:animate-none'
                : 'hidden lg:block'
            }`}
          >
            <div className={mobileTab === 'donation' ? 'block lg:hidden' : 'hidden'}>
              <DonationEntryForm
                defaultCollector={defaultCollectorName}
                knownCollectors={knownCollectors}
                villageOptions={villageOptions}
                onAddVillage={handleAddVillage}
                onRemoveVillage={handleRemoveVillage}
                onSubmit={handleAddDonation}
                onOpenScan={() => setIsScanModalOpen(true)}
                isSubmitting={isSubmitting}
              />
            </div>

            <div className={mobileTab === 'expense' ? 'block lg:hidden' : 'hidden'}>
              <ExpenseEntryForm
                defaultSpender={defaultCollectorName}
                knownSpenders={knownSpenders}
                onSubmit={handleAddExpense}
                isSubmitting={isSubmitting}
              />
            </div>

            <div className="hidden lg:block">
              {workspaceMode === 'collection' ? (
                <DonationEntryForm
                  defaultCollector={defaultCollectorName}
                  knownCollectors={knownCollectors}
                  villageOptions={villageOptions}
                  onAddVillage={handleAddVillage}
                  onRemoveVillage={handleRemoveVillage}
                  onSubmit={handleAddDonation}
                  onOpenScan={() => setIsScanModalOpen(true)}
                  isSubmitting={isSubmitting}
                />
              ) : (
                <ExpenseEntryForm
                  defaultSpender={defaultCollectorName}
                  knownSpenders={knownSpenders}
                  onSubmit={handleAddExpense}
                  isSubmitting={isSubmitting}
                />
              )}
            </div>
          </div>

          {/* Right Column: List & Total Analysis */}
          <div
            className={`lg:col-span-7 space-y-4 ${
              mobileTab === 'list' || mobileTab === 'summary'
                ? 'block animate-panel-fade lg:animate-none'
                : 'hidden lg:block'
            }`}
          >
            {/* Mobile List Mode Switcher */}
            {mobileTab === 'list' && (
              <div className="lg:hidden grid grid-cols-2 gap-1 p-1 bg-white border border-slate-200/80 rounded-xl shadow-xs">
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('collection')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    workspaceMode === 'collection'
                      ? 'bg-collection-gradient text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  চাঁদা আদায় ({entries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('expense')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    workspaceMode === 'expense'
                      ? 'bg-expense-gradient text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  মাহফিল খরচ ({expenses.length})
                </button>
              </div>
            )}

            {/* List View */}
            <div
              className={`${
                mobileTab === 'list' ? 'block' : 'hidden'
              } ${desktopRightTab === 'list' ? 'lg:block animate-panel-fade' : 'lg:hidden'}`}
            >
              {workspaceMode === 'collection' ? (
                <CollectionList
                  entries={entries}
                  isLoading={isPulling}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedVillage={selectedVillage}
                  onVillageFilterChange={setSelectedVillage}
                  selectedCollector={selectedCollector}
                  onCollectorFilterChange={setSelectedCollector}
                  paymentFilter={paymentFilter}
                  onPaymentFilterChange={setPaymentFilter}
                  onTogglePaidClick={handleTogglePaidClick}
                  onEditEntry={(entry) => setEditingEntry(entry)}
                  onDeleteEntry={(entry) => setDeletingEntry(entry)}
                  onCopySms={(entry) => void handleQuickCopySms(entry)}
                  onExportCsv={() => exportDonationsToCsv(entries, 'Mahfil_2026_Collection')}
                  onOpenScan={() => setIsScanModalOpen(true)}
                />
              ) : (
                <ExpenseList
                  expenses={expenses}
                  isLoading={false}
                  searchQuery={expenseSearchQuery}
                  onSearchChange={setExpenseSearchQuery}
                  selectedCategory={selectedExpenseCategory}
                  onCategoryFilterChange={setSelectedExpenseCategory}
                  onDeleteExpense={(exp) => setDeletingExpense(exp)}
                />
              )}
            </div>

            {/* Summary Total Analysis + Downloads */}
            <div
              className={`space-y-4 ${
                mobileTab === 'summary' ? 'block' : 'hidden'
              } ${desktopRightTab === 'summary' ? 'lg:block animate-panel-fade' : 'lg:hidden'}`}
            >
              <SummaryBreakdown
                entries={entries}
                expenses={expenses}
                transfers={transfers}
                cashBalance={stats.cashBalance}
                bkashBalance={stats.bkashBalance}
                nagadBalance={stats.nagadBalance}
                onOpenTransfer={(fromMethod) => setTransferModalFrom(fromMethod)}
                onDeleteTransfer={(tr) => void handleDeleteTransfer(tr)}
                onAssignTodayToEntries={handleAssignTodayToEntries}
                onSelectVillageFilter={(village) => {
                  setWorkspaceMode('collection');
                  setSelectedVillage(village);
                  setSelectedCollector('');
                  setMobileTab('list');
                  setDesktopRightTab('list');
                }}
                onSelectCollectorFilter={(collector) => {
                  setWorkspaceMode('collection');
                  setSelectedCollector(collector);
                  setSelectedVillage('');
                  setMobileTab('list');
                  setDesktopRightTab('list');
                }}
                onSelectExpenseCategoryFilter={(category) => {
                  setWorkspaceMode('expense');
                  setSelectedExpenseCategory(category);
                  setMobileTab('list');
                  setDesktopRightTab('list');
                }}
                onOpenStatement={() => setIsStatementModalOpen(true)}
              />

              {/* Download & Backup Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">ডাউনলোড ও ব্যাকআপ</h3>
                  <span className="text-xs text-slate-500">
                    {isSheetReady && sheetConfig
                      ? `শিট: ${sheetConfig.spreadsheetTitle}`
                      : 'CSV / JSON / Google Sheet'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsStatementModalOpen(true)}
                    className="col-span-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 active:scale-[0.985] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
                    <span>১-পৃষ্ঠার স্টেটমেন্ট ডাউনলোড (PDF / PNG)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportDonationsToCsv(entries, 'Mahfil_2026_Collection');
                      showToast('শিট (CSV) ডাউনলোড শুরু হয়েছে।');
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50/60 active:scale-[0.98] text-xs sm:text-sm font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                    <span>Sheet (CSV)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportDonationsToJson(entries, 'Mahfil_2026_Collection');
                      showToast('JSON ব্যাকআপ ডাউনলোড শুরু হয়েছে।');
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50/60 active:scale-[0.98] text-xs sm:text-sm font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <FileJson className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                    <span>JSON ব্যাকআপ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsBackupModalOpen(true)}
                    className="col-span-2 min-h-[44px] px-4 py-2 rounded-xl bg-brand-gradient hover:opacity-95 active:scale-[0.985] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-sky-300" aria-hidden="true" />
                    <span>Google Sheet ব্যাকআপ সেটিংস</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLockApp}
                    className="lg:hidden col-span-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-[0.985] text-sm font-semibold text-slate-700 inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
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

      {/* Frosted White Glassy Mobile Bottom Navigation Bar */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/82 backdrop-blur-xl supports-[backdrop-filter]:bg-white/75 text-slate-700 border-t border-slate-200/80 shadow-[0_-8px_28px_-10px_rgba(15,23,42,0.12)] pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px] items-center px-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWorkspaceMode('collection');
              setMobileTab('list');
            }}
            className={`h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              mobileTab === 'list'
                ? 'bg-brand-gradient text-white font-bold shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]'
                : 'text-slate-500 hover:text-slate-900 font-medium'
            }`}
          >
            <Home
              className="w-[18px] h-[18px]"
              strokeWidth={mobileTab === 'list' ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[11px] leading-none">হোম</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkspaceMode('collection');
              setMobileTab('donation');
            }}
            className={`h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              mobileTab === 'donation'
                ? 'bg-collection-gradient text-white font-bold shadow-[0_6px_14px_-4px_rgba(2,132,199,0.45)]'
                : 'text-slate-500 hover:text-blue-700 font-medium'
            }`}
          >
            <HandCoins
              className="w-[18px] h-[18px]"
              strokeWidth={mobileTab === 'donation' ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[11px] leading-none">চাঁদা</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWorkspaceMode('expense');
              setMobileTab('expense');
            }}
            className={`h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              mobileTab === 'expense'
                ? 'bg-expense-gradient text-white font-bold shadow-[0_6px_14px_-4px_rgba(225,29,72,0.45)]'
                : 'text-slate-500 hover:text-rose-600 font-medium'
            }`}
          >
            <ReceiptText
              className="w-[18px] h-[18px]"
              strokeWidth={mobileTab === 'expense' ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[11px] leading-none">খরচ</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('summary')}
            className={`h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
              mobileTab === 'summary'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold shadow-[0_6px_14px_-4px_rgba(245,158,11,0.45)]'
                : 'text-slate-500 hover:text-amber-600 font-medium'
            }`}
          >
            <BarChart3
              className="w-[18px] h-[18px]"
              strokeWidth={mobileTab === 'summary' ? 2.3 : 1.9}
              aria-hidden="true"
            />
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

      {/* Edit Row Modal */}
      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          villageOptions={villageOptions}
          onAddVillage={handleAddVillage}
          onRemoveVillage={handleRemoveVillage}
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

      {/* Delete Expense Confirmation Modal */}
      {deletingExpense && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="animate-sheet-enter bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 shadow-lg space-y-5">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto -mt-2 mb-1 sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">খরচের এন্ট্রি মুছে ফেলবেন?</h3>
                  <p className="text-xs text-slate-500">এই খরচের এন্ট্রিটি স্থায়ীভাবে মুছে যাবে।</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeletingExpense(null)}
                disabled={isMutatingRow}
                aria-label="বন্ধ করুন"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">খাত:</span>
                <span className="font-semibold text-slate-900">{deletingExpense.title}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">ক্যাটাগরি:</span>
                <span className="font-medium text-slate-800">{deletingExpense.category}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">পরিমাণ:</span>
                <span className="font-num font-bold text-rose-600">{formatTaka(deletingExpense.amount)}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isMutatingRow}
                onClick={() => setDeletingExpense(null)}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isMutatingRow}
                onClick={() => void handleConfirmDeleteExpense()}
                className="min-h-[46px] px-5 py-2 rounded-xl bg-expense-gradient hover:opacity-95 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isMutatingRow ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>মুছে ফেলা হচ্ছে...</span>
                  </>
                ) : (
                  <span>নিশ্চিত মুছুন</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Paid Payment Method Modal */}
      {confirmPaidTarget && (
        <ConfirmPaidModal
          entry={confirmPaidTarget}
          onConfirm={handleConfirmPaid}
          onCancel={() => setConfirmPaidTarget(null)}
        />
      )}

      {/* Undo Paid Modal */}
      {undoPaidTarget && (
        <UndoPaidModal
          entry={undoPaidTarget}
          onConfirmUndo={handleConfirmUndoPaid}
          onUpdatePaidDate={handleUpdatePaidDate}
          onCancel={() => setUndoPaidTarget(null)}
          isProcessing={isMutatingRow}
        />
      )}

      {/* Khata / List Scanner Modal */}
      {isScanModalOpen && (
        <ScanListModal
          defaultCollector={defaultCollectorName}
          knownCollectors={knownCollectors}
          villageOptions={villageOptions}
          onAddVillage={handleAddVillage}
          onRemoveVillage={handleRemoveVillage}
          onImportItems={handleImportScannedDonations}
          onClose={() => setIsScanModalOpen(false)}
        />
      )}

      {/* bKash / Nagad Confirmation SMS Copy Modal (Fallback) */}
      {smsTarget && (
        <CopySmsModal
          entry={smsTarget}
          onCopied={(msg) => showToast(msg)}
          onClose={() => setSmsTarget(null)}
        />
      )}

      {/* bKash / Nagad -> Cash Transfer Modal */}
      {transferModalFrom && (
        <TransferWalletModal
          initialFrom={transferModalFrom}
          bkashBalance={stats.bkashBalance}
          nagadBalance={stats.nagadBalance}
          onTransfer={handleTransferToCash}
          onClose={() => setTransferModalFrom(null)}
        />
      )}

      {/* One-Page Statement Preview & Download Modal */}
      {isStatementModalOpen && (
        <StatementModal
          entries={entries}
          expenses={expenses}
          cashBalance={stats.cashBalance}
          bkashBalance={stats.bkashBalance}
          nagadBalance={stats.nagadBalance}
          onNotify={(msg) => showToast(msg)}
          onClose={() => setIsStatementModalOpen(false)}
        />
      )}
    </div>
  );
}
