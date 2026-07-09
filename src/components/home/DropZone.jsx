import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X } from 'lucide-react';
import { parseSRT } from '../../utils/srtParser';
import { useApp } from '../../context/AppContext';
import toast from 'react-hot-toast';

export default function DropZone() {
  const { state, dispatch } = useApp();
  const [isDragging, setIsDragging] = useState(false);

  const onDrop = useCallback(
    (accepted) => {
      const file = accepted[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const subtitles = parseSRT(e.target.result);
          if (subtitles.length === 0) {
            toast.error('No subtitles found in this file.');
            return;
          }
          dispatch({
            type: 'SET_ORIGINAL_SUBTITLES',
            payload: { subtitles, fileName: file.name },
          });
          toast.success(`Loaded ${subtitles.length} subtitles from "${file.name}"`);
        } catch {
          toast.error('Failed to parse SRT file. Please check the file format.');
        }
      };
      reader.readAsText(file, 'utf-8');
    },
    [dispatch]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/plain': ['.srt'] },
    maxFiles: 1,
    onDragEnter: () => setIsDragging(true),
    onDragLeave: () => setIsDragging(false),
    onDropAccepted: () => setIsDragging(false),
    onDropRejected: () => {
      setIsDragging(false);
      toast.error('Please upload a valid .srt file.');
    },
  });

  const clearFile = (e) => {
    e.stopPropagation();
    dispatch({ type: 'SET_ORIGINAL_SUBTITLES', payload: { subtitles: [], fileName: '' } });
  };

  const hasFile = state.originalSubtitles.length > 0;

  return (
    <div
      {...getRootProps()}
      className={`relative rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all duration-300 ${
        isDragActive || isDragging
          ? 'dropzone-active'
          : hasFile
          ? 'border-emerald-500/50 bg-emerald-500/5'
          : 'border-[var(--color-border-light)] hover:border-[var(--color-violet)] hover:bg-violet-500/5'
      }`}
      id="dropzone-area"
    >
      <input {...getInputProps()} />

      {hasFile ? (
        <div className="animate-fade-in">
          <div className="flex items-center justify-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <FileText size={24} className="text-emerald-400" />
            </div>
          </div>
          <p className="text-[var(--color-text)] font-semibold text-lg mb-1 truncate px-4">
            {state.fileName}
          </p>
          <p className="text-[var(--color-text-muted)] text-sm mb-4">
            {state.originalSubtitles.length} subtitles loaded
          </p>
          <button
            onClick={clearFile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl btn-ghost text-sm"
            id="clear-file-btn"
          >
            <X size={14} />
            Remove file
          </button>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-center mb-4">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                isDragActive
                  ? 'bg-violet-500/20 scale-110'
                  : 'bg-[var(--color-surface-3)]'
              }`}
            >
              <Upload
                size={28}
                className={isDragActive ? 'text-violet-400' : 'text-[var(--color-text-muted)]'}
              />
            </div>
          </div>
          <p className="text-[var(--color-text)] font-semibold text-lg mb-2">
            {isDragActive ? 'Drop it here!' : 'Drop your SRT file here'}
          </p>
          <p className="text-[var(--color-text-muted)] text-sm">
            or{' '}
            <span className="text-[var(--color-violet-light)] underline underline-offset-2 cursor-pointer">
              browse to upload
            </span>
          </p>
          <p className="text-[var(--color-text-dim)] text-xs mt-3">Supports .srt files only</p>
        </div>
      )}
    </div>
  );
}
