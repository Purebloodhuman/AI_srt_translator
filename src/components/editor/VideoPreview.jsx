import { useState, useRef, useEffect } from 'react';
import { Film, X, Minimize2, Maximize2 } from 'lucide-react';

export default function VideoPreview({ subtitles, onTimeUpdate, seekTime, isMobileExpanded, onToggleMobileExpand }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [vttUrl, setVttUrl] = useState('');
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  // Generate VTT blob when subtitles change
  useEffect(() => {
    if (!subtitles || subtitles.length === 0) return;
    
    let vtt = "WEBVTT\n\n";
    subtitles.forEach((s) => {
      const start = s.startTime.replace(/,/g, '.');
      const end = s.endTime.replace(/,/g, '.');
      // VTT cue text must not contain '-->' and must not have blank lines (which end the cue).
      const safeText = s.text
        .replace(/-->/g, '→')           // escape arrow sequences that break cue header detection
        .replace(/^\s*$/gm, '\u00A0');  // replace blank lines with a non-breaking space
      vtt += `${s.id}\n${start} --> ${end}\n${safeText}\n\n`;
    });
    
    const blob = new Blob([vtt], { type: 'text/vtt;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setVttUrl(url);
    
    return () => URL.revokeObjectURL(url);
  }, [subtitles]);

  // Handle file selection
  const handleFile = (file) => {
    if (file && file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
    }
  };

  // Cleanup object URL
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Handle seekTime changes from parent
  useEffect(() => {
    if (seekTime !== null && videoRef.current) {
      videoRef.current.currentTime = seekTime;
    }
  }, [seekTime]);

  // Handle time update — only used for notifying the parent (auto-scroll sync)
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const timeSec = videoRef.current.currentTime;
    if (onTimeUpdate) {
      // No binary search needed for active subtitle highlighting since native VTT handles it.
      // We still need to find the active index for the parent's auto-scroll feature.
      const timeMs = timeSec * 1000;
      if (!subtitles || subtitles.length === 0) {
        onTimeUpdate(timeSec, -1);
        return;
      }
      let low = 0, high = subtitles.length - 1, activeIndex = -1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const sub = subtitles[mid];
        const [hhmmss, ms] = sub.startTime.split(',');
        const [hh, mm, ss] = hhmmss.split(':').map(Number);
        const startMs = hh * 3600000 + mm * 60000 + ss * 1000 + parseInt(ms, 10);
        const [hhmmss2, ms2] = sub.endTime.split(',');
        const [hh2, mm2, ss2] = hhmmss2.split(':').map(Number);
        const endMs = hh2 * 3600000 + mm2 * 60000 + ss2 * 1000 + parseInt(ms2, 10);
        if (timeMs >= startMs && timeMs <= endMs) { activeIndex = mid; break; }
        else if (timeMs < startMs) high = mid - 1;
        else low = mid + 1;
      }
      onTimeUpdate(timeSec, activeIndex);
    }
  };

  if (!videoUrl) {
    return (
      <div 
        className="w-full h-full flex flex-col items-center justify-center bg-black/40 border border-dashed border-[var(--color-border)] rounded-2xl p-6 cursor-pointer hover:bg-black/60 transition-colors shrink-0"
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          accept="video/mp4,video/webm,video/ogg" 
          className="hidden" 
          ref={fileInputRef}
          onChange={(e) => handleFile(e.target.files[0])}
        />
        <Film size={32} className="text-[var(--color-text-muted)] mb-3" />
        <p className="text-sm font-medium text-[var(--color-text)] mb-1">Load Video for Preview</p>
        <p className="text-xs text-[var(--color-text-dim)] text-center">
          MP4, WebM, OGG supported.<br/>(Video remains locally on your device)
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black md:rounded-2xl overflow-hidden flex items-center justify-center group shrink-0">
      
      {/* Top right controls */}
      <div className="absolute top-3 right-3 z-50 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        {/* Mobile Expand Toggle */}
        <button 
          onClick={onToggleMobileExpand}
          className="md:hidden p-1.5 bg-black/50 hover:bg-white/20 text-white rounded-full transition-colors"
          title={isMobileExpanded ? "Shrink video" : "Expand video"}
        >
          {isMobileExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>

        {/* Close button */}
        <button 
          onClick={() => setVideoUrl('')}
          className="p-1.5 bg-black/50 hover:bg-red-500 text-white rounded-full transition-colors"
          title="Close video"
        >
          <X size={16} />
        </button>
      </div>

      {/* Video element */}
      <video
        ref={videoRef}
        src={videoUrl}
        className="w-full h-full object-contain"
        controls
        onTimeUpdate={handleTimeUpdate}
      >
        {vttUrl && <track key={vttUrl} src={vttUrl} kind="subtitles" srcLang="en" label="Subtitles" default />}
      </video>
    </div>
  );
}
