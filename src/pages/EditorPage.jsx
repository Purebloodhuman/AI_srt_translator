import { useState, useMemo, useRef, useEffect } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import SubtitleRow from '../components/editor/SubtitleRow';
import EditorToolbar from '../components/editor/EditorToolbar';
import VideoPreview from '../components/editor/VideoPreview';
import DraggableSplitter from '../components/editor/DraggableSplitter';
import { AlertTriangle } from 'lucide-react';
import { timeToMs } from '../utils/srtParser';
import toast from 'react-hot-toast';

export default function EditorPage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  
  // Video Preview State
  const [showPreview, setShowPreview] = useState(false);
  const [splitRatio, setSplitRatio] = useState(40);
  const [seekTime, setSeekTime] = useState(null);
  const [activeSubtitleIndex, setActiveSubtitleIndex] = useState(-1);
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [isMd, setIsMd] = useState(() => window.innerWidth >= 768);
  const virtuosoRef = useRef(null);
  const lastUserScrollTime = useRef(0);

  // Track breakpoint changes
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    const handler = (e) => setIsMd(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  const handleUserScroll = () => {
    lastUserScrollTime.current = Date.now();
  };

  // Map unfiltered active index to index in the currently filtered list
  const activeFilteredIndex = useMemo(() => {
    if (activeSubtitleIndex < 0) return -1;
    const activeSub = translatedSubtitles[activeSubtitleIndex];
    if (!activeSub) return -1;
    return filtered.findIndex((s) => s.id === activeSub.id);
  }, [activeSubtitleIndex, filtered, translatedSubtitles]);

  useEffect(() => {
    if (activeFilteredIndex >= 0 && virtuosoRef.current && showPreview) {
      if (Date.now() - lastUserScrollTime.current < 3000) return; // Pause for 3s after manual scroll
      
      virtuosoRef.current.scrollToIndex({
        index: activeFilteredIndex,
        align: 'center',
        behavior: 'smooth'
      });
    }
  }, [activeFilteredIndex, showPreview]);

  const { originalSubtitles, translatedSubtitles, fileName } = state;

  // Map subtitle ID to its 1-indexed position in the unfiltered list
  const subtitleIndices = useMemo(() => {
    const map = new Map();
    translatedSubtitles.forEach((s, idx) => map.set(s.id, idx + 1));
    return map;
  }, [translatedSubtitles]);

  // Map filtered MM to EN by id
  const enById = useMemo(() => {
    const map = {};
    originalSubtitles.forEach((s) => { map[s.id] = s; });
    return map;
  }, [originalSubtitles]);

  // Filter subtitles by search
  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return translatedSubtitles;
    
    return translatedSubtitles.filter((s) => {
      // Use enById lookup by ID (not array index) to correctly match the English counterpart
      const en = enById[s.id]?.text || '';
      if (caseSensitive) {
        return s.text.includes(searchQuery) || en.includes(searchQuery);
      } else {
        const q = searchQuery.toLowerCase();
        return s.text.toLowerCase().includes(q) || en.toLowerCase().includes(q);
      }
    });
  }, [translatedSubtitles, enById, searchQuery, caseSensitive]);

  const handleReplaceAll = () => {
    if (!searchQuery) return;
    
    const updates = [];
    
    // We only replace in the translated text, not English.
    translatedSubtitles.forEach((s) => {
      let currentText = s.text;
      
      if (caseSensitive) {
        if (currentText.includes(searchQuery)) {
          // split and join is an easy way to do global replace without escaping regex
          currentText = currentText.split(searchQuery).join(replaceQuery);
        }
      } else {
        // Case-insensitive global replace
        // Escape search query for regex
        const escapedQuery = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escapedQuery, 'gi');
        if (regex.test(currentText)) {
          // Reset lastIndex since .test() advances it on a global regex
          regex.lastIndex = 0;
          currentText = currentText.replace(regex, replaceQuery);
        }
      }

      if (currentText !== s.text) {
        updates.push({ id: s.id, changes: { text: currentText } });
      }
    });

    if (updates.length > 0) {
      dispatch({ type: 'BATCH_UPDATE_TRANSLATED_SUBTITLES', payload: updates });
      toast.success(`Replaced in ${updates.length} subtitle${updates.length > 1 ? 's' : ''}`);
    } else {
      toast('No matches found to replace', { icon: 'ℹ️' });
    }
  };

  if (!translatedSubtitles.length) {
    return (
      <div className="gradient-bg min-h-screen flex items-center justify-center px-4">
        <div className="glass-card rounded-3xl p-8 text-center max-w-sm w-full animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={24} className="text-amber-400" />
          </div>
          <h2 className="text-xl font-bold text-[var(--color-text)] mb-2">No Translation Yet</h2>
          <p className="text-sm text-[var(--color-text-muted)] mb-6">
            Upload an SRT file and run a translation first.
          </p>
          <button
            id="go-home-btn"
            onClick={() => navigate('/')}
            className="btn-primary w-full rounded-2xl py-3 text-sm font-semibold"
          >
            <span>Go to Home</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="gradient-bg h-[100dvh] flex flex-col overflow-hidden">
      <EditorToolbar 
        searchQuery={searchQuery} 
        onSearch={setSearchQuery} 
        replaceQuery={replaceQuery}
        onReplaceChange={setReplaceQuery}
        caseSensitive={caseSensitive}
        onCaseSensitiveChange={setCaseSensitive}
        onReplaceAll={handleReplaceAll}
        showPreview={showPreview}
        setShowPreview={setShowPreview}
      />

      <div className={`flex-1 flex flex-col md:flex-row min-h-0 w-full relative ${!showPreview ? 'overflow-y-auto' : ''}`}>
        
        {/* Video Preview Panel */}
        {showPreview && (
          <>
            <div 
              className={`${isMobileExpanded ? 'h-[50vh]' : 'h-[30vh]'} md:h-full shrink-0 transition-all duration-300 ease-in-out md:p-4 z-10 bg-black/30 md:bg-transparent`}
              style={{ width: isMd ? `${splitRatio}%` : '100%' }}
            >
              <VideoPreview 
                subtitles={translatedSubtitles}
                onTimeUpdate={(time, idx) => setActiveSubtitleIndex(idx)}
                seekTime={seekTime}
                isMobileExpanded={isMobileExpanded}
                onToggleMobileExpand={() => setIsMobileExpanded(!isMobileExpanded)}
              />
            </div>
            <DraggableSplitter splitRatio={splitRatio} setSplitRatio={setSplitRatio} />
          </>
        )}

        {/* Editor Main Panel */}
        <main 
          className={`flex-1 flex flex-col min-h-0 w-full mx-auto ${showPreview ? '' : 'max-w-5xl'}`}
          onWheelCapture={handleUserScroll}
          onTouchMoveCapture={handleUserScroll}
          onKeyDownCapture={handleUserScroll}
        >
        <div className="shrink-0 px-4 pt-4 pb-2 md:py-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[var(--color-text)]">
              {fileName || 'Subtitle Editor'}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              {filtered.length} of {translatedSubtitles.length} subtitles
              {searchQuery && ` matching "${searchQuery}"`}
            </p>
          </div>
        </div>

        {/* Subtitle list */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-[var(--color-text-muted)]">
            <p className="text-lg mb-1">No subtitles found</p>
            <p className="text-sm text-[var(--color-text-dim)]">Try a different search term</p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 w-full relative">
            <Virtuoso
              ref={virtuosoRef}
              useWindowScroll={false}
              data={filtered}
              computeItemKey={(index, item) => item.id}
              className="h-full"
              itemContent={(index, mmSub) => {
              const activeSub = translatedSubtitles[activeSubtitleIndex];
              const isActive = activeSub && activeSub.id === mmSub.id;
              return (
                <div 
                  className={`pb-3 px-4 cursor-pointer transition-all duration-300 rounded-2xl ${
                    showPreview 
                      ? isActive 
                        ? 'ring-2 ring-[var(--color-violet)] shadow-[0_0_20px_rgba(124,58,237,0.3)] bg-[var(--color-surface-2)]/30 scale-[1.01] z-10 relative opacity-100' 
                        : 'opacity-50 hover:opacity-80 scale-100'
                      : ''
                  }`}
                  onClick={() => {
                    if (showPreview) {
                      // Use mmSub (translated) startTime so seeking works correctly after timestamp shifts
                      setSeekTime(timeToMs(mmSub.startTime) / 1000);
                    }
                  }}
                >
                <SubtitleRow
                  originalSub={enById[mmSub.id]}
                  translatedSub={mmSub}
                  blockNumber={subtitleIndices.get(mmSub.id) || (index + 1)}
                  index={index}
                  targetLanguage={state.targetLanguage}
                />
                </div>
              );
            }}
          />
          </div>
        )}
      </main>
      </div>
    </div>
  );
}
