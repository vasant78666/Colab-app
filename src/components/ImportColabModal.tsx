import React, { useRef, useState } from 'react';
import { FileCode2, Link2, Loader2, Upload, X } from 'lucide-react';
import { normalizeColabOrGithubUrl, parseIpynb } from '../utils/ipynb';
import type { NotebookDocument } from '../types/notebook';

interface ImportColabModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (doc: NotebookDocument) => void;
}

export const ImportColabModal: React.FC<ImportColabModalProps> = ({
  open,
  onClose,
  onImported,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [jsonInput, setJsonInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const doc = parseIpynb(text, file.name.replace(/\.ipynb$/i, ''));
      onImported(doc);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse .ipynb file.');
    }
  };

  const handleFetchUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const rawUrl = normalizeColabOrGithubUrl(urlInput);
      const res = await fetch(rawUrl);
      if (!res.ok) {
        throw new Error(`Fetch failed (${res.status}). Make sure the GitHub or raw .ipynb URL is public.`);
      }
      const text = await res.text();
      const titleFromUrl = rawUrl.split('/').pop()?.replace(/\.ipynb$/i, '') || 'Colab Notebook';
      const doc = parseIpynb(text, titleFromUrl);
      onImported(doc);
      setUrlInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notebook from URL.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasteJson = () => {
    if (!jsonInput.trim()) return;
    setError(null);
    try {
      const doc = parseIpynb(jsonInput, 'Pasted Colab Notebook');
      onImported(doc);
      setJsonInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid .ipynb JSON format.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Open Google Colab Notebook
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Option 1: Local .ipynb Upload */}
        <div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[52px] px-4 rounded-xl border border-dashed border-teal-500/70 bg-teal-50/50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-200 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-teal-50 dark:hover:bg-teal-950/50"
          >
            <Upload className="w-4 h-4" />
            <span>Choose .ipynb File from Phone</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".ipynb,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>

        {/* Option 2: Colab / GitHub URL */}
        <form onSubmit={handleFetchUrl} className="space-y-2">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Or Load from Colab / GitHub Notebook URL
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://colab.research.google.com/github/..."
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:outline-none focus:border-teal-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !urlInput.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Load</span>
            </button>
          </div>
        </form>

        {/* Option 3: Paste raw .ipynb JSON */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Or Paste .ipynb JSON
          </label>
          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            rows={3}
            placeholder='{"nbformat": 4, "cells": [...]}'
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:outline-none focus:border-teal-600"
          />
          <button
            type="button"
            onClick={handlePasteJson}
            disabled={!jsonInput.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileCode2 className="w-4 h-4" />
            <span>Import Pasted Notebook</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
