import React, { useEffect, useRef, useState } from 'react';
import { Lock, ChevronRight, X } from 'lucide-react';
import { formatThousands, normalizeExchanger, parseAmount } from '../lib/numbers';
import { DAILY_LIMIT, SimCard } from '../lib/storage';

interface AppDialogProps {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string | null;
  destructive?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export const AppDialog: React.FC<AppDialogProps> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onDismiss,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-sm rounded-[20px] border border-[#E2E8F0] bg-white p-6 dark:border-[#273036] dark:bg-[#151A1E]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="dialog-title" className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
          {title}
        </h2>
        {body && (
          <div className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            {body}
          </div>
        )}
        <div className="mt-6 flex gap-3">
          {cancelLabel !== null && (
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 min-h-[48px] rounded-[14px] border border-[#E2E8F0] bg-transparent px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#EEF1F4] dark:border-[#273036] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B] whitespace-nowrap"
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 min-h-[48px] rounded-[14px] px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              destructive
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C] dark:bg-[#F87171] dark:text-[#450A0A] dark:hover:bg-[#EF4444]'
                : 'bg-[#15803D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#052E16] dark:hover:bg-[#16A34A]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  actionLabel: string;
  actionDisabled?: boolean;
  onAction: () => void;
  onDismiss: () => void;
  children: React.ReactNode;
}

export const EditSheet: React.FC<EditSheetProps> = ({
  open,
  title,
  subtitle,
  actionLabel,
  actionDisabled = false,
  onAction,
  onDismiss,
  children,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#E2E8F0] bg-white px-6 pb-6 pt-3 dark:border-[#273036] dark:bg-[#151A1E] sm:rounded-[20px] sm:pt-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E2E8F0] dark:bg-[#273036] sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close"
            className="hidden sm:inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#64748B] hover:bg-[#EEF1F4] dark:text-[#94A3B8] dark:hover:bg-[#1F262B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">{children}</div>

        <button
          type="button"
          disabled={actionDisabled}
          onClick={onAction}
          className="mt-5 flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-[#15803D] px-4 text-base font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#22C55E] dark:text-[#052E16] dark:hover:bg-[#16A34A]"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
};

export const SettingRow: React.FC<{
  label: string;
  value: string;
  locked?: boolean;
  errorValue?: boolean;
  tabular?: boolean;
  onClick: () => void;
}> = ({ label, value, locked = false, errorValue = false, tabular = false, onClick }) => (
  <button
    type="button"
    disabled={locked}
    onClick={onClick}
    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-70 dark:hover:bg-[#1A2026]"
  >
    <span className="text-base font-medium text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
      {label}
    </span>
    <span className="flex min-w-0 items-center gap-1.5">
      <span
        className={`truncate text-base ${tabular ? 'tabular-nums font-mono text-[15px]' : ''} ${
          errorValue
            ? 'font-medium text-[#DC2626] dark:text-[#F87171]'
            : 'text-[#64748B] dark:text-[#94A3B8]'
        }`}
      >
        {value}
      </span>
      {locked ? (
        <Lock className="h-4 w-4 shrink-0 text-[#64748B]/80 dark:text-[#94A3B8]/80" />
      ) : (
        <ChevronRight className="h-5 w-5 shrink-0 text-[#64748B]/60 dark:text-[#94A3B8]/60" />
      )}
    </span>
  </button>
);

export const AmountSheet: React.FC<{
  open: boolean;
  current: number;
  onSave: (amount: number) => void;
  onDismiss: () => void;
}> = ({ open, current, onSave, onDismiss }) => {
  const [digits, setDigits] = useState(current > 0 ? String(current) : '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDigits(current > 0 ? String(current) : '');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, current]);

  const parsed = parseAmount(digits);

  return (
    <EditSheet
      open={open}
      title="Amount per buy"
      subtitle="Shillings sent on every try, to every number."
      actionLabel="Save"
      actionDisabled={parsed === null}
      onAction={() => {
        if (parsed !== null) onSave(parsed);
      }}
      onDismiss={onDismiss}
    >
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          value={digits ? formatThousands(Number(digits)) : ''}
          onChange={(e) => {
            const clean = e.target.value.replace(/\D/g, '').slice(0, 12).replace(/^0+/, '');
            setDigits(clean);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && parsed !== null) onSave(parsed);
          }}
          placeholder="22,000"
          className="w-full rounded-[14px] border border-[#E2E8F0] bg-[#F4F6F8] py-3.5 pl-4 pr-20 font-mono text-2xl font-bold text-[#0F172A] tabular-nums outline-none transition-colors focus:border-[#15803D] focus:bg-white dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:focus:border-[#22C55E] dark:focus:bg-[#151A1E]"
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
          SLSH
        </span>
      </div>
    </EditSheet>
  );
};

export const SimSheet: React.FC<{
  open: boolean;
  sims: SimCard[];
  selectedSubId: number;
  simCounts: Record<number, number>;
  onSelect: (subId: number) => void;
  onDismiss: () => void;
}> = ({ open, sims, selectedSubId, simCounts, onSelect, onDismiss }) => (
  <EditSheet
    open={open}
    title="Buy with"
    subtitle={`Each SIM has its own ${DAILY_LIMIT} buys a day. When one is full, switch to another.`}
    actionLabel="Done"
    onAction={onDismiss}
    onDismiss={onDismiss}
  >
    <div className="overflow-hidden rounded-[16px] border border-[#E2E8F0] dark:border-[#273036]">
      {sims.map((sim, idx) => {
        const count = simCounts[sim.subId] ?? 0;
        const full = count >= DAILY_LIMIT;
        const active = selectedSubId === sim.subId;
        return (
          <button
            key={sim.subId}
            type="button"
            onClick={() => onSelect(sim.subId)}
            className={`flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#1A2026] ${
              idx > 0 ? 'border-t border-[#E2E8F0] dark:border-[#273036]' : ''
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                active
                  ? 'border-[#15803D] dark:border-[#22C55E]'
                  : 'border-[#CBD5E1] dark:border-[#475569]'
              }`}
            >
              {active && (
                <span className="h-2.5 w-2.5 rounded-full bg-[#15803D] dark:bg-[#22C55E]" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {sim.label}
              </div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {sim.number}
              </div>
            </div>
            <span
              className={`text-sm font-semibold tabular-nums ${
                full
                  ? 'text-[#DC2626] dark:text-[#F87171]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {full ? 'Full' : `${count}/${DAILY_LIMIT}`}
            </span>
          </button>
        );
      })}
    </div>
  </EditSheet>
);

export const NumberSheet: React.FC<{
  open: boolean;
  initial: string;
  existingNumbers: string[];
  editingIndex: number | null;
  onSave: (normalized: string) => void;
  onDismiss: () => void;
}> = ({ open, initial, existingNumbers, editingIndex, onSave, onDismiss }) => {
  const [text, setText] = useState(initial ? `0${initial}` : '');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setText(initial ? `0${initial}` : '');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initial]);

  const handleSubmit = () => {
    const normalized = normalizeExchanger(text);
    if (!normalized) {
      setError('Enter a 9-digit number, e.g. 0657 250 000.');
      return;
    }
    const duplicate = existingNumbers.some((n, i) => n === normalized && i !== editingIndex);
    if (duplicate) {
      setError('This number is already in the list.');
      return;
    }
    onSave(normalized);
  };

  return (
    <EditSheet
      open={open}
      title={editingIndex === null ? 'Add exchanger' : 'Edit exchanger'}
      actionLabel={editingIndex === null ? 'Add' : 'Save'}
      actionDisabled={!text.trim()}
      onAction={handleSubmit}
      onDismiss={onDismiss}
    >
      <div>
        <input
          ref={inputRef}
          type="tel"
          value={text}
          onChange={(e) => {
            setText(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 16));
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && text.trim()) handleSubmit();
          }}
          placeholder="0657 450 000"
          className={`w-full rounded-[14px] border bg-[#F4F6F8] px-4 py-3.5 font-mono text-2xl font-bold text-[#0F172A] tabular-nums outline-none transition-colors focus:bg-white dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:focus:bg-[#151A1E] ${
            error
              ? 'border-[#DC2626] dark:border-[#F87171]'
              : 'border-[#E2E8F0] focus:border-[#15803D] dark:border-[#273036] dark:focus:border-[#22C55E]'
          }`}
        />
        <p
          className={`mt-2 text-xs ${
            error
              ? 'font-medium text-[#DC2626] dark:text-[#F87171]'
              : 'text-[#64748B] dark:text-[#94A3B8]'
          }`}
        >
          {error ?? '0657…, 252657…, +252657… or 657…'}
        </p>
      </div>
    </EditSheet>
  );
};

export const PinSheet: React.FC<{
  open: boolean;
  changing: boolean;
  onSave: (pinLength: number) => void;
  onDismiss: () => void;
}> = ({ open, changing, onSave, onDismiss }) => {
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setAgain('');
      setError(null);
    }
  }, [open]);

  const handleSave = () => {
    if (!/^\d{4,8}$/.test(pin)) {
      setError('The PIN is 4 to 8 digits.');
      return;
    }
    if (pin !== again) {
      setError('The two PINs are not the same.');
      return;
    }
    onSave(pin.length);
  };

  return (
    <EditSheet
      open={open}
      title={changing ? 'Change eDahab PIN' : 'Set eDahab PIN'}
      subtitle="Kept in local browser storage only for simulation. Never shown or logged."
      actionLabel="Save PIN"
      actionDisabled={!pin || !again}
      onAction={handleSave}
      onDismiss={onDismiss}
    >
      <div className="space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
            PIN
          </label>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 8));
              setError(null);
            }}
            placeholder="4 to 8 digits"
            className="w-full rounded-[14px] border border-[#E2E8F0] bg-[#F4F6F8] px-4 py-3 font-mono text-lg text-[#0F172A] outline-none focus:border-[#15803D] focus:bg-white dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:focus:border-[#22C55E] dark:focus:bg-[#151A1E]"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
            PIN again
          </label>
          <input
            type="password"
            inputMode="numeric"
            value={again}
            onChange={(e) => {
              setAgain(e.target.value.replace(/\D/g, '').slice(0, 8));
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pin && again) handleSave();
            }}
            placeholder="Repeat PIN"
            className="w-full rounded-[14px] border border-[#E2E8F0] bg-[#F4F6F8] px-4 py-3 font-mono text-lg text-[#0F172A] outline-none focus:border-[#15803D] focus:bg-white dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:focus:border-[#22C55E] dark:focus:bg-[#151A1E]"
          />
        </div>
        {error && (
          <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
            {error}
          </p>
        )}
      </div>
    </EditSheet>
  );
};
