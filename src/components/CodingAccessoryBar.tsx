import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerDownLeft,
  Hash,
  IndentDecrease,
  IndentIncrease,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Redo2,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';

export interface SymbolInsertSpec {
  label: string;
  insert: string;
  cursorOffset?: number;
  title: string;
}

const QUICK_SYMBOLS: SymbolInsertSpec[] = [
  { label: '( )', insert: '()', cursorOffset: -1, title: 'Parentheses pair' },
  { label: '[ ]', insert: '[]', cursorOffset: -1, title: 'Square brackets pair' },
  { label: '{ }', insert: '{}', cursorOffset: -1, title: 'Curly braces pair' },
  { label: '" "', insert: '""', cursorOffset: -1, title: 'Double quotes' },
  { label: "' '", insert: "''", cursorOffset: -1, title: 'Single quotes' },
  { label: 'f""', insert: 'f""', cursorOffset: -1, title: 'Python f-string' },
  { label: '=', insert: ' = ', title: 'Assignment equals' },
  { label: ':', insert: ':', title: 'Colon' },
  { label: '_', insert: '_', title: 'Underscore' },
  { label: '.', insert: '.', title: 'Dot accessor' },
  { label: ',', insert: ', ', title: 'Comma' },
  { label: '==', insert: ' == ', title: 'Equality check' },
  { label: '!=', insert: ' != ', title: 'Not equal' },
  { label: '<', insert: ' < ', title: 'Less than' },
  { label: '>', insert: ' > ', title: 'Greater than' },
  { label: '+', insert: ' + ', title: 'Plus' },
  { label: '-', insert: ' - ', title: 'Minus' },
  { label: '*', insert: '*', title: 'Multiply / unpack' },
  { label: '/', insert: '/', title: 'Divide' },
  { label: '%', insert: '%', title: 'Modulo / magic' },
  { label: '#', insert: '# ', title: 'Comment' },
  { label: '(', insert: '(', title: 'Left parenthesis' },
  { label: ')', insert: ')', title: 'Right parenthesis' },
  { label: '[', insert: '[', title: 'Left bracket' },
  { label: ']', insert: ']', title: 'Right bracket' },
];

const DATA_SNIPPETS: SymbolInsertSpec[] = [
  { label: 'import pd', insert: 'import pandas as pd\n', title: 'Import pandas' },
  { label: 'import np', insert: 'import numpy as np\n', title: 'Import numpy' },
  { label: 'import plt', insert: 'import matplotlib.pyplot as plt\n', title: 'Import matplotlib' },
  { label: 'read_csv', insert: 'df = pd.read_csv("datasets/sales_data.csv")\n', title: 'Load CSV file' },
  { label: 'df.head()', insert: 'df.head()', title: 'Preview top rows' },
  { label: 'df.describe()', insert: 'df.describe()', title: 'Summary statistics' },
  { label: 'groupby', insert: 'df.groupby("")[""].sum()', cursorOffset: -12, title: 'Group and aggregate' },
  { label: 'print(f"")', insert: 'print(f"{}")', cursorOffset: -3, title: 'Formatted print' },
  { label: 'for loop', insert: 'for item in items:\n    ', title: 'For loop block' },
  { label: 'def fn', insert: 'def analyze(df):\n    return df', title: 'Define function' },
  { label: '!pip', insert: '!pip install ', title: 'Install package' },
];

interface CodingAccessoryBarProps {
  visible: boolean;
  bottomOffsetPx: number;
  isFullscreen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isRunning: boolean;
  onRunCell: () => void;
  onRunAndAddBelow: () => void;
  onInsertSymbol: (spec: SymbolInsertSpec) => void;
  onIndent: () => void;
  onDedent: () => void;
  onToggleComment: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onMoveCursor: (direction: 'left' | 'right' | 'up' | 'down') => void;
  onNewLine: () => void;
  onToggleFullscreen: () => void;
  onDismiss: () => void;
  onHeightChange?: (height: number) => void;
}

export const CodingAccessoryBar: React.FC<CodingAccessoryBarProps> = ({
  visible,
  bottomOffsetPx,
  isFullscreen,
  canUndo,
  canRedo,
  isRunning,
  onRunCell,
  onRunAndAddBelow,
  onInsertSymbol,
  onIndent,
  onDedent,
  onToggleComment,
  onUndo,
  onRedo,
  onMoveCursor,
  onNewLine,
  onToggleFullscreen,
  onDismiss,
  onHeightChange,
}) => {
  const [showSnippets, setShowSnippets] = useState(false);
  const barRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!visible) {
      onHeightChange?.(0);
      return;
    }
    const el = barRef.current;
    if (!el) return;
    const notify = () => onHeightChange?.(Math.round(el.getBoundingClientRect().height));
    notify();
    const ro = new ResizeObserver(notify);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible, showSnippets, onHeightChange]);

  if (!visible) return null;

  const keepKeyboard = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  return (
    <div
      ref={barRef}
      style={{ bottom: `${bottomOffsetPx}px` }}
      className="fixed left-0 right-0 z-[60] bg-slate-100/98 dark:bg-slate-900/98 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-6px_24px_rgba(15,23,42,0.12)]"
      role="toolbar"
      aria-label="Mobile coding shortcuts and symbol bar"
    >
      {showSnippets && (
        <div className="flex items-center gap-1.5 px-2 py-1 overflow-x-auto no-scrollbar border-b border-slate-200/80 dark:border-slate-800">
          {DATA_SNIPPETS.map((snip) => (
            <button
              key={snip.label}
              type="button"
              onPointerDown={keepKeyboard}
              onClick={() => onInsertSymbol(snip)}
              title={snip.title}
              className="min-h-[34px] px-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 font-mono text-xs font-medium whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            >
              {snip.label}
            </button>
          ))}
        </div>
      )}

      {/* Row 1: Compact Direct Keyboard Shortcuts */}
      <div className="flex items-center gap-1 px-1.5 py-1 overflow-x-auto no-scrollbar border-b border-slate-200/70 dark:border-slate-800/80">
        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onRunCell}
          disabled={isRunning}
          title="Run current cell (Shift+Enter)"
          className="min-h-[36px] px-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-60"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Run</span>
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onRunAndAddBelow}
          disabled={isRunning}
          title="Run cell and advance"
          className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-0.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
        >
          <Play className="w-3 h-3" />
          <Plus className="w-3 h-3" />
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onIndent}
          title="Indent 4 spaces (Tab)"
          className="min-h-[36px] min-w-[38px] px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap shrink-0 active:scale-95"
        >
          <IndentIncrease className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tab</span>
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onDedent}
          title="Outdent (Shift+Tab)"
          className="min-h-[36px] min-w-[38px] px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center whitespace-nowrap shrink-0 active:scale-95"
        >
          <IndentDecrease className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onToggleComment}
          title="Toggle comment (#)"
          className="min-h-[36px] min-w-[36px] px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-mono font-semibold flex items-center justify-center shrink-0 active:scale-95"
        >
          <Hash className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo edit (Ctrl+Z)"
          className="min-h-[36px] min-w-[36px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo edit (Ctrl+Y)"
          className="min-h-[36px] min-w-[36px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onPointerDown={keepKeyboard}
            onClick={() => onMoveCursor('left')}
            title="Move cursor left"
            className="min-h-[36px] min-w-[34px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={keepKeyboard}
            onClick={() => onMoveCursor('up')}
            title="Move cursor up"
            className="min-h-[36px] min-w-[34px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={keepKeyboard}
            onClick={() => onMoveCursor('down')}
            title="Move cursor down"
            className="min-h-[36px] min-w-[34px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={keepKeyboard}
            onClick={() => onMoveCursor('right')}
            title="Move cursor right"
            className="min-h-[36px] min-w-[34px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onNewLine}
          title="Insert smart indented newline"
          className="min-h-[36px] min-w-[36px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 active:scale-95"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={() => setShowSnippets((s) => !s)}
          title="Toggle Python data snippets"
          className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 ${
            showSnippets
              ? 'bg-amber-500 text-white border-amber-600'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Snippets</span>
        </button>

        <button
          type="button"
          onPointerDown={keepKeyboard}
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit focus editor' : 'Expand full editor'}
          className="min-h-[36px] min-w-[36px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 active:scale-95"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {!isFullscreen && (
          <button
            type="button"
            onPointerDown={keepKeyboard}
            onClick={onDismiss}
            title="Hide shortcut bar"
            className="min-h-[36px] min-w-[34px] rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Row 2: One-Tap Common Coding Symbols */}
      <div className="flex items-center gap-1 px-1.5 py-1 overflow-x-auto no-scrollbar">
        {QUICK_SYMBOLS.map((sym) => (
          <button
            key={sym.label}
            type="button"
            onPointerDown={keepKeyboard}
            onClick={() => onInsertSymbol(sym)}
            title={sym.title}
            className="min-h-[38px] min-w-[40px] px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-sm font-medium flex items-center justify-center whitespace-nowrap shrink-0 active:bg-teal-50 dark:active:bg-teal-950 active:scale-95 transition-transform"
          >
            {sym.label}
          </button>
        ))}
      </div>
    </div>
  );
};
