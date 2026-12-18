import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  Loader2,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import { pythonRuntime } from '../services/pythonRuntime';
import type { TerminalEntry } from '../types/notebook';
import { DataFrameTable } from './CellOutputView';

const SHELL_QUICK_CMDS = [
  'ls',
  'ls datasets',
  'head datasets/sales_data.csv',
  'python hello_data.py',
  'pip list',
  'help',
];

const PYTHON_QUICK_CMDS = [
  'import pandas as pd',
  'df.head()',
  'df.describe()',
  'print(dir())',
  '2 + 2',
];

const TERMINAL_SYMBOLS = ['"', "'", '(', ')', '_', '/', '.', '=', '[', ']'];

interface IntegratedTerminalProps {
  entries: TerminalEntry[];
  onAppendEntry: (entry: TerminalEntry) => void;
  onClearEntries: () => void;
  compact?: boolean;
  viewportHeight?: number;
  isKeyboardOpen?: boolean;
}

export const IntegratedTerminal: React.FC<IntegratedTerminalProps> = ({
  entries,
  onAppendEntry,
  onClearEntries,
  compact = false,
  viewportHeight,
  isKeyboardOpen = false,
}) => {
  const [mode, setMode] = useState<'shell' | 'python'>('shell');
  const [input, setInput] = useState('');
  const [cwd, setCwd] = useState('/home/pyodide');
  const [isBusy, setIsBusy] = useState(false);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const cmdHistory = entries.map((e) => e.command);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  const executeCommand = async (rawCommand?: string) => {
    const cmd = (rawCommand ?? input).trim();
    if (!cmd || isBusy) return;

    setInput('');
    setHistoryIndex(-1);
    setIsBusy(true);

    try {
      if (mode === 'shell') {
        const res = await pythonRuntime.runShellCommand(cmd);
        setCwd(res.cwd);
        if (res.clearRequested) {
          onClearEntries();
          return;
        }
        onAppendEntry({
          id: crypto.randomUUID(),
          mode: 'shell',
          command: cmd,
          stdout: res.stdout,
          stderr: res.stderr,
          table: res.table,
          imageBase64: res.imageBase64,
          cwd: res.cwd,
          timestamp: Date.now(),
        });
      } else {
        const res = await pythonRuntime.runPythonRepl(cmd);
        setCwd(res.cwd);
        onAppendEntry({
          id: crypto.randomUUID(),
          mode: 'python',
          command: cmd,
          stdout: res.stdout,
          stderr: res.stderr,
          table: res.table,
          imageBase64: res.imageBase64,
          cwd: res.cwd,
          timestamp: Date.now(),
        });
      }
    } finally {
      setIsBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const stepHistory = (dir: 'prev' | 'next') => {
    if (!cmdHistory.length) return;
    if (dir === 'prev') {
      const nextIdx = historyIndex === -1 ? cmdHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInput(cmdHistory[nextIdx]);
    } else {
      if (historyIndex === -1) return;
      const nextIdx = historyIndex + 1;
      if (nextIdx >= cmdHistory.length) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        setHistoryIndex(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    }
  };

  const insertToken = (token: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + token);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const next = input.slice(0, start) + token + input.slice(end);
    setInput(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const quickList = mode === 'shell' ? SHELL_QUICK_CMDS : PYTHON_QUICK_CMDS;

  const mobileKeyboardStyle =
    !compact && isKeyboardOpen && viewportHeight
      ? { height: `${Math.max(210, viewportHeight - 128)}px` }
      : undefined;

  return (
    <div
      style={mobileKeyboardStyle}
      className={`flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden ${
        compact
          ? 'h-[420px]'
          : isKeyboardOpen
          ? ''
          : 'h-[calc(100vh-14.5rem)] lg:h-[calc(100vh-9rem)] min-h-[340px]'
      }`}
    >
      {/* Terminal Top Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <TerminalIcon className="w-4 h-4 text-teal-400 shrink-0" />
          <span className="font-mono text-xs text-slate-300 truncate">{cwd}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('shell')}
              className={`min-h-[32px] px-2.5 rounded-md text-xs font-mono font-medium transition-colors ${
                mode === 'shell' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              $ Shell
            </button>
            <button
              type="button"
              onClick={() => setMode('python')}
              className={`min-h-[32px] px-2.5 rounded-md text-xs font-mono font-medium transition-colors ${
                mode === 'python' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              &gt;&gt;&gt; Python
            </button>
          </div>

          <button
            type="button"
            onClick={onClearEntries}
            title="Clear terminal"
            className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Terminal Output Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 font-mono text-[12.5px] leading-relaxed">
        {entries.length === 0 ? (
          <div className="text-slate-400 space-y-1.5">
            <p className="text-slate-200 font-medium">PyPocket Integrated Terminal</p>
            <p>
              Run shell commands (<span className="text-teal-400">ls</span>,{' '}
              <span className="text-teal-400">head datasets/sales_data.csv</span>,{' '}
              <span className="text-teal-400">pip install seaborn</span>) or switch to{' '}
              <span className="text-amber-400">&gt;&gt;&gt; Python</span> to inspect live notebook variables.
            </p>
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="space-y-1.5">
              <div className="flex items-start gap-2">
                <span className={entry.mode === 'shell' ? 'text-teal-400 shrink-0' : 'text-amber-400 shrink-0'}>
                  {entry.mode === 'shell' ? '$' : '>>>'}
                </span>
                <span className="text-slate-100 break-all">{entry.command}</span>
              </div>
              {entry.stdout && (
                <pre className="pl-5 text-slate-300 whitespace-pre-wrap break-words">{entry.stdout}</pre>
              )}
              {entry.stderr && (
                <pre className="pl-5 text-red-400 whitespace-pre-wrap break-words">{entry.stderr}</pre>
              )}
              {entry.table && (
                <div className="pl-5">
                  <DataFrameTable table={entry.table} />
                </div>
              )}
              {entry.imageBase64 && (
                <div className="pl-5">
                  <img
                    src={`data:image/png;base64,${entry.imageBase64}`}
                    alt="Terminal plot"
                    className="max-w-sm rounded-lg bg-white p-1"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Quick Tap Commands & Symbols for Phone */}
      <div className="border-t border-slate-800 bg-slate-900/90 px-2.5 py-1.5 space-y-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickList.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => executeCommand(cmd)}
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs whitespace-nowrap shrink-0 active:scale-95"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TERMINAL_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => insertToken(sym)}
              className="min-h-[34px] min-w-[36px] px-2 rounded-md bg-slate-800/80 border border-slate-700 text-slate-100 font-mono text-xs flex items-center justify-center shrink-0 active:scale-95"
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeCommand();
        }}
        className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-900 border-t border-slate-800"
      >
        <span className={`font-mono text-sm font-bold pl-1 ${mode === 'shell' ? 'text-teal-400' : 'text-amber-400'}`}>
          {mode === 'shell' ? '$' : '>>>'}
        </span>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              stepHistory('prev');
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              stepHistory('next');
            }
          }}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          placeholder={mode === 'shell' ? 'Type command (e.g. ls, pip install...)' : 'Evaluate Python expression...'}
          className="flex-1 min-w-0 min-h-[40px] bg-transparent text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none"
        />

        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => stepHistory('prev')}
          title="Previous command"
          className="min-h-[40px] min-w-[38px] rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0"
        >
          <ArrowUp className="w-4 h-4" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => stepHistory('next')}
          title="Next command"
          className="min-h-[40px] min-w-[38px] rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0"
        >
          <ArrowDown className="w-4 h-4" />
        </button>

        <button
          type="submit"
          disabled={isBusy || !input.trim()}
          title="Run command"
          className="min-h-[40px] px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs flex items-center gap-1 shrink-0 disabled:opacity-40"
        >
          {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CornerDownLeft className="w-4 h-4" />}
        </button>
      </form>
    </div>
  );
};
