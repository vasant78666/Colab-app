export type CellType = 'code' | 'markdown';

export interface TableOutputData {
  columns: string[];
  index: string[];
  rows: string[][];
  shape: [number, number];
  truncated: boolean;
}

export type CellOutput =
  | {
      id: string;
      output_type: 'stream';
      name: 'stdout' | 'stderr';
      text: string;
    }
  | {
      id: string;
      output_type: 'execute_result';
      text?: string;
      table?: TableOutputData;
    }
  | {
      id: string;
      output_type: 'image';
      mimeType: 'image/png';
      base64: string;
    }
  | {
      id: string;
      output_type: 'error';
      ename: string;
      evalue: string;
      traceback: string;
    };

export interface NotebookCell {
  id: string;
  cell_type: CellType;
  source: string;
  execution_count: number | null;
  outputs: CellOutput[];
  isRunning?: boolean;
  lastRunMs?: number;
}

export interface NotebookDocument {
  id: string;
  title: string;
  category: 'curriculum' | 'imported' | 'scratch';
  lessonNumber?: number;
  description: string;
  estimatedMinutes?: number;
  cells: NotebookCell[];
  updatedAt: number;
  completed?: boolean;
}

export interface VirtualFileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
}

export interface TerminalEntry {
  id: string;
  mode: 'shell' | 'python';
  command: string;
  stdout?: string;
  stderr?: string;
  table?: TableOutputData;
  imageBase64?: string;
  cwd: string;
  timestamp: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  signedInAt: number;
}

export type RuntimeStatus = 'idle' | 'loading' | 'installing' | 'ready' | 'running' | 'error';

export type ActiveTab = 'notebook' | 'learn' | 'terminal' | 'files';
