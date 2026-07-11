import { useState, useEffect } from 'react';

export default function DraggableSplitter({ splitRatio, setSplitRatio }) {
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const newRatio = (e.clientX / window.innerWidth) * 100;
      setSplitRatio(Math.max(25, Math.min(75, newRatio)));
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.body.style.cursor = 'default';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'default';
    };
  }, [isDragging, setSplitRatio]);

  return (
    <>
      {isDragging && (
        <style>{`
          * { user-select: none !important; }
          video { pointer-events: none !important; }
        `}</style>
      )}
      <div
        className="hidden md:flex w-1 bg-[var(--color-border)] hover:bg-[var(--color-violet)] cursor-col-resize items-center justify-center transition-colors z-20 shrink-0"
        onMouseDown={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
      >
        <div className="w-0.5 h-8 bg-white/20 rounded-full" />
      </div>
    </>
  );
}
