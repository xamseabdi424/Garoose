export const DAILY_LIMIT = 100;
export const LIMIT_ALERT_TEXT = 'lambarkan xaddigii wuu gaadhee iska badal';

export type StopReasonCode =
  | 'USER'
  | 'LIMIT_COUNT'
  | 'LIMIT_EDAHAB'
  | 'LOW_BALANCE'
  | 'ERROR';

export interface StopReason {
  code: StopReasonCode;
  message: string;
  alert: boolean;
}

export const STOP_REASONS: Record<StopReasonCode, StopReason> = {
  USER: { code: 'USER', message: 'Stopped by user', alert: false },
  LIMIT_COUNT: { code: 'LIMIT_COUNT', message: '100 buys reached today on this SIM', alert: true },
  LIMIT_EDAHAB: { code: 'LIMIT_EDAHAB', message: LIMIT_ALERT_TEXT, alert: true },
  LOW_BALANCE: { code: 'LOW_BALANCE', message: 'Balance is below the buy amount', alert: true },
  ERROR: { code: 'ERROR', message: 'Stopped due to USSD error', alert: true },
};

export interface SimCard {
  subId: number;
  label: string;
  carrier: string;
  number: string;
}

export interface BuyRecord {
  id: string;
  tix: string;
  exchanger: string;
  shillings: number;
  balanceAfter: number | null;
  simSubId: number;
  simLabel: string;
  at: number;
}

export interface LogEntry {
  id: string;
  at: number;
  level: 'info' | 'warn' | 'error';
  tag: string;
  message: string;
}

export interface AccountSession {
  email: string;
  signedInAt: number;
}

export interface HamseState {
  session: AccountSession | null;
  numbers: string[];
  amount: number;
  subId: number;
  sims: SimCard[];
  simCountsByDate: Record<string, Record<number, number>>;
  pinSet: boolean;
  /** Stored only locally in demo vault, never logged or displayed */
  pinLength: number;
  simBalance: number;
  buys: BuyRecord[];
  logs: LogEntry[];
  permissions: {
    accessibility: boolean;
    phoneState: boolean;
    callPhone: boolean;
    notifications: boolean;
  };
  darkMode: boolean;
}

const STORAGE_KEY = 'hamse_app_state_v1';

export function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEFAULT_SIMS: SimCard[] = [
  { subId: 1, label: 'SIM 1 · Somtel', carrier: 'Somtel', number: '0657 110 220' },
  { subId: 2, label: 'SIM 2 · Somtel', carrier: 'Somtel', number: '0657 884 310' },
];

export function createInitialState(): HamseState {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const now = Date.now();
  const today = todayKey();

  return {
    session: {
      email: 'hamse@xawile.local',
      signedInAt: now,
    },
    numbers: ['657450000', '657250000'],
    amount: 22000,
    subId: 1,
    sims: DEFAULT_SIMS,
    simCountsByDate: {
      [today]: { 1: 3, 2: 0 },
    },
    pinSet: true,
    pinLength: 4,
    simBalance: 385000,
    buys: [
      {
        id: 'seed-1',
        tix: 'ED261213.8412',
        exchanger: '657450000',
        shillings: 22000,
        balanceAfter: 385000,
        simSubId: 1,
        simLabel: 'SIM 1 · Somtel',
        at: now - 1000 * 60 * 14,
      },
      {
        id: 'seed-2',
        tix: 'ED261213.8390',
        exchanger: '657450000',
        shillings: 22000,
        balanceAfter: 407000,
        simSubId: 1,
        simLabel: 'SIM 1 · Somtel',
        at: now - 1000 * 60 * 16,
      },
      {
        id: 'seed-3',
        tix: 'ED261213.8364',
        exchanger: '657250000',
        shillings: 22000,
        balanceAfter: 429000,
        simSubId: 1,
        simLabel: 'SIM 1 · Somtel',
        at: now - 1000 * 60 * 19,
      },
    ],
    logs: [
      {
        id: 'log-init-1',
        at: now - 1000 * 60 * 14,
        level: 'info',
        tag: 'buy',
        message: 'Tix ED261213.8412 · 22,000 SLSH from 0657 450 000 · 385,000 SLSH left',
      },
      {
        id: 'log-init-2',
        at: now - 1000 * 60 * 15,
        level: 'info',
        tag: 'ussd',
        message: 'PIN entered once for *119*657450000*22000# -> Send',
      },
      {
        id: 'log-init-3',
        at: now - 1000 * 60 * 20,
        level: 'info',
        tag: 'auth',
        message: 'Hamse session initialized locally',
      },
    ],
    permissions: {
      accessibility: true,
      phoneState: true,
      callPhone: true,
      notifications: true,
    },
    darkMode: prefersDark,
  };
}

export function loadState(): HamseState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<HamseState>;
    const base = createInitialState();
    const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
    return {
      ...base,
      ...parsed,
      sims: parsed.sims?.length ? parsed.sims : base.sims,
      buys: (parsed.buys ?? base.buys).slice(0, 100),
      logs: (parsed.logs ?? base.logs).filter((l) => l.at >= cutoff).slice(0, 300),
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: HamseState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCountToday(state: HamseState, subId: number): number {
  const day = todayKey();
  return state.simCountsByDate[day]?.[subId] ?? 0;
}
