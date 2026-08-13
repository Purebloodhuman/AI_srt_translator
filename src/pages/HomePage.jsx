import DropZone from '../components/home/DropZone';
import ApiKeyInput from '../components/home/ApiKeyInput';
import ModeSelector from '../components/home/ModeSelector';
import QuickOptions from '../components/home/QuickOptions';
import AdvancedOptions from '../components/home/AdvancedOptions';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../hooks/useTranslation';
import { Sparkles, Languages } from 'lucide-react';
import toast from 'react-hot-toast';

export default function HomePage() {
  const { state, dispatch } = useApp();
  const { startTranslation } = useTranslation();

  const handleTranslate = () => {
    if (!state.apiKey.trim()) {
      toast.error('Please enter your Gemini API key.');
      return;
    }
    if (state.originalSubtitles.length === 0) {
      toast.error('Please upload an SRT file first.');
      return;
    }
    startTranslation();
  };

  return (
    <div className="gradient-bg min-h-screen">
      {/* Header */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]/60 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shrink-0">
            <Languages size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-[var(--color-text)] leading-tight">
              SRT Translator
            </h1>
            <p className="text-xs text-[var(--color-text-muted)]">Original → {state.targetLanguage || 'Target'}</p>
          </div>
          {state.translationStatus === 'done' && (
            <Link
              to="/editor"
              className="ml-auto text-xs font-medium text-[var(--color-violet-light)] hover:underline"
            >
              View last translation →
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Hero */}
        <div className="text-center animate-fade-in-up stagger-1">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs text-violet-300 mb-4">
            <Sparkles size={12} />
            Powered by Gemini AI
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold gradient-text mb-2">
            Translate Subtitles
          </h2>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            Upload your <code className="text-violet-300 bg-violet-500/10 px-1.5 py-0.5 rounded">.srt</code> file and get a natural {state.targetLanguage || 'translated'} version in seconds.
          </p>
        </div>

        {/* Upload */}
        <div className="animate-fade-in-up stagger-2">
          <DropZone />
        </div>

        {/* Target Language */}
        <div className="glass-card rounded-2xl p-5 animate-fade-in-up stagger-3">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-semibold text-[var(--color-text)]">Target Language</label>
          </div>
          <div className="relative">
            <input
              type="text"
              list="languages-list"
              value={state.targetLanguage || ''}
              onChange={(e) => dispatch({ type: 'SET_TARGET_LANGUAGE', payload: e.target.value })}
              placeholder="e.g. Spanish, French, Japanese"
              className="input-base w-full rounded-xl px-4 py-3 text-sm"
            />
            <datalist id="languages-list">
              <option value="Myanmar (Burmese)" />
              <option value="Spanish" />
              <option value="French" />
              <option value="German" />
              <option value="Italian" />
              <option value="Japanese" />
              <option value="Korean" />
              <option value="Chinese (Simplified)" />
              <option value="Chinese (Traditional)" />
              <option value="Hindi" />
              <option value="Arabic" />
              <option value="Russian" />
              <option value="Portuguese" />
            </datalist>
          </div>
          <p className="text-xs text-[var(--color-text-dim)] mt-2">
            Select from the list or type any custom language.
          </p>
        </div>

        {/* API Key */}
        <div className="glass-card rounded-2xl p-5 animate-fade-in-up stagger-3">
          <ApiKeyInput />
        </div>

        {/* Mode selector */}
        <div className="glass-card rounded-2xl p-5 animate-fade-in-up stagger-3">
          <ModeSelector />
        </div>

        {/* Mode-specific options */}
        <div className="glass-card rounded-2xl p-5 animate-fade-in-up stagger-4">
          {state.mode === 'quick' ? <QuickOptions /> : <AdvancedOptions />}
        </div>

        {/* Translate button */}
        <div className="animate-fade-in-up stagger-5">
          <button
            id="translate-btn"
            onClick={handleTranslate}
            disabled={!state.originalSubtitles.length || !state.apiKey.trim()}
            className="btn-primary w-full rounded-2xl py-4 text-base font-bold disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:transform-none disabled:hover:shadow-none"
          >
            <span className="flex items-center justify-center gap-2">
              <Sparkles size={18} />
              Translate to {state.targetLanguage || 'Target'}
            </span>
          </button>
          {state.originalSubtitles.length > 0 && (
            <p className="text-center text-xs text-[var(--color-text-dim)] mt-2">
              {state.originalSubtitles.length} subtitles ready to translate
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
