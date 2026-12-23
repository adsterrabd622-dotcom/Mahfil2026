import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  X,
  FileDown,
  Image as ImageIcon,
  Printer,
  Loader2,
  CheckCircle2,
  Columns2,
  AlignJustify,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { DonationEntry, ExpenseEntry } from '../types';
import { formatCurrentDateTime, formatTaka } from '../utils/format';
import { MOSQUE_NAME } from '../utils/sms';

type StatementDonorFilter = 'all' | 'paid' | 'unpaid';

interface StatementModalProps {
  entries: DonationEntry[];
  expenses: ExpenseEntry[];
  cashBalance: number;
  bkashBalance: number;
  nagadBalance: number;
  onNotify: (message: string) => void;
  onClose: () => void;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPaymentBadgeInfo(entry: DonationEntry): {
  label: string;
  bg: string;
  color: string;
  border: string;
} {
  if (!entry.paid) {
    return {
      label: 'বাকি',
      bg: '#fffbeb',
      color: '#b45309',
      border: '#fde68a',
    };
  }
  if (entry.paymentMethod === 'bkash') {
    return {
      label: 'বিকাশ',
      bg: '#fdf2f8',
      color: '#be185d',
      border: '#fbcfe8',
    };
  }
  if (entry.paymentMethod === 'nagad') {
    return {
      label: 'নগদ',
      bg: '#fff7ed',
      color: '#c2410c',
      border: '#fed7aa',
    };
  }
  return {
    label: 'ক্যাশ',
    bg: '#ecfdf5',
    color: '#047857',
    border: '#a7f3d0',
  };
}

function getFileStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const StatementModal: React.FC<StatementModalProps> = ({
  entries,
  expenses,
  cashBalance,
  bkashBalance,
  nagadBalance,
  onNotify,
  onClose,
}) => {
  const statementRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const [donorFilter, setDonorFilter] = useState<StatementDonorFilter>('all');
  const [twoColumn, setTwoColumn] = useState<boolean>(() => entries.length > 10);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewScale, setPreviewScale] = useState(1);

  const generatedAt = useMemo(() => formatCurrentDateTime(), []);

  // Sort oldest-to-newest (or by serial order) for an orderly printed statement
  const orderedAllEntries = useMemo(() => [...entries].reverse(), [entries]);
  const orderedExpenses = useMemo(() => [...expenses].reverse(), [expenses]);

  const displayedEntries = useMemo(() => {
    if (donorFilter === 'paid') return orderedAllEntries.filter((e) => e.paid);
    if (donorFilter === 'unpaid') return orderedAllEntries.filter((e) => !e.paid);
    return orderedAllEntries;
  }, [orderedAllEntries, donorFilter]);

  const totals = useMemo(() => {
    const mahfilTotal = entries.reduce((sum, e) => sum + e.amount, 0);
    const workTotal = entries.reduce((sum, e) => sum + (Number(e.workAmount) || 0), 0);
    const grandTotal = mahfilTotal + workTotal;
    const paidAmount = entries.reduce(
      (sum, e) => (e.paid ? sum + e.amount + (Number(e.workAmount) || 0) : sum),
      0
    );
    const paidCount = entries.filter((e) => e.paid).length;
    const unpaidAmount = grandTotal - paidAmount;
    const unpaidCount = entries.length - paidCount;
    const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netBalance = paidAmount - totalExpense;
    const collectionRate =
      grandTotal > 0 ? Math.min(100, Math.round((paidAmount / grandTotal) * 100)) : 0;
    const displayedTotal = displayedEntries.reduce(
      (sum, e) => sum + e.amount + (Number(e.workAmount) || 0),
      0
    );
    const displayedPaidTotal = displayedEntries.reduce(
      (sum, e) => (e.paid ? sum + e.amount + (Number(e.workAmount) || 0) : sum),
      0
    );

    return {
      mahfilTotal,
      workTotal,
      grandTotal,
      paidAmount,
      paidCount,
      unpaidAmount,
      unpaidCount,
      totalExpense,
      netBalance,
      collectionRate,
      displayedTotal,
      displayedPaidTotal,
    };
  }, [entries, expenses, displayedEntries]);

  // Split donors cleanly into left & right columns when 2-column mode is active
  const { leftDonors, rightDonors } = useMemo(() => {
    if (!twoColumn || displayedEntries.length <= 1) {
      return { leftDonors: displayedEntries, rightDonors: [] as DonationEntry[] };
    }
    const mid = Math.ceil(displayedEntries.length / 2);
    return {
      leftDonors: displayedEntries.slice(0, mid),
      rightDonors: displayedEntries.slice(mid),
    };
  }, [displayedEntries, twoColumn]);

  const twoColExpenses = orderedExpenses.length > 12;
  const { leftExpenses, rightExpenses } = useMemo(() => {
    if (!twoColExpenses) {
      return { leftExpenses: orderedExpenses, rightExpenses: [] as ExpenseEntry[] };
    }
    const mid = Math.ceil(orderedExpenses.length / 2);
    return {
      leftExpenses: orderedExpenses.slice(0, mid),
      rightExpenses: orderedExpenses.slice(mid),
    };
  }, [orderedExpenses, twoColExpenses]);

  const STATEMENT_WIDTH = 960;

  useEffect(() => {
    const updateScale = () => {
      const el = previewContainerRef.current;
      if (!el) return;
      const available = el.clientWidth - 24;
      if (available > 0 && available < STATEMENT_WIDTH) {
        setPreviewScale(Math.max(0.32, available / STATEMENT_WIDTH));
      } else {
        setPreviewScale(1);
      }
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Wait for Hind Siliguri Bengali font and capture crisp, readable HD PNG (~2400px wide, compact MB)
  const captureStatementPng = async (): Promise<string> => {
    const node = statementRef.current;
    if (!node) throw new Error('স্টেটমেন্ট প্রস্তুত পাওয়া যায়নি।');

    if (typeof document !== 'undefined' && document.fonts) {
      try {
        await Promise.allSettled([
          document.fonts.load("400 14px 'Hind Siliguri'"),
          document.fonts.load("600 14px 'Hind Siliguri'"),
          document.fonts.load("700 14px 'Hind Siliguri'"),
          document.fonts.load("700 14px 'JetBrains Mono'"),
        ]);
      } catch {
        // Ignore font preload errors and fall back to fonts.ready
      }
      await document.fonts.ready;
    }

    // Measure exact unscaled height (scrollHeight is unaffected by CSS transform: scale)
    const width = STATEMENT_WIDTH;
    const height = Math.max(node.scrollHeight, node.offsetHeight, 100);

    // Sweet spot: 2.5x on 960px = 2400px wide crisp HD (sharp Bengali glyph edges, reasonable MB)
    const MAX_PIXELS = 12_000_000;
    const maxSafeRatio = Math.sqrt(MAX_PIXELS / (width * height));
    const targetRatio = Math.max(1.8, Math.min(2.5, Math.floor(maxSafeRatio * 10) / 10));

    const buildOptions = (ratio: number, skipFonts = false) => ({
      cacheBust: false,
      pixelRatio: ratio,
      canvasWidth: Math.round(width * ratio),
      canvasHeight: Math.round(height * ratio),
      width,
      height,
      quality: 1,
      backgroundColor: '#ffffff',
      skipFonts,
      style: {
        transform: 'none',
        transformOrigin: 'top left',
        margin: '0',
        borderRadius: '0',
        border: 'none',
        boxShadow: 'none',
      },
    });

    try {
      return await toPng(node, buildOptions(targetRatio, false));
    } catch {
      try {
        return await toPng(node, buildOptions(targetRatio, true));
      } catch {
        return await toPng(node, buildOptions(Math.min(targetRatio, 2), true));
      }
    }
  };

  const handleDownloadPng = async () => {
    setErrorMsg(null);
    setIsExportingPng(true);
    try {
      const dataUrl = await captureStatementPng();
      const link = document.createElement('a');
      link.download = `Mahfil_2026_Statement_HD_${getFileStamp()}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onNotify('১-পৃষ্ঠার HD স্টেটমেন্ট ছবি (PNG) ডাউনলোড হয়েছে!');
    } catch (err) {
      console.error('PNG export failed:', err);
      setErrorMsg('ছবি তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে HTML প্রিন্ট বাটনটি চেষ্টা করুন।');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadPdf = async () => {
    setErrorMsg(null);
    setIsExportingPdf(true);
    try {
      const dataUrl = await captureStatementPng();
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = dataUrl;
      });

      const A4_W_MM = 210;
      const A4_H_MM = 297;
      const MARGIN_MM = 6;
      const contentW = A4_W_MM - MARGIN_MM * 2;
      const naturalH = (img.height / img.width) * contentW;

      // Always strictly 1 single page:
      // If it fits comfortably on portrait A4, use standard A4; otherwise use a clean custom single-page height
      if (naturalH <= A4_H_MM - MARGIN_MM * 2) {
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4',
        });
        pdf.addImage(dataUrl, 'PNG', MARGIN_MM, MARGIN_MM, contentW, naturalH, undefined, 'FAST');
        pdf.save(`Mahfil_2026_Statement_${getFileStamp()}.pdf`);
      } else {
        // Check if shrinking slightly to fit A4 stays very readable (<= 1.35x tall),
        // else create a crisp single tall page so text never becomes microscopic.
        if (naturalH <= (A4_H_MM - MARGIN_MM * 2) * 1.25) {
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
          });
          const fitH = A4_H_MM - MARGIN_MM * 2;
          const fitW = (img.width / img.height) * fitH;
          const offsetX = (A4_W_MM - fitW) / 2;
          pdf.addImage(dataUrl, 'PNG', offsetX, MARGIN_MM, fitW, fitH, undefined, 'FAST');
          pdf.save(`Mahfil_2026_Statement_${getFileStamp()}.pdf`);
        } else {
          const pageH = Math.ceil(naturalH + MARGIN_MM * 2);
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [A4_W_MM, pageH],
          });
          pdf.addImage(dataUrl, 'PNG', MARGIN_MM, MARGIN_MM, contentW, naturalH, undefined, 'FAST');
          pdf.save(`Mahfil_2026_Statement_${getFileStamp()}.pdf`);
        }
      }

      onNotify('১-পৃষ্ঠার স্টেটমেন্ট PDF ডাউনলোড হয়েছে!');
    } catch (err) {
      console.error('PDF export failed:', err);
      setErrorMsg('PDF তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে PNG বা HTML প্রিন্ট চেষ্টা করুন।');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPrintableHtml = () => {
    const node = statementRef.current;
    if (!node) return;
    setErrorMsg(null);

    const htmlDoc = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(MOSQUE_NAME)} — মাহফিল ২০২৬ আর্থিক বিবরণী</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #e2e8f0;
      font-family: 'Hind Siliguri', 'Outfit', system-ui, sans-serif;
      color: #0f172a;
      padding: 18px 12px 32px;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .toolbar {
      max-width: 960px;
      margin: 0 auto 12px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .print-btn {
      background: #1e3a8a;
      color: #fff;
      border: 0;
      border-radius: 10px;
      padding: 10px 18px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .sheet-wrap {
      max-width: 960px;
      margin: 0 auto;
      background: #ffffff;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
      border-radius: 12px;
      overflow: hidden;
    }
    @page { size: A4 portrait; margin: 8mm; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet-wrap { box-shadow: none; border-radius: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">প্রিন্ট / PDF হিসেবে সেভ করুন</button>
  </div>
  <div class="sheet-wrap">
    ${node.outerHTML}
  </div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Mahfil_2026_Statement_${getFileStamp()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('প্রিন্টযোগ্য ১-পৃষ্ঠার HTML স্টেটমেন্ট ডাউনলোড হয়েছে!');
  };

  const renderDonorTable = (list: DonationEntry[], startIndex: number) => (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: twoColumn ? '12px' : '13px',
        tableLayout: 'fixed',
      }}
    >
      <thead>
        <tr
          style={{
            background: '#eff6ff',
            borderTop: '1px solid #bfdbfe',
            borderBottom: '1px solid #bfdbfe',
          }}
        >
          <th
            style={{
              width: '30px',
              padding: '6px 4px',
              textAlign: 'center',
              color: '#1e3a8a',
              fontWeight: 700,
              fontSize: '10.8px',
              lineHeight: 1.4,
            }}
          >
            #
          </th>
          <th
            style={{
              padding: '6px 6px',
              textAlign: 'left',
              color: '#1e3a8a',
              fontWeight: 700,
              fontSize: '10.8px',
              lineHeight: 1.4,
            }}
          >
            দাতার নাম ও গ্রাম
          </th>
          <th
            style={{
              width: twoColumn ? '76px' : '106px',
              padding: '6px 6px',
              textAlign: 'right',
              color: '#1e3a8a',
              fontWeight: 700,
              fontSize: '10.8px',
              lineHeight: 1.4,
            }}
          >
            টাকা
          </th>
          <th
            style={{
              width: twoColumn ? '58px' : '82px',
              padding: '6px 4px',
              textAlign: 'center',
              color: '#1e3a8a',
              fontWeight: 700,
              fontSize: '10.8px',
              lineHeight: 1.4,
            }}
          >
            অবস্থা
          </th>
        </tr>
      </thead>
      <tbody>
        {list.map((entry, idx) => {
          const serial = startIndex + idx + 1;
          const workAmt = Number(entry.workAmount) || 0;
          const rowTotal = entry.amount + workAmt;
          const badge = getPaymentBadgeInfo(entry);
          const isEven = idx % 2 === 1;

          return (
            <tr
              key={entry.localId}
              style={{
                background: entry.paid
                  ? isEven
                    ? '#e2f7ee'
                    : '#ecfdf5'
                  : isEven
                  ? '#f8fafc'
                  : '#ffffff',
                borderBottom: entry.paid ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
              }}
            >
              <td
                style={{
                  padding: '5px 3px',
                  textAlign: 'center',
                  color: entry.paid ? '#047857' : '#64748b',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: '10px',
                  fontWeight: entry.paid ? 700 : 600,
                  verticalAlign: 'middle',
                  borderLeft: entry.paid ? '3px solid #10b981' : '3px solid transparent',
                }}
              >
                {serial}
              </td>
              <td
                style={{
                  padding: '5px 6px',
                  verticalAlign: 'middle',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    color: entry.paid ? '#047857' : '#be123c',
                    lineHeight: 1.5,
                    paddingTop: '1px',
                    paddingBottom: '1px',
                    wordBreak: 'break-word',
                  }}
                >
                  {entry.donorName}
                </div>
                <div
                  style={{
                    fontSize: '10px',
                    color: entry.paid ? '#065f46' : '#64748b',
                    lineHeight: 1.42,
                    wordBreak: 'break-word',
                  }}
                >
                  {entry.village}
                  {workAmt > 0
                    ? ` · মাহফিল ${formatTaka(entry.amount)} + কাজ ${formatTaka(workAmt)}`
                    : ''}
                  {!twoColumn && entry.collector ? ` · আদায়: ${entry.collector}` : ''}
                </div>
              </td>
              <td
                style={{
                  padding: '5px 6px',
                  textAlign: 'right',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontWeight: 700,
                  color: entry.paid ? '#047857' : '#92400e',
                  whiteSpace: 'nowrap',
                  verticalAlign: 'middle',
                  fontSize: twoColumn ? '11.4px' : '12.4px',
                  lineHeight: 1.4,
                }}
              >
                {formatTaka(rowTotal)}
              </td>
              <td
                style={{
                  padding: '5px 3px',
                  textAlign: 'center',
                  verticalAlign: 'middle',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 6px',
                    borderRadius: '6px',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    background: badge.bg,
                    color: badge.color,
                    border: `1px solid ${badge.border}`,
                    lineHeight: 1.45,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {badge.label}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  const renderExpenseTable = (list: ExpenseEntry[], startIndex: number) => (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: twoColExpenses ? '11.4px' : '12.4px',
        tableLayout: 'fixed',
      }}
    >
      <thead>
        <tr
          style={{
            background: '#fff1f2',
            borderTop: '1px solid #fecdd3',
            borderBottom: '1px solid #fecdd3',
          }}
        >
          <th
            style={{
              width: '30px',
              padding: '6px 4px',
              textAlign: 'center',
              color: '#9f1239',
              fontWeight: 700,
              fontSize: '10.5px',
              lineHeight: 1.4,
            }}
          >
            #
          </th>
          <th
            style={{
              padding: '6px 6px',
              textAlign: 'left',
              color: '#9f1239',
              fontWeight: 700,
              fontSize: '10.5px',
              lineHeight: 1.4,
            }}
          >
            খরচের বিবরণ ও খাত
          </th>
          <th
            style={{
              width: twoColExpenses ? '88px' : '136px',
              padding: '6px 6px',
              textAlign: 'left',
              color: '#9f1239',
              fontWeight: 700,
              fontSize: '10.5px',
              lineHeight: 1.4,
            }}
          >
            খরচকারী
          </th>
          <th
            style={{
              width: twoColExpenses ? '78px' : '102px',
              padding: '6px 6px',
              textAlign: 'right',
              color: '#9f1239',
              fontWeight: 700,
              fontSize: '10.5px',
              lineHeight: 1.4,
            }}
          >
            টাকা
          </th>
        </tr>
      </thead>
      <tbody>
        {list.map((exp, idx) => {
          const serial = startIndex + idx + 1;
          const isEven = idx % 2 === 1;
          return (
            <tr
              key={exp.localId}
              style={{
                background: isEven ? '#fff8f8' : '#ffffff',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <td
                style={{
                  padding: '5px 3px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: '10px',
                  fontWeight: 600,
                }}
              >
                {serial}
              </td>
              <td
                style={{
                  padding: '5px 6px',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    lineHeight: 1.48,
                    paddingTop: '1px',
                    paddingBottom: '1px',
                    wordBreak: 'break-word',
                  }}
                >
                  {exp.title}
                </div>
                <div
                  style={{
                    fontSize: '10px',
                    color: '#64748b',
                    lineHeight: 1.42,
                    wordBreak: 'break-word',
                  }}
                >
                  {exp.category}
                  {exp.note ? ` · ${exp.note}` : ''}
                </div>
              </td>
              <td
                style={{
                  padding: '5px 6px',
                  color: '#475569',
                  fontSize: '10.5px',
                  lineHeight: 1.45,
                  wordBreak: 'break-word',
                }}
              >
                {exp.spender}
              </td>
              <td
                style={{
                  padding: '3.5px 6px',
                  textAlign: 'right',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontWeight: 700,
                  color: '#be123c',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatTaka(exp.amount)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  const filterBadgeText =
    donorFilter === 'paid'
      ? 'শুধু প্রদানকৃত তালিকা'
      : donorFilter === 'unpaid'
      ? 'শুধু বাকি তালিকা'
      : 'সকল দাতার পূর্ণ তালিকা';

  const scaledHeight = statementRef.current
    ? statementRef.current.offsetHeight * previewScale
    : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="statement-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-enter bg-white w-full sm:max-w-5xl h-[100dvh] sm:h-[94dvh] sm:rounded-2xl border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Control Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-gradient text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileDown className="w-4 h-4 text-sky-200" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="statement-modal-title" className="text-sm sm:text-base font-bold text-slate-900 truncate">
                ১-পৃষ্ঠার আর্থিক স্টেটমেন্ট
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                কে কত দিয়েছেন · কত খরচ · কত ব্যালেন্স আছে
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Column Controls */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl">
            <button
              type="button"
              onClick={() => setDonorFilter('all')}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                donorFilter === 'all'
                  ? 'bg-collection-gradient text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সকল ({entries.length})
            </button>
            <button
              type="button"
              onClick={() => setDonorFilter('paid')}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                donorFilter === 'paid'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              প্রদানকৃত ({totals.paidCount})
            </button>
            <button
              type="button"
              onClick={() => setDonorFilter('unpaid')}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                donorFilter === 'unpaid'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              বাকি ({totals.unpaidCount})
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200/80 rounded-xl">
            <button
              type="button"
              onClick={() => setTwoColumn(true)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                twoColumn
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>২-কলাম</span>
            </button>
            <button
              type="button"
              onClick={() => setTwoColumn(false)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                !twoColumn
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlignJustify className="w-3.5 h-3.5" aria-hidden="true" />
              <span>১-কলাম</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-4 mt-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 shrink-0">
            {errorMsg}
          </div>
        )}

        {/* Scrollable Statement Preview Area */}
        <div
          ref={previewContainerRef}
          className="flex-1 overflow-auto bg-slate-200/85 p-3 sm:p-5 flex justify-center items-start"
        >
          <div
            style={{
              width: `${STATEMENT_WIDTH * previewScale}px`,
              minHeight: scaledHeight ? `${scaledHeight}px` : undefined,
              flexShrink: 0,
            }}
          >
            {/* === PRINTABLE / EXPORTABLE ONE-PAGE STATEMENT SHEET (Pure Hex CSS for 100% Export Reliability) === */}
            <div
              ref={statementRef}
              style={{
                width: `${STATEMENT_WIDTH}px`,
                background: '#ffffff',
                color: '#0f172a',
                fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', 'Outfit', system-ui, sans-serif",
                transform: previewScale < 1 ? `scale(${previewScale})` : 'none',
                transformOrigin: 'top left',
                borderRadius: '10px',
                overflow: 'hidden',
                border: '1px solid #cbd5e1',
                boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)',
              }}
            >
              {/* 1. Official Royal Sapphire Mosque Header Banner */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #2563eb 100%)',
                  color: '#ffffff',
                  padding: '18px 22px 15px',
                  borderBottom: '3px solid #f59e0b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  {/* Minimalist Mosque Emblem SVG */}
                  <div
                    style={{
                      width: '50px',
                      height: '50px',
                      borderRadius: '14px',
                      background: 'rgba(255,255,255,0.12)',
                      border: '1.5px solid rgba(251,191,36,0.65)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fde68a" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2.5l.6 1.2a3.5 3.5 0 0 1 1.9 3.1V8" />
                      <path d="M12 2.5l-.6 1.2A3.5 3.5 0 0 0 9.5 6.8V8" />
                      <path d="M6 12c0-2.5 2.7-4.5 6-4.5s6 2 6 4.5" />
                      <path d="M4 21V12h16v9" />
                      <path d="M2 21h20" />
                      <path d="M10 21v-4a2 2 0 1 1 4 0v4" />
                    </svg>
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '9.5px',
                        fontWeight: 600,
                        color: '#fde68a',
                        letterSpacing: '0.3px',
                        marginBottom: '2px',
                      }}
                    >
                      বিসমিল্লাহির রাহমানির রাহিম
                    </div>
                    <div
                      style={{
                        fontSize: '21px',
                        fontWeight: 700,
                        lineHeight: 1.45,
                        color: '#ffffff',
                        fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', 'Outfit', sans-serif",
                      }}
                    >
                      {MOSQUE_NAME}
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 500,
                        color: '#bfdbfe',
                        marginTop: '2px',
                      }}
                    >
                      বার্ষিক ওয়াজ ও দোয়া মাহফিল ২০২৬ — পূর্ণাঙ্গ আর্থিক বিবরণী (স্টেটমেন্ট)
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    textAlign: 'right',
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: '10px',
                    padding: '7px 12px',
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontSize: '9.5px', color: '#fde68a', fontWeight: 700 }}>
                    {filterBadgeText}
                  </div>
                  <div
                    style={{
                      fontSize: '10px',
                      color: '#f1f5f9',
                      marginTop: '2px',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    {generatedAt}
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#bfdbfe', marginTop: '2px' }}>
                    দাতা: {entries.length} জন · খরচ: {expenses.length} টি
                  </div>
                </div>
              </div>

              {/* Main Statement Body */}
              <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* 2. Executive 5-Card Summary Strip */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '9px',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ fontSize: '9.5px', color: '#475569', fontWeight: 600 }}>
                      মোট তালিকাভুক্ত
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: '#0f172a',
                        fontFamily: "'JetBrains Mono', monospace",
                        marginTop: '2px',
                      }}
                    >
                      {formatTaka(totals.grandTotal)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#64748b' }}>
                      {entries.length} জন দাতা
                      {totals.workTotal > 0 ? ` (কাজ ${formatTaka(totals.workTotal)})` : ''}
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#eff6ff',
                      border: '1px solid #93c5fd',
                      borderRadius: '9px',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ fontSize: '9.5px', color: '#1d4ed8', fontWeight: 700 }}>
                      মোট আদায় (জমা)
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: '#1e40af',
                        fontFamily: "'JetBrains Mono', monospace",
                        marginTop: '2px',
                      }}
                    >
                      {formatTaka(totals.paidAmount)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#2563eb' }}>
                      {totals.paidCount} জন জমা ({totals.collectionRate}%)
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#fff1f2',
                      border: '1px solid #fda4af',
                      borderRadius: '9px',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ fontSize: '9.5px', color: '#be123c', fontWeight: 700 }}>
                      মোট খরচ
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: '#e11d48',
                        fontFamily: "'JetBrains Mono', monospace",
                        marginTop: '2px',
                      }}
                    >
                      {formatTaka(totals.totalExpense)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#be123c' }}>
                      {expenses.length} টি খরচের খাত
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#fffbeb',
                      border: '1px solid #fcd34d',
                      borderRadius: '9px',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ fontSize: '9.5px', color: '#b45309', fontWeight: 700 }}>
                      বাকি পাওনা
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: '#b45309',
                        fontFamily: "'JetBrains Mono', monospace",
                        marginTop: '2px',
                      }}
                    >
                      {formatTaka(totals.unpaidAmount)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#b45309' }}>
                      {totals.unpaidCount} জন বাকি
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
                      border: '1px solid #1e3a8a',
                      borderRadius: '9px',
                      padding: '8px 10px',
                      color: '#ffffff',
                    }}
                  >
                    <div style={{ fontSize: '9.5px', color: '#fde68a', fontWeight: 700 }}>
                      বর্তমানে আছে (নেট)
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: totals.netBalance >= 0 ? '#ffffff' : '#fda4af',
                        fontFamily: "'JetBrains Mono', monospace",
                        marginTop: '2px',
                      }}
                    >
                      {formatTaka(totals.netBalance)}
                    </div>
                    <div style={{ fontSize: '8.5px', color: '#bfdbfe' }}>
                      আদায় − খরচ
                    </div>
                  </div>
                </div>

                {/* 3. Wallet Position & Collection Progress Bar */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '9px',
                    padding: '7px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                    fontSize: '10.5px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#334155' }}>তহবিলের অবস্থান:</span>
                    <span style={{ color: '#0f172a' }}>
                      হাতে ক্যাশ:{' '}
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#047857' }}>
                        {formatTaka(cashBalance)}
                      </strong>
                    </span>
                    <span style={{ color: '#0f172a' }}>
                      বিকাশ:{' '}
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#be185d' }}>
                        {formatTaka(bkashBalance)}
                      </strong>
                    </span>
                    <span style={{ color: '#0f172a' }}>
                      নগদ:{' '}
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#c2410c' }}>
                        {formatTaka(nagadBalance)}
                      </strong>
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
                    <span style={{ fontSize: '9.5px', color: '#475569', fontWeight: 600 }}>
                      আদায় হার:
                    </span>
                    <div
                      style={{
                        width: '90px',
                        height: '7px',
                        background: '#e2e8f0',
                        borderRadius: '99px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${totals.collectionRate}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #1d4ed8, #0ea5e9)',
                          borderRadius: '99px',
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: '10px',
                        fontWeight: 700,
                        color: '#1e3a8a',
                      }}
                    >
                      {totals.collectionRate}%
                    </span>
                  </div>
                </div>

                {/* 4. Section 1: Donor Contributions Ledger (কে কত টাকা দিয়েছেন) */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '5px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          width: '4px',
                          height: '14px',
                          background: '#1d4ed8',
                          borderRadius: '2px',
                        }}
                      />
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                        ১. চাঁদা প্রদানকারীর তালিকা (কে কত টাকা দিয়েছেন)
                      </span>
                    </div>
                    <span style={{ fontSize: '9.8px', color: '#475569', fontWeight: 600 }}>
                      {displayedEntries.length} জন · তালিকা মোট{' '}
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#1e40af' }}>
                        {formatTaka(totals.displayedTotal)}
                      </strong>
                      {donorFilter === 'all' && (
                        <>
                          {' '}
                          · জমা{' '}
                          <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#047857' }}>
                            {formatTaka(totals.displayedPaidTotal)}
                          </strong>
                        </>
                      )}
                    </span>
                  </div>

                  {displayedEntries.length === 0 ? (
                    <div
                      style={{
                        padding: '14px',
                        textAlign: 'center',
                        fontSize: '11px',
                        color: '#64748b',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        background: '#f8fafc',
                      }}
                    >
                      এই তালিকায় কোনো এন্ট্রি পাওয়া যায়নি।
                    </div>
                  ) : twoColumn && rightDonors.length > 0 ? (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        alignItems: 'start',
                      }}
                    >
                      <div
                        style={{
                          border: '1px solid #cbd5e1',
                          borderRadius: '7px',
                          overflow: 'hidden',
                        }}
                      >
                        {renderDonorTable(leftDonors, 0)}
                      </div>
                      <div
                        style={{
                          border: '1px solid #cbd5e1',
                          borderRadius: '7px',
                          overflow: 'hidden',
                        }}
                      >
                        {renderDonorTable(rightDonors, leftDonors.length)}
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        border: '1px solid #cbd5e1',
                        borderRadius: '7px',
                        overflow: 'hidden',
                      }}
                    >
                      {renderDonorTable(displayedEntries, 0)}
                    </div>
                  )}
                </div>

                {/* 5. Section 2: Expense Details Ledger (কত খরচ হয়েছে) */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '5px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          width: '4px',
                          height: '14px',
                          background: '#e11d48',
                          borderRadius: '2px',
                        }}
                      />
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                        ২. খরচের বিবরণী (কত খরচ হয়েছে)
                      </span>
                    </div>
                    <span style={{ fontSize: '9.8px', color: '#475569', fontWeight: 600 }}>
                      {orderedExpenses.length} টি খাত · মোট খরচ{' '}
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#be123c' }}>
                        {formatTaka(totals.totalExpense)}
                      </strong>
                    </span>
                  </div>

                  {orderedExpenses.length === 0 ? (
                    <div
                      style={{
                        padding: '11px',
                        textAlign: 'center',
                        fontSize: '10.5px',
                        color: '#64748b',
                        border: '1px solid #fecdd3',
                        borderRadius: '8px',
                        background: '#fff8f8',
                      }}
                    >
                      এখনো কোনো খরচের এন্ট্রি যুক্ত করা হয়নি।
                    </div>
                  ) : twoColExpenses ? (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        alignItems: 'start',
                      }}
                    >
                      <div
                        style={{
                          border: '1px solid #fecdd3',
                          borderRadius: '7px',
                          overflow: 'hidden',
                        }}
                      >
                        {renderExpenseTable(leftExpenses, 0)}
                      </div>
                      <div
                        style={{
                          border: '1px solid #fecdd3',
                          borderRadius: '7px',
                          overflow: 'hidden',
                        }}
                      >
                        {renderExpenseTable(rightExpenses, leftExpenses.length)}
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        border: '1px solid #fecdd3',
                        borderRadius: '7px',
                        overflow: 'hidden',
                      }}
                    >
                      {renderExpenseTable(orderedExpenses, 0)}
                    </div>
                  )}
                </div>

                {/* 6. Final Reconciliation & Committee Signatures */}
                <div
                  style={{
                    borderTop: '2px solid #e2e8f0',
                    paddingTop: '10px',
                    display: 'grid',
                    gridTemplateColumns: '1.15fr 1.85fr',
                    gap: '16px',
                    alignItems: 'end',
                  }}
                >
                  {/* Mini Reconciliation Ledger */}
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '8px 11px',
                      fontSize: '10.2px',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#1e3a8a', marginBottom: '4px', fontSize: '10.5px' }}>
                      চূড়ান্ত হিসাব সারাংশ
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1.5px 0' }}>
                      <span style={{ color: '#475569' }}>মোট আদায় (হাতে জমা)</span>
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#1e40af' }}>
                        {formatTaka(totals.paidAmount)}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1.5px 0' }}>
                      <span style={{ color: '#475569' }}>মোট খরচ (বাদ)</span>
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: '#be123c' }}>
                        − {formatTaka(totals.totalExpense)}
                      </strong>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        borderTop: '1px solid #cbd5e1',
                        marginTop: '3px',
                        paddingTop: '3px',
                        fontSize: '11.2px',
                      }}
                    >
                      <span style={{ fontWeight: 800, color: '#0f172a' }}>বর্তমানে অবশিষ্ট আছে</span>
                      <strong
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          color: totals.netBalance >= 0 ? '#047857' : '#be123c',
                          fontWeight: 800,
                        }}
                      >
                        {formatTaka(totals.netBalance)}
                      </strong>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        paddingTop: '2px',
                        fontSize: '9.5px',
                        color: '#b45309',
                      }}
                    >
                      <span>আদায়যোগ্য বাকি পাওনা</span>
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        {formatTaka(totals.unpaidAmount)}
                      </strong>
                    </div>
                  </div>

                  {/* Signature Lines */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '14px',
                      textAlign: 'center',
                      paddingBottom: '4px',
                    }}
                  >
                    {['সভাপতি', 'সাধারণ সম্পাদক', 'কোষাধ্যক্ষ'].map((role) => (
                      <div key={role} style={{ paddingTop: '28px' }}>
                        <div
                          style={{
                            borderTop: '1px dashed #64748b',
                            paddingTop: '4px',
                            fontSize: '10px',
                            fontWeight: 700,
                            color: '#334155',
                          }}
                        >
                          {role}
                        </div>
                        <div style={{ fontSize: '8.3px', color: '#94a3b8' }}>স্বাক্ষর ও তারিখ</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Disclaimer */}
                <div
                  style={{
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: '6px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '8.6px',
                    color: '#64748b',
                  }}
                >
                  <span>
                    {MOSQUE_NAME} · বার্ষিক ওয়াজ মাহফিল ২০২৬
                  </span>
                  <span>
                    স্বচ্ছ হিসাব ও ডিজিটাল সংরক্ষণ · প্রস্তুতের সময়: {generatedAt}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Download Actions */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200/80 bg-white grid grid-cols-3 sm:flex sm:items-center sm:justify-end gap-2 shrink-0 pb-safe">
          <button
            type="button"
            onClick={handleDownloadPrintableHtml}
            className="min-h-[42px] px-2.5 sm:px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
            <span className="truncate">প্রিন্ট HTML</span>
          </button>

          <button
            type="button"
            disabled={isExportingPng || isExportingPdf}
            onClick={() => void handleDownloadPng()}
            className="min-h-[42px] px-2.5 sm:px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 active:scale-[0.98] text-blue-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-all cursor-pointer"
          >
            {isExportingPng ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <ImageIcon className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">HD ছবি (PNG)</span>
          </button>

          <button
            type="button"
            disabled={isExportingPdf || isExportingPng}
            onClick={() => void handleDownloadPdf()}
            className="min-h-[42px] px-3 sm:px-5 py-2 rounded-xl bg-brand-gradient hover:opacity-95 active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60 transition-all cursor-pointer"
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span className="truncate">তৈরি হচ্ছে...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                <span className="truncate">PDF ডাউনলোড</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
