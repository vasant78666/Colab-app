import React, { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Maximize2, X } from 'lucide-react';
import type { CellOutput, TableOutputData } from '../types/notebook';

interface CellOutputViewProps {
  outputs: CellOutput[];
}

export const DataFrameTable: React.FC<{ table: TableOutputData }> = ({ table }) => {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="overflow-x-auto df-output">
        <table>
          <thead>
            <tr>
              <th className="text-slate-400 dark:text-slate-500 font-normal w-10"></th>
              {table.columns.map((col, idx) => (
                <th key={idx} className="text-slate-800 dark:text-slate-100">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rIdx) => (
              <tr key={rIdx} className="text-slate-700 dark:text-slate-300">
                <td className="text-left text-slate-400 dark:text-slate-500 font-medium">
                  {table.index[rIdx] ?? rIdx}
                </td>
                {row.map((val, cIdx) => (
                  <td key={cIdx}>{val}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span>
          {table.shape[0]} rows × {table.shape[1]} columns
        </span>
        {table.truncated && <span>Showing first 25 rows</span>}
      </div>
    </div>
  );
};

export const CellOutputView: React.FC<CellOutputViewProps> = ({ outputs }) => {
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  if (!outputs.length) return null;

  return (
    <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-3 space-y-2.5">
      {outputs.map((out) => {
        if (out.output_type === 'stream') {
          return (
            <pre
              key={out.id}
              className={`font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words ${
                out.name === 'stderr'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {out.text}
            </pre>
          );
        }

        if (out.output_type === 'execute_result') {
          if (out.table) {
            return <DataFrameTable key={out.id} table={out.table} />;
          }
          return (
            <pre
              key={out.id}
              className="font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words text-teal-800 dark:text-teal-300"
            >
              {out.text}
            </pre>
          );
        }

        if (out.output_type === 'image') {
          return (
            <div key={out.id} className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white p-2">
              <img
                src={`data:image/png;base64,${out.base64}`}
                alt="Matplotlib output plot"
                className="w-full max-w-xl h-auto rounded-lg mx-auto"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={() => setZoomedImage(out.base64)}
                className="absolute top-3 right-3 min-h-[36px] min-w-[36px] rounded-lg bg-slate-900/75 text-white flex items-center justify-center hover:bg-slate-900"
                title="Expand chart"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          );
        }

        const isExpanded = expandedTraceId === out.id;
        return (
          <div
            key={out.id}
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 text-red-700 dark:text-red-300 font-mono">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{out.ename}:</span> {out.evalue}
                </div>
              </div>
              {out.traceback && (
                <button
                  type="button"
                  onClick={() => setExpandedTraceId(isExpanded ? null : out.id)}
                  className="min-h-[32px] px-2 rounded-lg text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 flex items-center gap-1 shrink-0 font-medium"
                >
                  <span>{isExpanded ? 'Hide' : 'Traceback'}</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
            {isExpanded && out.traceback && (
              <pre className="mt-2 pt-2 border-t border-red-200 dark:border-red-900/50 font-mono text-[11px] leading-relaxed text-red-800 dark:text-red-200 whitespace-pre-wrap break-words overflow-x-auto">
                {out.traceback}
              </pre>
            )}
          </div>
        );
      })}

      {/* Fullscreen Chart Zoom Overlay */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div className="relative max-w-4xl w-full bg-white rounded-2xl p-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-xl bg-slate-900 text-white flex items-center justify-center"
              aria-label="Close chart preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={`data:image/png;base64,${zoomedImage}`}
              alt="Expanded Matplotlib chart"
              className="w-full h-auto rounded-lg"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </div>
  );
};
