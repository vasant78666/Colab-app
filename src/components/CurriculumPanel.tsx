import React from 'react';
import { BookOpen, CheckCircle2, ChevronRight, FilePlus2, FolderOpen } from 'lucide-react';
import type { NotebookDocument } from '../types/notebook';

interface CurriculumPanelProps {
  notebooks: NotebookDocument[];
  activeNotebookId: string;
  onSelectNotebook: (id: string) => void;
  onCreateBlank: () => void;
  onOpenImportModal: () => void;
}

export const CurriculumPanel: React.FC<CurriculumPanelProps> = ({
  notebooks,
  activeNotebookId,
  onSelectNotebook,
  onCreateBlank,
  onOpenImportModal,
}) => {
  const curriculum = notebooks.filter((n) => n.category === 'curriculum');
  const custom = notebooks.filter((n) => n.category !== 'curriculum');
  const completedCount = curriculum.filter((n) => n.completed).length;

  return (
    <div className="space-y-5">
      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onCreateBlank}
          className="min-h-[44px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">New Notebook</span>
        </button>
        <button
          type="button"
          onClick={onOpenImportModal}
          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <FolderOpen className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Open .ipynb</span>
        </button>
      </div>

      {/* Data Analysis Track */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Python Data Analysis Track
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {completedCount}/{curriculum.length} done
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {curriculum.map((nb) => {
            const isSelected = nb.id === activeNotebookId;
            const codeCellCount = nb.cells.filter((c) => c.cell_type === 'code').length;
            return (
              <button
                key={nb.id}
                type="button"
                onClick={() => onSelectNotebook(nb.id)}
                className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors min-h-[56px] ${
                  isSelected
                    ? 'bg-teal-50/80 dark:bg-teal-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-semibold truncate ${
                        isSelected
                          ? 'text-teal-800 dark:text-teal-200'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {nb.title}
                    </span>
                    {nb.completed && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span>{nb.estimatedMinutes ?? 10} min</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{codeCellCount} code cells</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* User / Imported Colab Notebooks */}
      {custom.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              My Colab Notebooks
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {custom.length}
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {custom.map((nb) => {
              const isSelected = nb.id === activeNotebookId;
              return (
                <button
                  key={nb.id}
                  type="button"
                  onClick={() => onSelectNotebook(nb.id)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors min-h-[56px] ${
                    isSelected
                      ? 'bg-teal-50/80 dark:bg-teal-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {nb.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <span>{nb.category === 'imported' ? 'Imported .ipynb' : 'Scratchpad'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{nb.cells.length} cells</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
