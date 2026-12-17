import { DonationEntry, PaymentMethod } from '../types';
import { formatTaka } from './format';

export const MOSQUE_NAME = 'খারুয়া মুকুন্দ দক্ষিণ পাড়া জামে মসজিদ';

export function buildConfirmationSms(
  entry: DonationEntry,
  method: PaymentMethod,
  trxInfo = ''
): string {
  const workAmt = Number(entry.workAmount) || 0;
  const combinedTotal = entry.amount + workAmt;

  let amountDetail = '';
  if (entry.amount > 0 && workAmt > 0) {
    amountDetail = ` (মাহফিল ${formatTaka(entry.amount)} ও কাজ ${formatTaka(workAmt)})`;
  } else if (entry.amount === 0 && workAmt > 0) {
    amountDetail = ' (কাজের টাকা)';
  }

  const methodLabel =
    method === 'bkash'
      ? 'বিকাশ (bKash)-এর'
      : method === 'nagad'
      ? 'নগদ (Nagad)-এর'
      : 'সরাসরি/নগদ';

  const cleanTrx = trxInfo.trim();
  const trxLine = cleanTrx ? `\nলেনদেন সূত্র: ${cleanTrx}` : '';
  const villagePart = entry.village ? ` (${entry.village})` : '';

  return [
    'আসসালামু আলাইকুম,',
    `সম্মানিত ${entry.donorName}${villagePart},`,
    `আমাদের "${MOSQUE_NAME}"-এর ওয়াজ মাহফিল ২০২৬ উপলক্ষে আপনার প্রদত্ত ${formatTaka(combinedTotal)}${amountDetail} ${methodLabel} মাধ্যমে সফলভাবে গ্রহণ ও নিশ্চিত (Confirm) করা হয়েছে।${trxLine}`,
    '',
    `রসিদ নং: ${entry.id} | আদায়কারী: ${entry.collector}`,
    'মহান আল্লাহ তায়ালা আপনার দানকে কবুল করুন ও উত্তম জাযা দান করুন। আমিন।',
    `— ${MOSQUE_NAME}`,
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
