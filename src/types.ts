export const PRESET_VILLAGES = [
  'খারুয়া মুকুন্দ',
  'কালাইরপাড়',
  'ছয়বাড়িয়া',
  'গফরগাঁও',
] as const;

export const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000] as const;

export const PRESET_EXPENSE_CATEGORIES = [
  'প্যান্ডেল ও সামিয়ানা',
  'সাউন্ড সিস্টেম',
  'খাবার ও আপ্যায়ন',
  'বিদ্যুৎ ও জেনারেটর',
  'বিজ্ঞপ্তি ও প্রচার',
  'অন্যান্য',
] as const;

export type PaymentMethod = 'cash' | 'bkash' | 'nagad';

export interface DonationEntry {
  localId: string;
  rowNumber?: number; // 1-indexed Google Sheet row number when backed up
  id: string;
  dateTime: string;
  donorName: string;
  village: string;
  amount: number;
  workAmount: number;
  collector: string;
  note: string;
  paid: boolean;
  paidAtMs?: number;
  paymentMethod?: PaymentMethod;
  paymentRef?: string;
  syncedToSheet: boolean;
  createdAtMs?: number;
}

export interface ExpenseEntry {
  localId: string;
  id: string;
  dateTime: string;
  title: string;
  category: string;
  amount: number;
  spender: string;
  note: string;
  createdAtMs?: number;
}

export interface WalletTransfer {
  localId: string;
  fromMethod: 'bkash' | 'nagad';
  toMethod: 'cash';
  amount: number;
  dateTime: string;
  note: string;
  createdAtMs?: number;
}

export interface SheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  sheetId: number; // numeric gid for batchUpdate row deletion
  spreadsheetUrl: string;
}

export interface DonationFormValues {
  donorName: string;
  village: string;
  amount: number;
  workAmount: number;
  collector: string;
  note: string;
}

export interface ExpenseFormValues {
  title: string;
  category: string;
  amount: number;
  spender: string;
  note: string;
}

export interface GroupSummary {
  label: string;
  totalAmount: number;
  entryCount: number;
  percentage: number;
}

export interface ScannedDonationItem {
  donorName: string;
  amount: number;
  workAmount: number;
  village: string;
  paid: boolean;
  note: string;
}

