import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Copy,
  FileText,
  Loader2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { NotebookCell } from '../types/notebook';
import { CellOutputView } from './CellOutputView';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NotebookCellCardProps {
  cell: NotebookCell;
  index: number;
  totalCells: number;
  isActive: boolean;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
  onActivate: () => void;
  onChangeSource: (nextSource: string) => void;
  onRun: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleType: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAddBelow: (type: 'code' | 'markdown') => void;
}

export const NotebookCellCard: React.FC<NotebookCellCardProps> = ({
  cell,
  index,
  totalCells,
  isActive,
  textareaRef,
  onActivate,
  onChangeSource,
  onRun,
  onMoveUp,
  onMoveDown,
  onToggleType,
  onDuplicate,
  onDelete,
  onAddBelow,
}) => {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const [isEditingMarkdown, setIsEditingMarkdown] = useState(false);

  const assignRef = (el: HTMLTextAreaElement | null) => {
    localRef.current = el;
    if (textareaRef) textareaRef(el);
  };

  // Auto-grow textarea height to prevent nested scroll traps on phone
  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 56)}px`;
  }, [cell.source, isEditingMarkdown, cell.cell_type]);

  const lineCount = Math.max(cell.source.split('\n').length, 1);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.shiftKey || e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = cell.source.slice(0, start) + '    ' + cell.source.slice(end);
      onChangeSource(updated);
      requestAnimationFrame(() => {
        target.setSelectionRange(start + 4, start + 4);
      });
    }
  };

  return (
    <div className="group">
      <div
        onClick={onActivate}
        className={`rounded-2xl border transition-colors overflow-hidden bg-white dark:bg-slate-900 ${
          isActive
            ? 'border-teal-600/80 dark:border-teal-500/80 shadow-sm'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        {/* Cell Header Bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50/70 dark:bg-slate-950/50 border-b border-slate-200/70 dark:border-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            {cell.cell_type === 'code' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onActivate();
                  onRun();
                }}
                disabled={cell.isRunning}
                aria-label={`Run code cell ${index + 1}`}
                className="min-h-[40px] px-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform disabled:opacity-60"
              >
                {cell.isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span className="font-mono tabular-nums">
                  {cell.isRunning ? 'Run...' : `[${cell.execution_count ?? ' '}]`}
                </span>
              </button>
            ) : (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1.5">
                Text
              </span>
            )}

            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              Cell {index + 1}
              {cell.lastRunMs !== undefined && cell.cell_type === 'code'
                ? ` · ${cell.lastRunMs} ms`
                : ''}
            </span>
          </div>

          {/* Cell Action Buttons */}
          <div className="flex items-center gap-0.5 shrink-0">
            {cell.cell_type === 'markdown' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditingMarkdown((v) => !v);
                }}
                className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                {isEditingMarkdown ? 'Done' : 'Edit'}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveUp();
              }}
              disabled={index === 0}
              title="Move cell up"
              className="min-h-[40px] min-w-[38px] rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center disabled:opacity-30"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveDown();
              }}
              disabled={index === totalCells - 1}
              title="Move cell down"
              className="min-h-[40px] min-w-[38px] rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center disabled:opacity-30"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleType();
              }}
              title={cell.cell_type === 'code' ? 'Convert to Markdown' : 'Convert to Code'}
              className="min-h-[40px] min-w-[38px] rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center"
            >
              {cell.cell_type === 'code' ? (
                <FileText className="w-4 h-4" />
              ) : (
                <Code2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
              title="Duplicate cell"
              className="hidden sm:flex min-h-[40px] min-w-[38px] rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 items-center justify-center"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              disabled={totalCells <= 1}
              title="Delete cell"
              className="min-h-[40px] min-w-[38px] rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center disabled:opacity-30"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cell Body */}
        {cell.cell_type === 'markdown' && !isEditingMarkdown ? (
          <div
            onDoubleClick={() => setIsEditingMarkdown(true)}
            className="px-4 py-3.5 cursor-text"
          >
            {cell.source.trim() ? (
              <MarkdownRenderer source={cell.source} />
            ) : (
              <p className="text-sm text-slate-400 italic">Empty note. Tap Edit to write Markdown.</p>
            )}
          </div>
        ) : (
          <div className="flex items-stretch bg-white dark:bg-slate-900">
            {/* Line Numbers Gutter */}
            <div
              aria-hidden="true"
              className="select-none py-3 pl-2.5 pr-2 text-right font-mono text-[12px] leading-[1.6] text-slate-400 dark:text-slate-600 bg-slate-50/50 dark:bg-slate-950/40 border-r border-slate-100 dark:border-slate-800/80 min-w-[34px]"
            >
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>

            <textarea
              ref={assignRef}
              value={cell.source}
              onFocus={onActivate}
              onChange={(e) => onChangeSource(e.target.value)}
              onKeyDown={handleKeyDown}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              rows={Math.max(lineCount, 2)}
              placeholder={
                cell.cell_type === 'code'
                  ? '# Write Python code or !pip install ...'
                  : '# Write Markdown notes...'
              }
              className="code-editor flex-1 w-full py-3 px-3 bg-transparent text-[13.5px] leading-[1.6] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none overflow-hidden"
            />
          </div>
        )}

        {/* Code Cell Outputs */}
        {cell.cell_type === 'code' && <CellOutputView outputs={cell.outputs} />}
      </div>

      {/* Inline Insert Cell Controls */}
      <div className="flex items-center justify-center gap-2 py-1.5 opacity-85 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onAddBelow('code')}
          className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Code</span>
        </button>
        <span className="text-slate-300 dark:text-slate-700">·</span>
        <button
          type="button"
          onClick={() => onAddBelow('markdown')}
          className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Text</span>
        </button>
      </div>
    </div>
  );
};
