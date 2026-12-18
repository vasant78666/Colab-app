export interface LocalMistakeDiagnosis {
  title: string;
  lineNumber: number | null;
  offendingLine: string | null;
  plainExplanation: string;
  howToFix: string;
  quickFix?: {
    label: string;
    kind: 'replace-code' | 'install-package';
    nextCode?: string;
    packageName?: string;
  };
}

export interface AiMistakeExplanation {
  mistakeSummary: string;
  whyItHappened: string;
  stepByStepFix: string;
  fixedCode: string;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function findClosest(target: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  const lower = target.toLowerCase();
  for (const c of candidates) {
    const dist = levenshtein(lower, c.toLowerCase());
    if (dist < bestDist && dist <= Math.max(2, Math.floor(target.length / 2))) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

export function extractErrorLineNumber(traceback: string): number | null {
  const matches = [...traceback.matchAll(/File "<(?:cell|unknown)>",\s*line\s+(\d+)/g)];
  if (matches.length > 0) {
    const num = Number(matches[matches.length - 1][1]);
    return Number.isFinite(num) ? num : null;
  }
  const generic = traceback.match(/line\s+(\d+)/);
  return generic ? Number(generic[1]) : null;
}

export function diagnosePythonMistakeLocally(params: {
  code: string;
  ename: string;
  evalue: string;
  traceback: string;
  context?: {
    variables: string[];
    dataframeColumns: Record<string, string[]>;
    files: string[];
  };
}): LocalMistakeDiagnosis {
  const { code, ename, evalue, traceback, context } = params;
  const lines = code.split('\n');
  const lineNumber = extractErrorLineNumber(traceback);
  const offendingLine =
    lineNumber && lineNumber >= 1 && lineNumber <= lines.length ? lines[lineNumber - 1] : null;

  // 1. ModuleNotFoundError
  if (ename === 'ModuleNotFoundError' || ename === 'ImportError') {
    const modMatch = evalue.match(/No module named ['"]([^'"]+)['"]/);
    const modName = modMatch ? modMatch[1].split('.')[0] : '';
    const pkgAliasMap: Record<string, string> = {
      sklearn: 'scikit-learn',
      bs4: 'beautifulsoup4',
      PIL: 'pillow',
      cv2: 'opencv-python',
    };
    const installName = pkgAliasMap[modName] || modName;

    return {
      title: `Library "${modName || 'module'}" is not installed yet`,
      lineNumber,
      offendingLine,
      plainExplanation: `Python tried to import "${modName}", which is not loaded into your current environment yet.`,
      howToFix: installName
        ? `Tap the button below to install "${installName}" directly, or open Packages to browse libraries.`
        : 'Open the Packages manager to install the required library.',
      quickFix: installName
        ? {
            label: `Install ${installName}`,
            kind: 'install-package',
            packageName: installName,
          }
        : undefined,
    };
  }

  // 2. SyntaxError
  if (ename === 'SyntaxError') {
    if (/expected ':'/i.test(evalue) && lineNumber && offendingLine !== null) {
      const updated = [...lines];
      updated[lineNumber - 1] = offendingLine.trimEnd() + ':';
      return {
        title: 'Missing colon (:) at end of statement',
        lineNumber,
        offendingLine,
        plainExplanation:
          'In Python, lines starting with if, elif, else, for, while, def, or class must end with a colon ":".',
        howToFix: `Add ":" at the end of line ${lineNumber}.`,
        quickFix: {
          label: `Add ":" on line ${lineNumber}`,
          kind: 'replace-code',
          nextCode: updated.join('\n'),
        },
      };
    }

    if (/was never closed|unterminated string literal/i.test(evalue)) {
      return {
        title: 'Unclosed bracket or quote',
        lineNumber,
        offendingLine,
        plainExplanation:
          'An opening "(", "[", "{", or quote (" or \') is missing its matching closing character.',
        howToFix:
          'Check the highlighted line (or the line right above it) and make sure every opening bracket or quote is closed. Use the quick pair buttons () [] "" in the symbol bar to avoid mismatches.',
      };
    }

    if (/invalid syntax.*=/i.test(evalue) || /cannot assign to/i.test(evalue)) {
      return {
        title: 'Assignment (=) vs Comparison (==)',
        lineNumber,
        offendingLine,
        plainExplanation:
          'Use a single "=" to store a value in a variable, and double "==" to compare two values (for example inside an if statement or DataFrame filter).',
        howToFix: 'Replace "=" with "==" if you are comparing values, or check the expression syntax.',
      };
    }

    return {
      title: 'Python syntax mistake',
      lineNumber,
      offendingLine,
      plainExplanation: `Python could not understand the code structure on ${lineNumber ? `line ${lineNumber}` : 'this line'}: ${evalue}.`,
      howToFix:
        'Check for missing colons (:), missing commas inside lists/dictionaries, or unmatched quotes/parentheses.',
    };
  }

  // 3. IndentationError / TabError
  if (ename === 'IndentationError' || ename === 'TabError') {
    return {
      title: 'Incorrect spacing / indentation',
      lineNumber,
      offendingLine,
      plainExplanation:
        'Python uses 4 spaces of indentation to group code inside loops, functions, and if-blocks. Mixing tabs and spaces or indenting unevenly causes this error.',
      howToFix: `Check the leading spaces on ${lineNumber ? `line ${lineNumber}` : 'the marked line'}. Use the Tab / UnTab buttons in the coding shortcut bar for consistent 4-space indentation.`,
    };
  }

  // 4. NameError
  if (ename === 'NameError') {
    const nameMatch = evalue.match(/name ['"]([^'"]+)['"] is not defined/);
    const missingName = nameMatch ? nameMatch[1] : '';

    if (missingName === 'pd' || missingName === 'pandas') {
      return {
        title: 'Pandas is not imported yet',
        lineNumber,
        offendingLine,
        plainExplanation: 'You used "pd" before importing the Pandas library.',
        howToFix: 'Add "import pandas as pd" at the top of the cell.',
        quickFix: {
          label: 'Add import pandas as pd',
          kind: 'replace-code',
          nextCode: `import pandas as pd\n${code}`,
        },
      };
    }

    if (missingName === 'np' || missingName === 'numpy') {
      return {
        title: 'NumPy is not imported yet',
        lineNumber,
        offendingLine,
        plainExplanation: 'You used "np" before importing the NumPy library.',
        howToFix: 'Add "import numpy as np" at the top of the cell.',
        quickFix: {
          label: 'Add import numpy as np',
          kind: 'replace-code',
          nextCode: `import numpy as np\n${code}`,
        },
      };
    }

    if (missingName === 'plt') {
      return {
        title: 'Matplotlib is not imported yet',
        lineNumber,
        offendingLine,
        plainExplanation: 'You used "plt" before importing Matplotlib.',
        howToFix: 'Add "import matplotlib.pyplot as plt" at the top of the cell.',
        quickFix: {
          label: 'Add import matplotlib.pyplot as plt',
          kind: 'replace-code',
          nextCode: `import matplotlib.pyplot as plt\n${code}`,
        },
      };
    }

    const builtins = ['print', 'len', 'sum', 'min', 'max', 'range', 'list', 'dict', 'int', 'float', 'str', 'round', 'sorted', 'True', 'False', 'None'];
    const pool = [...builtins, ...(context?.variables ?? [])];
    const suggestion = missingName ? findClosest(missingName, pool) : null;

    return {
      title: `Unknown variable or name "${missingName}"`,
      lineNumber,
      offendingLine,
      plainExplanation: suggestion
        ? `"${missingName}" has not been defined yet. Did you mean "${suggestion}"? (Python names are case-sensitive, and earlier cells must be run first.)`
        : `"${missingName}" has not been defined yet. Either there is a typo, you forgot quotes around text, or an earlier cell defining it has not been run yet.`,
      howToFix: suggestion
        ? `Check spelling ("${suggestion}") or run any earlier cells first.`
        : 'Define the variable first, wrap plain text in quotes "...", or tap "Run All" from the top.',
    };
  }

  // 5. KeyError (very common in Pandas DataFrames!)
  if (ename === 'KeyError') {
    const keyName = evalue.replace(/^['"]|['"]$/g, '');
    const allCols = Object.values(context?.dataframeColumns ?? {}).flat();
    const uniqueCols = Array.from(new Set(allCols));
    const closestCol = keyName ? findClosest(keyName, uniqueCols) : null;

    return {
      title: `Column or dictionary key "${keyName}" not found`,
      lineNumber,
      offendingLine,
      plainExplanation: closestCol
        ? `The key/column "${keyName}" does not exist. Did you mean "${closestCol}"?`
        : `The key or DataFrame column "${keyName}" was not found.${
            uniqueCols.length ? ` Available columns: ${uniqueCols.slice(0, 8).join(', ')}` : ''
          }`,
      howToFix: closestCol
        ? `Replace "${keyName}" with "${closestCol}" (column names are case-sensitive).`
        : 'Run df.columns to inspect the exact spelling and capitalization of your columns.',
    };
  }

  // 6. FileNotFoundError
  if (ename === 'FileNotFoundError') {
    const filesHint = context?.files?.length
      ? `Available files in your workspace: ${context.files.slice(0, 6).join(', ')}.`
      : 'Check the Files tab to verify the exact path (for example "datasets/sales_data.csv").';
    return {
      title: 'File path not found',
      lineNumber,
      offendingLine,
      plainExplanation: `Python could not locate the file you asked to open (${evalue}).`,
      howToFix: filesHint,
    };
  }

  // 7. TypeError / ValueError / IndexError / AttributeError / ZeroDivisionError
  if (ename === 'TypeError') {
    return {
      title: 'Incompatible data types',
      lineNumber,
      offendingLine,
      plainExplanation: `You combined values of incompatible types or passed the wrong arguments to a function (${evalue}).`,
      howToFix:
        'Check whether a variable is text (str) when a number (int/float) was expected, or verify you used () for calling functions vs [] for indexing.',
    };
  }

  if (ename === 'IndexError') {
    return {
      title: 'List or array index out of range',
      lineNumber,
      offendingLine,
      plainExplanation:
        'You tried to access a position past the end of a list or DataFrame (remember Python starts counting at index 0!).',
      howToFix: 'Check len(your_list) before indexing, or use negative index -1 for the last item.',
    };
  }

  if (ename === 'AttributeError') {
    return {
      title: 'Method or property does not exist on this object',
      lineNumber,
      offendingLine,
      plainExplanation: `${evalue}. This often happens when a variable is None or has a different type than expected (for example calling a DataFrame method on a list).`,
      howToFix: 'Print type(your_var) to check what kind of object you have, and verify the method spelling.',
    };
  }

  if (ename === 'ZeroDivisionError') {
    return {
      title: 'Cannot divide by zero',
      lineNumber,
      offendingLine,
      plainExplanation: 'The denominator in your division evaluated to 0.',
      howToFix: 'Check that the list or count you are dividing by is not empty or zero before dividing.',
    };
  }

  return {
    title: `${ename}: ${evalue}`,
    lineNumber,
    offendingLine,
    plainExplanation: `Python stopped on ${lineNumber ? `line ${lineNumber}` : 'this cell'} with ${ename}.`,
    howToFix: 'Inspect the highlighted line or tap "Explain & Fix with AI" for a detailed walkthrough.',
  };
}

export async function requestAiMistakeExplanation(params: {
  code: string;
  ename: string;
  evalue: string;
  traceback: string;
}): Promise<AiMistakeExplanation> {
  const res = await fetch('/api/explain-mistake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await res.json().catch(() => ({}))) as Partial<AiMistakeExplanation> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(
      payload.error ||
        `Tutor explanation request failed (${res.status}). Use the built-in diagnostic above or check your server connection.`
    );
  }

  if (!payload.mistakeSummary || !payload.fixedCode) {
    throw new Error('Unexpected response format from explanation service.');
  }

  return {
    mistakeSummary: payload.mistakeSummary,
    whyItHappened: payload.whyItHappened || '',
    stepByStepFix: payload.stepByStepFix || '',
    fixedCode: payload.fixedCode,
  };
}
