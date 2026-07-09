import { useState, useRef, useEffect } from 'react';
import { Download, Search, X, ChevronsUpDown, Home, Replace } from 'lucide-react';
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
  onReplaceAll 
}) {
  const { state, dispatch } = useApp();
  const [showPanel, setShowPanel] = useState(false);
  const [showReplacePanel, setShowReplacePanel] = useState(false);
  const [shiftMode, setShiftMode] = useState('all');   // 'all' | 'from' | 'range'
  const [offset, setOffset]       = useState('');
  const [fromBlock, setFromBlock] = useState('');
  const [toBlock, setToBlock]     = useState('');
  const panelRef = useRef(null);
  const replacePanelRef = useRef(null);

  // Close panels when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (showPanel && panelRef.current && !panelRef.current.contains(e.target)) {
        setShowPanel(false);
      }
      if (showReplacePanel && replacePanelRef.current && !replacePanelRef.current.contains(e.target)) {
        setShowReplacePanel(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showPanel, showReplacePanel]);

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
      if (isNaN(f) || f < 1) { toast.error('Enter a valid starting block number.'); return; }
      // Find the index of the subtitle with this id (blocks may not be 0-indexed)
      const startIdx = subs.findIndex((s) => s.id >= f);
      if (startIdx === -1) { toast.error(`No subtitle found at or after block ${f}.`); return; }
      from = startIdx;
    }

    if (shiftMode === 'range') {
      const f = parseInt(fromBlock, 10);
      const t = parseInt(toBlock, 10);
      if (isNaN(f) || f < 1) { toast.error('Enter a valid "From" block number.'); return; }
      if (isNaN(t) || t < f) { toast.error('"To" block must be ≥ "From" block.'); return; }
      const startIdx = subs.findIndex((s) => s.id >= f);
      const endIdx   = subs.findLastIndex((s) => s.id <= t);
      if (startIdx === -1) { toast.error(`No subtitle found from block ${f}.`); return; }
      from = startIdx;
      to   = endIdx === -1 ? subs.length - 1 : endIdx;
    }

    const affected = subs.slice(from, to + 1);
    affected.forEach((s) => {
      const shifted = shiftTimestamp(s, ms);
      dispatch({
        type: 'UPDATE_TRANSLATED_SUBTITLE',
        payload: { id: s.id, changes: { startTime: shifted.startTime, endTime: shifted.endTime } },
      });
    });

    const sign = val > 0 ? '+' : '';
    const rangeLabel =
      shiftMode === 'all'   ? 'all subtitles' :
      shiftMode === 'from'  ? `blocks ${fromBlock} → end` :
                              `blocks ${fromBlock} → ${toBlock}`;

    toast.success(`${sign}${val}s applied to ${affected.length} subtitle${affected.length > 1 ? 's' : ''} (${rangeLabel})`);
    setOffset('');
    setShowPanel(false);
  };

  const downloadMM = () => {
    if (!state.translatedSubtitles.length) return;
    const base = state.fileName.replace(/\.srt$/i, '');
    downloadSRT(serializeSRT(state.translatedSubtitles), `${base}_myanmar.srt`);
    toast.success('Myanmar SRT downloaded!');
  };

  const downloadEN = () => {
    if (!state.originalSubtitles.length) return;
    const base = state.fileName.replace(/\.srt$/i, '');
    downloadSRT(serializeSRT(state.originalSubtitles), `${base}_english.srt`);
    toast.success('English SRT downloaded!');
  };

  return (
    <div className="sticky top-0 z-30 glass-card border-b border-[var(--color-border)] px-4 py-3">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-3">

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
        <div className="relative flex-1 min-w-[140px] max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)]" />
          <input
            id="editor-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search subtitles..."
            className="input-base w-full rounded-xl pl-8 pr-8 py-2 text-sm"
          />
          {searchQuery && (
            <button onClick={() => onSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-[var(--color-text)]">
              <X size={12} />
            </button>
          )}
        </div>

        {/* Find & Replace panel */}
        <div className="relative" ref={replacePanelRef}>
          <button
            id="replace-toggle"
            onClick={() => setShowReplacePanel((v) => {
              setShowReplacePanel(!v);
              if (!v) setShowPanel(false); // close shift panel if open
            })}
            className={`btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm ${showReplacePanel ? 'border-[var(--color-violet)] text-[var(--color-violet-light)]' : ''}`}
          >
            <Replace size={14} />
            <span className="hidden sm:inline">Replace</span>
          </button>

          {showReplacePanel && (
            <div className="absolute top-full mt-2 right-0 md:left-0 md:right-auto glass-card rounded-2xl border border-[var(--color-border-light)] z-40 animate-fade-in w-72 overflow-hidden p-4 space-y-3 shadow-xl">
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
        <div className="relative" ref={panelRef}>
          <button
            id="shift-toggle"
            onClick={() => setShowPanel((v) => {
              setShowPanel(!v);
              if (!v) setShowReplacePanel(false); // close replace panel if open
            })}
            className={`btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm ${showPanel ? 'border-[var(--color-violet)] text-[var(--color-violet-light)]' : ''}`}
          >
            <ChevronsUpDown size={14} />
            <span className="hidden sm:inline">Shift Timestamps</span>
          </button>

          {showPanel && (
            <div className="absolute top-full mt-2 right-0 glass-card rounded-2xl border border-[var(--color-border-light)] z-40 animate-fade-in w-72 overflow-hidden">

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
                      className="input-base flex-1 rounded-lg px-3 py-2 text-sm font-mono"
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
        <div className="flex items-center gap-2 ml-auto">
          <button
            id="download-en-btn"
            onClick={downloadEN}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm"
          >
            <Download size={14} />
            <span className="hidden sm:inline">EN</span>
          </button>
          <button
            id="download-mm-btn"
            onClick={downloadMM}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
          >
            <span className="flex items-center gap-1.5">
              <Download size={14} />
              Download MM
            </span>
          </button>
        </div>

      </div>
    </div>
  );
}
