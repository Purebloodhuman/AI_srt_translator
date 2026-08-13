import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../hooks/useTranslation';
import { X, AlertTriangle } from 'lucide-react';

export default function TranslatePage() {
  const { state } = useApp();
  const { cancelTranslation } = useTranslation();
  const navigate = useNavigate();
  const { translationProgress, translationStatus, originalSubtitles } = state;

  // If arrived here with no active translation, redirect home
  useEffect(() => {
    if (translationStatus === 'idle') navigate('/');
    if (translationStatus === 'done') navigate('/editor');
    if (translationStatus === 'error') navigate('/');
  }, [translationStatus, navigate]);

  const percent =
    translationProgress.total > 0
      ? Math.round((translationProgress.completed / translationProgress.total) * 100)
      : 0;

  const estimatedTotal = translationProgress.total;
  const remaining = estimatedTotal - translationProgress.completed;
  const retryInfo = translationProgress.retryInfo ?? null;
  const failedBatches = translationProgress.failedBatches ?? 0;

  return (
    <div className="gradient-bg min-h-screen flex items-center justify-center px-4">
      {/* Orbiting glow circles */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20"
          style={{
            background: 'radial-gradient(circle, #7c3aed 0%, transparent 70%)',
            animation: 'spin-orbit 20s linear infinite',
          }}
        />
        <div
          className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-15"
          style={{
            background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)',
            animation: 'spin-orbit 15s linear infinite reverse',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <div className="glass-card rounded-3xl p-8 text-center">
          {/* Animated orb */}
          <div className="flex justify-center mb-8">
            <div className="relative animate-float">
              <div
                className="w-24 h-24 rounded-full animate-pulse-glow flex items-center justify-center"
                style={{
                  background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
                }}
              >
                {/* Inner spinning ring */}
                <div
                  className="w-16 h-16 rounded-full border-4 border-white/20 border-t-white/80"
                  style={{ animation: 'spin-orbit 1.2s linear infinite' }}
                />
              </div>
              {/* Outer rings */}
              <div className="absolute inset-0 rounded-full border-2 border-violet-500/30 scale-125 animate-pulse" />
              <div className="absolute inset-0 rounded-full border border-cyan-500/20 scale-150 animate-pulse" style={{ animationDelay: '0.5s' }} />
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[var(--color-text)] mb-2">
            Translating...
          </h2>
          <p className="text-[var(--color-text-muted)] text-sm mb-6 animate-pulse">
            Gemini AI is translating your subtitles to {state.targetLanguage || 'the target language'}
          </p>

          {/* Progress bar */}
          <div className="mb-4">
            <div className="flex justify-between text-xs text-[var(--color-text-dim)] mb-2">
              <span>Batch {translationProgress.completed} of {estimatedTotal}</span>
              <span className="font-bold text-[var(--color-violet-light)]">{percent}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
          </div>

          {/* Retry status indicator */}
          {retryInfo && (
            <div className="mb-4 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 animate-fade-in">
              <AlertTriangle size={13} className="text-amber-400 shrink-0" />
              <p className="text-xs text-amber-300">
                Retrying batch {retryInfo.batchIndex}
                {' '}(attempt {retryInfo.attempt}/{3}
                {retryInfo.status ? `, HTTP ${retryInfo.status}` : ''})
                {' '}— waiting {(retryInfo.delayMs / 1000).toFixed(1)}s
              </p>
            </div>
          )}

          {/* Stats */}
          <div className="flex justify-center gap-6 mb-6 text-center">
            <div>
              <p className="text-lg font-bold text-[var(--color-text)]">
                {Math.round((translationProgress.completed / Math.max(estimatedTotal, 1)) * originalSubtitles.length)}
              </p>
              <p className="text-xs text-[var(--color-text-dim)]">subtitles done</p>
            </div>
            <div className="w-px bg-[var(--color-border)]" />
            <div>
              <p className="text-lg font-bold text-[var(--color-text)]">{remaining}</p>
              <p className="text-xs text-[var(--color-text-dim)]">batches left</p>
            </div>
            {failedBatches > 0 && (
              <>
                <div className="w-px bg-[var(--color-border)]" />
                <div>
                  <p className="text-lg font-bold text-rose-400">{failedBatches}</p>
                  <p className="text-xs text-[var(--color-text-dim)]">failed</p>
                </div>
              </>
            )}
          </div>

          {/* Cancel */}
          <button
            id="cancel-translation-btn"
            onClick={cancelTranslation}
            className="btn-ghost flex items-center gap-2 mx-auto rounded-xl px-4 py-2 text-sm"
          >
            <X size={14} />
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
