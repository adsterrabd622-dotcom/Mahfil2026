const PASSCODE_HASH_KEY = 'mahfil_2026_passcode_hash';
const SESSION_UNLOCKED_KEY = 'mahfil_2026_unlocked';
export const DEFAULT_PASSCODE = '2026';

async function hashText(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(`mahfil2026::${value}`);
  const buffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasCustomPasscode(): boolean {
  return Boolean(localStorage.getItem(PASSCODE_HASH_KEY));
}

export async function verifyPasscode(input: string): Promise<boolean> {
  const trimmed = input.trim();
  if (!trimmed) return false;

  const storedHash = localStorage.getItem(PASSCODE_HASH_KEY);
  if (!storedHash) {
    return trimmed === DEFAULT_PASSCODE;
  }

  const inputHash = await hashText(trimmed);
  return inputHash === storedHash;
}

export async function updatePasscode(newPasscode: string): Promise<void> {
  const trimmed = newPasscode.trim();
  if (trimmed.length < 4) {
    throw new Error('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
  }
  const hashed = await hashText(trimmed);
  localStorage.setItem(PASSCODE_HASH_KEY, hashed);
}

export function isSessionUnlocked(): boolean {
  return sessionStorage.getItem(SESSION_UNLOCKED_KEY) === '1';
}

export function setSessionUnlocked(unlocked: boolean): void {
  if (unlocked) {
    sessionStorage.setItem(SESSION_UNLOCKED_KEY, '1');
  } else {
    sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
  }
}
