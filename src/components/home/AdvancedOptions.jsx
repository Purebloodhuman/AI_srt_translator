import { useApp } from '../../context/AppContext';
import { GEMINI_MODELS } from '../../config/models';
import { Layers, Gauge, Cpu, Activity, Database, Music2, Brackets, Italic } from 'lucide-react';

const toggles = [
  { key: 'enableCache', icon: Database, label: 'Translation Memory', desc: 'Skips duplicate phrases' },
  { key: 'removeSongSymbols', icon: Music2, label: 'Remove song symbols', desc: 'Strips ♪ ♫' },
  { key: 'removeBrackets', icon: Brackets, label: 'Remove bracket content', desc: 'Removes [...] and (...)' },
  { key: 'removeItalicTags', icon: Italic, label: 'Remove italic tags', desc: 'Strips <i></i> HTML tags' },
];

function NumberInput({ label, id, icon: Icon, value, onChange, min, max, step = 1, badge }) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] mb-2">
        <Icon size={12} />
        {label}
        {badge && (
          <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            {badge}
          </span>
        )}
      </label>
      <input
        id={id}
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        min={min}
        max={max}
        step={step}
        className="input-base w-full rounded-xl px-3 py-2.5 text-sm"
      />
    </div>
  );
}

export default function AdvancedOptions() {
  const { state, dispatch } = useApp();
  const { advancedOptions, optimalBatchSize } = state;

  const update = (key, value) => {
    dispatch({ type: 'SET_ADVANCED_OPTIONS', payload: { [key]: value } });
  };

  const modelListId = 'gemini-models-list';

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-[var(--color-text-muted)]">Advanced Settings</p>

      <div className="grid grid-cols-2 gap-3">
        <NumberInput
          label="Lines per batch"
          id="adv-batch-size"
          icon={Layers}
          value={advancedOptions.batchSize}
          onChange={(v) => update('batchSize', Math.max(1, Math.min(200, v)))}
          min={1}
          max={200}
          badge={optimalBatchSize ? `Optimal: ~${optimalBatchSize}` : null}
        />
        <NumberInput
          label="Concurrency"
          id="adv-concurrency"
          icon={Activity}
          value={advancedOptions.concurrency}
          onChange={(v) => update('concurrency', Math.max(1, Math.min(20, v)))}
          min={1}
          max={20}
        />
        <NumberInput
          label="RPM limit"
          id="adv-rpm"
          icon={Gauge}
          value={advancedOptions.rpm}
          onChange={(v) => update('rpm', Math.max(1, Math.min(120, v)))}
          min={1}
          max={120}
        />
      </div>

      {/* Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {toggles.map(({ key, icon: Icon, label, desc }) => (
          <div key={key} className="flex flex-col justify-between gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)]">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`adv-${key}`} className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] cursor-pointer select-none">
                <Icon size={12} className={key === 'enableCache' ? 'text-emerald-400' : 'text-[var(--color-text-muted)]'} />
                {label}
              </label>
              <button
                id={`adv-${key}`}
                type="button"
                role="switch"
                aria-checked={advancedOptions[key]}
                onClick={() => update(key, !advancedOptions[key])}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  advancedOptions[key] ? 'bg-emerald-500' : 'bg-[var(--color-border)]'
                }`}
              >
                <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  advancedOptions[key] ? 'translate-x-4' : 'translate-x-0.5'
                }`} />
              </button>
            </div>
            <span className="text-[10px] text-[var(--color-text-dim)] pl-5">{desc}</span>
          </div>
        ))}
      </div>

      {/* Model selector */}
      <div>
        <label htmlFor="adv-model" className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] mb-2">
          <Cpu size={12} />
          Gemini Model
        </label>
        <input
          id="adv-model"
          list={modelListId}
          value={advancedOptions.model}
          onChange={(e) => update('model', e.target.value)}
          placeholder="Type or select a model..."
          className="input-base w-full rounded-xl px-3 py-2.5 text-sm font-mono"
          autoComplete="off"
        />
        <datalist id={modelListId}>
          {GEMINI_MODELS.map((m) => (
            <option key={m.value} value={m.value} label={m.label} />
          ))}
        </datalist>
        <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
          Select a preset or type any Gemini model name
        </p>
      </div>
    </div>
  );
}
