/**
 * eDahab USSD pop-up classifier & receipt parser.
 * B (SUCCESS) is always evaluated before A (PIN_PROMPT) because they differ by one word
 * ("sarrifatay" = you bought vs "sarrifanaysaa" = you are buying).
 */

export enum PopupKind {
  PIN_PROMPT = 'PIN_PROMPT',     // A — "Waxaad ka sarrifanaysaa …"
  SUCCESS = 'SUCCESS',           // B — "Waxaad Ka sarrifatay …"
  NO_DOLLARS = 'NO_DOLLARS',     // C — "Hadhaa Kugu Filani Kuuguma Jiro."
  DAILY_LIMIT = 'DAILY_LIMIT',   // D — "Dirihu wuxuu Gaadhay Xadiga Lacagta …"
  NETWORK = 'NETWORK',           // E — "Connection problem or invalid MMI code."
  RUNNING = 'RUNNING',           // F — "USSD code running…"
  UNKNOWN = 'UNKNOWN',           // G — anything else
}

export interface BuyReceipt {
  tix: string | null;
  shillings: number | null;
  balance: number | null;
}

const STACK_SEPARATOR = /\s*-{6,}\s*/;
const WHITESPACE = /[\s\u00A0\u2007\u202F]+/g;
const RUNNING_RE = /ussd code running|running…|running\.\.\.|please wait/i;
const TIX_RE = /tix\s*:\s*([a-z0-9][a-z0-9.]*[a-z0-9])/i;
const BOUGHT_RE = /sarrifatay\s+([\d,]+)\s*shilling/i;
const BALANCE_RE = /hadh\w*gu\s+waa\s+([\d,]+)/i;

export function normalizePopup(text: string): string {
  return text.toLowerCase().replace(WHITESPACE, ' ').trim();
}

export function latestMessage(text: string): string {
  const parts = text.split(STACK_SEPARATOR);
  for (const part of parts) {
    if (part.trim().length > 0) return part.trim();
  }
  return text.trim();
}

export function classifyPopup(text: string): PopupKind {
  const t = normalizePopup(latestMessage(text));
  if (!t) return PopupKind.UNKNOWN;
  if (t.includes('ka sarrifatay')) return PopupKind.SUCCESS;
  if (t.includes('ka sarrifanaysaa')) return PopupKind.PIN_PROMPT;
  if (t.includes('kuuguma jiro')) return PopupKind.NO_DOLLARS;
  if (t.includes('xadiga lacagta') || t.includes('dirihu wuxuu gaadhay')) {
    return PopupKind.DAILY_LIMIT;
  }
  if (t.includes('connection problem') || t.includes('invalid mmi')) {
    return PopupKind.NETWORK;
  }
  if (t.length < 80 && RUNNING_RE.test(t)) return PopupKind.RUNNING;
  return PopupKind.UNKNOWN;
}

export function extractReceipt(text: string): BuyReceipt {
  const latest = latestMessage(text);
  const tixMatch = latest.match(TIX_RE);
  const boughtMatch = latest.match(BOUGHT_RE);
  const balanceMatch = latest.match(BALANCE_RE);

  const parseWhole = (raw?: string): number | null => {
    if (!raw) return null;
    const n = Number(raw.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  };

  return {
    tix: tixMatch ? tixMatch[1].toUpperCase() : null,
    shillings: parseWhole(boughtMatch?.[1]),
    balance: parseWhole(balanceMatch?.[1]),
  };
}

export const POPUP_META: Record<
  PopupKind,
  { code: string; title: string; action: string; tone: 'primary' | 'warn' | 'error' | 'muted' }
> = {
  [PopupKind.PIN_PROMPT]: {
    code: 'A',
    title: 'PIN prompt',
    action: 'Type PIN once, press Send',
    tone: 'primary',
  },
  [PopupKind.SUCCESS]: {
    code: 'B',
    title: 'Buy succeeded',
    action: 'Count Tix once, press Cancel, keep same number',
    tone: 'primary',
  },
  [PopupKind.NO_DOLLARS]: {
    code: 'C',
    title: 'No dollars left',
    action: 'Press OK, advance to next exchanger',
    tone: 'warn',
  },
  [PopupKind.DAILY_LIMIT]: {
    code: 'D',
    title: 'Daily limit reached',
    action: 'Press OK, stop loop & trigger limit alert',
    tone: 'error',
  },
  [PopupKind.NETWORK]: {
    code: 'E',
    title: 'Network / MMI error',
    action: 'Press OK, retry same number',
    tone: 'warn',
  },
  [PopupKind.RUNNING]: {
    code: 'F',
    title: 'USSD code running',
    action: 'Wait for carrier response',
    tone: 'muted',
  },
  [PopupKind.UNKNOWN]: {
    code: 'G',
    title: 'Unknown response',
    action: 'Log answer, close dialog, advance to next number',
    tone: 'muted',
  },
};

export const SAMPLE_POPUPS: { kind: PopupKind; label: string; sample: (exchanger: string, shillings: number, balance: number, tix: string) => string }[] = [
  {
    kind: PopupKind.PIN_PROMPT,
    label: 'A · PIN prompt',
    sample: (ex, sh) =>
      `Waxaad ka sarrifanaysaa ${ex} lacag dhan ${sh.toLocaleString('en-US')} Shilling. Fadlan gali lambarkaaga sirta ah:`,
  },
  {
    kind: PopupKind.SUCCESS,
    label: 'B · Success',
    sample: (ex, sh, bal, tix) =>
      `Waxaad Ka sarrifatay ${sh.toLocaleString('en-US')} Shilling lambarka ${ex}. Tix: ${tix}. Hadhagaagu waa ${bal.toLocaleString('en-US')} Shilling.`,
  },
  {
    kind: PopupKind.NO_DOLLARS,
    label: 'C · No dollars',
    sample: () => 'Hadhaa Kugu Filani Kuuguma Jiro.',
  },
  {
    kind: PopupKind.DAILY_LIMIT,
    label: 'D · Daily limit',
    sample: () => 'Dirihu wuxuu Gaadhay Xadiga Lacagta ee maalinlaha ah.',
  },
  {
    kind: PopupKind.NETWORK,
    label: 'E · Network / MMI',
    sample: () => 'Connection problem or invalid MMI code.',
  },
  {
    kind: PopupKind.RUNNING,
    label: 'F · Running',
    sample: () => 'USSD code running…',
  },
];
