import { Zap, Settings2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const modes = [
  {
    id: 'quick',
    label: 'Quick Mode',
    description: 'Optimized defaults — fast and ready to go',
    icon: Zap,
    color: 'text-amber-400',
    bg: 'bg-amber-400/10',
    details: ['40 subtitles/batch', '5 concurrent', '15 RPM', 'Flash Lite model'],
  },
  {
    id: 'advanced',
    label: 'Advanced Mode',
    description: 'Full control over every parameter',
    icon: Settings2,
    color: 'text-[var(--color-violet-light)]',
    bg: 'bg-violet-500/10',
    details: ['Custom batch size', 'Custom RPM', 'Choose any model', 'Full control'],
  },
];

export default function ModeSelector() {
  const { state, dispatch } = useApp();

  return (
    <div>
      <p className="text-sm font-medium text-[var(--color-text-muted)] mb-3">Translation Mode</p>
      <div className="grid grid-cols-2 gap-3">
        {modes.map((m) => {
          const Icon = m.icon;
          const selected = state.mode === m.id;
          return (
            <button
              key={m.id}
              id={`mode-${m.id}`}
              onClick={() => dispatch({ type: 'SET_MODE', payload: m.id })}
              className={`mode-card rounded-2xl p-4 text-left ${selected ? 'selected' : ''}`}
            >
              <div className={`w-10 h-10 rounded-xl ${m.bg} flex items-center justify-center mb-3`}>
                <Icon size={20} className={m.color} />
              </div>
              <p className="font-semibold text-[var(--color-text)] text-sm mb-1">{m.label}</p>
              <p className="text-xs text-[var(--color-text-muted)] mb-3 leading-relaxed">
                {m.description}
              </p>
              <ul className="space-y-1">
                {m.details.map((d) => (
                  <li key={d} className="flex items-center gap-1.5 text-xs text-[var(--color-text-dim)]">
                    <span className={`w-1 h-1 rounded-full ${selected ? 'bg-[var(--color-violet)]' : 'bg-[var(--color-border-light)]'}`} />
                    {d}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}
