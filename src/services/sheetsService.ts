import { DonationEntry, SheetConfig } from '../types';
import { parseAmount } from '../utils/format';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const SHEET_HEADERS = [
  'ক্রমিক',
  'তারিখ ও সময়',
  'দাতার নাম',
  'গ্রাম',
  'টাকার পরিমাণ',
  'আদায়কারী',
  'মন্তব্য',
  'অবস্থা',
  'কাজের টাকা',
];

export class SheetsAuthError extends Error {
  constructor(message = 'Google সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার সাইন ইন করুন।') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new SheetsAuthError();
  }

  if (!response.ok) {
    let errorMessage = `Google Sheets এরর (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        errorMessage = errBody.error.message;
      }
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new Error(errorMessage);
  }

  return response.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

interface CreateSpreadsheetResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{
    properties: {
      sheetId: number;
      title: string;
    };
  }>;
}

export async function createMahfilSpreadsheet(
  accessToken: string,
  title = 'মাহফিল ২০২৬ ফান্ড ব্যাকআপ'
): Promise<SheetConfig> {
  const sheetTitle = 'কালেকশন';

  const created = await sheetsFetch<CreateSpreadsheetResponse>(
    SHEETS_API_BASE,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: title.trim() || 'মাহফিল ২০২৬ ফান্ড ব্যাকআপ' },
        sheets: [
          {
            properties: {
              title: sheetTitle,
              gridProperties: {
                frozenRowCount: 1,
              },
            },
          },
        ],
      }),
    }
  );

  const firstSheet = created.sheets[0].properties;
  const headerRange = encodeURIComponent(`${escapeSheetTitle(firstSheet.title)}!A1:I1`);

  await sheetsFetch(
    `${SHEETS_API_BASE}/${created.spreadsheetId}/values/${headerRange}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [SHEET_HEADERS],
      }),
    }
  );

  try {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${created.spreadsheetId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: firstSheet.sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: 9,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.024, green: 0.373, blue: 0.275 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 11,
                    },
                    horizontalAlignment: 'LEFT',
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
              },
            },
            {
              autoResizeDimensions: {
                dimensions: {
                  sheetId: firstSheet.sheetId,
                  dimension: 'COLUMNS',
                  startIndex: 0,
                  endIndex: 9,
                },
              },
            },
          ],
        }),
      }
    );
  } catch {
    // Non-critical styling failure should not block spreadsheet creation
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetTitle: created.properties.title,
    sheetName: firstSheet.title,
    sheetId: firstSheet.sheetId,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

interface SpreadsheetMetadataResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{
    properties: {
      sheetId: number;
      title: string;
    };
  }>;
}

export async function connectExistingSpreadsheet(
  accessToken: string,
  urlOrId: string
): Promise<SheetConfig> {
  const spreadsheetId = extractSpreadsheetId(urlOrId);
  if (!spreadsheetId) {
    throw new Error('সঠিক Google Sheet লিংক বা Spreadsheet ID দিন।');
  }

  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title))`,
    accessToken
  );

  if (!meta.sheets || meta.sheets.length === 0) {
    throw new Error('এই স্প্রেডশিটে কোনো শিট ট্যাব পাওয়া যায়নি।');
  }

  const firstSheet = meta.sheets[0].properties;
  const headerCheckRange = encodeURIComponent(`${escapeSheetTitle(firstSheet.title)}!A1:I1`);
  const existingHeader = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${headerCheckRange}`,
    accessToken
  );

  if (!existingHeader.values || existingHeader.values.length === 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${spreadsheetId}/values/${headerCheckRange}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [SHEET_HEADERS] }),
      }
    );
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.properties.title,
    sheetName: firstSheet.title,
    sheetId: firstSheet.sheetId,
    spreadsheetUrl: meta.spreadsheetUrl,
  };
}

export async function fetchDonations(
  accessToken: string,
  config: SheetConfig
): Promise<DonationEntry[]> {
  const range = encodeURIComponent(`${escapeSheetTitle(config.sheetName)}!A2:I`);
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${config.spreadsheetId}/values/${range}`,
    accessToken
  );

  const rows = data.values || [];
  const entries: DonationEntry[] = [];

  rows.forEach((row, idx) => {
    const donorName = (row[2] || '').trim();
    const village = (row[3] || '').trim();
    const amount = parseAmount(row[4] || '0');
    const collector = (row[5] || '').trim();
    const statusText = (row[7] || '').trim();
    const workAmount = parseAmount(row[8] || '0');

    if (!donorName && !village && amount <= 0 && !collector) {
      return;
    }

    const serialId = (row[0] || `M-${String(idx + 1).padStart(3, '0')}`).trim();
    const rowNumber = idx + 2;
    const isPaid =
      statusText.includes('প্রদান') ||
      statusText.toLowerCase() === 'paid' ||
      statusText === 'হ্যাঁ';

    entries.push({
      localId: `sheet-${rowNumber}-${serialId}`,
      rowNumber,
      id: serialId,
      dateTime: (row[1] || '').trim(),
      donorName: donorName || 'নামবিহীন দাতা',
      village: village || 'অনির্ধারিত',
      amount,
      workAmount,
      collector: collector || 'কমেটি',
      note: (row[6] || '').trim(),
      paid: isPaid,
      syncedToSheet: true,
    });
  });

  return entries.reverse();
}

export async function appendDonationEntry(
  accessToken: string,
  config: SheetConfig,
  entry: DonationEntry
): Promise<number | undefined> {
  const rowValues = [
    entry.id,
    entry.dateTime,
    entry.donorName.trim(),
    entry.village.trim(),
    entry.amount,
    entry.collector.trim(),
    entry.note.trim(),
    entry.paid ? 'টাকা প্রদান করেছেন' : 'বাকি',
    entry.workAmount || 0,
  ];

  const range = encodeURIComponent(`${escapeSheetTitle(config.sheetName)}!A:I`);
  const result = await sheetsFetch<{
    updates?: { updatedRange?: string };
  }>(
    `${SHEETS_API_BASE}/${config.spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );

  const updatedRange = result.updates?.updatedRange || '';
  const rowMatch = updatedRange.match(/![A-Z]+(\d+):/);
  return rowMatch?.[1] ? Number(rowMatch[1]) : undefined;
}

export async function appendDonationsBatch(
  accessToken: string,
  config: SheetConfig,
  entriesToBackup: DonationEntry[]
): Promise<{ startRowNumber?: number; count: number }> {
  if (entriesToBackup.length === 0) {
    return { count: 0 };
  }

  const ordered = [...entriesToBackup].reverse();
  const rows = ordered.map((entry) => [
    entry.id,
    entry.dateTime,
    entry.donorName.trim(),
    entry.village.trim(),
    entry.amount,
    entry.collector.trim(),
    entry.note.trim(),
    entry.paid ? 'টাকা প্রদান করেছেন' : 'বাকি',
    entry.workAmount || 0,
  ]);

  const range = encodeURIComponent(`${escapeSheetTitle(config.sheetName)}!A:I`);
  const result = await sheetsFetch<{
    updates?: { updatedRange?: string };
  }>(
    `${SHEETS_API_BASE}/${config.spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: rows,
      }),
    }
  );

  const updatedRange = result.updates?.updatedRange || '';
  const rowMatch = updatedRange.match(/![A-Z]+(\d+):/);
  return {
    startRowNumber: rowMatch?.[1] ? Number(rowMatch[1]) : undefined,
    count: ordered.length,
  };
}

export async function updateDonationRow(
  accessToken: string,
  config: SheetConfig,
  entry: DonationEntry
): Promise<void> {
  if (!entry.rowNumber) return;

  const range = encodeURIComponent(
    `${escapeSheetTitle(config.sheetName)}!A${entry.rowNumber}:I${entry.rowNumber}`
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${config.spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.dateTime,
            entry.donorName.trim(),
            entry.village.trim(),
            entry.amount,
            entry.collector.trim(),
            entry.note.trim(),
            entry.paid ? 'টাকা প্রদান করেছেন' : 'বাকি',
            entry.workAmount || 0,
          ],
        ],
      }),
    }
  );
}

export async function deleteDonationRow(
  accessToken: string,
  config: SheetConfig,
  rowNumber: number
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${config.spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: config.sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}
