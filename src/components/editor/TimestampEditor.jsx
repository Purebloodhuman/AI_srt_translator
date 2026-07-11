import { useState } from 'react';
import { shiftTimestamp } from '../../utils/srtParser';
import { useApp } from '../../context/AppContext';
import { Clock } from 'lucide-react';

const PRESETS = [-5, -1, -0.5, 0.5, 1, 5];

export default function TimestampEditor({ subtitle, englishSubtitleId, onClose }) {
  const { dispatch } = useApp();
  const [customOffset, setCustomOffset] = useState('');

  const applyOffset = (seconds) => {
    const ms = Math.round(seconds * 1000);
    const shifted = shiftTimestamp(subtitle, ms);
    // Update the translated subtitle timestamp
    dispatch({
      type: 'UPDATE_TRANSLATED_SUBTITLE',
      payload: {
        id: subtitle.id,
        changes: { startTime: shifted.startTime, endTime: shifted.endTime },
      },
    });
    // Also sync the original subtitle timestamp so seek-on-click stays accurate
    const origId = englishSubtitleId ?? subtitle.id;
    dispatch({
      type: 'UPDATE_ORIGINAL_SUBTITLE',
      payload: {
        id: origId,
        changes: { startTime: shifted.startTime, endTime: shifted.endTime },
      },
    });
  };

  const applyCustom = () => {
    const val = parseFloat(customOffset);
    if (!isNaN(val)) {
      applyOffset(val);
      setCustomOffset('');
    }
  };

  return (
    <div className="mt-2 p-3 rounded-xl bg-[var(--color-surface-3)] border border-[var(--color-border-light)] animate-fade-in">
      <div className="flex items-center gap-2 mb-3">
        <Clock size={13} className="text-[var(--color-violet-light)]" />
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">Timestamp Offset</span>
        <button onClick={onClose} className="ml-auto text-[var(--color-text-dim)] hover:text-[var(--color-text)] text-xs">✕</button>
      </div>

      {/* Current timestamps */}
      <div className="flex items-center gap-2 text-xs font-mono text-[var(--color-text-dim)] mb-3">
        <span>{subtitle.startTime}</span>
        <span>→</span>
        <span>{subtitle.endTime}</span>
      </div>

      {/* Preset buttons */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {PRESETS.map((s) => (
          <button
            key={s}
            onClick={() => applyOffset(s)}
            className={`ts-btn ${s < 0 ? 'negative' : ''}`}
            id={`ts-preset-${String(s).replace('.', '_').replace('-', 'neg')}`}
          >
            {s > 0 ? '+' : ''}{s}s
          </button>
        ))}
      </div>

      {/* Custom offset */}
      <div className="flex gap-2">
        <input
          type="number"
          step="0.1"
          value={customOffset}
          onChange={(e) => setCustomOffset(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applyCustom()}
          placeholder="e.g. -2.3"
          className="input-base flex-1 rounded-lg px-3 py-2 text-xs font-mono"
          id="ts-custom-input"
        />
        <button
          onClick={applyCustom}
          className="btn-secondary rounded-lg px-3 py-2 text-xs"
          id="ts-apply-custom"
        >
          Apply
        </button>
      </div>
    </div>
  );
}
