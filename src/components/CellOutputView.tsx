import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Lightbulb,
  Loader2,
  Maximize2,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  diagnosePythonMistakeLocally,
  requestAiMistakeExplanation,
  type AiMistakeExplanation,
  type LocalMistakeDiagnosis,
} from '../services/pythonMistakeAnalyzer';
import { pythonRuntime } from '../services/pythonRuntime';
import type { CellOutput, TableOutputData } from '../types/notebook';

interface CellOutputViewProps {
  outputs: CellOutput[];
  cellCode?: string;
  onApplyFix?: (nextCode: string) => void;
  onInstallPackage?: (pkgName: string) => Promise<void>;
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

interface ErrorDiagnosisCardProps {
  out: Extract<CellOutput, { output_type: 'error' }>;
  cellCode: string;
  onApplyFix?: (nextCode: string) => void;
  onInstallPackage?: (pkgName: string) => Promise<void>;
}

const ErrorDiagnosisCard: React.FC<ErrorDiagnosisCardProps> = ({
  out,
  cellCode,
  onApplyFix,
  onInstallPackage,
}) => {
  const [showTrace, setShowTrace] = useState(false);
  const [diagnosis, setDiagnosis] = useState<LocalMistakeDiagnosis>(() =>
    diagnosePythonMistakeLocally({
      code: cellCode,
      ename: out.ename,
      evalue: out.evalue,
      traceback: out.traceback,
    })
  );
  const [installingPkg, setInstallingPkg] = useState(false);
  const [installedPkgDone, setInstalledPkgDone] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiMistakeExplanation | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [fixApplied, setFixApplied] = useState(false);

  // Enrich diagnosis with live namespace variables / DataFrame columns / workspace files
  useEffect(() => {
    let active = true;
    setAiResult(null);
    setAiError(null);
    setFixApplied(false);
    setInstalledPkgDone(false);

    pythonRuntime.getWorkspaceContextForDiagnosis().then((ctx) => {
      if (!active) return;
      setDiagnosis(
        diagnosePythonMistakeLocally({
          code: cellCode,
          ename: out.ename,
          evalue: out.evalue,
          traceback: out.traceback,
          context: ctx,
        })
      );
    });
    return () => {
      active = false;
    };
  }, [out.id, out.ename, out.evalue, out.traceback, cellCode]);

  const handleQuickFix = async () => {
    if (!diagnosis.quickFix) return;
    if (diagnosis.quickFix.kind === 'replace-code' && diagnosis.quickFix.nextCode && onApplyFix) {
      onApplyFix(diagnosis.quickFix.nextCode);
      setFixApplied(true);
      return;
    }
    if (
      diagnosis.quickFix.kind === 'install-package' &&
      diagnosis.quickFix.packageName &&
      onInstallPackage
    ) {
      setInstallingPkg(true);
      try {
        await onInstallPackage(diagnosis.quickFix.packageName);
        setInstalledPkgDone(true);
      } finally {
        setInstallingPkg(false);
      }
    }
  };

  const handleAskAiTutor = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await requestAiMistakeExplanation({
        code: cellCode,
        ename: out.ename,
        evalue: out.evalue,
        traceback: out.traceback,
      });
      setAiResult(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI explanation service.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/75 dark:bg-red-950/30 p-3.5 space-y-3 text-xs">
      {/* Raw Error Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 text-red-700 dark:text-red-300 font-mono min-w-0">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="break-words">
            <span className="font-semibold">{out.ename}:</span> {out.evalue}
          </div>
        </div>
        {out.traceback && (
          <button
            type="button"
            onClick={() => setShowTrace((v) => !v)}
            className="min-h-[34px] px-2.5 rounded-lg text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 flex items-center gap-1 shrink-0 font-medium"
          >
            <span>{showTrace ? 'Hide' : 'Traceback'}</span>
            {showTrace ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Built-in Instant Mistake Diagnosis */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-slate-900 dark:text-slate-100 font-semibold">
          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
          <span>{diagnosis.title}</span>
          {diagnosis.lineNumber && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              · Line {diagnosis.lineNumber}
            </span>
          )}
        </div>

        {diagnosis.offendingLine !== null && (
          <pre className="px-2.5 py-1.5 rounded-lg bg-red-50/70 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900/50 font-mono text-[12px] text-red-900 dark:text-red-200 overflow-x-auto">
            {diagnosis.lineNumber ? `${diagnosis.lineNumber} | ` : ''}
            {diagnosis.offendingLine}
          </pre>
        )}

        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          {diagnosis.plainExplanation}
        </p>
        <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
          <strong className="text-slate-800 dark:text-slate-200">Fix:</strong> {diagnosis.howToFix}
        </p>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {diagnosis.quickFix && (
            <button
              type="button"
              onClick={handleQuickFix}
              disabled={installingPkg || installedPkgDone || fixApplied}
              className="min-h-[38px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold flex items-center gap-1.5 disabled:opacity-70"
            >
              {installingPkg ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : diagnosis.quickFix.kind === 'install-package' ? (
                installedPkgDone ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />
              ) : fixApplied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Wrench className="w-3.5 h-3.5" />
              )}
              <span>
                {installedPkgDone
                  ? `Installed ${diagnosis.quickFix.packageName} — Run cell again`
                  : fixApplied
                  ? 'Fix Applied — Run cell'
                  : diagnosis.quickFix.label}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleAskAiTutor}
            disabled={aiLoading}
            className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>{aiLoading ? 'Analyzing...' : 'Explain & Fix with AI'}</span>
          </button>
        </div>
      </div>

      {/* Deep AI Tutor Explanation Card */}
      {aiError && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/30 p-2.5 text-amber-800 dark:text-amber-200">
          {aiError}
        </div>
      )}

      {aiResult && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 p-3 space-y-2">
          <div className="font-semibold text-teal-900 dark:text-teal-200">
            {aiResult.mistakeSummary}
          </div>
          {aiResult.whyItHappened && (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {aiResult.whyItHappened}
            </p>
          )}
          {aiResult.stepByStepFix && (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-900 dark:text-slate-100">How to fix:</strong>{' '}
              {aiResult.stepByStepFix}
            </p>
          )}
          <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[12px] overflow-x-auto">
            {aiResult.fixedCode}
          </pre>
          {onApplyFix && (
            <button
              type="button"
              onClick={() => {
                onApplyFix(aiResult.fixedCode);
                setFixApplied(true);
              }}
              className="min-h-[38px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{fixApplied ? 'Applied to Cell' : 'Apply Fix to Cell'}</span>
            </button>
          )}
        </div>
      )}

      {showTrace && out.traceback && (
        <pre className="pt-2 border-t border-red-200 dark:border-red-900/50 font-mono text-[11px] leading-relaxed text-red-800 dark:text-red-200 whitespace-pre-wrap break-words overflow-x-auto">
          {out.traceback}
        </pre>
      )}
    </div>
  );
};

export const CellOutputView: React.FC<CellOutputViewProps> = ({
  outputs,
  cellCode = '',
  onApplyFix,
  onInstallPackage,
}) => {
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

        return (
          <ErrorDiagnosisCard
            key={out.id}
            out={out}
            cellCode={cellCode}
            onApplyFix={onApplyFix}
            onInstallPackage={onInstallPackage}
          />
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
