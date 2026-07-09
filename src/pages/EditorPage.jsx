import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import SubtitleRow from '../components/editor/SubtitleRow';
import EditorToolbar from '../components/editor/EditorToolbar';
import MobileNav from '../components/layout/MobileNav';
import { Download, AlertTriangle } from 'lucide-react';
import { serializeSRT, downloadSRT } from '../utils/srtSerializer';
import toast from 'react-hot-toast';

export default function EditorPage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);

  const { originalSubtitles, translatedSubtitles, fileName } = state;

  // Filter subtitles by search
  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return translatedSubtitles;
    
    return translatedSubtitles.filter((s, i) => {
      const en = originalSubtitles[i]?.text || '';
      if (caseSensitive) {
        return s.text.includes(searchQuery) || en.includes(searchQuery);
      } else {
        const q = searchQuery.toLowerCase();
        return s.text.toLowerCase().includes(q) || en.toLowerCase().includes(q);
      }
    });
  }, [translatedSubtitles, originalSubtitles, searchQuery, caseSensitive]);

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

  // Map filtered MM to EN by id
  const enById = useMemo(() => {
    const map = {};
    originalSubtitles.forEach((s) => { map[s.id] = s; });
    return map;
  }, [originalSubtitles]);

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
    <div className="gradient-bg min-h-screen pb-24 md:pb-0">
      <EditorToolbar 
        searchQuery={searchQuery} 
        onSearch={setSearchQuery} 
        replaceQuery={replaceQuery}
        onReplaceChange={setReplaceQuery}
        caseSensitive={caseSensitive}
        onCaseSensitiveChange={setCaseSensitive}
        onReplaceAll={handleReplaceAll}
      />

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* Header info */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-lg font-bold text-[var(--color-text)]">
              {fileName || 'Subtitle Editor'}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              {filtered.length} of {translatedSubtitles.length} subtitles
              {searchQuery && ` matching "${searchQuery}"`}
            </p>
          </div>
          {/* Quick download button visible on mobile too */}
          <button
            id="quick-download-mm"
            onClick={() => {
              const base = fileName.replace(/\.srt$/i, '');
              downloadSRT(serializeSRT(translatedSubtitles), `${base}_myanmar.srt`);
              toast.success('Downloaded!');
            }}
            className="btn-primary flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm md:hidden"
          >
            <span className="flex items-center gap-2">
              <Download size={14} />
              Download MM
            </span>
          </button>
        </div>

        {/* Subtitle list */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-[var(--color-text-muted)]">
            <p className="text-lg mb-1">No subtitles found</p>
            <p className="text-sm text-[var(--color-text-dim)]">Try a different search term</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((mmSub, i) => (
              <SubtitleRow
                key={mmSub.id}
                englishSub={enById[mmSub.id]}
                myanmarSub={mmSub}
                index={i}
              />
            ))}
          </div>
        )}
      </main>

      <MobileNav />
    </div>
  );
}
