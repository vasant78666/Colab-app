import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  FALLBACK_PACKAGES,
  fetchAvailablePackageCatalog,
  searchPyPIPackage,
  type PythonPackageInfo,
} from '../services/packageCatalog';
import { pythonRuntime } from '../services/pythonRuntime';

type CatalogFilter = 'popular' | 'all' | 'installed';

interface PackageManagerModalProps {
  open: boolean;
  onClose: () => void;
  onInsertImport: (importStatement: string) => void;
}

export const PackageManagerModal: React.FC<PackageManagerModalProps> = ({
  open,
  onClose,
  onInsertImport,
}) => {
  const [catalog, setCatalog] = useState<PythonPackageInfo[]>(FALLBACK_PACKAGES);
  const [isLiveCatalog, setIsLiveCatalog] = useState<boolean>(false);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [installedList, setInstalledList] = useState<string[]>(() =>
    pythonRuntime.getInstalledPackages()
  );

  const [filter, setFilter] = useState<CatalogFilter>('popular');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pypiResult, setPypiResult] = useState<PythonPackageInfo | null>(null);
  const [searchingPyPI, setSearchingPyPI] = useState<boolean>(false);
  const [pypiNotFound, setPypiNotFound] = useState<string | null>(null);

  const [installingName, setInstallingName] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsub = pythonRuntime.subscribePackages((list) => {
      setInstalledList(list);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingCatalog(true);
    fetchAvailablePackageCatalog()
      .then(({ packages, fromLiveSource }) => {
        if (!active) return;
        setCatalog(packages);
        setIsLiveCatalog(fromLiveSource);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const installedSet = useMemo(
    () => new Set(installedList.map((p) => p.toLowerCase())),
    [installedList]
  );

  const filteredPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((pkg) => {
      if (filter === 'popular' && !q && !pkg.featured) return false;
      if (filter === 'installed' && !installedSet.has(pkg.name.toLowerCase())) return false;
      if (q) {
        return (
          pkg.name.toLowerCase().includes(q) ||
          pkg.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, filter, installedSet, searchQuery]);

  if (!open) return null;

  const handleInstall = async (pkg: PythonPackageInfo) => {
    if (installingName) return;
    setInstallingName(pkg.name);
    setStatusMessage(null);
    try {
      const msg = await pythonRuntime.installPackage(pkg.name, pkg.source);
      setStatusMessage({ type: 'success', text: msg });
    } catch (err) {
      const text =
        err instanceof Error
          ? err.message
          : `Failed to install ${pkg.name}. Pure-Python wheels are required for PyPI packages in the browser.`;
      setStatusMessage({ type: 'error', text });
    } finally {
      setInstallingName(null);
    }
  };

  const handleSearchPyPI = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchingPyPI(true);
    setPypiNotFound(null);
    setPypiResult(null);
    try {
      const found = await searchPyPIPackage(q);
      if (found) {
        setPypiResult(found);
      } else {
        setPypiNotFound(`No package named "${q}" was found on PyPI.`);
      }
    } finally {
      setSearchingPyPI(false);
    }
  };

  const renderPackageRow = (pkg: PythonPackageInfo) => {
    const isInstalled = installedSet.has(pkg.name.toLowerCase());
    const isInstalling = installingName === pkg.name;

    return (
      <div
        key={`${pkg.source}-${pkg.name}`}
        className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {pkg.name}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {pkg.version} · {pkg.source === 'pyodide' ? 'Pyodide' : 'PyPI'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
            {pkg.description}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          {isInstalled ? (
            <>
              <span className="min-h-[38px] px-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>Installed</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  onInsertImport(pkg.importStatement);
                  onClose();
                }}
                title={`Insert "${pkg.importStatement}" into notebook`}
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleInstall(pkg)}
              disabled={Boolean(installingName)}
              className="min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              {isInstalling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isInstalling ? 'Installing...' : 'Install'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl h-[88vh] sm:h-[80vh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                Python Library Manager
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {loadingCatalog
                ? 'Loading package catalog...'
                : isLiveCatalog
                ? `${catalog.length} libraries from Pyodide index + live PyPI search`
                : 'Built-in Data Analysis catalog + PyPI search'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
            aria-label="Close library manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="px-4 py-3 space-y-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
          <form onSubmit={handleSearchPyPI} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPypiNotFound(null);
                  setPypiResult(null);
                }}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Search libraries (e.g. pandas, seaborn, sympy, faker)..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>
            <button
              type="submit"
              disabled={!searchQuery.trim() || searchingPyPI}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-40 flex items-center gap-1.5"
            >
              {searchingPyPI && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Search PyPI</span>
            </button>
          </form>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit">
            {(
              [
                { id: 'popular', label: 'Data Analysis' },
                { id: 'all', label: `All (${catalog.length})` },
                { id: 'installed', label: `Installed (${installedList.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Feedback Banner */}
        {statusMessage && (
          <div
            className={`px-4 py-2.5 text-xs font-medium border-b shrink-0 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Package List */}
        <div className="flex-1 overflow-y-auto">
          {pypiResult && (
            <div className="bg-teal-50/40 dark:bg-teal-950/20 border-b border-teal-200 dark:border-teal-900">
              <div className="px-4 pt-2.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                PyPI Live Result
              </div>
              {renderPackageRow(pypiResult)}
            </div>
          )}

          {pypiNotFound && (
            <div className="px-4 py-3 text-xs text-amber-700 dark:text-amber-300 border-b border-slate-100 dark:border-slate-800">
              {pypiNotFound}
            </div>
          )}

          {filteredPackages.slice(0, 120).map((pkg) => renderPackageRow(pkg))}

          {filteredPackages.length === 0 && !pypiResult && (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No local catalog matches for &ldquo;{searchQuery}&rdquo;.
              </p>
              {searchQuery.trim() && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tap <strong>Search PyPI</strong> above to look up &ldquo;{searchQuery.trim()}&rdquo; directly from PyPI and install it.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
