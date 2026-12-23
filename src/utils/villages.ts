import { PRESET_VILLAGES } from '../types';

const CUSTOM_VILLAGES_KEY = 'mahfil_custom_villages_v1';
const HIDDEN_VILLAGES_KEY = 'mahfil_hidden_villages_v1';

function readStringList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function writeStringList(key: string, items: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadCustomVillages(): string[] {
  return readStringList(CUSTOM_VILLAGES_KEY);
}

export function loadHiddenVillages(): string[] {
  return readStringList(HIDDEN_VILLAGES_KEY);
}

export function saveCustomVillages(list: string[]): void {
  writeStringList(CUSTOM_VILLAGES_KEY, list);
}

export function saveHiddenVillages(list: string[]): void {
  writeStringList(HIDDEN_VILLAGES_KEY, list);
}

export function addVillageToLists(
  name: string,
  custom: string[],
  hidden: string[]
): { custom: string[]; hidden: string[]; normalized: string } {
  const normalized = name.trim();
  if (!normalized || normalized === 'অনির্ধারিত') {
    return { custom, hidden, normalized: '' };
  }

  const nextHidden = hidden.filter((v) => v !== normalized);
  const isPreset = (PRESET_VILLAGES as readonly string[]).includes(normalized);
  const nextCustom =
    isPreset || custom.includes(normalized) ? custom : [...custom, normalized];

  saveCustomVillages(nextCustom);
  saveHiddenVillages(nextHidden);

  return { custom: nextCustom, hidden: nextHidden, normalized };
}

export function removeVillageFromLists(
  name: string,
  custom: string[],
  hidden: string[]
): { custom: string[]; hidden: string[] } {
  const normalized = name.trim();
  if (!normalized) return { custom, hidden };

  const nextCustom = custom.filter((v) => v !== normalized);
  const nextHidden = hidden.includes(normalized) ? hidden : [...hidden, normalized];

  saveCustomVillages(nextCustom);
  saveHiddenVillages(nextHidden);

  return { custom: nextCustom, hidden: nextHidden };
}

export function buildVillageOptions(
  entryVillages: string[],
  custom: string[],
  hidden: string[]
): string[] {
  const hiddenSet = new Set(hidden.map((v) => v.trim()));
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of [...PRESET_VILLAGES, ...custom, ...entryVillages]) {
    const trimmed = (raw || '').trim();
    if (!trimmed || trimmed === 'অনির্ধারিত') continue;
    if (hiddenSet.has(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}
