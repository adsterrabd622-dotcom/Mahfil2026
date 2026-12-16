import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  ImagePlus,
  Loader2,
  Check,
  Trash2,
  Plus,
  RotateCcw,
  AlertCircle,
  ScanText,
} from 'lucide-react';
import { PRESET_VILLAGES, ScannedDonationItem } from '../types';
import { formatTaka, normalizeDigits, parseAmount } from '../utils/format';

interface EditableScannedRow extends ScannedDonationItem {
  tempId: string;
  selected: boolean;
}

interface ScanListModalProps {
  defaultCollector: string;
  knownCollectors: string[];
  onImportItems: (items: ScannedDonationItem[], collector: string) => Promise<void>;
  onClose: () => void;
}

const VILLAGE_STORAGE_KEY = 'mahfil_last_village';
const COLLECTOR_STORAGE_KEY = 'mahfil_last_collector';

async function prepareImageForScan(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      const base64 = dataUrl.split(',')[1] || '';
      if (base64) {
        return { base64, mimeType: 'image/jpeg', previewUrl: dataUrl };
      }
    }
  } catch {
    // Fallback to raw file reading below
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('ছবিটি পড়া যায়নি।'));
        return;
      }
      const meta = result.slice(0, commaIdx);
      const mimeMatch = /data:([^;]+);/.exec(meta);
      const mimeType = mimeMatch ? mimeMatch[1] : file.type || 'image/jpeg';
      const base64 = result.slice(commaIdx + 1);
      resolve({ base64, mimeType, previewUrl: result });
    };
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export const ScanListModal: React.FC<ScanListModalProps> = ({
  defaultCollector,
  knownCollectors,
  onImportItems,
  onClose,
}) => {
  const [defaultVillage, setDefaultVillage] = useState<string>(() => {
    return localStorage.getItem(VILLAGE_STORAGE_KEY) || PRESET_VILLAGES[0];
  });
  const [customVillage, setCustomVillage] = useState<string>(() => {
    const saved = localStorage.getItem(VILLAGE_STORAGE_KEY) || '';
    return saved && !(PRESET_VILLAGES as readonly string[]).includes(saved) ? saved : '';
  });
  const [collector, setCollector] = useState<string>(() => {
    return localStorage.getItem(COLLECTOR_STORAGE_KEY) || defaultCollector;
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scannedRows, setScannedRows] = useState<EditableScannedRow[] | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const resolvedDefaultVillage = customVillage.trim() || defaultVillage.trim() || PRESET_VILLAGES[0];

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setScannedRows(null);
    setIsScanning(true);

    try {
      const prepared = await prepareImageForScan(file);
      setPreviewUrl(prepared.previewUrl);

      const res = await fetch('/api/scan-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: prepared.base64,
          mimeType: prepared.mimeType,
        }),
      });

      const data = (await res.json()) as {
        items?: ScannedDonationItem[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'খাতা স্ক্যান করতে সমস্যা হয়েছে।');
      }

      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        setErrorMessage(
          'এই ছবি থেকে কোনো নাম ও টাকার তালিকা পাওয়া যায়নি। ছবিটি আরও পরিষ্কার ও কাছ থেকে তুলে চেষ্টা করুন।'
        );
        setScannedRows([]);
        return;
      }

      setScannedRows(
        items.map((item, idx) => ({
          ...item,
          village: item.village || '',
          tempId: `scan-${Date.now()}-${idx}`,
          selected: true,
        }))
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'খাতা স্ক্যান করতে সমস্যা হয়েছে।'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleRowUpdate = (
    tempId: string,
    patch: Partial<EditableScannedRow>
  ) => {
    setScannedRows((prev) =>
      prev ? prev.map((row) => (row.tempId === tempId ? { ...row, ...patch } : row)) : prev
    );
  };

  const handleRemoveRow = (tempId: string) => {
    setScannedRows((prev) => (prev ? prev.filter((row) => row.tempId !== tempId) : prev));
  };

  const handleAddEmptyRow = () => {
    setScannedRows((prev) => [
      ...(prev || []),
      {
        tempId: `scan-manual-${Date.now()}`,
        selected: true,
        donorName: '',
        amount: 0,
        workAmount: 0,
        village: '',
        paid: false,
        note: '',
      },
    ]);
  };

  const handleResetScan = () => {
    setPreviewUrl(null);
    setScannedRows(null);
    setErrorMessage(null);
  };

  const selectedRows = (scannedRows || []).filter(
    (r) => r.selected && r.donorName.trim().length > 0 && (r.amount > 0 || r.workAmount > 0)
  );
  const selectedTotalAmount = selectedRows.reduce((sum, r) => sum + r.amount, 0);
  const selectedTotalWork = selectedRows.reduce((sum, r) => sum + r.workAmount, 0);

  const handleImportConfirm = async () => {
    if (selectedRows.length === 0) {
      setErrorMessage('কমপক্ষে ১টি বৈধ নাম ও টাকার পরিমাণ নির্বাচন করুন।');
      return;
    }

    const finalCollector = collector.trim() || 'কমেটি';
    if (collector.trim()) {
      localStorage.setItem(COLLECTOR_STORAGE_KEY, collector.trim());
    }
    localStorage.setItem(VILLAGE_STORAGE_KEY, resolvedDefaultVillage);

    setIsImporting(true);
    setErrorMessage(null);
    try {
      const normalizedItems: ScannedDonationItem[] = selectedRows.map((row) => ({
        donorName: row.donorName.trim(),
        amount: row.amount,
        workAmount: row.workAmount,
        village: row.village.trim() || resolvedDefaultVillage,
        paid: row.paid,
        note: row.note.trim(),
      }));

      await onImportItems(normalizedItems, finalCollector);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'তালিকায় যোগ করতে সমস্যা হয়েছে।'
      );
    } finally {
      setIsImporting(false);
    }
  };

  const uniqueCollectors = Array.from(
    new Set(
      [defaultCollector, ...knownCollectors].filter(
        (c) => c && c.trim().length > 0 && c.trim() !== 'কমেটি'
      )
    )
  ).slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-modal-title"
    >
      <div className="animate-sheet-enter w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-stone-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
              <ScanText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="scan-modal-title" className="text-base font-bold text-stone-900 truncate">
                খাতা বা লিস্ট স্ক্যান করুন
              </h2>
              <p className="text-xs text-stone-500 truncate">
                খাতার ছবি বা লিস্ট থেকে নাম ও টাকা অটো পড়া হবে
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isScanning || isImporting}
            aria-label="বন্ধ করুন"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilePicked}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFilePicked}
            className="hidden"
          />

          {/* Default Village & Collector (applies if khata row has no village) */}
          <div className="bg-stone-50 rounded-xl border border-stone-200/80 p-3 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-stone-700">
                ডিফল্ট গ্রাম (খাতায় গ্রাম না লেখা থাকলে ব্যবহৃত হবে)
              </span>
              <span className="text-[11px] font-semibold text-emerald-800 truncate">
                {resolvedDefaultVillage}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PRESET_VILLAGES.map((preset) => {
                const active = defaultVillage === preset && customVillage.trim() === '';
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={isScanning || isImporting}
                    onClick={() => {
                      setDefaultVillage(preset);
                      setCustomVillage('');
                    }}
                    className={`h-9 px-2 rounded-lg text-xs font-medium border transition-colors flex items-center justify-center gap-1 cursor-pointer truncate ${
                      active
                        ? 'bg-emerald-800 border-emerald-800 text-white'
                        : 'bg-white border-stone-200 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{preset}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={customVillage}
                onChange={(e) => {
                  setCustomVillage(e.target.value);
                  if (e.target.value.trim()) setDefaultVillage(e.target.value.trim());
                }}
                placeholder="অন্য গ্রাম হলে লিখুন..."
                disabled={isScanning || isImporting}
                className="h-9 px-3 text-xs rounded-lg border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700"
              />
              <div>
                <input
                  type="text"
                  list="scan-collectors-list"
                  value={collector}
                  onChange={(e) => setCollector(e.target.value)}
                  placeholder="আদায়কারী (খালি রাখলে কমেটি)"
                  disabled={isScanning || isImporting}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700"
                />
                {uniqueCollectors.length > 0 && (
                  <datalist id="scan-collectors-list">
                    {uniqueCollectors.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                )}
              </div>
            </div>
          </div>

          {/* Step 1: Pick Image Buttons (when idle or before scan results) */}
          {!isScanning && scannedRows === null && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[88px] p-4 rounded-2xl border-2 border-dashed border-emerald-700/50 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-900 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Camera className="w-7 h-7 text-emerald-800" aria-hidden="true" />
                <span className="text-sm font-bold">ক্যামেরা দিয়ে ছবি তুলুন</span>
                <span className="text-[11px] text-emerald-800/80">
                  খাতার পাতা বা কাগজের তালিকা স্ক্যান করুন
                </span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[88px] p-4 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50/70 hover:bg-stone-100 text-stone-800 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-7 h-7 text-stone-700" aria-hidden="true" />
                <span className="text-sm font-bold">গ্যালারি / স্ক্রিনশট দিন</span>
                <span className="text-[11px] text-stone-500">
                  তোলা ছবি বা মেসেঞ্জার লিস্ট নির্বাচন করুন
                </span>
              </button>
            </div>
          )}

          {/* Scanning Progress State */}
          {isScanning && (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6 flex flex-col items-center text-center gap-3">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="স্ক্যান করা খাতার ছবি"
                  className="max-h-40 rounded-xl border border-stone-200 object-contain"
                />
              )}
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                <span>খাতা থেকে নাম ও টাকা পড়া হচ্ছে...</span>
              </div>
              <p className="text-xs text-stone-500">কয়েক সেকেন্ড অপেক্ষা করুন</p>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3 text-xs sm:text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
              <div className="flex-1 space-y-2">
                <p>{errorMessage}</p>
                {!isScanning && (
                  <button
                    type="button"
                    onClick={handleResetScan}
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-800 underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>আবার ছবি দিন</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Review & Edit Extracted Items */}
          {!isScanning && scannedRows !== null && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="স্ক্যান করা ছবি"
                      className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                    />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">
                      স্ক্যানকৃত তালিকা ({scannedRows.length} টি)
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      প্রয়োজনে নাম বা টাকা ঠিক করে নিন
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetScan}
                  disabled={isImporting}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>নতুন ছবি</span>
                </button>
              </div>

              {scannedRows.length > 0 && (
                <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
                  {scannedRows.map((row, index) => (
                    <div
                      key={row.tempId}
                      className={`p-3 space-y-2 transition-colors ${
                        row.selected ? 'bg-white' : 'bg-stone-50 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            handleRowUpdate(row.tempId, { selected: e.target.checked })
                          }
                          aria-label={`সারি ${index + 1} নির্বাচন করুন`}
                          className="w-4 h-4 accent-emerald-800 cursor-pointer shrink-0"
                        />

                        <input
                          type="text"
                          value={row.donorName}
                          onChange={(e) =>
                            handleRowUpdate(row.tempId, { donorName: e.target.value })
                          }
                          placeholder="দাতার নাম"
                          className="flex-1 min-w-0 h-9 px-2.5 text-sm font-bold text-red-700 rounded-lg border border-stone-200 focus:outline-none focus:border-emerald-700"
                        />

                        <div className="relative w-24 sm:w-28 shrink-0">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-800">
                            ৳
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.amount > 0 ? String(row.amount) : ''}
                            onChange={(e) => {
                              const cleaned = normalizeDigits(e.target.value).replace(
                                /[^0-9]/g,
                                ''
                              );
                              handleRowUpdate(row.tempId, {
                                amount: parseAmount(cleaned),
                              });
                            }}
                            placeholder="0"
                            aria-label="টাকার পরিমাণ"
                            className="w-full h-9 pl-6 pr-2 text-sm font-bold font-num text-stone-900 rounded-lg border border-stone-200 focus:outline-none focus:border-emerald-700"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.tempId)}
                          aria-label="সারি বাদ দিন"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Optional secondary row: village, workAmount, paid toggle */}
                      <div className="flex flex-wrap items-center gap-2 pl-6">
                        <input
                          type="text"
                          value={row.village}
                          onChange={(e) =>
                            handleRowUpdate(row.tempId, { village: e.target.value })
                          }
                          placeholder={`গ্রাম (${resolvedDefaultVillage})`}
                          className="flex-1 min-w-[110px] h-8 px-2.5 text-xs rounded-lg border border-stone-200 bg-stone-50/70 text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-emerald-700"
                        />

                        <div className="relative w-24 shrink-0">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.workAmount > 0 ? String(row.workAmount) : ''}
                            onChange={(e) => {
                              const cleaned = normalizeDigits(e.target.value).replace(
                                /[^0-9]/g,
                                ''
                              );
                              handleRowUpdate(row.tempId, {
                                workAmount: parseAmount(cleaned),
                              });
                            }}
                            placeholder="কাজ ৳"
                            aria-label="কাজের টাকা"
                            className="w-full h-8 px-2 text-xs font-num rounded-lg border border-stone-200 bg-stone-50/70 text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-emerald-700"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRowUpdate(row.tempId, { paid: !row.paid })}
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            row.paid
                              ? 'bg-red-700 border-red-700 text-white'
                              : 'bg-white border-stone-200 text-stone-600 hover:border-red-300'
                          }`}
                        >
                          {row.paid ? 'টাকা দিয়েছেন ✓' : 'বাকি'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleAddEmptyRow}
                disabled={isImporting}
                className="w-full h-9 rounded-xl border border-dashed border-stone-300 hover:bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>বাদ পড়া নাম নিজে যোগ করুন</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        {scannedRows !== null && !isScanning && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-stone-600">
              নির্বাচিত:{' '}
              <strong className="font-num text-stone-900">{selectedRows.length}</strong> জন ·{' '}
              <strong className="font-num text-emerald-800">
                {formatTaka(selectedTotalAmount)}
              </strong>
              {selectedTotalWork > 0 && (
                <span>
                  {' '}
                  · কাজ{' '}
                  <strong className="font-num text-stone-900">
                    {formatTaka(selectedTotalWork)}
                  </strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isImporting}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => void handleImportConfirm()}
                disabled={isImporting || selectedRows.length === 0}
                className="flex-1 sm:flex-initial min-h-[42px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>যোগ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>সবগুলো তালিকায় যোগ করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
