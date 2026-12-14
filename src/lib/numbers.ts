/**
 * Exchanger numbers, shilling amounts, and the eDahab USSD dial code.
 */

export function normalizeExchanger(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('252')) {
    digits = digits.slice(3);
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.length === 9 && digits[0] !== '0' ? digits : null;
}

/** 657450000 -> 0657 450 000 */
export function prettyNumber(n: string): string {
  if (n.length === 9) {
    return `0${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  }
  return n;
}

/** Parses whole shilling amounts > 0 (up to 12 digits). */
export function parseAmount(input: string): number | null {
  const digits = input.replace(/\D/g, '');
  if (!digits || digits.length > 12) return null;
  const val = Number(digits);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/** 22000 -> "22,000" */
export function formatThousands(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  return Math.trunc(value).toLocaleString('en-US');
}

/** The eDahab exchange code: *119*{number}*{shillings}#. Never contains PIN. */
export function exchangeCode(exchanger: string, shillings: number): string {
  return `*119*${exchanger}*${Math.trunc(shillings)}#`;
}
