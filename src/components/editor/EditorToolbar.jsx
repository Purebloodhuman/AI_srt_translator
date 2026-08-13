import { useState, useRef, useEffect } from 'react';
import { Download, Search, X, ChevronsUpDown, Home, Replace, Film, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { serializeSRT, downloadSRT } from '../../utils/srtSerializer';
import { shiftTimestamp } from '../../utils/srtParser';
import { useApp } from '../../context/AppContext';
import toast from 'react-hot-toast';

// Shift mode tabs
const MODES = [
  { id: 'all',   label: 'All' },
  { id: 'from',  label: 'From #' },
  { id: 'range', label: 'Range' },
];

export default function EditorToolbar({ 
  searchQuery, onSearch,
  replaceQuery, onReplaceChange,
  caseSensitive, onCaseSensitiveChange,
  onReplaceAll,
  showPreview, setShowPreview
}) {
  const { state, dispatch } = useApp();
  const [showPanel, setShowPanel] = useState(false);
  const [showReplacePanel, setShowReplacePanel] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [shiftMode, setShiftMode] = useState('all');   // 'all' | 'from' | 'range'
  const [offset, setOffset]       = useState('');
  const [fromBlock, setFromBlock] = useState('');
  const [toBlock, setToBlock]     = useState('');
  const panelRef = useRef(null);
  const replacePanelRef = useRef(null);
  const downloadMenuRef = useRef(null);

  // Close panels when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (showPanel && panelRef.current && !panelRef.current.contains(e.target)) {
        setShowPanel(false);
      }
      if (showReplacePanel && replacePanelRef.current && !replacePanelRef.current.contains(e.target)) {
        setShowReplacePanel(false);
      }
      if (showDownloadMenu && downloadMenuRef.current && !downloadMenuRef.current.contains(e.target)) {
        setShowDownloadMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showPanel, showReplacePanel, showDownloadMenu]);

  const totalSubtitles = state.translatedSubtitles.length;

  const applyShift = () => {
    const val = parseFloat(offset);
    if (isNaN(val) || val === 0) {
      toast.error('Enter a non-zero offset (e.g. -1.5 or +2)');
      return;
    }
    const ms = Math.round(val * 1000);
    const subs = state.translatedSubtitles;

    let from = 0;
    let to = subs.length - 1;

    if (shiftMode === 'from') {
      const f = parseInt(fromBlock, 10);
      if (isNaN(f) || f < 1 || f > subs.length) { toast.error('Enter a valid starting block number.'); return; }
      from = f - 1;
    }

    if (shiftMode === 'range') {
      const f = parseInt(fromBlock, 10);
      const t = parseInt(toBlock, 10);
      if (isNaN(f) || f < 1 || f > subs.length) { toast.error('Enter a valid "From" block number.'); return; }
      if (isNaN(t) || t < f) { toast.error('"To" block must be ≥ "From" block.'); return; }
      from = f - 1;
      to   = Math.min(subs.length - 1, t - 1);
    }

    const affected = subs.slice(from, to + 1);

    // Batch update translated subtitles (single dispatch instead of N dispatches)
    const translatedUpdates = affected.map((s) => {
      const shifted = shiftTimestamp(s, ms);
      return { id: s.id, changes: { startTime: shifted.startTime, endTime: shifted.endTime } };
    });
    dispatch({ type: 'BATCH_UPDATE_TRANSLATED_SUBTITLES', payload: translatedUpdates });

    // Also sync original subtitles so they stay aligned with the translation
    const origSubs = state.originalSubtitles.slice(from, to + 1);
    const originalUpdates = origSubs.map((s) => {
      const shifted = shiftTimestamp(s, ms);
      return { id: s.id, changes: { startTime: shifted.startTime, endTime: shifted.endTime } };
    });
    if (originalUpdates.length > 0) {
      dispatch({ type: 'BATCH_UPDATE_ORIGINAL_SUBTITLES', payload: originalUpdates });
    }

    const sign = val > 0 ? '+' : '';
    const rangeLabel =
      shiftMode === 'all'   ? 'all subtitles' :
      shiftMode === 'from'  ? `blocks ${fromBlock} → end` :
                              `blocks ${fromBlock} → ${toBlock}`;

    toast.success(`${sign}${val}s applied to ${affected.length} subtitle${affected.length > 1 ? 's' : ''} (${rangeLabel})`);
    setOffset('');
    setShowPanel(false);
  };

  const downloadTranslated = () => {
    if (!state.translatedSubtitles.length) return;
    const base = state.fileName.replace(/\.srt$/i, '');
    const langSuffix = state.targetLanguage?.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'translated';
    downloadSRT(serializeSRT(state.translatedSubtitles), `${base}_${langSuffix}.srt`);
    toast.success(`${state.targetLanguage || 'Translated'} SRT downloaded!`);
  };

  const downloadOriginal = () => {
    if (!state.originalSubtitles.length) return;
    const base = state.fileName.replace(/\.srt$/i, '');
    downloadSRT(serializeSRT(state.originalSubtitles), `${base}_original.srt`);
    toast.success('Original SRT downloaded!');
  };

  return (
    <div className="relative shrink-0 z-30 glass-card border-b border-[var(--color-border)] px-2 py-1.5">
      <div className="max-w-5xl mx-auto flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">

        {/* Back link */}
        <Link
          to="/"
          id="editor-back-home"
          className="flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors mr-1"
        >
          <Home size={15} />
          <span className="hidden sm:inline">Home</span>
        </Link>

        {/* Search */}
        <div className="relative flex-shrink-0 w-[110px] sm:w-[140px] md:flex-1 md:max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)]" />
          <input
            id="editor-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search subtitles..."
            className="input-base w-full rounded-xl pl-7 pr-7 py-1.5 text-xs sm:text-sm"
          />
          {searchQuery && (
            <button onClick={() => onSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-[var(--color-text)]">
              <X size={12} />
            </button>
          )}
        </div>

        {/* Video Preview toggle */}
        <button
          id="preview-toggle"
          onClick={() => setShowPreview(!showPreview)}
          className={`btn-ghost flex-shrink-0 flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs sm:text-sm ${showPreview ? 'border-[var(--color-violet)] text-[var(--color-violet-light)]' : ''}`}
        >
          <Film size={14} />
          <span className="hidden sm:inline">Preview</span>
        </button>

        {/* Find & Replace panel */}
        <div className="flex-shrink-0" ref={replacePanelRef}>
          <button
            id="replace-toggle"
            onClick={() => {
              const next = !showReplacePanel;
              setShowReplacePanel(next);
              if (next) setShowPanel(false); // close shift panel if opening replace
            }}
            className={`btn-ghost flex-shrink-0 flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs sm:text-sm ${showReplacePanel ? 'border-[var(--color-violet)] text-[var(--color-violet-light)]' : ''}`}
          >
            <Replace size={14} />
            <span className="hidden sm:inline">Replace</span>
          </button>

          {showReplacePanel && (
            <div className="absolute top-full mt-2 right-2 md:right-6 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border-light)] z-40 animate-fade-in w-72 max-w-[90vw] overflow-hidden p-4 space-y-3 shadow-2xl">
               <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs text-[var(--color-text-muted)]">Find</label>
                    <button 
                      onClick={() => onCaseSensitiveChange(!caseSensitive)}
                      className={`text-xs px-1.5 py-0.5 rounded font-bold transition-colors ${caseSensitive ? 'bg-[var(--color-violet)] text-white' : 'bg-transparent text-[var(--color-text-dim)] hover:text-[var(--color-text)]'}`}
                      title="Case Sensitive"
                    >
                      Aa
                    </button>
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearch(e.target.value)}
                    placeholder="Text to find..."
                    className="input-base w-full rounded-lg px-3 py-2 text-sm"
                  />
               </div>
               <div>
                  <label className="block text-xs text-[var(--color-text-muted)] mb-1">Replace with</label>
                  <input
                    type="text"
                    value={replaceQuery}
                    onChange={(e) => onReplaceChange(e.target.value)}
                    placeholder="Replacement text..."
                    className="input-base w-full rounded-lg px-3 py-2 text-sm"
                  />
               </div>
               <button
                 onClick={() => {
                   onReplaceAll();
                   setShowReplacePanel(false);
                 }}
                 disabled={!searchQuery}
                 className="btn-primary w-full rounded-lg px-4 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed mt-2"
               >
                 Replace All in Translations
               </button>
            </div>
          )}
        </div>

        {/* Timestamp Shift panel */}
        <div className="flex-shrink-0" ref={panelRef}>
          <button
            id="shift-toggle"
            onClick={() => {
              const next = !showPanel;
              setShowPanel(next);
              if (next) setShowReplacePanel(false); // close replace panel if opening shift
            }}
            className={`btn-ghost flex-shrink-0 flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs sm:text-sm ${showPanel ? 'border-[var(--color-violet)] text-[var(--color-violet-light)]' : ''}`}
          >
            <ChevronsUpDown size={14} />
            <span className="hidden sm:inline">Shift Timestamps</span>
          </button>

          {showPanel && (
            <div className="absolute top-full mt-2 right-2 md:right-6 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border-light)] z-40 animate-fade-in w-72 max-w-[90vw] overflow-hidden shadow-2xl">

              {/* Mode tabs */}
              <div className="flex border-b border-[var(--color-border)]">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    id={`shift-mode-${m.id}`}
                    onClick={() => { setShiftMode(m.id); setFromBlock(''); setToBlock(''); }}
                    className={`flex-1 py-2.5 text-xs font-semibold transition-all ${
                      shiftMode === m.id
                        ? 'text-[var(--color-violet-light)] border-b-2 border-[var(--color-violet)] bg-violet-500/5'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="p-4 space-y-3">
                {/* Mode description */}
                <p className="text-xs text-[var(--color-text-dim)]">
                  {shiftMode === 'all'   && `Shift all ${totalSubtitles} subtitles by the same offset.`}
                  {shiftMode === 'from'  && 'Shift from a specific block number to the very end.'}
                  {shiftMode === 'range' && 'Shift only subtitles between two block numbers (inclusive).'}
                </p>

                {/* Block range inputs */}
                {(shiftMode === 'from' || shiftMode === 'range') && (
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <label className="block text-xs text-[var(--color-text-muted)] mb-1">
                        {shiftMode === 'from' ? 'From block #' : 'From #'}
                      </label>
                      <input
                        id="shift-from-block"
                        type="number"
                        min={1}
                        max={totalSubtitles}
                        value={fromBlock}
                        onChange={(e) => setFromBlock(e.target.value)}
                        placeholder="e.g. 10"
                        className="input-base w-full rounded-lg px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    {shiftMode === 'range' && (
                      <>
                        <span className="text-[var(--color-text-dim)] text-sm mt-5">→</span>
                        <div className="flex-1">
                          <label className="block text-xs text-[var(--color-text-muted)] mb-1">To #</label>
                          <input
                            id="shift-to-block"
                            type="number"
                            min={1}
                            max={totalSubtitles}
                            value={toBlock}
                            onChange={(e) => setToBlock(e.target.value)}
                            placeholder={`e.g. ${totalSubtitles}`}
                            className="input-base w-full rounded-lg px-3 py-2 text-sm font-mono"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Offset input */}
                <div>
                  <label className="block text-xs text-[var(--color-text-muted)] mb-1">
                    Offset (seconds)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="shift-offset-input"
                      type="number"
                      step="0.1"
                      value={offset}
                      onChange={(e) => setOffset(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && applyShift()}
                      placeholder="e.g. -1.5 or +2"
                      className="input-base flex-1 min-w-0 rounded-lg px-3 py-2 text-sm font-mono"
                    />
                    <button
                      id="shift-apply-btn"
                      onClick={applyShift}
                      className="btn-primary rounded-lg px-4 py-2 text-sm shrink-0"
                    >
                      <span>Apply</span>
                    </button>
                  </div>
                </div>

                {/* Quick preset offsets */}
                <div>
                  <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Quick offsets</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[-5, -2, -1, -0.5, 0.5, 1, 2, 5].map((s) => (
                      <button
                        key={s}
                        onClick={() => setOffset(String(s))}
                        className={`ts-btn ${s < 0 ? 'negative' : ''} ${offset === String(s) ? '!bg-[var(--color-violet)] !border-[var(--color-violet)] !text-white' : ''}`}
                      >
                        {s > 0 ? '+' : ''}{s}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Download buttons */}
        <div className="flex-shrink-0 ml-auto" ref={downloadMenuRef}>
          <div className="flex items-center">
            <button
              id="download-translated-btn"
              onClick={downloadTranslated}
              className="btn-primary flex items-center gap-1.5 rounded-l-xl rounded-r-none px-3 py-1.5 text-xs sm:text-sm border-r border-black/20"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Download</span> {state.targetLanguage ? state.targetLanguage.substring(0, 2).toUpperCase() : 'TR'}
            </button>
            <button
              onClick={() => setShowDownloadMenu(!showDownloadMenu)}
              className="btn-primary rounded-r-xl rounded-l-none px-1.5 py-1.5 text-xs sm:text-sm flex items-center justify-center"
            >
              <ChevronDown size={14} />
            </button>
          </div>

          {showDownloadMenu && (
            <div className="absolute top-full mt-2 right-2 md:right-4 bg-[var(--color-surface)] rounded-2xl border border-[var(--color-border-light)] z-40 animate-fade-in w-48 overflow-hidden shadow-2xl p-1.5">
              <button
                onClick={() => { downloadOriginal(); setShowDownloadMenu(false); }}
                className="w-full text-left px-3 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-2)] rounded-xl transition-colors flex items-center gap-2"
              >
                <Download size={13} className="text-[var(--color-text-dim)]" />
                Original
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
