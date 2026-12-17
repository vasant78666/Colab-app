import React, { useEffect, useRef, useState } from 'react';
import {
  FileCode2,
  FileSpreadsheet,
  Folder,
  FolderUp,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { pythonRuntime } from '../services/pythonRuntime';
import type { VirtualFileEntry } from '../types/notebook';

interface WorkspaceFilesPanelProps {
  onImportNotebookFile: (file: File) => void;
  onInsertReadCsvCode: (relativePath: string) => void;
}

export const WorkspaceFilesPanel: React.FC<WorkspaceFilesPanelProps> = ({
  onImportNotebookFile,
  onInsertReadCsvCode,
}) => {
  const [currentDir, setCurrentDir] = useState('/home/pyodide');
  const [files, setFiles] = useState<VirtualFileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string>('');
  const [newFileName, setNewFileName] = useState('');
  const [showNewFile, setShowNewFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = async (dir = currentDir) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await pythonRuntime.listFiles(dir);
      setFiles(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read workspace directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh(currentDir);
  }, [currentDir]);

  const handleOpenEntry = async (entry: VirtualFileEntry) => {
    if (entry.isDir) {
      setPreviewPath(null);
      setCurrentDir(entry.path);
      return;
    }
    try {
      const content = await pythonRuntime.readFile(entry.path);
      setPreviewPath(entry.path);
      setPreviewText(content);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open file.');
    }
  };

  const handleUploadAnyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.ipynb')) {
      onImportNotebookFile(file);
      return;
    }

    const text = await file.text();
    const targetPath = `${currentDir}/${file.name}`;
    await pythonRuntime.writeFile(targetPath, text);
    await refresh(currentDir);
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    await pythonRuntime.writeFile(`${currentDir}/${trimmed}`, trimmed.endsWith('.py') ? '# New Python script\nprint("Hello!")\n' : '');
    setNewFileName('');
    setShowNewFile(false);
    await refresh(currentDir);
  };

  const handleDelete = async (entry: VirtualFileEntry) => {
    if (entry.isDir) return;
    await pythonRuntime.deleteFile(entry.path);
    if (previewPath === entry.path) setPreviewPath(null);
    await refresh(currentDir);
  };

  const relativePathForCode = (fullPath: string) =>
    fullPath.replace(/^\/home\/pyodide\//, '');

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Workspace Files
            </h2>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">{currentDir}</p>
          </div>

          <div className="flex items-center gap-1.5">
            {currentDir !== '/home/pyodide' && (
              <button
                type="button"
                onClick={() => setCurrentDir('/home/pyodide')}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
              >
                <FolderUp className="w-4 h-4" />
                <span>Root</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowNewFile((s) => !s)}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={() => refresh(currentDir)}
              title="Refresh files"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.json,.py,.ipynb"
              onChange={handleUploadAnyFile}
              className="hidden"
            />
          </div>
        </div>

        {/* Optional New File Inline Form */}
        {showNewFile && (
          <form onSubmit={handleCreateFile} className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="e.g. my_data.csv or script.py"
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono focus:outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
            >
              Create
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="px-4 py-2.5 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border-b border-red-200 dark:border-red-900">
            {errorMsg}
          </div>
        )}

        {/* File Rows */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {files.map((entry) => {
            const isCsv = entry.name.endsWith('.csv');
            return (
              <div
                key={entry.path}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleOpenEntry(entry)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                >
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-teal-700 dark:text-teal-400">
                    {entry.isDir ? (
                      <Folder className="w-4 h-4" />
                    ) : isCsv ? (
                      <FileSpreadsheet className="w-4 h-4" />
                    ) : (
                      <FileCode2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {entry.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {entry.isDir ? 'Folder' : `${entry.size} bytes`}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isCsv && (
                    <button
                      type="button"
                      onClick={() => onInsertReadCsvCode(relativePathForCode(entry.path))}
                      className="min-h-[38px] px-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs font-medium whitespace-nowrap"
                    >
                      Load in Cell
                    </button>
                  )}
                  {!entry.isDir && (
                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      title="Delete file"
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {!loading && files.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              This folder is empty. Upload a CSV dataset or `.ipynb` Colab notebook to begin.
            </div>
          )}
        </div>
      </div>

      {/* File Preview Card */}
      {previewPath && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
            <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
              {previewPath}
            </span>
            <button
              type="button"
              onClick={() => setPreviewPath(null)}
              className="min-h-[34px] px-2.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Close
            </button>
          </div>
          <pre className="p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto max-h-72">
            {previewText}
          </pre>
        </div>
      )}
    </div>
  );
};
