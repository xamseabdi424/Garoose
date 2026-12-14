import React, { useState } from 'react';
import {
  classifyPopup,
  extractReceipt,
  POPUP_META,
  PopupKind,
  SAMPLE_POPUPS,
} from '../lib/popups';
import { exchangeCode, formatThousands, prettyNumber } from '../lib/numbers';

export interface ActivePopupPreview {
  exchanger: string;
  dialCode: string;
  rawText: string;
  kind: PopupKind;
  phase: string;
}

interface UssdSimulatorPanelProps {
  running: boolean;
  autoMode: boolean;
  onToggleAutoMode: (val: boolean) => void;
  activePopup: ActivePopupPreview | null;
  onInjectPopup: (text: string) => void;
  exchangerPreview: string;
  amount: number;
  balance: number;
}

export const UssdSimulatorPanel: React.FC<UssdSimulatorPanelProps> = ({
  running,
  autoMode,
  onToggleAutoMode,
  activePopup,
  onInjectPopup,
  exchangerPreview,
  amount,
  balance,
}) => {
  const [customText, setCustomText] = useState(
    SAMPLE_POPUPS[1].sample(
      prettyNumber(exchangerPreview || '657450000'),
      amount || 22000,
      Math.max(0, balance - (amount || 22000)),
      'ED261213.9041'
    )
  );

  const inspectedText = activePopup ? activePopup.rawText : customText;
  const inspectedKind = classifyPopup(inspectedText);
  const meta = POPUP_META[inspectedKind];
  const receipt = inspectedKind === PopupKind.SUCCESS ? extractReceipt(inspectedText) : null;

  const toneStyles = {
    primary: 'text-[#15803D] dark:text-[#22C55E]',
    warn: 'text-[#EA580C] dark:text-[#FB923C]',
    error: 'text-[#DC2626] dark:text-[#F87171]',
    muted: 'text-[#64748B] dark:text-[#94A3B8]',
  }[meta.tone];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
          USSD simulator & pop-up classifier
        </h2>
        <div className="flex items-center gap-1 rounded-lg bg-[#EEF1F4] p-1 dark:bg-[#1F262B]">
          <button
            type="button"
            onClick={() => onToggleAutoMode(true)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              autoMode
                ? 'bg-white text-[#0F172A] dark:bg-[#151A1E] dark:text-[#F1F5F9]'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Auto loop
          </button>
          <button
            type="button"
            onClick={() => onToggleAutoMode(false)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              !autoMode
                ? 'bg-white text-[#0F172A] dark:bg-[#151A1E] dark:text-[#F1F5F9]'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Manual pop-ups
          </button>
        </div>
      </div>

      <div className="rounded-[16px] border border-[#E2E8F0] bg-white p-4 dark:border-[#273036] dark:bg-[#151A1E]">
        {activePopup ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span className="font-mono">{activePopup.dialCode}</span>
              <span className="font-medium">{activePopup.phase}</span>
            </div>
            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F4F6F8] p-3.5 text-sm leading-relaxed text-[#0F172A] dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9]">
              {activePopup.rawText}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span>Test pop-up text (Somali eDahab answers)</span>
              <span className="font-mono tabular-nums">
                {exchangerPreview
                  ? exchangeCode(exchangerPreview, amount || 22000)
                  : '*119*...#'}
              </span>
            </div>
            <textarea
              rows={3}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              className="w-full resize-none rounded-[12px] border border-[#E2E8F0] bg-[#F4F6F8] p-3 text-sm leading-relaxed text-[#0F172A] outline-none focus:border-[#15803D] dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:focus:border-[#22C55E]"
            />
          </div>
        )}

        {/* Classification Result */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#273036]">
          <div className="text-xs">
            <span className={`font-semibold ${toneStyles}`}>
              Kind {meta.code} · {meta.title}
            </span>
            <span className="mx-1.5 text-[#64748B] dark:text-[#94A3B8]">·</span>
            <span className="text-[#64748B] dark:text-[#94A3B8]">{meta.action}</span>
          </div>
        </div>

        {receipt && (receipt.tix || receipt.shillings !== null || receipt.balance !== null) && (
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {receipt.tix && (
              <span>
                Tix: <strong className="font-mono text-[#0F172A] dark:text-[#F1F5F9]">{receipt.tix}</strong>
              </span>
            )}
            {receipt.shillings !== null && (
              <span>
                Bought: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{formatThousands(receipt.shillings)} SLSH</strong>
              </span>
            )}
            {receipt.balance !== null && (
              <span>
                Balance: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{formatThousands(receipt.balance)} SLSH</strong>
              </span>
            )}
          </div>
        )}

        {/* Quick sample triggers */}
        <div className="mt-3.5 border-t border-[#E2E8F0] pt-3 dark:border-[#273036]">
          <div className="mb-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            {running && !autoMode
              ? 'Send simulated eDahab pop-up to running loop:'
              : 'Load sample eDahab pop-up:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_POPUPS.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => {
                  const randomTix = `ED261213.${Math.floor(1000 + Math.random() * 9000)}`;
                  const nextBal = Math.max(0, balance - (amount || 22000));
                  const text = item.sample(
                    prettyNumber(exchangerPreview || '657450000'),
                    amount || 22000,
                    nextBal,
                    randomTix
                  );
                  setCustomText(text);
                  if (running && !autoMode) {
                    onInjectPopup(text);
                  }
                }}
                className="min-h-[34px] rounded-lg border border-[#E2E8F0] bg-[#F4F6F8] px-2.5 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#15803D] hover:bg-white dark:border-[#273036] dark:bg-[#0B0E11] dark:text-[#F1F5F9] dark:hover:border-[#22C55E] dark:hover:bg-[#151A1E] whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
