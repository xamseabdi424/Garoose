import React from 'react';
import { exchangeCode, formatThousands, prettyNumber } from '../lib/numbers';
import { DAILY_LIMIT, StopReason } from '../lib/storage';

export interface LoopStatus {
  running: boolean;
  stopping: boolean;
  bought: boolean;
  phase: 'IDLE' | 'SETTLE' | 'DIALING' | 'PIN_SENT' | 'READING' | 'CLEARING';
  number: string | null;
  today: number;
  tries: number;
  balance: number;
  lastStop: StopReason | null;
}

interface StatusInstrumentProps {
  status: LoopStatus;
  simLabel: string;
  amount: number;
}

export const StatusInstrument: React.FC<StatusInstrumentProps> = ({
  status,
  simLabel,
  amount,
}) => {
  const full = status.today >= DAILY_LIMIT;
  const remaining = Math.max(0, DAILY_LIMIT - status.today);

  let stateText = 'Stopped';
  let stateTone: 'primary' | 'warn' | 'error' | 'muted' = 'muted';

  if (status.stopping) {
    stateText = 'Stopping, reading the last answer';
    stateTone = 'warn';
  } else if (status.running && status.bought) {
    stateText = `Bought · ${status.number ? prettyNumber(status.number) : ''}`;
    stateTone = 'primary';
  } else if (status.running) {
    stateText = `Trying ${status.number ? prettyNumber(status.number) : ''}`;
    stateTone = 'primary';
  } else if (status.lastStop && status.lastStop.code !== 'USER') {
    stateText = `Stopped · ${status.lastStop.message}`;
    stateTone = 'error';
  }

  const toneTextClass = {
    primary: 'text-[#15803D] dark:text-[#22C55E]',
    warn: 'text-[#EA580C] dark:text-[#FB923C]',
    error: 'text-[#DC2626] dark:text-[#F87171]',
    muted: 'text-[#64748B] dark:text-[#94A3B8]',
  }[stateTone];

  const toneDotClass = {
    primary: 'bg-[#15803D] dark:bg-[#22C55E]',
    warn: 'bg-[#EA580C] dark:bg-[#FB923C]',
    error: 'bg-[#DC2626] dark:bg-[#F87171]',
    muted: 'bg-[#64748B] dark:bg-[#94A3B8]',
  }[stateTone];

  const dialPreview =
    status.number && amount > 0 ? exchangeCode(status.number, amount) : null;

  return (
    <section
      aria-label="Buy loop status"
      className="rounded-[16px] border border-[#E2E8F0] bg-white p-5 dark:border-[#273036] dark:bg-[#151A1E]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${toneDotClass} ${
              status.running ? 'animate-pulse' : ''
            }`}
            aria-hidden="true"
          />
          <span
            className={`truncate text-sm font-semibold ${
              status.running ? 'text-[#0F172A] dark:text-[#F1F5F9]' : toneTextClass
            }`}
          >
            {stateText}
          </span>
        </div>

        {dialPreview && status.running && (
          <span className="shrink-0 font-mono text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {dialPreview}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline">
          <span className="text-5xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {status.today}
          </span>
          <span className="ml-1 text-xl font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            /{DAILY_LIMIT}
          </span>
        </div>

        <span
          className={`text-sm font-semibold tabular-nums ${
            full
              ? 'text-[#DC2626] dark:text-[#F87171]'
              : 'text-[#64748B] dark:text-[#94A3B8]'
          }`}
        >
          {full ? 'Limit reached' : `${remaining} left today`}
        </span>
      </div>

      {/* 20-segment meter (5 buys per segment = 100 total) */}
      <div
        className="mt-3 grid grid-cols-20 gap-[3px]"
        role="progressbar"
        aria-valuenow={status.today}
        aria-valuemin={0}
        aria-valuemax={DAILY_LIMIT}
        aria-label={`Buys today on ${simLabel}`}
      >
        {Array.from({ length: 20 }).map((_, i) => {
          const perSegment = DAILY_LIMIT / 20;
          const filledInSeg = Math.max(
            0,
            Math.min(perSegment, status.today - i * perSegment)
          );
          const isActiveSegment =
            status.running && Math.floor(status.today / perSegment) === i;
          const widthClass =
            filledInSeg >= 5
              ? 'w-full'
              : filledInSeg === 4
                ? 'w-4/5'
                : filledInSeg === 3
                  ? 'w-3/5'
                  : filledInSeg === 2
                    ? 'w-2/5'
                    : filledInSeg === 1
                      ? 'w-1/5'
                      : 'w-0';

          return (
            <div
              key={i}
              className={`relative h-2.5 overflow-hidden rounded-[3px] bg-[#EEF1F4] dark:bg-[#1F262B] ${
                isActiveSegment ? 'ring-1 ring-[#15803D]/40 dark:ring-[#22C55E]/40' : ''
              }`}
            >
              {filledInSeg > 0 && (
                <div
                  className={`h-full transition-all duration-200 ${widthClass} ${
                    full
                      ? 'bg-[#DC2626] dark:bg-[#F87171]'
                      : 'bg-[#15803D] dark:bg-[#22C55E]'
                  }`}
                />
              )}
              {isActiveSegment && filledInSeg < perSegment && (
                <div className="absolute inset-0 bg-[#15803D]/25 dark:bg-[#22C55E]/25 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
        <span>Buys today on {simLabel}</span>
        <span className="tabular-nums">
          {[
            status.tries > 0
              ? `${status.tries} ${status.tries === 1 ? 'try' : 'tries'} this run`
              : null,
            status.balance >= 0
              ? `${formatThousands(status.balance)} SLSH left`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
    </section>
  );
};
