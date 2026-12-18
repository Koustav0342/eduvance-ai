import React, { useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';

export interface QueuedFileItem {
  file: File;
  year: string;
}

export const FileDropzone: React.FC<{
  queued: QueuedFileItem[];
  onAddFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  onYearChange: (index: number, year: string) => void;
  accept?: string;
  maxFiles?: number;
  disabled?: boolean;
}> = ({
  queued,
  onAddFiles,
  onRemove,
  onYearChange,
  accept = '.pdf,.docx,.png,.jpg,.jpeg,.txt',
  maxFiles = 10,
  disabled = false,
}) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = (list: FileList | null) => {
    if (!list || disabled) return;
    const arr = Array.from(list).slice(0, Math.max(0, maxFiles - queued.length));
    if (arr.length > 0) onAddFiles(arr);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all ${
          dragging
            ? 'border-violet-500 bg-violet-500/10'
            : 'border-white/15 bg-white/[0.02] hover:border-violet-500/40 hover:bg-white/[0.04]'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/10 text-violet-400">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-white">
          Drop up to {maxFiles} question papers here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Supports digital PDFs, scanned PDFs (OCR), DOCX, JPG, PNG, and TXT • Max 20 MB per file
        </p>
      </div>

      {queued.length > 0 && (
        <div className="space-y-2">
          {queued.map((item, idx) => (
            <div
              key={`${item.file.name}_${idx}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[var(--edv-bg-secondary)] px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{item.file.name}</p>
                  <p className="text-[11px] text-slate-400">{(item.file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="Year (opt)"
                  min={2005}
                  max={2030}
                  value={item.year}
                  onChange={(e) => onYearChange(idx, e.target.value)}
                  className="w-24 rounded-lg border border-white/10 bg-[var(--edv-surface)] px-2.5 py-1 text-xs text-white"
                  aria-label={`Exam year for ${item.file.name}`}
                />
                <button
                  type="button"
                  onClick={() => onRemove(idx)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  aria-label={`Remove ${item.file.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
