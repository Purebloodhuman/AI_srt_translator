import { useState, useRef, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import TimestampEditor from './TimestampEditor';
import { Clock, Trash2, Plus, ArrowUp, ArrowDown } from 'lucide-react';



export default function SubtitleRow({ originalSub, translatedSub, blockNumber, index, targetLanguage }) {
  const { dispatch } = useApp();
  const [showTimestamp, setShowTimestamp] = useState(false);
  const textareaRef = useRef(null);
  const enTextareaRef = useRef(null);

  // useLayoutEffect fires synchronously after DOM paint so scrollHeight is always correct.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    }
  }, [translatedSub?.text, showTimestamp]);

  useLayoutEffect(() => {
    const el = enTextareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
    }
  }, [originalSub?.text, showTimestamp]);

  const updateText = (text) => {
    dispatch({
      type: 'UPDATE_TRANSLATED_SUBTITLE',
      payload: { id: translatedSub.id, changes: { text } },
    });
  };

  const updateOriginalText = (text) => {
    dispatch({
      type: 'UPDATE_ORIGINAL_SUBTITLE',
      payload: { id: originalSub.id, changes: { text } },
    });
  };

  const handleDelete = () => {
    if (confirm('Delete this subtitle?')) {
      dispatch({ type: 'DELETE_SUBTITLE', payload: translatedSub.id });
    }
  };

  const handleAddAbove = () => {
    dispatch({ type: 'ADD_SUBTITLE_ABOVE', payload: translatedSub.id });
  };

  const handleAddBelow = () => {
    dispatch({ type: 'ADD_SUBTITLE_BELOW', payload: translatedSub.id });
  };

  if (!originalSub || !translatedSub) return null;  // guard AFTER all hooks

  return (
    <div
      className="subtitle-row rounded-2xl p-4 animate-fade-in"
      style={{ animationDelay: `${Math.min(index * 0.02, 0.3)}s`, opacity: 0 }}
    >
      {/* Header row */}
      <div className="flex items-center gap-3 mb-3">
        <span className="w-8 h-8 rounded-lg bg-[var(--color-surface-3)] flex items-center justify-center text-xs font-bold text-[var(--color-text-dim)] shrink-0">
          {blockNumber}
        </span>
        <button
          onClick={() => setShowTimestamp((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-dim)] hover:text-[var(--color-violet-light)] transition-colors"
          id={`ts-toggle-${originalSub.id}`}
        >
          <Clock size={12} />
          {translatedSub.startTime} → {translatedSub.endTime}
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button 
            onClick={(e) => { e.stopPropagation(); handleAddAbove(); }}
            className="flex items-center text-[var(--color-text-dim)] hover:text-emerald-400 p-1 transition-colors bg-[var(--color-surface-2)] rounded hover:bg-[var(--color-surface-3)]" 
            title="Add empty subtitle above"
          >
            <ArrowUp size={10} className="mr-[1px]" />
            <Plus size={14} />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); handleAddBelow(); }}
            className="flex items-center text-[var(--color-text-dim)] hover:text-emerald-400 p-1 transition-colors bg-[var(--color-surface-2)] rounded hover:bg-[var(--color-surface-3)]" 
            title="Add empty subtitle below"
          >
            <ArrowDown size={10} className="mr-[1px]" />
            <Plus size={14} />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); handleDelete(); }}
            className="text-[var(--color-text-dim)] hover:text-red-400 p-1 transition-colors bg-[var(--color-surface-2)] rounded hover:bg-[var(--color-surface-3)]" 
            title="Delete subtitle"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Timestamp editor (expandable) */}
      {showTimestamp && (
        <TimestampEditor
          subtitle={translatedSub}
          englishSubtitleId={originalSub?.id}
          onClose={() => setShowTimestamp(false)}
        />
      )}

      {/* Desktop: two-column layout | Mobile: stacked */}
      <div className="mt-3 flex flex-col md:flex-row gap-3">
        {/* Original (editable) */}
        <div className="flex-1 p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] focus-within:border-[var(--color-violet)] focus-within:shadow-[0_0_0_2px_rgba(124,58,237,0.12)] transition-all">
          <p className="text-xs font-semibold text-[var(--color-text-dim)] mb-2 uppercase tracking-wide">
            Original
          </p>
          <textarea
            ref={enTextareaRef}
            value={originalSub.text}
            onChange={(e) => updateOriginalText(e.target.value)}
            className="w-full bg-transparent text-sm text-[var(--color-text)] leading-relaxed resize-none outline-none placeholder:text-[var(--color-text-dim)] overflow-hidden"
            placeholder="Original text..."
            id={`en-text-${originalSub.id}`}
            rows={1}
          />
        </div>

        {/* Translation (editable) */}
        <div className="flex-1 p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] focus-within:border-[var(--color-violet)] focus-within:shadow-[0_0_0_2px_rgba(124,58,237,0.12)] transition-all">
          <p className="text-xs font-semibold text-[var(--color-violet-light)] mb-2 uppercase tracking-wide">
            {targetLanguage || 'Translation'}
          </p>
          <textarea
            ref={textareaRef}
            value={translatedSub.text}
            onChange={(e) => updateText(e.target.value)}
            className={`w-full bg-transparent text-sm text-[var(--color-text)] ${targetLanguage?.toLowerCase().includes('myanmar') ? 'font-myanmar' : ''} leading-relaxed resize-none outline-none placeholder:text-[var(--color-text-dim)] overflow-hidden`}
            placeholder="Translation..."
            id={`mm-text-${translatedSub.id}`}
            rows={1}
          />
        </div>
      </div>
    </div>
  );
}
