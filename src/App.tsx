import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Moon,
  MoreVertical,
  Pencil,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { MarkTile } from './components/MarkTile';
import {
  AmountSheet,
  AppDialog,
  NumberSheet,
  PinSheet,
  SettingRow,
  SimSheet,
} from './components/Modals';
import { LoopStatus, StatusInstrument } from './components/StatusInstrument';
import { LogScreen, PermissionsScreen, PermissionsState, SignInScreen } from './components/SubScreens';
import { ActivePopupPreview, UssdSimulatorPanel } from './components/UssdSimulatorPanel';
import { exchangeCode, formatThousands, prettyNumber } from './lib/numbers';
import { classifyPopup, extractReceipt, PopupKind, SAMPLE_POPUPS } from './lib/popups';
import {
  BuyRecord,
  DAILY_LIMIT,
  getCountToday,
  HamseState,
  LIMIT_ALERT_TEXT,
  loadState,
  LogEntry,
  saveState,
  STOP_REASONS,
  StopReason,
  todayKey,
} from './lib/storage';

type Screen = 'SIGN_IN' | 'HOME' | 'PERMISSIONS' | 'LOG';
type ActiveSheet = 'AMOUNT' | 'SIM' | 'PIN' | 'NUMBER' | null;

export default function App() {
  const [state, setState] = useState<HamseState>(() => loadState());
  const [screen, setScreen] = useState<Screen>(() =>
    loadState().session ? 'HOME' : 'SIGN_IN'
  );

  // Sheet & dialog states
  const [sheet, setSheet] = useState<ActiveSheet>(null);
  const [editingNumberIdx, setEditingNumberIdx] = useState<number | null>(null);
  const [openMenuIdx, setOpenMenuIdx] = useState<number | null>(null);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [showLimitDialog, setShowLimitDialog] = useState(false);
  const [noticeDialog, setNoticeDialog] = useState<{ title: string; body: string; allowTopUp?: boolean } | null>(null);

  // Simulator & Loop state
  const [autoMode, setAutoMode] = useState(true);
  const [activePopup, setActivePopup] = useState<ActivePopupPreview | null>(null);
  const [loop, setLoop] = useState<LoopStatus>(() => {
    const initial = loadState();
    return {
      running: false,
      stopping: false,
      bought: false,
      phase: 'IDLE',
      number: initial.numbers[0] ?? null,
      today: getCountToday(initial, initial.subId),
      tries: 0,
      balance: initial.simBalance,
      lastStop: null,
    };
  });

  // Refs for clean async loop execution
  const runningRef = useRef(false);
  const stoppingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const exchangerIdxRef = useRef(0);
  const pinSentThisDialRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  // Persist state to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Keep loop today count & balance synced when SIM switches while stopped
  useEffect(() => {
    if (!loop.running) {
      setLoop((prev) => ({
        ...prev,
        today: getCountToday(state, state.subId),
        balance: state.simBalance,
      }));
    }
  }, [state.subId, state.simCountsByDate, state.simBalance, loop.running, state]);

  // Close row dropdown menu on outside click
  useEffect(() => {
    if (openMenuIdx === null) return;
    const close = () => setOpenMenuIdx(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenuIdx]);

  const appendLog = useCallback((level: LogEntry['level'], tag: string, message: string) => {
    const entry: LogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: Date.now(),
      level,
      tag,
      message,
    };
    setState((prev) => ({
      ...prev,
      logs: [entry, ...prev.logs].slice(0, 300),
    }));
  }, []);

  const stopLoop = useCallback(
    (reason: StopReason) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      runningRef.current = false;
      stoppingRef.current = false;
      setActivePopup(null);
      setLoop((prev) => ({
        ...prev,
        running: false,
        stopping: false,
        bought: false,
        phase: 'IDLE',
        lastStop: reason,
      }));
      appendLog(
        reason.code === 'USER' ? 'info' : 'warn',
        'loop',
        reason.message
      );
      if (reason.code === 'LIMIT_COUNT' || reason.code === 'LIMIT_EDAHAB') {
        setShowLimitDialog(true);
      } else if (reason.code === 'LOW_BALANCE') {
        setNoticeDialog({
          title: 'Stopped',
          body: `${reason.message}. Refill the demo balance or lower the buy amount to continue.`,
          allowTopUp: true,
        });
      } else if (reason.alert && reason.code !== 'USER') {
        setNoticeDialog({ title: 'Stopped', body: reason.message });
      }
    },
    [appendLog]
  );

  const selectedSim = useMemo(
    () => state.sims.find((s) => s.subId === state.subId) ?? state.sims[0],
    [state.sims, state.subId]
  );

  const simCounts = useMemo(() => {
    const day = todayKey();
    const map: Record<number, number> = {};
    for (const s of state.sims) {
      map[s.subId] = state.simCountsByDate[day]?.[s.subId] ?? 0;
    }
    return map;
  }, [state.sims, state.simCountsByDate]);

  const missingPermissionsCount = useMemo(
    () => Object.values(state.permissions).filter((v) => !v).length,
    [state.permissions]
  );

  const scheduleNextDial = useCallback(
    (delayMs = 550) => {
      if (!runningRef.current) return;
      if (stoppingRef.current) {
        stopLoop(STOP_REASONS.USER);
        return;
      }
      timerRef.current = window.setTimeout(() => {
        if (!runningRef.current) return;
        const curr = stateRef.current;
        if (curr.numbers.length === 0) {
          stopLoop(STOP_REASONS.ERROR);
          return;
        }
        const idx = exchangerIdxRef.current % curr.numbers.length;
        const ex = curr.numbers[idx];
        const dial = exchangeCode(ex, curr.amount);
        pinSentThisDialRef.current = false;

        setLoop((prev) => ({
          ...prev,
          phase: 'DIALING',
          bought: false,
          number: ex,
          tries: prev.tries + 1,
        }));
        appendLog('info', 'dial', `Dialing ${dial} on ${selectedSim?.label ?? 'SIM'}`);

        const promptText = SAMPLE_POPUPS[0].sample(
          prettyNumber(ex),
          curr.amount,
          curr.simBalance,
          ''
        );

        if (autoMode) {
          timerRef.current = window.setTimeout(() => {
            if (!runningRef.current) return;
            processUssdPopup(promptText, ex, dial);
          }, 480);
        } else {
          setActivePopup({
            exchanger: ex,
            dialCode: dial,
            rawText: promptText,
            kind: PopupKind.PIN_PROMPT,
            phase: 'Waiting for eDahab USSD answer',
          });
        }
      }, delayMs);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoMode, selectedSim, appendLog, stopLoop]
  );

  const processUssdPopup = useCallback(
    (rawText: string, exchangerOverride?: string, dialOverride?: string) => {
      const curr = stateRef.current;
      const ex =
        exchangerOverride ??
        curr.numbers[exchangerIdxRef.current % Math.max(1, curr.numbers.length)] ??
        '657450000';
      const dial = dialOverride ?? exchangeCode(ex, curr.amount);
      const kind = classifyPopup(rawText);

      setActivePopup({
        exchanger: ex,
        dialCode: dial,
        rawText,
        kind,
        phase: `Classified as ${kind}`,
      });

      if (!runningRef.current) return;

      if (kind === PopupKind.PIN_PROMPT) {
        if (!pinSentThisDialRef.current) {
          pinSentThisDialRef.current = true;
          setLoop((prev) => ({ ...prev, phase: 'PIN_SENT' }));
          appendLog('info', 'ussd', `PIN typed once for ${dial} -> Send`);

          if (autoMode) {
            timerRef.current = window.setTimeout(() => {
              if (!runningRef.current) return;
              const randomTix = `ED261213.${Math.floor(1000 + Math.random() * 9000)}`;
              const nextBal = Math.max(0, stateRef.current.simBalance - stateRef.current.amount);
              const successText = SAMPLE_POPUPS[1].sample(
                prettyNumber(ex),
                stateRef.current.amount,
                nextBal,
                randomTix
              );
              processUssdPopup(successText, ex, dial);
            }, 620);
          }
        }
        return;
      }

      if (kind === PopupKind.SUCCESS) {
        const receipt = extractReceipt(rawText);
        const tix = receipt.tix ?? `ED261213.${Math.floor(1000 + Math.random() * 9000)}`;
        const boughtShillings = receipt.shillings ?? curr.amount;
        const nextBalance =
          receipt.balance !== null
            ? receipt.balance
            : Math.max(0, curr.simBalance - boughtShillings);

        // Tix dedupe check
        const alreadyCounted = curr.buys.some((b) => b.tix === tix);
        const day = todayKey();
        const prevToday = curr.simCountsByDate[day]?.[curr.subId] ?? 0;
        const nextToday = alreadyCounted ? prevToday : prevToday + 1;

        if (!alreadyCounted) {
          const newBuy: BuyRecord = {
            id: `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tix,
            exchanger: ex,
            shillings: boughtShillings,
            balanceAfter: nextBalance,
            simSubId: curr.subId,
            simLabel: selectedSim?.label ?? `SIM ${curr.subId}`,
            at: Date.now(),
          };
          setState((prev) => ({
            ...prev,
            simBalance: nextBalance,
            simCountsByDate: {
              ...prev.simCountsByDate,
              [day]: {
                ...(prev.simCountsByDate[day] ?? {}),
                [prev.subId]: nextToday,
              },
            },
            buys: [newBuy, ...prev.buys].slice(0, 100),
          }));
          appendLog(
            'info',
            'buy',
            `Tix ${tix} · ${formatThousands(boughtShillings)} SLSH from ${prettyNumber(ex)} · ${formatThousands(nextBalance)} SLSH left`
          );
        }

        setLoop((prev) => ({
          ...prev,
          bought: true,
          phase: 'CLEARING',
          today: nextToday,
          balance: nextBalance,
        }));

        if (nextToday >= DAILY_LIMIT) {
          timerRef.current = window.setTimeout(() => stopLoop(STOP_REASONS.LIMIT_COUNT), 400);
          return;
        }
        if (nextBalance < curr.amount) {
          timerRef.current = window.setTimeout(() => stopLoop(STOP_REASONS.LOW_BALANCE), 400);
          return;
        }
        if (stoppingRef.current) {
          timerRef.current = window.setTimeout(() => stopLoop(STOP_REASONS.USER), 350);
          return;
        }
        scheduleNextDial(650);
        return;
      }

      if (kind === PopupKind.NO_DOLLARS) {
        appendLog('warn', 'ussd', `No dollars on ${prettyNumber(ex)} -> OK, next number`);
        exchangerIdxRef.current =
          (exchangerIdxRef.current + 1) % Math.max(1, curr.numbers.length);
        scheduleNextDial(600);
        return;
      }

      if (kind === PopupKind.DAILY_LIMIT) {
        appendLog('error', 'limit', LIMIT_ALERT_TEXT);
        stopLoop(STOP_REASONS.LIMIT_EDAHAB);
        return;
      }

      if (kind === PopupKind.NETWORK) {
        appendLog('warn', 'net', `MMI/network error on ${prettyNumber(ex)} -> retry same number`);
        scheduleNextDial(750);
        return;
      }

      if (kind === PopupKind.RUNNING) {
        setLoop((prev) => ({ ...prev, phase: 'READING' }));
        appendLog('info', 'ussd', 'USSD code running... waiting');
        return;
      }

      appendLog('warn', 'ussd', `Unknown USSD answer -> closing, next number`);
      exchangerIdxRef.current =
        (exchangerIdxRef.current + 1) % Math.max(1, curr.numbers.length);
      scheduleNextDial(650);
    },
    [appendLog, autoMode, scheduleNextDial, selectedSim, stopLoop]
  );

  const handleStart = () => {
    if (loop.running) return;
    if (missingPermissionsCount > 0) {
      setScreen('PERMISSIONS');
      return;
    }
    if (!state.pinSet) {
      setNoticeDialog({ title: "Can't start yet", body: 'Set your eDahab PIN first.' });
      return;
    }
    if (state.amount <= 0) {
      setNoticeDialog({ title: "Can't start yet", body: 'Enter the shillings per buy.' });
      return;
    }
    if (state.numbers.length === 0) {
      setNoticeDialog({ title: "Can't start yet", body: 'Add at least one exchanger number.' });
      return;
    }
    const todayCount = getCountToday(state, state.subId);
    if (todayCount >= DAILY_LIMIT) {
      setShowLimitDialog(true);
      return;
    }
    if (state.simBalance < state.amount) {
      setNoticeDialog({
        title: "Can't start yet",
        body: `Demo SIM balance (${formatThousands(state.simBalance)} SLSH) is below ${formatThousands(state.amount)} SLSH.`,
        allowTopUp: true,
      });
      return;
    }

    exchangerIdxRef.current = 0;
    runningRef.current = true;
    stoppingRef.current = false;

    setLoop({
      running: true,
      stopping: false,
      bought: false,
      phase: 'SETTLE',
      number: state.numbers[0],
      today: todayCount,
      tries: 0,
      balance: state.simBalance,
      lastStop: null,
    });
    appendLog('info', 'loop', `Started buying ${formatThousands(state.amount)} SLSH on ${selectedSim?.label ?? 'SIM'}`);
    scheduleNextDial(260);
  };

  const handleStop = () => {
    if (!loop.running) return;
    if (loop.phase === 'PIN_SENT') {
      stoppingRef.current = true;
      setLoop((prev) => ({ ...prev, stopping: true }));
    } else {
      stopLoop(STOP_REASONS.USER);
    }
  };

  const moveNumber = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= state.numbers.length) return;
    setState((prev) => {
      const next = [...prev.numbers];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, numbers: next };
    });
  };

  const formatBuyTime = (ts: number) => {
    const d = new Date(ts);
    const today = new Date();
    const isToday =
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate();

    if (isToday) {
      return d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    }
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  if (screen === 'SIGN_IN') {
    return (
      <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B0E11]">
        <SignInScreen
          initialEmail={state.session?.email ?? ''}
          onSignIn={(email) => {
            setState((prev) => ({
              ...prev,
              session: { email, signedInAt: Date.now() },
            }));
            appendLog('info', 'auth', `Signed in as ${email}`);
            setScreen(missingPermissionsCount > 0 ? 'PERMISSIONS' : 'HOME');
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#0F172A] dark:bg-[#0B0E11] dark:text-[#F1F5F9]">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md dark:border-[#273036] dark:bg-[#151A1E]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand mark & single-line title */}
          <button
            type="button"
            onClick={() => setScreen('HOME')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <MarkTile size={30} />
            <span className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
              Hamse
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="flex items-center gap-5 sm:gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setScreen('HOME')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen === 'HOME'
                  ? 'font-semibold text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Operate
            </button>
            <button
              type="button"
              onClick={() => setScreen('PERMISSIONS')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen === 'PERMISSIONS'
                  ? 'font-semibold text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {missingPermissionsCount > 0
                ? `Permissions (${missingPermissionsCount})`
                : 'Permissions'}
            </button>
            <button
              type="button"
              onClick={() => setScreen('LOG')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                screen === 'LOG'
                  ? 'font-semibold text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Activity log
            </button>
          </nav>

          {/* Zone 3: Theme / Sign out primary controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, darkMode: !prev.darkMode }))
              }
              aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#64748B] transition-colors hover:bg-[#EEF1F4] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1F262B] dark:hover:text-[#F1F5F9]"
            >
              {state.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              disabled={loop.running}
              onClick={() => setConfirmSignOut(true)}
              className="hidden sm:inline-flex min-h-[38px] items-center rounded-xl border border-[#E2E8F0] px-3.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F4F6F8] disabled:opacity-40 dark:border-[#273036] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B] whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {screen === 'PERMISSIONS' && (
        <PermissionsScreen
          permissions={state.permissions}
          onToggle={(key: keyof PermissionsState) => {
            setState((prev) => ({
              ...prev,
              permissions: {
                ...prev.permissions,
                [key]: !prev.permissions[key],
              },
            }));
          }}
          onBack={() => setScreen('HOME')}
        />
      )}

      {screen === 'LOG' && (
        <LogScreen
          logs={state.logs}
          onClear={() => setState((prev) => ({ ...prev, logs: [] }))}
          onBack={() => setScreen('HOME')}
        />
      )}

      {screen === 'HOME' && (
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10">
          {missingPermissionsCount > 0 && (
            <button
              type="button"
              onClick={() => setScreen('PERMISSIONS')}
              className="mb-4 flex min-h-[48px] w-full items-center justify-between rounded-[14px] bg-[#FEE2E2] px-4 py-3 text-left text-sm font-medium text-[#7F1D1D] dark:bg-[#7F1D1D] dark:text-[#FEE2E2]"
            >
              <span>
                {missingPermissionsCount === 1
                  ? '1 permission is disabled in simulation'
                  : `${missingPermissionsCount} permissions are disabled in simulation`}
              </span>
              <span className="font-semibold">Fix</span>
            </button>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left primary column: Status Instrument + Buy settings + Exchangers + Desktop Start/Stop */}
            <div className="space-y-5 lg:col-span-7">
              <StatusInstrument
                status={loop}
                simLabel={selectedSim?.label ?? 'this SIM'}
                amount={state.amount}
              />

              {/* Buy Settings */}
              <div>
                <h2 className="mb-1.5 px-1 text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Buy
                </h2>
                <div className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#273036] dark:bg-[#151A1E]">
                  <SettingRow
                    label="Amount per buy"
                    value={
                      state.amount > 0
                        ? `${formatThousands(state.amount)} SLSH`
                        : 'Not set'
                    }
                    locked={loop.running}
                    errorValue={state.amount <= 0}
                    tabular
                    onClick={() => setSheet('AMOUNT')}
                  />
                  <div className="ml-4 border-t border-[#E2E8F0] dark:border-[#273036]" />
                  <SettingRow
                    label="SIM"
                    value={selectedSim?.label ?? 'Choose'}
                    locked={loop.running}
                    errorValue={!selectedSim}
                    onClick={() => setSheet('SIM')}
                  />
                  <div className="ml-4 border-t border-[#E2E8F0] dark:border-[#273036]" />
                  <SettingRow
                    label="eDahab PIN"
                    value={state.pinSet ? 'Saved' : 'Not set'}
                    locked={loop.running}
                    errorValue={!state.pinSet}
                    onClick={() => setSheet('PIN')}
                  />
                </div>
              </div>

              {/* Exchangers */}
              <div>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {state.numbers.length === 0
                      ? 'Exchangers'
                      : `Exchangers · ${state.numbers.length}`}
                  </h2>
                  <button
                    type="button"
                    disabled={loop.running}
                    onClick={() => {
                      setEditingNumberIdx(null);
                      setSheet('NUMBER');
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-[#15803D] transition-colors hover:bg-[#DCFCE7]/70 disabled:opacity-40 dark:text-[#22C55E] dark:hover:bg-[#14532D]/50 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="overflow-visible rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#273036] dark:bg-[#151A1E]">
                  {state.numbers.length === 0 ? (
                    <p className="p-4 text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Add the numbers to buy from. They&apos;re tried in this order, round and round.
                    </p>
                  ) : (
                    state.numbers.map((num, idx) => {
                      const active = loop.running && loop.number === num;
                      const menuOpen = openMenuIdx === idx;
                      return (
                        <div
                          key={num}
                          className={`relative flex min-h-[56px] items-center gap-3 pl-4 pr-1.5 ${
                            idx > 0
                              ? 'border-t border-[#E2E8F0] dark:border-[#273036]'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            disabled={loop.running}
                            onClick={() => {
                              setEditingNumberIdx(idx);
                              setSheet('NUMBER');
                            }}
                            className="flex min-h-[56px] flex-1 items-center gap-3 text-left disabled:cursor-default"
                          >
                            <span
                              className={`w-7 font-mono text-xs font-semibold tabular-nums ${
                                active
                                  ? 'text-[#15803D] dark:text-[#22C55E]'
                                  : 'text-[#64748B] dark:text-[#94A3B8]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="font-mono text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums whitespace-nowrap">
                              {prettyNumber(num)}
                            </span>
                          </button>

                          {active && (
                            <span className="mr-1 text-xs font-semibold text-[#15803D] dark:text-[#22C55E] whitespace-nowrap">
                              Trying
                            </span>
                          )}

                          <div className="relative">
                            <button
                              type="button"
                              disabled={loop.running}
                              aria-label={`Options for ${prettyNumber(num)}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuIdx(menuOpen ? null : idx);
                              }}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#64748B] hover:bg-[#EEF1F4] disabled:opacity-30 dark:text-[#94A3B8] dark:hover:bg-[#1F262B]"
                            >
                              <MoreVertical className="h-5 w-5" />
                            </button>

                            {menuOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-11 z-40 w-44 overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white py-1 shadow-lg dark:border-[#273036] dark:bg-[#151A1E]"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuIdx(null);
                                    setEditingNumberIdx(idx);
                                    setSheet('NUMBER');
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-[#0F172A] hover:bg-[#F4F6F8] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B]"
                                >
                                  <Pencil className="h-4 w-4 text-[#64748B]" />
                                  Edit
                                </button>
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuIdx(null);
                                      moveNumber(idx, -1);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-[#0F172A] hover:bg-[#F4F6F8] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B]"
                                  >
                                    <ArrowUp className="h-4 w-4 text-[#64748B]" />
                                    Move up
                                  </button>
                                )}
                                {idx < state.numbers.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuIdx(null);
                                      moveNumber(idx, 1);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-[#0F172A] hover:bg-[#F4F6F8] dark:text-[#F1F5F9] dark:hover:bg-[#1F262B]"
                                  >
                                    <ArrowDown className="h-4 w-4 text-[#64748B]" />
                                    Move down
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuIdx(null);
                                    setConfirmDeleteIdx(idx);
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-[#DC2626] hover:bg-[#FEE2E2]/40 dark:text-[#F87171] dark:hover:bg-[#7F1D1D]/30"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Remove
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Desktop inline Start / Stop CTA */}
              <div className="hidden lg:block pt-1">
                <button
                  type="button"
                  disabled={loop.stopping}
                  onClick={loop.running ? handleStop : handleStart}
                  className={`flex min-h-[56px] w-full items-center justify-center rounded-[16px] px-6 text-base font-semibold transition-colors disabled:opacity-50 ${
                    loop.running
                      ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C] dark:bg-[#F87171] dark:text-[#450A0A] dark:hover:bg-[#EF4444]'
                      : 'bg-[#15803D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#052E16] dark:hover:bg-[#16A34A]'
                  }`}
                >
                  {loop.stopping
                    ? 'Stopping'
                    : loop.running
                      ? 'Stop'
                      : 'Start buying'}
                </button>
              </div>
            </div>

            {/* Right column: USSD Simulator + Recent buys */}
            <div className="space-y-5 lg:col-span-5">
              <UssdSimulatorPanel
                running={loop.running}
                autoMode={autoMode}
                onToggleAutoMode={setAutoMode}
                activePopup={activePopup}
                onInjectPopup={(text) => processUssdPopup(text)}
                exchangerPreview={loop.number ?? state.numbers[0] ?? '657450000'}
                amount={state.amount}
                balance={state.simBalance}
              />

              {/* Recent buys */}
              <div>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Recent buys
                  </h2>
                  {state.simBalance < state.amount && (
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({ ...prev, simBalance: 440000 }))
                      }
                      className="text-xs font-semibold text-[#15803D] hover:underline dark:text-[#22C55E]"
                    >
                      Refill demo balance
                    </button>
                  )}
                </div>

                <div className="overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#273036] dark:bg-[#151A1E]">
                  {state.buys.length === 0 ? (
                    <p className="p-4 text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Buys show up here with their Tix, newest first.
                    </p>
                  ) : (
                    state.buys.slice(0, 12).map((buy, idx) => (
                      <div
                        key={buy.id}
                        className={`flex items-center justify-between gap-3 px-4 py-3 ${
                          idx > 0
                            ? 'border-t border-[#E2E8F0] dark:border-[#273036]'
                            : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                            {prettyNumber(buy.exchanger)}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            <span className="font-mono">{buy.tix}</span>
                            <span className="mx-1.5">·</span>
                            <span>{formatBuyTime(buy.at)}</span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {formatThousands(buy.shillings)} SLSH
                          </div>
                          {buy.balanceAfter !== null && (
                            <div className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                              {formatThousands(buy.balanceAfter)} left
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Mobile sticky Start/Stop bar (kept compact within 15% cap) */}
      {screen === 'HOME' && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] bg-white/95 px-4 py-2.5 backdrop-blur-md dark:border-[#273036] dark:bg-[#151A1E]/95 lg:hidden">
          <button
            type="button"
            disabled={loop.stopping}
            onClick={loop.running ? handleStop : handleStart}
            className={`flex min-h-[50px] w-full items-center justify-center rounded-[14px] px-4 text-base font-semibold transition-colors disabled:opacity-50 ${
              loop.running
                ? 'bg-[#DC2626] text-white dark:bg-[#F87171] dark:text-[#450A0A]'
                : 'bg-[#15803D] text-white dark:bg-[#22C55E] dark:text-[#052E16]'
            }`}
          >
            {loop.stopping
              ? 'Stopping'
              : loop.running
                ? 'Stop'
                : 'Start buying'}
          </button>
        </div>
      )}

      {/* Edit Sheets */}
      <AmountSheet
        open={sheet === 'AMOUNT'}
        current={state.amount}
        onSave={(amount) => {
          setState((prev) => ({ ...prev, amount }));
          setSheet(null);
        }}
        onDismiss={() => setSheet(null)}
      />

      <SimSheet
        open={sheet === 'SIM'}
        sims={state.sims}
        selectedSubId={state.subId}
        simCounts={simCounts}
        onSelect={(subId) => {
          setState((prev) => ({ ...prev, subId }));
        }}
        onDismiss={() => setSheet(null)}
      />

      <PinSheet
        open={sheet === 'PIN'}
        changing={state.pinSet}
        onSave={(pinLength) => {
          setState((prev) => ({ ...prev, pinSet: true, pinLength }));
          appendLog('info', 'security', 'eDahab PIN saved');
          setSheet(null);
        }}
        onDismiss={() => setSheet(null)}
      />

      <NumberSheet
        open={sheet === 'NUMBER'}
        initial={
          editingNumberIdx !== null
            ? state.numbers[editingNumberIdx] ?? ''
            : ''
        }
        existingNumbers={state.numbers}
        editingIndex={editingNumberIdx}
        onSave={(normalized) => {
          setState((prev) => {
            const next = [...prev.numbers];
            if (editingNumberIdx === null) {
              next.push(normalized);
            } else {
              next[editingNumberIdx] = normalized;
            }
            return { ...prev, numbers: next };
          });
          setSheet(null);
        }}
        onDismiss={() => setSheet(null)}
      />

      {/* Dialogs */}
      <AppDialog
        open={confirmDeleteIdx !== null}
        title={
          confirmDeleteIdx !== null && state.numbers[confirmDeleteIdx]
            ? `Remove ${prettyNumber(state.numbers[confirmDeleteIdx])}?`
            : 'Remove exchanger?'
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (confirmDeleteIdx !== null) {
            setState((prev) => ({
              ...prev,
              numbers: prev.numbers.filter((_, i) => i !== confirmDeleteIdx),
            }));
          }
          setConfirmDeleteIdx(null);
        }}
        onDismiss={() => setConfirmDeleteIdx(null)}
      />

      <AppDialog
        open={confirmSignOut}
        title="Sign out of Hamse?"
        body="Your settings, exchanger list, and logs stay saved in this browser."
        confirmLabel="Sign out"
        destructive
        onConfirm={() => {
          setConfirmSignOut(false);
          if (loop.running) stopLoop(STOP_REASONS.USER);
          setState((prev) => ({ ...prev, session: null }));
          appendLog('info', 'auth', 'Signed out');
          setScreen('SIGN_IN');
        }}
        onDismiss={() => setConfirmSignOut(false)}
      />

      <AppDialog
        open={showLimitDialog}
        title="Daily limit reached"
        body={LIMIT_ALERT_TEXT}
        confirmLabel="OK"
        cancelLabel={null}
        onConfirm={() => setShowLimitDialog(false)}
        onDismiss={() => setShowLimitDialog(false)}
      />

      <AppDialog
        open={noticeDialog !== null}
        title={noticeDialog?.title ?? ''}
        body={noticeDialog?.body}
        confirmLabel={noticeDialog?.allowTopUp ? 'Refill demo balance' : 'OK'}
        cancelLabel={noticeDialog?.allowTopUp ? 'Close' : null}
        onConfirm={() => {
          if (noticeDialog?.allowTopUp) {
            setState((prev) => ({ ...prev, simBalance: 440000 }));
          }
          setNoticeDialog(null);
        }}
        onDismiss={() => setNoticeDialog(null)}
      />
    </div>
  );
}
