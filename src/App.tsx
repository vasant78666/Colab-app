import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FolderOpen,
  Keyboard,
  Maximize2,
  Moon,
  NotebookText,
  Package,
  Play,
  RotateCcw,
  Sun,
  Terminal as TerminalIcon,
  Upload,
  User,
} from 'lucide-react';
import { CodingAccessoryBar, type SymbolInsertSpec } from './components/CodingAccessoryBar';
import { CurriculumPanel } from './components/CurriculumPanel';
import { ImportColabModal } from './components/ImportColabModal';
import { IntegratedTerminal } from './components/IntegratedTerminal';
import { NotebookCellCard } from './components/NotebookCellCard';
import { PackageManagerModal } from './components/PackageManagerModal';
import { WebLoginModal } from './components/WebLoginModal';
import { WorkspaceFilesPanel } from './components/WorkspaceFilesPanel';
import { CURRICULUM_NOTEBOOKS, createBlankNotebook } from './data/curriculum';
import { useVisualViewport } from './hooks/useVisualViewport';
import { pythonRuntime } from './services/pythonRuntime';
import type {
  ActiveTab,
  NotebookCell,
  NotebookDocument,
  RuntimeStatus,
  TerminalEntry,
  UserProfile,
} from './types/notebook';
import { parseIpynb, serializeIpynb } from './utils/ipynb';

const USER_STORAGE_KEY = 'pypocket_active_user_v1';
const THEME_STORAGE_KEY = 'pypocket_theme_v1';

function workspaceStorageKey(userId: string | null): string {
  return `pypocket_workspace_v1_${userId || 'guest'}`;
}

function loadSavedWorkspace(userId: string | null): {
  notebooks: NotebookDocument[];
  activeNotebookId: string;
} {
  try {
    const raw = localStorage.getItem(workspaceStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as {
        notebooks?: NotebookDocument[];
        activeNotebookId?: string;
      };
      if (Array.isArray(parsed.notebooks) && parsed.notebooks.length > 0) {
        return {
          notebooks: parsed.notebooks,
          activeNotebookId: parsed.activeNotebookId || parsed.notebooks[0].id,
        };
      }
    }
  } catch {
    // Fall back to default curriculum
  }
  return {
    notebooks: CURRICULUM_NOTEBOOKS,
    activeNotebookId: CURRICULUM_NOTEBOOKS[0].id,
  };
}

interface CellHistory {
  past: string[];
  future: string[];
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const initialWorkspace = useMemo(() => loadSavedWorkspace(user?.id ?? null), []);
  const [notebooks, setNotebooks] = useState<NotebookDocument[]>(initialWorkspace.notebooks);
  const [activeNotebookId, setActiveNotebookId] = useState<string>(initialWorkspace.activeNotebookId);
  const [activeTab, setActiveTab] = useState<ActiveTab>('notebook');
  const [activeCellId, setActiveCellId] = useState<string>(
    initialWorkspace.notebooks[0]?.cells[1]?.id || initialWorkspace.notebooks[0]?.cells[0]?.id || ''
  );

  const [showShortcutBar, setShowShortcutBar] = useState<boolean>(false);
  const [showDesktopTerminal, setShowDesktopTerminal] = useState<boolean>(true);
  const [fullscreenCellId, setFullscreenCellId] = useState<string | null>(null);
  const [autoFocusMobile, setAutoFocusMobile] = useState<boolean>(true);
  const [isEditorFocused, setIsEditorFocused] = useState<boolean>(false);
  const [accessoryBarHeight, setAccessoryBarHeight] = useState<number>(92);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus>('idle');
  const [runtimeDetail, setRuntimeDetail] = useState<string>('');
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);
  const [executionCounter, setExecutionCounter] = useState<number>(1);
  const [isRunningAll, setIsRunningAll] = useState<boolean>(false);

  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [packagesModalOpen, setPackagesModalOpen] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [cellHistories, setCellHistories] = useState<Record<string, CellHistory>>({});
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const vv = useVisualViewport();

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Subscribe to Pyodide runtime status and pre-warm Python engine quietly
  useEffect(() => {
    const unsub = pythonRuntime.subscribe((status, detail) => {
      setRuntimeStatus(status);
      setRuntimeDetail(detail || '');
    });
    pythonRuntime.ensureReady().catch(() => {
      // Status listener handles error reporting cleanly
    });
    return unsub;
  }, []);

  // Persist workspace to localStorage whenever notebooks change (debounced)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          workspaceStorageKey(user?.id ?? null),
          JSON.stringify({ notebooks, activeNotebookId })
        );
      } catch {
        // Ignore storage quota warnings
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [notebooks, activeNotebookId, user?.id]);

  // Auto-dismiss transient toast notice
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const activeNotebook = useMemo(
    () => notebooks.find((n) => n.id === activeNotebookId) || notebooks[0],
    [notebooks, activeNotebookId]
  );

  const activeCell = useMemo(
    () => activeNotebook?.cells.find((c) => c.id === activeCellId) || activeNotebook?.cells[0],
    [activeNotebook, activeCellId]
  );

  const updateNotebook = useCallback(
    (notebookId: string, updater: (nb: NotebookDocument) => NotebookDocument) => {
      setNotebooks((prev) =>
        prev.map((nb) => (nb.id === notebookId ? updater(nb) : nb))
      );
    },
    []
  );

  const updateCellSource = useCallback(
    (cellId: string, nextSource: string, recordHistory = true) => {
      if (!activeNotebook) return;
      const currentCell = activeNotebook.cells.find((c) => c.id === cellId);
      if (recordHistory && currentCell && currentCell.source !== nextSource) {
        setCellHistories((prev) => {
          const hist = prev[cellId] ?? { past: [], future: [] };
          const updatedPast = [...hist.past, currentCell.source].slice(-40);
          return {
            ...prev,
            [cellId]: { past: updatedPast, future: [] },
          };
        });
      }
      updateNotebook(activeNotebook.id, (nb) => ({
        ...nb,
        updatedAt: Date.now(),
        cells: nb.cells.map((c) => (c.id === cellId ? { ...c, source: nextSource } : c)),
      }));
    },
    [activeNotebook, updateNotebook]
  );

  const handleRunCell = useCallback(
    async (cellId: string) => {
      if (!activeNotebook) return;
      const targetCell = activeNotebook.cells.find((c) => c.id === cellId);
      if (!targetCell || targetCell.cell_type !== 'code') return;

      updateNotebook(activeNotebook.id, (nb) => ({
        ...nb,
        cells: nb.cells.map((c) => (c.id === cellId ? { ...c, isRunning: true } : c)),
      }));

      const { outputs, durationMs } = await pythonRuntime.runCell(targetCell.source);
      const nextCount = executionCounter;
      setExecutionCounter((n) => n + 1);

      updateNotebook(activeNotebook.id, (nb) => ({
        ...nb,
        updatedAt: Date.now(),
        cells: nb.cells.map((c) =>
          c.id === cellId
            ? {
                ...c,
                isRunning: false,
                execution_count: nextCount,
                lastRunMs: durationMs,
                outputs,
              }
            : c
        ),
      }));
    },
    [activeNotebook, executionCounter, updateNotebook]
  );

  const handleRunAll = async () => {
    if (!activeNotebook || isRunningAll) return;
    setIsRunningAll(true);
    try {
      for (const cell of activeNotebook.cells) {
        if (cell.cell_type === 'code') {
          await handleRunCell(cell.id);
        }
      }
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleAddCellBelow = (afterCellId: string, type: 'code' | 'markdown') => {
    if (!activeNotebook) return;
    const newCell: NotebookCell = {
      id: crypto.randomUUID(),
      cell_type: type,
      source: '',
      execution_count: null,
      outputs: [],
    };
    updateNotebook(activeNotebook.id, (nb) => {
      const idx = nb.cells.findIndex((c) => c.id === afterCellId);
      const nextCells = [...nb.cells];
      nextCells.splice(idx + 1, 0, newCell);
      return { ...nb, updatedAt: Date.now(), cells: nextCells };
    });
    setActiveCellId(newCell.id);
    if (type === 'code') setShowShortcutBar(true);
    requestAnimationFrame(() => {
      textareaRefs.current[newCell.id]?.focus();
    });
  };

  const handleRunAndAddBelow = async () => {
    if (!activeNotebook || !activeCell) return;
    const currentId = activeCell.id;
    const idx = activeNotebook.cells.findIndex((c) => c.id === currentId);
    await handleRunCell(currentId);
    const nextCell = activeNotebook.cells[idx + 1];
    if (nextCell && nextCell.cell_type === 'code') {
      setActiveCellId(nextCell.id);
      requestAnimationFrame(() => textareaRefs.current[nextCell.id]?.focus());
    } else {
      handleAddCellBelow(currentId, 'code');
    }
  };

  const handleMoveCell = (cellId: string, dir: 'up' | 'down') => {
    if (!activeNotebook) return;
    updateNotebook(activeNotebook.id, (nb) => {
      const idx = nb.cells.findIndex((c) => c.id === cellId);
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= nb.cells.length) return nb;
      const nextCells = [...nb.cells];
      [nextCells[idx], nextCells[swapIdx]] = [nextCells[swapIdx], nextCells[idx]];
      return { ...nb, updatedAt: Date.now(), cells: nextCells };
    });
  };

  const handleToggleCellType = (cellId: string) => {
    if (!activeNotebook) return;
    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: nb.cells.map((c) =>
        c.id === cellId
          ? {
              ...c,
              cell_type: c.cell_type === 'code' ? 'markdown' : 'code',
              outputs: [],
            }
          : c
      ),
    }));
  };

  const handleDuplicateCell = (cellId: string) => {
    if (!activeNotebook) return;
    const newId = crypto.randomUUID();
    updateNotebook(activeNotebook.id, (nb) => {
      const idx = nb.cells.findIndex((c) => c.id === cellId);
      if (idx < 0) return nb;
      const orig = nb.cells[idx];
      const copy: NotebookCell = {
        ...orig,
        id: newId,
        execution_count: null,
        outputs: [],
        isRunning: false,
      };
      const nextCells = [...nb.cells];
      nextCells.splice(idx + 1, 0, copy);
      return { ...nb, updatedAt: Date.now(), cells: nextCells };
    });
    setActiveCellId(newId);
  };

  const handleDeleteCell = (cellId: string) => {
    if (!activeNotebook || activeNotebook.cells.length <= 1) return;
    const idx = activeNotebook.cells.findIndex((c) => c.id === cellId);
    const remaining = activeNotebook.cells.filter((c) => c.id !== cellId);
    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: remaining,
    }));
    const fallback = remaining[Math.max(0, idx - 1)] || remaining[0];
    if (fallback) setActiveCellId(fallback.id);
  };

  // --- Mobile Coding Accessory Bar Handlers ---
  const getActiveTextarea = (): HTMLTextAreaElement | null => {
    if (!activeCell) return null;
    return textareaRefs.current[activeCell.id] ?? null;
  };

  const handleInsertSymbol = (spec: SymbolInsertSpec) => {
    if (!activeCell) return;
    const el = getActiveTextarea();
    const start = el ? el.selectionStart : activeCell.source.length;
    const end = el ? el.selectionEnd : activeCell.source.length;
    const selectedText = activeCell.source.slice(start, end);

    let inserted = spec.insert;
    let nextCursor = start + inserted.length + (spec.cursorOffset ?? 0);

    // If user selected text and tapped a bracket/quote pair, wrap the selection!
    if (selectedText && spec.cursorOffset === -1 && spec.insert.length === 2) {
      inserted = spec.insert[0] + selectedText + spec.insert[1];
      nextCursor = start + inserted.length;
    }

    const next = activeCell.source.slice(0, start) + inserted + activeCell.source.slice(end);
    updateCellSource(activeCell.id, next);
    requestAnimationFrame(() => {
      const target = getActiveTextarea();
      if (target) {
        target.focus();
        target.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleIndent = () => {
    if (!activeCell) return;
    const el = getActiveTextarea();
    const start = el ? el.selectionStart : activeCell.source.length;
    const end = el ? el.selectionEnd : activeCell.source.length;

    if (start === end) {
      const next = activeCell.source.slice(0, start) + '    ' + activeCell.source.slice(end);
      updateCellSource(activeCell.id, next);
      requestAnimationFrame(() => {
        const t = getActiveTextarea();
        if (t) {
          t.focus();
          t.setSelectionRange(start + 4, start + 4);
        }
      });
      return;
    }

    const lineStart = activeCell.source.lastIndexOf('\n', start - 1) + 1;
    const block = activeCell.source.slice(lineStart, end);
    const indented = block
      .split('\n')
      .map((l) => '    ' + l)
      .join('\n');
    const next = activeCell.source.slice(0, lineStart) + indented + activeCell.source.slice(end);
    updateCellSource(activeCell.id, next);
  };

  const handleDedent = () => {
    if (!activeCell) return;
    const el = getActiveTextarea();
    const start = el ? el.selectionStart : 0;
    const lineStart = activeCell.source.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = activeCell.source.indexOf('\n', start);
    const lineEnd = lineEndIdx === -1 ? activeCell.source.length : lineEndIdx;
    const line = activeCell.source.slice(lineStart, lineEnd);
    const match = line.match(/^ {1,4}/);
    if (!match) return;
    const removed = match[0].length;
    const next =
      activeCell.source.slice(0, lineStart) +
      line.slice(removed) +
      activeCell.source.slice(lineEnd);
    updateCellSource(activeCell.id, next);
    requestAnimationFrame(() => {
      const t = getActiveTextarea();
      if (t) {
        const pos = Math.max(lineStart, start - removed);
        t.focus();
        t.setSelectionRange(pos, pos);
      }
    });
  };

  const handleToggleComment = () => {
    if (!activeCell) return;
    const el = getActiveTextarea();
    const start = el ? el.selectionStart : 0;
    const lineStart = activeCell.source.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = activeCell.source.indexOf('\n', start);
    const lineEnd = lineEndIdx === -1 ? activeCell.source.length : lineEndIdx;
    const line = activeCell.source.slice(lineStart, lineEnd);

    let updatedLine: string;
    let delta: number;
    if (/^\s*#\s?/.test(line)) {
      updatedLine = line.replace(/^(\s*)#\s?/, '$1');
      delta = updatedLine.length - line.length;
    } else {
      updatedLine = '# ' + line;
      delta = 2;
    }

    const next =
      activeCell.source.slice(0, lineStart) + updatedLine + activeCell.source.slice(lineEnd);
    updateCellSource(activeCell.id, next);
    requestAnimationFrame(() => {
      const t = getActiveTextarea();
      if (t) {
        const pos = Math.max(lineStart, start + delta);
        t.focus();
        t.setSelectionRange(pos, pos);
      }
    });
  };

  const handleUndo = () => {
    if (!activeCell) return;
    const hist = cellHistories[activeCell.id];
    if (!hist || hist.past.length === 0) return;
    const previous = hist.past[hist.past.length - 1];
    setCellHistories((prev) => ({
      ...prev,
      [activeCell.id]: {
        past: hist.past.slice(0, -1),
        future: [activeCell.source, ...hist.future].slice(0, 40),
      },
    }));
    updateCellSource(activeCell.id, previous, false);
  };

  const handleRedo = () => {
    if (!activeCell) return;
    const hist = cellHistories[activeCell.id];
    if (!hist || hist.future.length === 0) return;
    const nextVal = hist.future[0];
    setCellHistories((prev) => ({
      ...prev,
      [activeCell.id]: {
        past: [...hist.past, activeCell.source].slice(-40),
        future: hist.future.slice(1),
      },
    }));
    updateCellSource(activeCell.id, nextVal, false);
  };

  const handleMoveCursor = (direction: 'left' | 'right' | 'up' | 'down') => {
    const el = getActiveTextarea();
    if (!el || !activeCell) return;
    const pos = el.selectionStart;
    const text = activeCell.source;

    let nextPos = pos;
    if (direction === 'left') nextPos = Math.max(0, pos - 1);
    else if (direction === 'right') nextPos = Math.min(text.length, pos + 1);
    else {
      const before = text.slice(0, pos);
      const linesBefore = before.split('\n');
      const curLineIdx = linesBefore.length - 1;
      const col = linesBefore[curLineIdx].length;
      const allLines = text.split('\n');
      const targetLineIdx =
        direction === 'up'
          ? Math.max(0, curLineIdx - 1)
          : Math.min(allLines.length - 1, curLineIdx + 1);
      if (targetLineIdx !== curLineIdx) {
        let offset = 0;
        for (let i = 0; i < targetLineIdx; i++) offset += allLines[i].length + 1;
        nextPos = offset + Math.min(col, allLines[targetLineIdx].length);
      }
    }

    el.focus();
    el.setSelectionRange(nextPos, nextPos);
  };

  const handleSmartNewLine = () => {
    if (!activeCell) return;
    const el = getActiveTextarea();
    const start = el ? el.selectionStart : activeCell.source.length;
    const end = el ? el.selectionEnd : activeCell.source.length;
    const lineStart = activeCell.source.lastIndexOf('\n', start - 1) + 1;
    const currentLineUpToCursor = activeCell.source.slice(lineStart, start);
    const indentMatch = currentLineUpToCursor.match(/^\s*/);
    let indent = indentMatch ? indentMatch[0] : '';
    if (currentLineUpToCursor.trimEnd().endsWith(':')) {
      indent += '    ';
    }
    const insertion = '\n' + indent;
    const next = activeCell.source.slice(0, start) + insertion + activeCell.source.slice(end);
    updateCellSource(activeCell.id, next);
    requestAnimationFrame(() => {
      const t = getActiveTextarea();
      if (t) {
        const pos = start + insertion.length;
        t.focus();
        t.setSelectionRange(pos, pos);
      }
    });
  };

  // --- Notebook Management, .ipynb Import/Export & Web Login ---
  const handleSelectNotebook = (id: string) => {
    setActiveNotebookId(id);
    const found = notebooks.find((n) => n.id === id);
    if (found?.cells[0]) {
      const firstCode = found.cells.find((c) => c.cell_type === 'code') || found.cells[0];
      setActiveCellId(firstCode.id);
    }
    setActiveTab('notebook');
  };

  const handleCreateBlank = () => {
    const nb = createBlankNotebook(`Notebook ${notebooks.length + 1}`);
    setNotebooks((prev) => [nb, ...prev]);
    setActiveNotebookId(nb.id);
    setActiveCellId(nb.cells[1]?.id || nb.cells[0].id);
    setActiveTab('notebook');
    setNotice('Created new Colab-compatible notebook.');
  };

  const handleImportNotebookDoc = (doc: NotebookDocument) => {
    setNotebooks((prev) => [doc, ...prev]);
    setActiveNotebookId(doc.id);
    setActiveCellId(doc.cells[0]?.id || '');
    setActiveTab('notebook');
    setNotice(`Opened "${doc.title}" (${doc.cells.length} cells).`);
  };

  const handleImportNotebookFile = async (file: File) => {
    try {
      const text = await file.text();
      const doc = parseIpynb(text, file.name.replace(/\.ipynb$/i, ''));
      handleImportNotebookDoc(doc);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to parse .ipynb file.');
    }
  };

  const handleExportIpynb = () => {
    if (!activeNotebook) return;
    const json = serializeIpynb(activeNotebook);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNotebook.title.replace(/[^\w\-]+/g, '_')}.ipynb`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded .ipynb notebook (ready for Google Colab).');
  };

  const handleInsertReadCsvCode = (relativePath: string) => {
    if (!activeNotebook) return;
    const newCell: NotebookCell = {
      id: crypto.randomUUID(),
      cell_type: 'code',
      source: `import pandas as pd\ndf = pd.read_csv("${relativePath}")\ndf.head()`,
      execution_count: null,
      outputs: [],
    };
    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: [...nb.cells, newCell],
    }));
    setActiveCellId(newCell.id);
    setActiveTab('notebook');
    setNotice(`Added cell to load ${relativePath}.`);
  };

  const handleToggleCompleted = () => {
    if (!activeNotebook) return;
    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      completed: !nb.completed,
    }));
  };

  const handleInstallPackageFromError = async (pkgName: string) => {
    try {
      const msg = await pythonRuntime.installPackage(pkgName);
      setNotice(msg);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : `Failed to install ${pkgName}.`);
      throw err;
    }
  };

  const handleInsertPackageImport = (importStatement: string) => {
    if (!activeNotebook) return;
    if (activeCell && activeCell.cell_type === 'code') {
      const prefix = activeCell.source.trim() ? `${importStatement}\n${activeCell.source}` : importStatement;
      updateCellSource(activeCell.id, prefix);
      setActiveTab('notebook');
      setNotice(`Added "${importStatement}" to Cell.`);
      return;
    }
    const newCell: NotebookCell = {
      id: crypto.randomUUID(),
      cell_type: 'code',
      source: importStatement,
      execution_count: null,
      outputs: [],
    };
    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: [...nb.cells, newCell],
    }));
    setActiveCellId(newCell.id);
    setActiveTab('notebook');
    setNotice(`Inserted "${importStatement}" in a new cell.`);
  };

  const handleCheckCellMistakes = async (cellId: string) => {
    if (!activeNotebook) return;
    const cell = activeNotebook.cells.find((c) => c.id === cellId);
    if (!cell || cell.cell_type !== 'code') return;

    const syntaxResult = await pythonRuntime.checkCellSyntax(cell.source);
    if (!syntaxResult.ok && syntaxResult.ename) {
      const lineStr = syntaxResult.lineNumber ? `File "<cell>", line ${syntaxResult.lineNumber}\n` : '';
      updateNotebook(activeNotebook.id, (nb) => ({
        ...nb,
        cells: nb.cells.map((c) =>
          c.id === cellId
            ? {
                ...c,
                outputs: [
                  {
                    id: crypto.randomUUID(),
                    output_type: 'error',
                    ename: syntaxResult.ename || 'SyntaxError',
                    evalue: syntaxResult.evalue || 'Invalid syntax',
                    traceback: `${lineStr}${syntaxResult.ename}: ${syntaxResult.evalue}`,
                  },
                ],
              }
            : c
        ),
      }));
      return;
    }

    updateNotebook(activeNotebook.id, (nb) => ({
      ...nb,
      cells: nb.cells.map((c) =>
        c.id === cellId
          ? {
              ...c,
              outputs: [
                {
                  id: crypto.randomUUID(),
                  output_type: 'stream',
                  name: 'stdout',
                  text: 'Syntax check passed! No syntax or indentation errors detected. Tap Run to execute this cell.',
                },
              ],
            }
          : c
      ),
    }));
  };

  const handleSignIn = (profile: UserProfile) => {
    setUser(profile);
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore
    }
    const loaded = loadSavedWorkspace(profile.id);
    setNotebooks(loaded.notebooks);
    setActiveNotebookId(loaded.activeNotebookId);
    setNotice(`Signed in as ${profile.name}.`);
  };

  const handleSignOut = () => {
    setUser(null);
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    const loaded = loadSavedWorkspace(null);
    setNotebooks(loaded.notebooks);
    setActiveNotebookId(loaded.activeNotebookId);
    setNotice('Signed out to local guest workspace.');
  };

  const handleExportWorkspaceBackup = () => {
    const payload = {
      version: 1,
      exportedAt: Date.now(),
      user,
      notebooks,
      activeNotebookId,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pypocket_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Workspace backup downloaded.');
  };

  const handleImportWorkspaceBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        notebooks?: NotebookDocument[];
        activeNotebookId?: string;
      };
      if (!Array.isArray(parsed.notebooks) || parsed.notebooks.length === 0) {
        throw new Error('Backup file contains no notebooks.');
      }
      setNotebooks(parsed.notebooks);
      setActiveNotebookId(parsed.activeNotebookId || parsed.notebooks[0].id);
      setLoginModalOpen(false);
      setNotice(`Restored ${parsed.notebooks.length} notebooks from backup.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  };

  const activeCellHist = activeCell ? cellHistories[activeCell.id] : undefined;
  const isAnyFullscreen = activeTab === 'notebook' && fullscreenCellId !== null;
  const hideMobileBottomNav = isAnyFullscreen || isEditorFocused || vv.isKeyboardOpen;
  const isDesktopLayout = !vv.isMobileWidth && window.innerWidth >= 1024;
  const accessoryBottomPx =
    hideMobileBottomNav || isDesktopLayout
      ? vv.keyboardOffsetBottom
      : 60 + vv.keyboardOffsetBottom;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar: Strict 3-Zone Contract (Brand — Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('notebook');
          }}
          className="font-display text-base lg:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
        >
          PyPocket Colab
        </a>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {(
            [
              { id: 'notebook', label: 'Notebook' },
              { id: 'learn', label: 'Curriculum' },
              { id: 'terminal', label: 'Terminal' },
              { id: 'files', label: 'Files' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === item.id
                  ? 'border-teal-700 dark:border-teal-400 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <User className="w-3.5 h-3.5" />
            <span>{user ? user.name : 'Sign In'}</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace Container */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-3 pb-36 lg:pb-24 flex flex-col lg:flex-row gap-5">
        {/* Desktop Left Rail: Curriculum & Notebook Switcher */}
        <aside className="hidden lg:block w-72 xl:w-80 shrink-0">
          <div className="sticky top-[4.5rem] space-y-4">
            <CurriculumPanel
              notebooks={notebooks}
              activeNotebookId={activeNotebook.id}
              onSelectNotebook={handleSelectNotebook}
              onCreateBlank={handleCreateBlank}
              onOpenImportModal={() => setImportModalOpen(true)}
            />
          </div>
        </aside>

        {/* Primary Content Column */}
        <main className="flex-1 min-w-0 space-y-3">
          {/* Workspace Context Toolbar (placed below header per Top Bar Contract) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="text"
                  value={activeNotebook.title}
                  onChange={(e) =>
                    updateNotebook(activeNotebook.id, (nb) => ({
                      ...nb,
                      title: e.target.value,
                      updatedAt: Date.now(),
                    }))
                  }
                  aria-label="Notebook title"
                  className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent focus:border-teal-600 focus:outline-none truncate max-w-full min-w-[140px]"
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span>
                  {runtimeStatus === 'ready'
                    ? 'Python 3 ready'
                    : runtimeDetail || 'Initializing Python 3...'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeNotebook.cells.length} cells
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
              {activeNotebook.category === 'curriculum' && (
                <button
                  type="button"
                  onClick={handleToggleCompleted}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    activeNotebook.completed
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{activeNotebook.completed ? 'Completed' : 'Mark Done'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRunAll}
                disabled={isRunningAll}
                className="min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isRunningAll ? 'Running...' : 'Run All'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowShortcutBar((s) => !s)}
                title="Toggle mobile coding shortcuts & symbols bar"
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  showShortcutBar
                    ? 'bg-amber-500 border-amber-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Keyboard className="w-4 h-4" />
                <span>Keys</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoFocusMobile((v) => !v)}
                title="Auto-expand cell editor full screen when typing on mobile"
                className={`md:hidden min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  autoFocusMobile
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Focus</span>
              </button>

              <button
                type="button"
                onClick={() => setPackagesModalOpen(true)}
                title="Browse and quick-install Python libraries"
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Package className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>Packages</span>
              </button>

              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                title="Open Google Colab .ipynb"
                className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span className="hidden sm:inline">Import</span>
              </button>

              <button
                type="button"
                onClick={handleExportIpynb}
                title="Download as .ipynb for Google Colab"
                className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">.ipynb</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await pythonRuntime.resetKernel();
                  setNotice('Python kernel restarted.');
                }}
                title="Restart Python kernel"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowDesktopTerminal((v) => !v)}
                className="hidden xl:flex min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <TerminalIcon className="w-4 h-4" />
                <span>{showDesktopTerminal ? 'Hide Terminal' : 'Show Terminal'}</span>
              </button>
            </div>
          </div>

          {notice && (
            <div className="px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-900 dark:text-teal-100">
              {notice}
            </div>
          )}

          {/* Active Tab View */}
          {activeTab === 'notebook' && (
            <div className="space-y-1">
              {activeNotebook.cells.map((cell, idx) => (
                <NotebookCellCard
                  key={cell.id}
                  cell={cell}
                  index={idx}
                  totalCells={activeNotebook.cells.length}
                  isActive={activeCell?.id === cell.id}
                  isFullscreen={fullscreenCellId === cell.id}
                  viewportHeight={vv.height}
                  viewportOffsetTop={vv.offsetTop}
                  accessoryBarHeight={showShortcutBar ? accessoryBarHeight : 0}
                  textareaRef={(el) => {
                    textareaRefs.current[cell.id] = el;
                  }}
                  onActivate={() => {
                    setActiveCellId(cell.id);
                    if (cell.cell_type === 'code') {
                      setShowShortcutBar(true);
                    }
                  }}
                  onFocusEditor={() => {
                    setIsEditorFocused(true);
                    if (cell.cell_type === 'code') {
                      setShowShortcutBar(true);
                    }
                    if (vv.isMobileWidth && autoFocusMobile) {
                      setFullscreenCellId(cell.id);
                    }
                  }}
                  onBlurEditor={() => {
                    setIsEditorFocused(false);
                  }}
                  onEnterFullscreen={() => {
                    setFullscreenCellId(cell.id);
                    if (cell.cell_type === 'code') {
                      setShowShortcutBar(true);
                    }
                  }}
                  onExitFullscreen={() => {
                    setFullscreenCellId(null);
                  }}
                  onChangeSource={(val) => updateCellSource(cell.id, val)}
                  onRun={() => handleRunCell(cell.id)}
                  onCheckCode={() => handleCheckCellMistakes(cell.id)}
                  onInstallPackage={handleInstallPackageFromError}
                  onMoveUp={() => handleMoveCell(cell.id, 'up')}
                  onMoveDown={() => handleMoveCell(cell.id, 'down')}
                  onToggleType={() => handleToggleCellType(cell.id)}
                  onDuplicate={() => handleDuplicateCell(cell.id)}
                  onDelete={() => handleDeleteCell(cell.id)}
                  onAddBelow={(type) => handleAddCellBelow(cell.id, type)}
                />
              ))}
            </div>
          )}

          {activeTab === 'learn' && (
            <CurriculumPanel
              notebooks={notebooks}
              activeNotebookId={activeNotebook.id}
              onSelectNotebook={handleSelectNotebook}
              onCreateBlank={handleCreateBlank}
              onOpenImportModal={() => setImportModalOpen(true)}
            />
          )}

          {activeTab === 'terminal' && (
            <IntegratedTerminal
              entries={terminalEntries}
              onAppendEntry={(entry) => setTerminalEntries((prev) => [...prev, entry])}
              onClearEntries={() => setTerminalEntries([])}
              viewportHeight={vv.height}
              isKeyboardOpen={vv.isKeyboardOpen}
            />
          )}

          {activeTab === 'files' && (
            <WorkspaceFilesPanel
              onImportNotebookFile={handleImportNotebookFile}
              onInsertReadCsvCode={handleInsertReadCsvCode}
            />
          )}
        </main>

        {/* Desktop Integrated Terminal Side Drawer */}
        {showDesktopTerminal && activeTab === 'notebook' && (
          <aside className="hidden xl:block w-[390px] shrink-0">
            <div className="sticky top-[4.5rem]">
              <IntegratedTerminal
                entries={terminalEntries}
                onAppendEntry={(entry) => setTerminalEntries((prev) => [...prev, entry])}
                onClearEntries={() => setTerminalEntries([])}
                compact
              />
            </div>
          </aside>
        )}
      </div>

      {/* Virtual Keyboard Friendly Coding Shortcuts & Symbols Bar */}
      <CodingAccessoryBar
        visible={activeTab === 'notebook' && showShortcutBar && Boolean(activeCell)}
        bottomOffsetPx={accessoryBottomPx}
        isFullscreen={isAnyFullscreen}
        canUndo={Boolean(activeCellHist && activeCellHist.past.length > 0)}
        canRedo={Boolean(activeCellHist && activeCellHist.future.length > 0)}
        isRunning={Boolean(activeCell?.isRunning)}
        onRunCell={() => activeCell && handleRunCell(activeCell.id)}
        onRunAndAddBelow={handleRunAndAddBelow}
        onInsertSymbol={handleInsertSymbol}
        onIndent={handleIndent}
        onDedent={handleDedent}
        onToggleComment={handleToggleComment}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onMoveCursor={handleMoveCursor}
        onNewLine={handleSmartNewLine}
        onToggleFullscreen={() => {
          if (!activeCell) return;
          setFullscreenCellId((prev) => (prev === activeCell.id ? null : activeCell.id));
        }}
        onDismiss={() => setShowShortcutBar(false)}
        onHeightChange={setAccessoryBarHeight}
      />

      {/* Mobile Fixed Bottom Thumb Navigation Bar (hidden while typing/keyboard open to give full code visibility) */}
      {!hideMobileBottomNav && (
        <nav
          aria-label="Mobile workspace navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 items-center"
        >
          {(
            [
              { id: 'notebook', label: 'Notebook', Icon: NotebookText },
              { id: 'learn', label: 'Learn', Icon: BookOpen },
              { id: 'terminal', label: 'Terminal', Icon: TerminalIcon },
              { id: 'files', label: 'Files', Icon: FolderOpen },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isCurrent = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isCurrent
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none">{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Modals */}
      <WebLoginModal
        open={loginModalOpen}
        user={user}
        onClose={() => setLoginModalOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onExportWorkspaceBackup={handleExportWorkspaceBackup}
        onImportWorkspaceBackup={handleImportWorkspaceBackup}
      />

      <ImportColabModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={handleImportNotebookDoc}
      />

      <PackageManagerModal
        open={packagesModalOpen}
        onClose={() => setPackagesModalOpen(false)}
        onInsertImport={handleInsertPackageImport}
      />
    </div>
  );
}
