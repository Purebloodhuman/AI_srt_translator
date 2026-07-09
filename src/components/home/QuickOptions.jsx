import { useApp } from '../../context/AppContext';
import { Music2, Brackets, Italic, Database } from 'lucide-react';

const options = [
  {
    key: 'removeSongSymbols',
    icon: Music2,
    label: 'Remove song symbols',
    desc: 'Strips ♪ ♫ and music-only lines',
  },
  {
    key: 'removeBrackets',
    icon: Brackets,
    label: 'Remove bracket content',
    desc: 'Removes [...], (...), {...} and content inside',
  },
  {
    key: 'removeItalicTags',
    icon: Italic,
    label: 'Remove italic tags',
    desc: 'Strips <i></i> HTML tags (keeps text)',
  },
  {
    key: 'enableCache',
    icon: Database,
    label: 'Translation Memory (Cache)',
    desc: 'Skips duplicate short phrases to save time',
  },
];

function Toggle({ on, onToggle, id }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className={`toggle-track ${on ? 'on' : ''}`}
    >
      <div className="toggle-thumb" />
    </button>
  );
}

export default function QuickOptions() {
  const { state, dispatch } = useApp();
  const { quickOptions } = state;

  const toggle = (key) => {
    dispatch({
      type: 'SET_QUICK_OPTIONS',
      payload: { [key]: !quickOptions[key] },
    });
  };

  return (
    <div>
      <p className="text-sm font-medium text-[var(--color-text-muted)] mb-3">
        Pre-processing Options
      </p>
      <div className="space-y-2">
        {options.map(({ key, icon: Icon, label, desc }) => (
          <div
            key={key}
            className="flex items-center gap-3 p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] hover:border-[var(--color-border-light)] transition-all cursor-pointer"
            onClick={() => toggle(key)}
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--color-surface-3)] flex items-center justify-center shrink-0">
              <Icon size={15} className="text-[var(--color-text-muted)]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[var(--color-text)]">{label}</p>
              <p className="text-xs text-[var(--color-text-dim)] truncate">{desc}</p>
            </div>
            <Toggle
              on={quickOptions[key]}
              onToggle={(e) => { e.stopPropagation(); toggle(key); }}
              id={`toggle-${key}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
