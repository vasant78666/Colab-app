import type { CellOutput, NotebookCell, NotebookDocument } from '../types/notebook';

interface RawIpynbCell {
  cell_type?: string;
  source?: string | string[];
  execution_count?: number | null;
  outputs?: Array<{
    output_type?: string;
    name?: string;
    text?: string | string[];
    data?: Record<string, string | string[]>;
    ename?: string;
    evalue?: string;
    traceback?: string[];
  }>;
}

interface RawIpynb {
  nbformat?: number;
  nbformat_minor?: number;
  metadata?: {
    colab?: { name?: string };
    kernelspec?: { display_name?: string; name?: string };
  };
  cells?: RawIpynbCell[];
}

function joinLines(val: string | string[] | undefined): string {
  if (!val) return '';
  return Array.isArray(val) ? val.join('') : val;
}

export function parseIpynb(rawJson: string, fallbackTitle = 'Imported Colab Notebook'): NotebookDocument {
  const parsed = JSON.parse(rawJson) as RawIpynb;
  if (!parsed || !Array.isArray(parsed.cells)) {
    throw new Error('Invalid .ipynb file: missing "cells" array.');
  }

  const title = parsed.metadata?.colab?.name?.replace(/\.ipynb$/i, '') || fallbackTitle;

  const cells: NotebookCell[] = parsed.cells.map((rawCell) => {
    const cellType = rawCell.cell_type === 'markdown' ? 'markdown' : 'code';
    const outputs: CellOutput[] = [];

    if (cellType === 'code' && Array.isArray(rawCell.outputs)) {
      for (const out of rawCell.outputs) {
        if (out.output_type === 'stream') {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'stream',
            name: out.name === 'stderr' ? 'stderr' : 'stdout',
            text: joinLines(out.text),
          });
        } else if (out.output_type === 'execute_result' || out.output_type === 'display_data') {
          const png = out.data?.['image/png'];
          const plain = out.data?.['text/plain'];
          if (png) {
            outputs.push({
              id: crypto.randomUUID(),
              output_type: 'image',
              mimeType: 'image/png',
              base64: joinLines(png).trim(),
            });
          } else if (plain) {
            outputs.push({
              id: crypto.randomUUID(),
              output_type: 'execute_result',
              text: joinLines(plain),
            });
          }
        } else if (out.output_type === 'error') {
          outputs.push({
            id: crypto.randomUUID(),
            output_type: 'error',
            ename: out.ename || 'Error',
            evalue: out.evalue || '',
            traceback: Array.isArray(out.traceback) ? out.traceback.join('\n') : '',
          });
        }
      }
    }

    return {
      id: crypto.randomUUID(),
      cell_type: cellType,
      source: joinLines(rawCell.source),
      execution_count: typeof rawCell.execution_count === 'number' ? rawCell.execution_count : null,
      outputs,
    };
  });

  if (cells.length === 0) {
    cells.push({
      id: crypto.randomUUID(),
      cell_type: 'code',
      source: '# Empty notebook imported\nprint("Ready to run Python!")',
      execution_count: null,
      outputs: [],
    });
  }

  return {
    id: `nb-${crypto.randomUUID().slice(0, 8)}`,
    title,
    category: 'imported',
    description: 'Google Colab (.ipynb) notebook imported for mobile execution.',
    cells,
    updatedAt: Date.now(),
  };
}

export function serializeIpynb(doc: NotebookDocument): string {
  const nb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        name: `${doc.title}.ipynb`,
        provenance: [],
      },
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3',
      },
      language_info: {
        name: 'python',
      },
    },
    cells: doc.cells.map((cell) => {
      const sourceLines = cell.source
        ? cell.source.split('\n').map((line, idx, arr) => (idx < arr.length - 1 ? `${line}\n` : line))
        : [];

      if (cell.cell_type === 'markdown') {
        return {
          cell_type: 'markdown',
          metadata: {},
          source: sourceLines,
        };
      }

      const rawOutputs = cell.outputs.map((out) => {
        if (out.output_type === 'stream') {
          return {
            output_type: 'stream',
            name: out.name,
            text: [out.text],
          };
        }
        if (out.output_type === 'image') {
          return {
            output_type: 'display_data',
            data: {
              'image/png': out.base64,
              'text/plain': ['<Figure size>'],
            },
            metadata: {},
          };
        }
        if (out.output_type === 'execute_result') {
          const textVal = out.table
            ? `[DataFrame ${out.table.shape[0]}x${out.table.shape[1]}]`
            : out.text || '';
          return {
            output_type: 'execute_result',
            execution_count: cell.execution_count ?? 1,
            data: {
              'text/plain': [textVal],
            },
            metadata: {},
          };
        }
        return {
          output_type: 'error',
          ename: out.ename,
          evalue: out.evalue,
          traceback: [out.traceback],
        };
      });

      return {
        cell_type: 'code',
        execution_count: cell.execution_count,
        metadata: {},
        outputs: rawOutputs,
        source: sourceLines,
      };
    }),
  };

  return JSON.stringify(nb, null, 2);
}

export function normalizeColabOrGithubUrl(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  // Convert github.com blob URL to raw.githubusercontent.com
  const githubBlob = trimmed.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (githubBlob) {
    return `https://raw.githubusercontent.com/${githubBlob[1]}/${githubBlob[2]}/${githubBlob[3]}`;
  }
  // Convert colab.research.google.com/github/... URL to raw.githubusercontent.com
  const colabGithub = trimmed.match(/^https?:\/\/colab\.research\.google\.com\/github\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (colabGithub) {
    return `https://raw.githubusercontent.com/${colabGithub[1]}/${colabGithub[2]}/${colabGithub[3]}`;
  }
  return trimmed;
}
