import { useState } from 'react';
import { Eye, EyeOff, Key, Plus, X, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';

function MaskedKeyInput({ value, placeholder, onChange, onRemove, id }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative flex items-center gap-2">
      <div className="relative flex-1">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="input-base w-full rounded-xl px-4 py-2.5 pr-10 text-sm font-mono"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-[var(--color-text-muted)] transition-colors"
          aria-label={show ? 'Hide key' : 'Show key'}
        >
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-[var(--color-text-dim)] hover:text-rose-400 hover:bg-rose-500/10 transition-all"
          aria-label="Remove key"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export default function ApiKeyInput() {
  const { state, dispatch } = useApp();
  const additionalKeys = state.additionalApiKeys ?? [];

  const totalKeys = [state.apiKey, ...additionalKeys].filter(Boolean).length;
  const effectiveRpm = totalKeys * (state.mode === 'quick' ? 15 : (state.advancedOptions?.rpm ?? 15));

  const updateAdditional = (keys) =>
    dispatch({ type: 'SET_ADDITIONAL_API_KEYS', payload: keys });

  const addKey = () => updateAdditional([...additionalKeys, '']);

  const setKey = (idx, val) => {
    const next = [...additionalKeys];
    next[idx] = val;
    updateAdditional(next);
  };

  const removeKey = (idx) => {
    updateAdditional(additionalKeys.filter((_, i) => i !== idx));
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <label
          htmlFor="api-key-input"
          className="flex items-center gap-2 text-sm font-medium text-[var(--color-text-muted)]"
        >
          <Key size={14} className="text-[var(--color-violet-light)]" />
          Gemini API Key{totalKeys > 1 ? 's' : ''}
        </label>

        {/* Effective RPM badge */}
        {totalKeys > 1 && (
          <span className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Zap size={10} />
            {effectiveRpm} RPM effective
          </span>
        )}
      </div>

      {/* Primary key */}
      <MaskedKeyInput
        id="api-key-input"
        value={state.apiKey}
        placeholder="AIza… (primary key)"
        onChange={(val) => dispatch({ type: 'SET_API_KEY', payload: val })}
      />

      {/* Additional keys */}
      {additionalKeys.length > 0 && (
        <div className="mt-2 space-y-2">
          {additionalKeys.map((key, idx) => (
            <MaskedKeyInput
              key={`extra-key-${idx}`}
              id={`api-key-extra-${idx}`}
              value={key}
              placeholder={`AIza… (key ${idx + 2})`}
              onChange={(val) => setKey(idx, val)}
              onRemove={() => removeKey(idx)}
            />
          ))}
        </div>
      )}

      {/* Add key button */}
      <button
        type="button"
        id="add-api-key-btn"
        onClick={addKey}
        className="mt-2 flex items-center gap-1.5 text-xs text-[var(--color-text-dim)] hover:text-[var(--color-violet-light)] transition-colors"
      >
        <Plus size={12} />
        Add another key
        <span className="text-[var(--color-text-dim)] opacity-60">
          · multiplies RPM
        </span>
      </button>

      <p className="text-xs text-[var(--color-text-dim)] mt-2">
        Stored locally in your browser. Never sent to our servers.
        {totalKeys > 1 && (
          <span className="ml-1 text-emerald-400">
            {totalKeys} keys = {totalKeys}× speed boost.
          </span>
        )}
      </p>
    </div>
  );
}
