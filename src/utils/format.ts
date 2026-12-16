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
