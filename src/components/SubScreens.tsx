import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { MarkTile } from './MarkTile';
import { AppDialog } from './Modals';
import { LogEntry } from '../lib/storage';

export const SignInScreen: React.FC<{
  initialEmail?: string;
  onSignIn: (email: string) => void;
}> = ({ initialEmail = '', onSignIn }) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    onSignIn(email.trim());
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <form onSubmit={submit} className="space-y-5">
        <MarkTile size={52} />
        <div className="pt-2">
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Sign in to Hamse
          </h1>
          <p className="mt-1.5 text-base text-[#64748B] dark:text-[#94A3B8]">
            Use your operator email and password to open the console.
          </p>
        </div>

        <div className="space-y-3.5 pt-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="operator@xawile.local"
              className="w-full rounded-[14px] border border-[#E2E8F0] bg-white px-4 py-3.5 text-base text-[#0F172A] outline-none transition-colors focus:border-[#15803D] dark:border-[#273036] dark:bg-[#151A1E] dark:text-[#F1F5F9] dark:focus:border-[#22C55E]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Password
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Enter password"
                className="w-full rounded-[14px] border border-[#E2E8F0] bg-white py-3.5 pl-4 pr-12 text-base text-[#0F172A] outline-none transition-colors focus:border-[#15803D] dark:border-[#273036] dark:bg-[#151A1E] dark:text-[#F1F5F9] dark:focus:border-[#22C55E]"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#EEF1F4] dark:text-[#94A3B8] dark:hover:bg-[#1F262B]"
              >
                {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <p className="text-sm font-medium text-[#DC2626] dark:text-[#F87171]">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-[#15803D] px-4 text-base font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#052E16] dark:hover:bg-[#16A34A]"
        >
          Sign in
        </button>

        <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          Local web session for Hamse. Settings, SIM daily counts, and logs stay stored in this browser.
        </p>
      </form>
    </div>
  );
};

export interface PermissionsState {
  accessibility: boolean;
  phoneState: boolean;
  callPhone: boolean;
  notifications: boolean;
}

export const PermissionsScreen: React.FC<{
  permissions: PermissionsState;
  onToggle: (key: keyof PermissionsState) => void;
  onBack: () => void;
}> = ({ permissions, onToggle, onBack }) => {
  const items: {
    key: keyof PermissionsState;
    title: string;
    desc: string;
    note?: string;
  }[] = [
    {
      key: 'accessibility',
      title: 'Accessibility service',
      desc: 'Reads the eDahab USSD exchange pop-ups, enters your PIN once, and closes completed dialogs while Start buying is active.',
      note: 'On Android 13+, open App info → ⋮ → Allow restricted settings, then enable Hamse under Accessibility.',
    },
    {
      key: 'phoneState',
      title: 'Phone & SIM state',
      desc: 'Identifies Somtel SIM slots and tracks the 100-buy daily limit separately per SIM.',
    },
    {
      key: 'callPhone',
      title: 'Dial USSD codes',
      desc: 'Sends *119*{exchanger}*{shillings}# over your chosen Somtel SIM.',
    },
    {
      key: 'notifications',
      title: 'Notifications & alerts',
      desc: 'Shows foreground run status and alerts immediately when the daily limit is hit.',
    },
  ];

  const missingCount = Object.values(permissions).filter((v) => !v).length;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <div className="flex items-center gap-3 pb-5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Hamse"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#0F172A] hover:bg-[#EEF1F4] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Permissions
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            {missingCount === 0
              ? 'All simulated checks enabled'
              : `${missingCount} ${missingCount === 1 ? 'permission' : 'permissions'} disabled in simulation`}
          </p>
        </div>
      </div>

      <div className="mb-5 rounded-[16px] border border-[#E2E8F0] bg-white p-4 text-sm leading-relaxed text-[#64748B] dark:border-[#273036] dark:bg-[#151A1E] dark:text-[#94A3B8]">
        Web browsers cannot access Android SIM hardware or USSD Accessibility Services directly. Toggle these checks below to preview Hamse&apos;s permission guard states, or use the USSD simulator on the main screen.
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const enabled = permissions[item.key];
          return (
            <div
              key={item.key}
              className="rounded-[16px] border border-[#E2E8F0] bg-white p-4 dark:border-[#273036] dark:bg-[#151A1E]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    {item.desc}
                  </p>
                  {item.note && (
                    <p className="mt-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {item.note}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onToggle(item.key)}
                  className={`min-h-[40px] shrink-0 rounded-[12px] px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
                    enabled
                      ? 'bg-[#DCFCE7] text-[#14532D] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#DCFCE7] dark:hover:bg-[#166534]'
                      : 'bg-[#15803D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#052E16]'
                  }`}
                >
                  {enabled ? 'Allowed' : 'Allow'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LogScreen: React.FC<{
  logs: LogEntry[];
  onClear: () => void;
  onBack: () => void;
}> = ({ logs, onClear, onBack }) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');

  const filtered = filter === 'all' ? logs : logs.filter((l) => l.level === filter);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const handleCopy = async () => {
    const text = logs
      .map((l) => `${formatTime(l.at)} · [${l.tag}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text || '(log is empty)');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Hamse"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#0F172A] hover:bg-[#EEF1F4] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Activity log
            </h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Last 3 days of steps · PINs are never logged
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#EEF1F4] p-1 dark:bg-[#1F262B]">
            {(['all', 'info', 'warn', 'error'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilter(lvl)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                  filter === lvl
                    ? 'bg-white text-[#0F172A] dark:bg-[#151A1E] dark:text-[#F1F5F9]'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy log"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#273036] dark:bg-[#151A1E] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B] whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4 text-[#15803D] dark:text-[#22C55E]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            aria-label="Clear log"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#DC2626] hover:bg-[#FEE2E2]/50 dark:border-[#273036] dark:bg-[#151A1E] dark:text-[#F87171] dark:hover:bg-[#7F1D1D]/40"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#273036] dark:bg-[#151A1E]">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
            <RefreshCw className="mb-2 h-5 w-5 opacity-50" />
            Nothing logged in this view.
          </div>
        ) : (
          filtered.map((entry, idx) => (
            <div
              key={entry.id}
              className={`px-4 py-3 ${
                idx > 0 ? 'border-t border-[#E2E8F0] dark:border-[#273036]' : ''
              }`}
            >
              <div
                className={`font-mono text-[11px] tabular-nums ${
                  entry.level === 'error'
                    ? 'text-[#DC2626] dark:text-[#F87171]'
                    : entry.level === 'warn'
                      ? 'text-[#EA580C] dark:text-[#FB923C]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {formatTime(entry.at)} · {entry.tag}
              </div>
              <div className="mt-0.5 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                {entry.message}
              </div>
            </div>
          ))
        )}
      </div>

      <AppDialog
        open={confirmClear}
        title="Clear the log?"
        body="The last 3 days of steps will be deleted from this browser."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          setConfirmClear(false);
          onClear();
        }}
        onDismiss={() => setConfirmClear(false)}
      />
    </div>
  );
};
