export type PackageSource = 'pyodide' | 'pypi';

export interface PythonPackageInfo {
  name: string;
  version: string;
  source: PackageSource;
  category: 'data-science' | 'visualization' | 'utilities' | 'scientific' | 'pypi';
  description: string;
  importStatement: string;
  featured?: boolean;
}

const CURATED_DESCRIPTIONS: Record<
  string,
  { category: PythonPackageInfo['category']; description: string; importStatement: string }
> = {
  pandas: {
    category: 'data-science',
    description: 'DataFrames, CSV reading, cleaning, filtering, and groupby analysis.',
    importStatement: 'import pandas as pd',
  },
  numpy: {
    category: 'data-science',
    description: 'Fast multidimensional arrays, linear algebra, and vector math.',
    importStatement: 'import numpy as np',
  },
  matplotlib: {
    category: 'visualization',
    description: 'Create line charts, bar graphs, histograms, and scatter plots.',
    importStatement: 'import matplotlib.pyplot as plt',
  },
  scipy: {
    category: 'scientific',
    description: 'Statistics, optimization, hypothesis tests, and signal processing.',
    importStatement: 'from scipy import stats',
  },
  'scikit-learn': {
    category: 'data-science',
    description: 'Machine learning models: regression, clustering, and preprocessing.',
    importStatement: 'from sklearn.model_selection import train_test_split',
  },
  statsmodels: {
    category: 'data-science',
    description: 'Statistical modeling, OLS regression, and time-series analysis.',
    importStatement: 'import statsmodels.api as sm',
  },
  seaborn: {
    category: 'visualization',
    description: 'High-level statistical data visualization built on Matplotlib.',
    importStatement: 'import seaborn as sns',
  },
  openpyxl: {
    category: 'utilities',
    description: 'Read and write Excel (.xlsx) spreadsheets with Pandas.',
    importStatement: 'import openpyxl',
  },
  xlrd: {
    category: 'utilities',
    description: 'Read legacy Excel (.xls) spreadsheet files.',
    importStatement: 'import xlrd',
  },
  sympy: {
    category: 'scientific',
    description: 'Symbolic algebra, calculus, and equation solving.',
    importStatement: 'import sympy as sp',
  },
  beautifulsoup4: {
    category: 'utilities',
    description: 'Parse and extract structured data from HTML and XML pages.',
    importStatement: 'from bs4 import BeautifulSoup',
  },
  networkx: {
    category: 'scientific',
    description: 'Analyze graphs, networks, and shortest-path relationships.',
    importStatement: 'import networkx as nx',
  },
  pillow: {
    category: 'utilities',
    description: 'Load, resize, and process image files in Python.',
    importStatement: 'from PIL import Image',
  },
  plotly: {
    category: 'visualization',
    description: 'Interactive graphing library for charts and dashboards.',
    importStatement: 'import plotly.express as px',
  },
  tabulate: {
    category: 'utilities',
    description: 'Pretty-print Python lists and tables in plain text or Markdown.',
    importStatement: 'from tabulate import tabulate',
  },
  faker: {
    category: 'utilities',
    description: 'Generate synthetic names, dates, and datasets for practice.',
    importStatement: 'from faker import Faker',
  },
  patsy: {
    category: 'data-science',
    description: 'Describe statistical models with R-style formulas.',
    importStatement: 'import patsy',
  },
  pyarrow: {
    category: 'data-science',
    description: 'Columnar memory format and Parquet support for fast DataFrames.',
    importStatement: 'import pyarrow',
  },
};

export const FALLBACK_PACKAGES: PythonPackageInfo[] = Object.entries(CURATED_DESCRIPTIONS).map(
  ([name, meta]) => ({
    name,
    version: 'latest',
    source: ['seaborn', 'plotly', 'tabulate', 'faker'].includes(name) ? 'pypi' : 'pyodide',
    category: meta.category,
    description: meta.description,
    importStatement: meta.importStatement,
    featured: true,
  })
);

const PYODIDE_LOCK_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide-lock.json';

let cachedPyodideCatalog: PythonPackageInfo[] | null = null;

export async function fetchAvailablePackageCatalog(): Promise<{
  packages: PythonPackageInfo[];
  fromLiveSource: boolean;
}> {
  if (cachedPyodideCatalog) {
    return { packages: cachedPyodideCatalog, fromLiveSource: true };
  }

  try {
    const res = await fetch(PYODIDE_LOCK_URL);
    if (!res.ok) throw new Error('Unable to fetch Pyodide package lockfile');

    const lock = (await res.json()) as {
      packages?: Record<
        string,
        {
          name?: string;
          version?: string;
          file_name?: string;
          package_type?: string;
        }
      >;
    };

    const rawEntries = Object.values(lock.packages ?? {});
    const seen = new Set<string>();
    const liveList: PythonPackageInfo[] = [];

    for (const item of rawEntries) {
      const pkgName = (item.name || '').trim();
      if (!pkgName) continue;
      const key = pkgName.toLowerCase();
      if (seen.has(key)) continue;
      // Skip internal C/shared library artifacts that aren't user-facing Python libs
      if (
        item.package_type === 'shared_library' ||
        key.startsWith('lib') ||
        key.endsWith('-tests')
      ) {
        continue;
      }
      seen.add(key);

      const curated = CURATED_DESCRIPTIONS[key];
      liveList.push({
        name: pkgName,
        version: item.version || 'built-in',
        source: 'pyodide',
        category: curated?.category ?? 'scientific',
        description:
          curated?.description ?? `Pyodide WebAssembly package (${pkgName} ${item.version || ''}).`,
        importStatement: curated?.importStatement ?? `import ${pkgName.replace(/-/g, '_')}`,
        featured: Boolean(curated),
      });
    }

    // Add popular pure-Python PyPI packages alongside Pyodide built-ins
    for (const fallback of FALLBACK_PACKAGES) {
      if (!seen.has(fallback.name.toLowerCase())) {
        liveList.push(fallback);
        seen.add(fallback.name.toLowerCase());
      }
    }

    liveList.sort((a, b) => {
      if (Boolean(a.featured) !== Boolean(b.featured)) {
        return a.featured ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    cachedPyodideCatalog = liveList;
    return { packages: liveList, fromLiveSource: true };
  } catch {
    return { packages: FALLBACK_PACKAGES, fromLiveSource: false };
  }
}

export async function searchPyPIPackage(query: string): Promise<PythonPackageInfo | null> {
  const pkg = query.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!pkg) return null;

  try {
    const res = await fetch(`https://pypi.org/pypi/${encodeURIComponent(pkg)}/json`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      info?: {
        name?: string;
        version?: string;
        summary?: string;
      };
      urls?: Array<{ packagetype?: string; filename?: string }>;
    };
    const info = data.info;
    if (!info?.name) return null;

    const hasUniversalWheel = (data.urls || []).some(
      (u) => u.filename?.endsWith('py3-none-any.whl') || u.filename?.endsWith('py2.py3-none-any.whl')
    );

    const curated = CURATED_DESCRIPTIONS[info.name.toLowerCase()];
    return {
      name: info.name,
      version: info.version || 'latest',
      source: 'pypi',
      category: 'pypi',
      description:
        curated?.description ||
        `${info.summary || 'Python package from PyPI'}${
          hasUniversalWheel ? '' : ' (Pure Python wheel required for browser).'
        }`,
      importStatement: curated?.importStatement ?? `import ${info.name.replace(/-/g, '_')}`,
      featured: false,
    };
  } catch {
    return null;
  }
}
