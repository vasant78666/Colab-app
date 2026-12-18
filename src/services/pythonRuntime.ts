import type { CellOutput, RuntimeStatus, TableOutputData, VirtualFileEntry } from '../types/notebook';

interface PyodideInterface {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackagesFromImports: (code: string) => Promise<void>;
  loadPackage: (names: string | string[]) => Promise<void>;
  FS: {
    readdir: (path: string) => string[];
    stat: (path: string) => { size: number; mode: number };
    isDir: (mode: number) => boolean;
    readFile: (path: string, opts?: { encoding?: 'utf8' }) => string | Uint8Array;
    writeFile: (path: string, data: string | Uint8Array) => void;
    mkdir: (path: string) => void;
    unlink: (path: string) => void;
    cwd: () => string;
    chdir: (path: string) => void;
  };
  globals: {
    get: (key: string) => unknown;
    set: (key: string, value: unknown) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (options?: { indexURL?: string }) => Promise<PyodideInterface>;
  }
}

const PYODIDE_VERSION = '0.27.4';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const SAMPLE_DATASETS: Record<string, string> = {
  'sales_data.csv': [
    'date,region,category,product,units_sold,unit_price,revenue,discount_pct',
    '2026-01-05,North,Electronics,Wireless Earbuds,42,49.99,2099.58,5',
    '2026-01-06,South,Home,Ceramic Mug Set,65,24.50,1592.50,0',
    '2026-01-08,East,Electronics,USB-C Hub,31,34.00,1054.00,10',
    '2026-01-10,West,Fitness,Yoga Mat,54,29.99,1619.46,0',
    '2026-01-12,North,Home,Desk Lamp,28,44.00,1232.00,5',
    '2026-01-15,South,Electronics,Mechanical Keyboard,19,89.00,1691.00,15',
    '2026-01-18,East,Fitness,Resistance Bands,77,19.50,1501.50,0',
    '2026-01-21,West,Electronics,Wireless Earbuds,39,49.99,1949.61,10',
    '2026-01-24,North,Fitness,Water Bottle,84,18.00,1512.00,0',
    '2026-01-27,East,Home,Ceramic Mug Set,46,24.50,1127.00,5',
    '2026-02-02,South,Electronics,USB-C Hub,48,34.00,1632.00,0',
    '2026-02-05,West,Home,Desk Lamp,35,44.00,1540.00,10',
  ].join('\n'),
  'student_scores.csv': [
    'student_id,name,study_hours,attendance_pct,math_score,python_score,passed',
    '101,Aarav,14.5,96,88,92,True',
    '102,Meera,11.0,91,79,85,True',
    '103,Rohan,6.5,78,64,69,True',
    '104,Diya,16.0,98,94,96,True',
    '105,Kabir,4.0,65,52,58,False',
    '106,Ananya,12.5,94,85,89,True',
    '107,Vikram,8.0,82,71,74,True',
    '108,Neha,,89,81,84,True',
    '109,Arjun,3.5,60,48,51,False',
    '110,Priya,15.0,97,91,95,True',
  ].join('\n'),
  'weather_2026.csv': [
    'month,city,avg_temp_c,rainfall_mm,humidity_pct',
    'Jan,Mumbai,24.8,2,62',
    'Feb,Mumbai,25.9,1,60',
    'Mar,Mumbai,28.1,0,64',
    'Apr,Mumbai,30.2,3,68',
    'May,Mumbai,31.4,18,74',
    'Jun,Mumbai,29.5,520,86',
    'Jan,Bengaluru,21.2,4,58',
    'Feb,Bengaluru,23.4,7,52',
    'Mar,Bengaluru,26.1,15,48',
    'Apr,Bengaluru,27.8,46,56',
    'May,Bengaluru,27.1,112,66',
    'Jun,Bengaluru,24.6,95,75',
  ].join('\n'),
};

const PYTHON_BOOTSTRAP_CODE = `
import sys, io, os, ast, json, base64, traceback

_pypocket_plots = []
_pypocket_mpl_patched = False

def _pypocket_patch_matplotlib():
    global _pypocket_mpl_patched
    if _pypocket_mpl_patched:
        return
    try:
        import matplotlib
        matplotlib.use('agg')
        import matplotlib.pyplot as plt
        _orig_show = plt.show
        def _custom_show(*args, **kwargs):
            for fig_num in plt.get_fignums():
                fig = plt.figure(fig_num)
                buf = io.BytesIO()
                fig.savefig(buf, format='png', dpi=130, bbox_inches='tight', facecolor='white')
                buf.seek(0)
                _pypocket_plots.append(base64.b64encode(buf.read()).decode('ascii'))
                buf.close()
            plt.close('all')
        plt.show = _custom_show
        _pypocket_mpl_patched = True
    except Exception:
        pass

def _pypocket_flush_open_figures():
    try:
        if 'matplotlib.pyplot' in sys.modules:
            import matplotlib.pyplot as plt
            if plt.get_fignums():
                for fig_num in plt.get_fignums():
                    fig = plt.figure(fig_num)
                    buf = io.BytesIO()
                    fig.savefig(buf, format='png', dpi=130, bbox_inches='tight', facecolor='white')
                    buf.seek(0)
                    _pypocket_plots.append(base64.b64encode(buf.read()).decode('ascii'))
                    buf.close()
                plt.close('all')
    except Exception:
        pass

def _pypocket_format_value(val):
    if val is None:
        return None
    # Detect pandas DataFrame or Series cleanly without HTML injection
    cls_module = getattr(type(val), '__module__', '')
    cls_name = type(val).__name__
    if cls_module.startswith('pandas') and cls_name in ('DataFrame', 'Series'):
        try:
            df = val.to_frame() if cls_name == 'Series' else val
            total_rows, total_cols = df.shape
            max_rows = 25
            max_cols = 12
            truncated = total_rows > max_rows or total_cols > max_cols
            sub = df.iloc[:max_rows, :max_cols]
            cols = [str(c) for c in sub.columns.tolist()]
            idx = [str(i) for i in sub.index.tolist()]
            rows = [[str(cell) for cell in row] for row in sub.values.tolist()]
            return {
                'kind': 'table',
                'table': {
                    'columns': cols,
                    'index': idx,
                    'rows': rows,
                    'shape': [int(total_rows), int(total_cols)],
                    'truncated': bool(truncated)
                }
            }
        except Exception:
            pass
    return {'kind': 'text', 'text': repr(val)}

def _pypocket_exec_cell(code_str, user_ns):
    global _pypocket_plots
    _pypocket_plots = []
    _pypocket_patch_matplotlib()

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout_buf, stderr_buf

    result_payload = None
    error_payload = None

    try:
        tree = ast.parse(code_str, mode='exec')
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(body=tree.body[-1].value)
            exec_body = ast.Module(body=tree.body[:-1], type_ignores=[])
            if exec_body.body:
                exec(compile(exec_body, '<cell>', 'exec'), user_ns)
            val = eval(compile(last_expr, '<cell>', 'eval'), user_ns)
            _pypocket_patch_matplotlib()
            result_payload = _pypocket_format_value(val)
        else:
            exec(compile(tree, '<cell>', 'exec'), user_ns)
            _pypocket_patch_matplotlib()
        _pypocket_flush_open_figures()
    except Exception as exc:
        error_payload = {
            'ename': type(exc).__name__,
            'evalue': str(exc),
            'traceback': traceback.format_exc()
        }
    finally:
        sys.stdout, sys.stderr = old_out, old_err

    return json.dumps({
        'stdout': stdout_buf.getvalue(),
        'stderr': stderr_buf.getvalue(),
        'result': result_payload,
        'images': _pypocket_plots,
        'error': error_payload,
    })

_pypocket_user_ns = {'__name__': '__main__'}
`;

type StatusListener = (status: RuntimeStatus, detail?: string) => void;

class PythonRuntimeService {
  private pyodide: PyodideInterface | null = null;
  private bootPromise: Promise<PyodideInterface> | null = null;
  private status: RuntimeStatus = 'idle';
  private statusDetail = '';
  private listeners = new Set<StatusListener>();
  private installedPackages = new Set<string>(['python-stdlib']);
  private packageListeners = new Set<(pkgs: string[]) => void>();

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.status, this.statusDetail);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribePackages(listener: (pkgs: string[]) => void): () => void {
    this.packageListeners.add(listener);
    listener(this.getInstalledPackages());
    return () => {
      this.packageListeners.delete(listener);
    };
  }

  public getInstalledPackages(): string[] {
    return Array.from(this.installedPackages).sort();
  }

  private markPackageInstalled(pkg: string) {
    this.installedPackages.add(pkg.toLowerCase());
    const list = this.getInstalledPackages();
    this.packageListeners.forEach((fn) => fn(list));
  }

  private setStatus(status: RuntimeStatus, detail = '') {
    this.status = status;
    this.statusDetail = detail;
    this.listeners.forEach((fn) => fn(status, detail));
  }

  public getStatus(): { status: RuntimeStatus; detail: string } {
    return { status: this.status, detail: this.statusDetail };
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.loadPyodide) {
        resolve();
        return;
      }
      const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Python engine script.')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Network error while loading Python runtime. Check your connection and retry.'));
      document.head.appendChild(script);
    });
  }

  public async ensureReady(): Promise<PyodideInterface> {
    if (this.pyodide) return this.pyodide;
    if (this.bootPromise) return this.bootPromise;

    this.bootPromise = (async () => {
      try {
        this.setStatus('loading', 'Starting Python 3.12 WebAssembly runtime...');
        await this.loadScript(`${PYODIDE_CDN}pyodide.js`);
        if (!window.loadPyodide) {
          throw new Error('Python runtime loader unavailable.');
        }

        const instance = await window.loadPyodide({ indexURL: PYODIDE_CDN });

        // Set up working directory and sample CSV datasets
        try {
          instance.FS.mkdir('/home/pyodide/datasets');
        } catch {
          // Directory may already exist
        }
        instance.FS.chdir('/home/pyodide');

        for (const [filename, csvContent] of Object.entries(SAMPLE_DATASETS)) {
          instance.FS.writeFile(`/home/pyodide/datasets/${filename}`, csvContent);
        }

        // Write a starter analysis script for terminal practice
        instance.FS.writeFile(
          '/home/pyodide/hello_data.py',
          [
            'import pandas as pd',
            'df = pd.read_csv("datasets/sales_data.csv")',
            'print("Rows:", len(df), "| Total Revenue: $" + f"{df[\'revenue\'].sum():,.2f}")',
            'print(df.groupby("region")["revenue"].sum())',
          ].join('\n')
        );

        await instance.runPythonAsync(PYTHON_BOOTSTRAP_CODE);
        this.pyodide = instance;
        this.setStatus('ready', 'Python 3 ready');
        return instance;
      } catch (err) {
        this.bootPromise = null;
        const msg = err instanceof Error ? err.message : 'Failed to initialize Python runtime.';
        this.setStatus('error', msg);
        throw err;
      }
    })();

    return this.bootPromise;
  }

  private async prepareImportsAndMagics(pyodide: PyodideInterface, rawCode: string): Promise<{
    cleanedCode: string;
    magicLogs: string[];
    measureTime: boolean;
  }> {
    const lines = rawCode.split('\n');
    const keptLines: string[] = [];
    const magicLogs: string[] = [];
    let measureTime = false;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed === '%%time' && i === 0) {
        measureTime = true;
        continue;
      }
      if (trimmed.startsWith('%time ')) {
        measureTime = true;
        keptLines.push(lines[i].replace('%time ', ''));
        continue;
      }
      if (trimmed.startsWith('%matplotlib') || trimmed.startsWith('#%')) {
        continue;
      }
      if (trimmed.startsWith('!pip install ') || trimmed.startsWith('%pip install ')) {
        const pkgArgs = trimmed
          .replace(/^(!|%)(pip)\s+install\s+/, '')
          .split(/\s+/)
          .filter((p) => p && !p.startsWith('-'));
        for (const pkg of pkgArgs) {
          this.setStatus('installing', `Installing ${pkg}...`);
          await this.installPackage(pkg);
          magicLogs.push(`Successfully installed ${pkg}`);
        }
        continue;
      }
      if (trimmed.startsWith('!')) {
        const shellCmd = trimmed.slice(1).trim();
        const shellOut = await this.runShellCommand(shellCmd);
        if (shellOut.stdout) magicLogs.push(shellOut.stdout.trimEnd());
        if (shellOut.stderr) magicLogs.push(shellOut.stderr.trimEnd());
        continue;
      }
      keptLines.push(lines[i]);
    }

    const cleanedCode = keptLines.join('\n');

    if (cleanedCode.trim()) {
      // Detect built-in Pyodide packages from imports
      const needsNumpy = /\b(numpy|np)\b/.test(cleanedCode);
      const needsPandas = /\b(pandas|pd)\b/.test(cleanedCode);
      const needsMpl = /\b(matplotlib|plt)\b/.test(cleanedCode);
      const needsScipy = /\bscipy\b/.test(cleanedCode);

      const pkgsToLoad: string[] = [];
      if (needsNumpy && !this.installedPackages.has('numpy')) pkgsToLoad.push('numpy');
      if (needsPandas && !this.installedPackages.has('pandas')) pkgsToLoad.push('pandas');
      if (needsMpl && !this.installedPackages.has('matplotlib')) pkgsToLoad.push('matplotlib');
      if (needsScipy && !this.installedPackages.has('scipy')) pkgsToLoad.push('scipy');

      if (pkgsToLoad.length > 0) {
        this.setStatus('installing', `Loading ${pkgsToLoad.join(', ')}...`);
        await pyodide.loadPackage(pkgsToLoad);
        pkgsToLoad.forEach((p) => this.markPackageInstalled(p));
      }

      try {
        await pyodide.loadPackagesFromImports(cleanedCode);
      } catch {
        // Ignore unknown dynamic imports; Python runtime will report clear ModuleNotFoundError if missing
      }
    }

    return { cleanedCode, magicLogs, measureTime };
  }

  public async installPackage(pkgName: string, sourceHint?: 'pyodide' | 'pypi'): Promise<string> {
    const pyodide = await this.ensureReady();
    const cleanPkg = pkgName.trim();
    if (!cleanPkg) return 'Specify a package name, e.g. pip install seaborn';

    const lowerPkg = cleanPkg.toLowerCase();
    const builtInKnown = [
      'numpy', 'pandas', 'matplotlib', 'scipy', 'scikit-learn', 'statsmodels',
      'micropip', 'sympy', 'networkx', 'pillow', 'openpyxl', 'beautifulsoup4',
      'lxml', 'sqlalchemy', 'pydantic', 'pytest', 'rich', 'xlrd', 'pyarrow',
    ];
    this.setStatus('installing', `Installing ${cleanPkg}...`);
    try {
      if (sourceHint === 'pyodide' || builtInKnown.includes(lowerPkg)) {
        try {
          await pyodide.loadPackage(lowerPkg);
          this.markPackageInstalled(lowerPkg);
          this.setStatus('ready', 'Python 3 ready');
          return `Installed ${cleanPkg} (Pyodide WebAssembly build).`;
        } catch (pyodideErr) {
          if (sourceHint === 'pyodide') throw pyodideErr;
        }
      }
      if (!this.installedPackages.has('micropip')) {
        await pyodide.loadPackage('micropip');
        this.markPackageInstalled('micropip');
      }
      await pyodide.runPythonAsync(
        `import micropip\nawait micropip.install(${JSON.stringify(cleanPkg)})`
      );
      this.markPackageInstalled(lowerPkg);
      this.setStatus('ready', 'Python 3 ready');
      return `Successfully installed ${cleanPkg} via micropip.`;
    } catch (err) {
      this.setStatus('ready', 'Python 3 ready');
      throw err;
    }
  }

  public async runCell(rawCode: string): Promise<{ outputs: CellOutput[]; durationMs: number }> {
    const started = performance.now();
    const pyodide = await this.ensureReady();
    this.setStatus('running', 'Executing cell...');

    try {
      const { cleanedCode, magicLogs, measureTime } = await this.prepareImportsAndMagics(pyodide, rawCode);
      const outputs: CellOutput[] = [];

      if (magicLogs.length > 0) {
        outputs.push({
          id: crypto.randomUUID(),
          output_type: 'stream',
          name: 'stdout',
          text: magicLogs.join('\n') + '\n',
        });
      }

      if (cleanedCode.trim()) {
        pyodide.globals.set('_pypocket_pending_code', cleanedCode);
        const rawJson = (await pyodide.runPythonAsync(
          '_pypocket_exec_cell(_pypocket_pending_code, _pypocket_user_ns)'
        )) as string;
        const parsed = JSON.parse(rawJson) as {
          stdout: string;
          stderr: string;
          result: { kind: 'table'; table: TableOutputData } | { kind: 'text'; text: string } | null;
          images: string[];
          error: { ename: string; evalue: string; traceback: string } | null;
        };

        if (parsed.stdout) {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'stream',
            name: 'stdout',
            text: parsed.stdout,
          });
        }
        if (parsed.stderr) {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'stream',
            name: 'stderr',
            text: parsed.stderr,
          });
        }
        for (const base64 of parsed.images) {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'image',
            mimeType: 'image/png',
            base64,
          });
        }
        if (parsed.result) {
          if (parsed.result.kind === 'table') {
            outputs.push({
              id: crypto.randomUUID(),
              output_type: 'execute_result',
              table: parsed.result.table,
            });
          } else if (parsed.result.kind === 'text') {
            outputs.push({
              id: crypto.randomUUID(),
              output_type: 'execute_result',
              text: parsed.result.text,
            });
          }
        }
        if (parsed.error) {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'error',
            ename: parsed.error.ename,
            evalue: parsed.error.evalue,
            traceback: parsed.error.traceback,
          });
        }
      }

      const durationMs = Math.round(performance.now() - started);
      if (measureTime) {
        outputs.push({
          id: crypto.randomUUID(),
          output_type: 'stream',
          name: 'stdout',
          text: `Wall time: ${durationMs} ms\n`,
        });
      }

      this.setStatus('ready', 'Python 3 ready');
      return { outputs, durationMs };
    } catch (err) {
      this.setStatus('ready', 'Python 3 ready');
      const message = err instanceof Error ? err.message : String(err);
      return {
        outputs: [
          {
            id: crypto.randomUUID(),
            output_type: 'error',
            ename: 'RuntimeError',
            evalue: message,
            traceback: message,
          },
        ],
        durationMs: Math.round(performance.now() - started),
      };
    }
  }

  public async runShellCommand(commandLine: string): Promise<{
    stdout?: string;
    stderr?: string;
    table?: TableOutputData;
    imageBase64?: string;
    cwd: string;
    clearRequested?: boolean;
  }> {
    const pyodide = await this.ensureReady();
    const trimmed = commandLine.trim();
    const cwd = pyodide.FS.cwd();

    if (!trimmed) {
      return { cwd };
    }

    if (trimmed === 'clear' || trimmed === 'cls') {
      return { cwd, clearRequested: true };
    }

    if (trimmed === 'help') {
      return {
        cwd,
        stdout: [
          'Available terminal commands:',
          '  ls [dir]           List files in workspace',
          '  pwd                Print current directory',
          '  cd <dir>           Change directory',
          '  cat <file>         Show full file contents',
          '  head <file>        Show first 10 lines of a CSV/script',
          '  touch <file>       Create an empty file',
          '  mkdir <dir>        Create a folder',
          '  rm <file>          Delete a file',
          '  python <file.py>   Run a Python script file',
          '  pip install <pkg>  Install a Python package (pandas, seaborn, etc.)',
          '  pip list           Show loaded packages',
          '  clear              Clear terminal output',
          'Tip: Switch to ">>> Python" mode to evaluate Python expressions directly.',
        ].join('\n'),
      };
    }

    const parts = trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
    const cmd = parts[0];
    const args = parts.slice(1).map((a) => a.replace(/^["']|["']$/g, ''));

    try {
      if (cmd === 'pwd') {
        return { cwd, stdout: pyodide.FS.cwd() };
      }

      if (cmd === 'cd') {
        const target = args[0] || '/home/pyodide';
        const resolved = target.startsWith('/') ? target : `${pyodide.FS.cwd()}/${target}`;
        pyodide.FS.chdir(resolved);
        return { cwd: pyodide.FS.cwd() };
      }

      if (cmd === 'ls') {
        const target = args[0] && !args[0].startsWith('-') ? args[0] : pyodide.FS.cwd();
        const entries = pyodide.FS.readdir(target).filter((n) => n !== '.' && n !== '..');
        const formatted = entries.map((name) => {
          const fullPath = `${target === '/' ? '' : target}/${name}`;
          const st = pyodide.FS.stat(fullPath);
          const isDir = pyodide.FS.isDir(st.mode);
          return isDir ? `${name}/` : `${name}  (${st.size} B)`;
        });
        return { cwd, stdout: formatted.length ? formatted.join('\n') : '(empty directory)' };
      }

      if (cmd === 'cat' || cmd === 'head') {
        const file = args[0];
        if (!file) return { cwd, stderr: `Usage: ${cmd} <filename>` };
        const fullPath = file.startsWith('/') ? file : `${pyodide.FS.cwd()}/${file}`;
        const text = pyodide.FS.readFile(fullPath, { encoding: 'utf8' }) as string;
        if (cmd === 'head') {
          return { cwd, stdout: text.split('\n').slice(0, 10).join('\n') };
        }
        return { cwd, stdout: text };
      }

      if (cmd === 'touch') {
        const file = args[0];
        if (!file) return { cwd, stderr: 'Usage: touch <filename>' };
        const fullPath = file.startsWith('/') ? file : `${pyodide.FS.cwd()}/${file}`;
        pyodide.FS.writeFile(fullPath, '');
        return { cwd, stdout: `Created ${file}` };
      }

      if (cmd === 'mkdir') {
        const dir = args[0];
        if (!dir) return { cwd, stderr: 'Usage: mkdir <dirname>' };
        const fullPath = dir.startsWith('/') ? dir : `${pyodide.FS.cwd()}/${dir}`;
        pyodide.FS.mkdir(fullPath);
        return { cwd, stdout: `Created directory ${dir}` };
      }

      if (cmd === 'rm') {
        const file = args[0];
        if (!file) return { cwd, stderr: 'Usage: rm <filename>' };
        const fullPath = file.startsWith('/') ? file : `${pyodide.FS.cwd()}/${file}`;
        pyodide.FS.unlink(fullPath);
        return { cwd, stdout: `Removed ${file}` };
      }

      if (cmd === 'pip') {
        if (args[0] === 'list') {
          return {
            cwd,
            stdout: Array.from(this.installedPackages).sort().join('\n'),
          };
        }
        if (args[0] === 'install' && args[1]) {
          const msg = await this.installPackage(args[1]);
          return { cwd, stdout: msg };
        }
        return { cwd, stderr: 'Supported pip commands: pip install <package>, pip list' };
      }

      if (cmd === 'python' || cmd === 'python3') {
        if (args[0] === '-c' && args[1]) {
          const res = await this.runCell(args[1]);
          return this.flattenCellOutputs(res.outputs, cwd);
        }
        if (args[0]) {
          const fullPath = args[0].startsWith('/') ? args[0] : `${pyodide.FS.cwd()}/${args[0]}`;
          const scriptText = pyodide.FS.readFile(fullPath, { encoding: 'utf8' }) as string;
          const res = await this.runCell(scriptText);
          return this.flattenCellOutputs(res.outputs, cwd);
        }
        return { cwd, stderr: 'Usage: python <script.py> or python -c "print(1+1)"' };
      }

      // Fallback: if the user typed a Python expression/statement while in shell mode
      return {
        cwd,
        stderr: `Command not found: ${cmd}. Type "help" for shell commands, or switch to Python REPL mode.`,
      };
    } catch (err) {
      return {
        cwd,
        stderr: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public async runPythonRepl(code: string): Promise<{
    stdout?: string;
    stderr?: string;
    table?: TableOutputData;
    imageBase64?: string;
    cwd: string;
  }> {
    const pyodide = await this.ensureReady();
    const res = await this.runCell(code);
    return this.flattenCellOutputs(res.outputs, pyodide.FS.cwd());
  }

  private flattenCellOutputs(outputs: CellOutput[], cwd: string) {
    const stdoutParts: string[] = [];
    const stderrParts: string[] = [];
    let table: TableOutputData | undefined;
    let imageBase64: string | undefined;

    for (const out of outputs) {
      if (out.output_type === 'stream') {
        if (out.name === 'stdout') stdoutParts.push(out.text);
        else stderrParts.push(out.text);
      } else if (out.output_type === 'execute_result') {
        if (out.table) table = out.table;
        if (out.text) stdoutParts.push(out.text);
      } else if (out.output_type === 'image') {
        imageBase64 = out.base64;
      } else if (out.output_type === 'error') {
        stderrParts.push(out.traceback || `${out.ename}: ${out.evalue}`);
      }
    }

    return {
      cwd,
      stdout: stdoutParts.join('\n').trimEnd() || undefined,
      stderr: stderrParts.join('\n').trimEnd() || undefined,
      table,
      imageBase64,
    };
  }

  public async listFiles(dirPath = '/home/pyodide'): Promise<VirtualFileEntry[]> {
    const pyodide = await this.ensureReady();
    const entries = pyodide.FS.readdir(dirPath).filter((n) => n !== '.' && n !== '..');
    return entries
      .map((name) => {
        const fullPath = `${dirPath === '/' ? '' : dirPath}/${name}`;
        const st = pyodide.FS.stat(fullPath);
        return {
          name,
          path: fullPath,
          isDir: pyodide.FS.isDir(st.mode),
          size: st.size,
        };
      })
      .sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
  }

  public async readFile(filePath: string): Promise<string> {
    const pyodide = await this.ensureReady();
    return pyodide.FS.readFile(filePath, { encoding: 'utf8' }) as string;
  }

  public async writeFile(filePath: string, content: string): Promise<void> {
    const pyodide = await this.ensureReady();
    pyodide.FS.writeFile(filePath, content);
  }

  public async deleteFile(filePath: string): Promise<void> {
    const pyodide = await this.ensureReady();
    pyodide.FS.unlink(filePath);
  }

  public async resetKernel(): Promise<void> {
    if (!this.pyodide) return;
    this.setStatus('loading', 'Restarting Python kernel...');
    await this.pyodide.runPythonAsync('_pypocket_user_ns = {"__name__": "__main__"}');
    this.setStatus('ready', 'Python 3 kernel restarted');
  }

  public async getWorkspaceContextForDiagnosis(): Promise<{
    variables: string[];
    dataframeColumns: Record<string, string[]>;
    files: string[];
  }> {
    if (!this.pyodide) {
      return { variables: [], dataframeColumns: {}, files: [] };
    }
    try {
      const jsonStr = (await this.pyodide.runPythonAsync(`
import json as _diag_json, os as _diag_os
_diag_vars = [k for k in _pypocket_user_ns.keys() if not k.startswith('_')]
_diag_cols = {}
for _k in _diag_vars:
    _v = _pypocket_user_ns.get(_k)
    if getattr(type(_v), '__module__', '').startswith('pandas') and type(_v).__name__ == 'DataFrame':
        try:
            _diag_cols[_k] = [str(c) for c in _v.columns.tolist()[:40]]
        except Exception:
            pass
_diag_files = []
for _root, _dirs, _fnames in _diag_os.walk('/home/pyodide'):
    for _fn in _fnames:
        _full = _diag_os.path.join(_root, _fn)
        _diag_files.append(_full.replace('/home/pyodide/', ''))
_diag_json.dumps({'variables': _diag_vars[:60], 'dataframeColumns': _diag_cols, 'files': _diag_files[:40]})
`)) as string;
      return JSON.parse(jsonStr);
    } catch {
      return { variables: [], dataframeColumns: {}, files: [] };
    }
  }

  public async checkCellSyntax(rawCode: string): Promise<{
    ok: boolean;
    ename?: string;
    evalue?: string;
    lineNumber?: number;
  }> {
    const pyodide = await this.ensureReady();
    const cleaned = rawCode
      .split('\n')
      .map((l) => (l.trim().startsWith('!') || l.trim().startsWith('%') ? '' : l))
      .join('\n');
    if (!cleaned.trim()) return { ok: true };
    try {
      pyodide.globals.set('_pypocket_check_src', cleaned);
      const resJson = (await pyodide.runPythonAsync(`
import ast as _chk_ast, json as _chk_json
try:
    _chk_ast.parse(_pypocket_check_src, mode='exec')
    _chk_out = {'ok': True}
except SyntaxError as _e:
    _chk_out = {'ok': False, 'ename': type(_e).__name__, 'evalue': str(_e.msg or _e), 'lineNumber': _e.lineno}
_chk_json.dumps(_chk_out)
`)) as string;
      return JSON.parse(resJson);
    } catch {
      return { ok: true };
    }
  }
}

export const pythonRuntime = new PythonRuntimeService();
