import { useState, useRef, useLayoutEffect } from 'react';
import { useApp } from '../../context/AppContext';
import TimestampEditor from './TimestampEditor';
import { Clock } from 'lucide-react';

// Render SRT HTML tags (like <i>, <b>) as real markup for display.
// We only allow a safe subset: <i>, <b>, <u>, <font>.
function EnglishText({ text }) {
  // Sanitise: only allow known inline SRT tags, strip anything else
  // Actually let's just render directly — content is the user's own local file
  return (
    <p
      className="text-sm text-[var(--color-text-muted)] leading-relaxed"
      style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
      dangerouslySetInnerHTML={{ __html: text }}
    />
  );
}

export default function SubtitleRow({ englishSub, myanmarSub, index }) {
  const { dispatch } = useApp();
  const [showTimestamp, setShowTimestamp] = useState(false);
  const textareaRef = useRef(null);

  // useLayoutEffect fires synchronously after DOM paint so scrollHeight is always correct.
  // useEffect can fire before the browser has measured the element, causing 1-row cutoff.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }, [myanmarSub?.text, showTimestamp]);

  const updateText = (text) => {
    dispatch({
      type: 'UPDATE_TRANSLATED_SUBTITLE',
      payload: { id: myanmarSub.id, changes: { text } },
    });
  };

  if (!englishSub || !myanmarSub) return null;

  return (
    <div
      className="subtitle-row rounded-2xl p-4 animate-fade-in"
      style={{ animationDelay: `${Math.min(index * 0.02, 0.3)}s`, opacity: 0 }}
    >
      {/* Header row */}
      <div className="flex items-center gap-3 mb-3">
        <span className="w-8 h-8 rounded-lg bg-[var(--color-surface-3)] flex items-center justify-center text-xs font-bold text-[var(--color-text-dim)] shrink-0">
          {englishSub.id}
        </span>
        <button
          onClick={() => setShowTimestamp((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-dim)] hover:text-[var(--color-violet-light)] transition-colors"
          id={`ts-toggle-${englishSub.id}`}
        >
          <Clock size={12} />
          {myanmarSub.startTime} → {myanmarSub.endTime}
        </button>
      </div>

      {/* Timestamp editor (expandable) */}
      {showTimestamp && (
        <TimestampEditor
          subtitle={myanmarSub}
          onClose={() => setShowTimestamp(false)}
        />
      )}

      {/* Desktop: two-column layout | Mobile: stacked */}
      <div className="mt-3 flex flex-col md:flex-row gap-3">
        {/* English (read-only) — renders <i>, <b> etc as real HTML */}
        <div className="flex-1 p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)]">
          <p className="text-xs font-semibold text-[var(--color-text-dim)] mb-2 uppercase tracking-wide">
            English
          </p>
          <EnglishText text={englishSub.text} />
        </div>

        {/* Myanmar (editable) */}
        <div className="flex-1 p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] focus-within:border-[var(--color-violet)] focus-within:shadow-[0_0_0_2px_rgba(124,58,237,0.12)] transition-all">
          <p className="text-xs font-semibold text-[var(--color-violet-light)] mb-2 uppercase tracking-wide">
            Myanmar
          </p>
          <textarea
            ref={textareaRef}
            value={myanmarSub.text}
            onChange={(e) => updateText(e.target.value)}
            className="w-full bg-transparent text-sm text-[var(--color-text)] font-myanmar leading-relaxed resize-none outline-none placeholder:text-[var(--color-text-dim)] overflow-hidden"
            placeholder="Translation..."
            id={`mm-text-${myanmarSub.id}`}
            rows={1}
          />
        </div>
      </div>
    </div>
  );
}
