import { DonationEntry, GroupSummary } from '../types';

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (digit) => BENGALI_DIGITS[digit] ?? digit);
}

export function parseAmount(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  }
  const normalized = normalizeDigits(raw).replace(/[^0-9.]/g, '');
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
}

export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-IN')}`;
}

export function formatCurrentDateTime(): string {
  const now = new Date();
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);
}

export function buildGroupSummaries(
  entries: DonationEntry[],
  field: 'village' | 'collector'
): GroupSummary[] {
  const map = new Map<string, { totalAmount: number; entryCount: number }>();
  let grandTotal = 0;

  for (const entry of entries) {
    const key = entry[field].trim() || 'অনির্ধারিত';
    const rowTotal = entry.amount + (Number(entry.workAmount) || 0);
    const current = map.get(key) || { totalAmount: 0, entryCount: 0 };
    current.totalAmount += rowTotal;
    current.entryCount += 1;
    map.set(key, current);
    grandTotal += rowTotal;
  }

  return Array.from(map.entries())
    .map(([label, stats]) => ({
      label,
      totalAmount: stats.totalAmount,
      entryCount: stats.entryCount,
      percentage: grandTotal > 0 ? Math.round((stats.totalAmount / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);
}

export function exportDonationsToCsv(entries: DonationEntry[], fileTitle: string): void {
  const headers = [
    'ক্রমিক',
    'তারিখ ও সময়',
    'দাতার নাম',
    'গ্রাম',
    'টাকার পরিমাণ',
    'কাজের টাকা',
    'আদায়কারী',
    'মন্তব্য',
    'অবস্থা',
  ];
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [
    headers.map(escapeCsv).join(','),
    ...entries.map((e) =>
      [
        e.id,
        e.dateTime,
        e.donorName,
        e.village,
        e.amount,
        e.workAmount || 0,
        e.collector,
        e.note,
        e.paid ? 'টাকা প্রদান করেছেন' : 'বাকি',
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  // UTF-8 BOM ensures Excel/Sheets opens Bengali characters cleanly
  const blob = new Blob(['\uFEFF' + rows.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${fileTitle.replace(/\s+/g, '_')}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportDonationsToJson(entries: DonationEntry[], fileTitle: string): void {
  const totalAmount = entries.reduce((sum, e) => sum + e.amount, 0);
  const totalWorkAmount = entries.reduce((sum, e) => sum + (e.workAmount || 0), 0);
  const paidEntries = entries.filter((e) => e.paid);
  const paidAmount = paidEntries.reduce((sum, e) => sum + e.amount, 0);

  const payload = {
    exportedAt: new Date().toISOString(),
    title: fileTitle,
    summary: {
      totalDonors: entries.length,
      paidDonors: paidEntries.length,
      totalAmount,
      paidAmount,
      totalWorkAmount,
    },
    entries,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${fileTitle.replace(/\s+/g, '_')}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface PaidDateGroup {
  dateKey: string;
  label: string;
  subDate: string;
  isToday: boolean;
  isYesterday: boolean;
  entries: DonationEntry[];
  totalAmount: number;
  cashTotal: number;
  bkashTotal: number;
  nagadTotal: number;
}

export interface DailyCollectionSummary {
  todayKey: string;
  yesterdayKey: string;
  todayTotal: number;
  todayCount: number;
  yesterdayTotal: number;
  yesterdayCount: number;
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

export function getLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayAndYesterdayKeys(): { todayKey: string; yesterdayKey: string } {
  const now = new Date();
  const todayKey = getLocalDateKey(now.getTime());
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday.getTime());
  return { todayKey, yesterdayKey };
}

export function dateKeyToTimestamp(dateKey: string): number {
  const { todayKey } = getTodayAndYesterdayKeys();
  if (!dateKey || dateKey === todayKey) {
    return Date.now();
  }
  const parts = dateKey.split('-');
  if (parts.length !== 3) return Date.now();
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return Date.now();
  }
  const now = new Date();
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
}

export function getEntryPaidTimestamp(entry: DonationEntry): number {
  if (
    typeof entry.paidAtMs === 'number' &&
    Number.isFinite(entry.paidAtMs) &&
    entry.paidAtMs > 0
  ) {
    return entry.paidAtMs;
  }
  // If created today and marked paid earlier before paidAtMs existed, it was paid today.
  // Never fall back to older creation dates.
  if (
    entry.paid &&
    typeof entry.createdAtMs === 'number' &&
    Number.isFinite(entry.createdAtMs) &&
    entry.createdAtMs > 0
  ) {
    const { todayKey } = getTodayAndYesterdayKeys();
    if (getLocalDateKey(entry.createdAtMs) === todayKey) {
      return entry.createdAtMs;
    }
  }
  return 0;
}

export function formatDateKeyBangla(dateKey: string): string {
  if (!dateKey || dateKey === 'unknown') return 'আগের পরিশোধ (তারিখ দেওয়া নেই)';
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) {
    return dateKey;
  }
  return `${day} ${BN_MONTHS[monthIdx]} ${year}`;
}

export function formatFriendlyDateLabel(dateKey: string): {
  label: string;
  subDate: string;
  isToday: boolean;
  isYesterday: boolean;
} {
  if (!dateKey || dateKey === 'unknown') {
    return {
      label: 'আগের পরিশোধ (তারিখ দেওয়া নেই)',
      subDate: 'কার্ডে ক্লিক করে তারিখ সেট করা যাবে',
      isToday: false,
      isYesterday: false,
    };
  }
  const { todayKey, yesterdayKey } = getTodayAndYesterdayKeys();
  const formatted = formatDateKeyBangla(dateKey);

  if (dateKey === todayKey) {
    return { label: 'আজকে', subDate: formatted, isToday: true, isYesterday: false };
  }
  if (dateKey === yesterdayKey) {
    return { label: 'গতকাল', subDate: formatted, isToday: false, isYesterday: true };
  }
  return { label: formatted, subDate: '', isToday: false, isYesterday: false };
}

export function formatPaidDateTimeCompact(entry: DonationEntry): string {
  const ts = getEntryPaidTimestamp(entry);
  if (ts <= 0) return 'তারিখ যুক্ত নেই';
  const dateKey = getLocalDateKey(ts);
  const { label } = formatFriendlyDateLabel(dateKey);
  const timeStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(ts));
  return `${label}, ${timeStr}`;
}

export function groupPaidEntriesByDate(paidEntries: DonationEntry[]): PaidDateGroup[] {
  const map = new Map<string, PaidDateGroup>();

  for (const entry of paidEntries) {
    const ts = getEntryPaidTimestamp(entry);
    const dateKey = ts > 0 ? getLocalDateKey(ts) : 'unknown';
    const rowTotal = entry.amount + (Number(entry.workAmount) || 0);

    let group = map.get(dateKey);
    if (!group) {
      const info = formatFriendlyDateLabel(dateKey);
      group = {
        dateKey,
        label: info.label,
        subDate: info.subDate,
        isToday: info.isToday,
        isYesterday: info.isYesterday,
        entries: [],
        totalAmount: 0,
        cashTotal: 0,
        bkashTotal: 0,
        nagadTotal: 0,
      };
      map.set(dateKey, group);
    }

    group.entries.push(entry);
    group.totalAmount += rowTotal;
    if (entry.paymentMethod === 'bkash') {
      group.bkashTotal += rowTotal;
    } else if (entry.paymentMethod === 'nagad') {
      group.nagadTotal += rowTotal;
    } else {
      group.cashTotal += rowTotal;
    }
  }

  const groups = Array.from(map.values());
  groups.sort((a, b) => {
    if (a.dateKey === 'unknown') return 1;
    if (b.dateKey === 'unknown') return -1;
    return b.dateKey.localeCompare(a.dateKey);
  });

  for (const group of groups) {
    group.entries.sort((a, b) => getEntryPaidTimestamp(b) - getEntryPaidTimestamp(a));
  }

  return groups;
}

export function computeDailyCollectionSummary(
  entries: DonationEntry[]
): DailyCollectionSummary {
  const { todayKey, yesterdayKey } = getTodayAndYesterdayKeys();
  let todayTotal = 0;
  let todayCount = 0;
  let yesterdayTotal = 0;
  let yesterdayCount = 0;

  for (const entry of entries) {
    if (!entry.paid) continue;
    const ts = getEntryPaidTimestamp(entry);
    if (ts <= 0) continue;
    const key = getLocalDateKey(ts);
    const rowTotal = entry.amount + (Number(entry.workAmount) || 0);
    if (key === todayKey) {
      todayTotal += rowTotal;
      todayCount += 1;
    } else if (key === yesterdayKey) {
      yesterdayTotal += rowTotal;
      yesterdayCount += 1;
    }
  }

  return {
    todayKey,
    yesterdayKey,
    todayTotal,
    todayCount,
    yesterdayTotal,
    yesterdayCount,
  };
}

