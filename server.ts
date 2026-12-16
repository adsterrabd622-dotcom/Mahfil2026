import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB binary image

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

function sanitizeAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  }
  if (typeof raw === 'string') {
    const normalized = raw
      .replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] ?? d)
      .replace(/[^0-9.]/g, '');
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
  }
  return 0;
}

interface RawScannedItem {
  donorName?: unknown;
  amount?: unknown;
  workAmount?: unknown;
  village?: unknown;
  paid?: unknown;
  note?: unknown;
}

const SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      description: 'List of extracted donation entries from the notebook or list image.',
      items: {
        type: 'object',
        properties: {
          donorName: {
            type: 'string',
            description:
              'Donor name in Bengali or English without serial number prefix.',
          },
          amount: {
            type: 'integer',
            description: 'Main donation/chada amount in Taka as an integer (0 if none).',
          },
          workAmount: {
            type: 'integer',
            description: 'Optional work money (কাজের টাকা) as an integer (0 if none).',
          },
          village: {
            type: 'string',
            description: 'Village name if explicitly visible on the row or page header, else empty string.',
          },
          paid: {
            type: 'boolean',
            description:
              'True if marked as paid (tick mark, ✓, দিয়েছে, পরিশোধ, paid), otherwise false.',
          },
          note: {
            type: 'string',
            description: 'Short remark or receipt number if visible, else empty string.',
          },
        },
        required: ['donorName', 'amount', 'workAmount', 'village', 'paid', 'note'],
      },
    },
  },
  required: ['items'],
} as const;

const SCAN_SYSTEM_INSTRUCTION = `You read handwritten Bengali/English notebooks (খাতা), printed donation sheets, and chat/list screenshots for a Mahfil (মাহফিল) fund collection app.
Extract every individual donor line item accurately:
- donorName: Clean donor name (remove leading serial numbers like "1.", "১)", "০২-"). Keep Bengali spelling natural and accurate.
- amount: Convert Bengali digits (০-৯) or English digits (0-9) and symbols like "/-", "৳", "Tk", "টাকা" into a clean integer. Use 0 if no chada amount is listed for that person.
- workAmount: If a separate column or note specifies work money (কাজের টাকা / কাজ), extract that integer; otherwise 0.
- village: If a village name is written next to the donor or as a clear heading for the list, include it; otherwise "".
- paid: true if there is a checkmark (✓/✔), "দিয়েছে", "পেইড", "paid", "নগদ", or clear paid mark next to the entry; otherwise false.
- note: Any short extra note or receipt no if present, else "".
Important:
- Ignore table headers (নাম, টাকা, গ্রাম, ক্রমিক) and summary/total rows (মোট, সর্বমোট, Total, Grand Total).
- If an image is blank or contains no readable names/amounts, return {"items": []}.`;

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/scan-list', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      res.status(500).json({
        error:
          'সার্ভারে GEMINI_API_KEY সেট করা নেই। Settings > Secrets থেকে API key যোগ করুন।',
      });
      return;
    }

    const body = req.body as { imageBase64?: unknown; mimeType?: unknown } | undefined;
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    if (!ALLOWED_MIME_TYPES.has(rawMime)) {
      res.status(400).json({
        error: 'সঠিক ছবির ফরম্যাট নয়। অনুগ্রহ করে JPG, PNG বা WEBP ছবি দিন।',
      });
      return;
    }

    if (
      !rawBase64 ||
      rawBase64.length > MAX_BASE64_LENGTH ||
      !/^[A-Za-z0-9+/=]+$/.test(rawBase64)
    ) {
      res.status(400).json({
        error: 'ছবিটি পড়া যায়নি বা আকার খুব বড়। অনুগ্রহ করে আবার ছবি তুলে চেষ্টা করুন।',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: SCAN_SYSTEM_INSTRUCTION,
        input: [
          {
            type: 'image',
            mime_type: rawMime,
            data: rawBase64,
          },
          {
            type: 'text',
            text: 'এই খাতা বা তালিকা থেকে সব দাতার নাম, টাকার পরিমাণ, কাজের টাকা (যদি থাকে), গ্রাম (যদি থাকে) এবং পরিশোধের অবস্থা বের করে JSON হিসেবে দিন।',
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SCAN_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'স্ক্যান থেকে কোনো তথ্য পাওয়া যায়নি। ছবিটি পরিষ্কারভাবে তুলে আবার চেষ্টা করুন।',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as { items?: RawScannedItem[] };
      const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];

      const items = rawItems
        .map((item) => ({
          donorName: typeof item.donorName === 'string' ? item.donorName.trim() : '',
          amount: sanitizeAmount(item.amount),
          workAmount: sanitizeAmount(item.workAmount),
          village: typeof item.village === 'string' ? item.village.trim() : '',
          paid: Boolean(item.paid),
          note: typeof item.note === 'string' ? item.note.trim() : '',
        }))
        .filter((item) => item.donorName.length > 0 && (item.amount > 0 || item.workAmount > 0));

      res.json({ items });
    } catch (err: unknown) {
      console.error('Error in /api/scan-list:', err);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? ((err as { status: number }).status as number)
          : 500;
      const message = err instanceof Error ? err.message : 'স্ক্যান করতে সমস্যা হয়েছে।';

      if (status === 400 || status === 403) {
        res.status(status).json({
          error: 'API key সঠিক নয় বা অনুমতি নেই। Settings > Secrets যাচাই করুন।',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'একসাথে অনেক বেশি স্ক্যান করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        });
        return;
      }

      res.status(500).json({
        error: `খাতা স্ক্যান করতে সমস্যা হয়েছে: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
