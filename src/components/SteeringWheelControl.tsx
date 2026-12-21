import { useRef } from 'react';

interface SteeringWheelControlProps {
  angleDeg: number;
  onManualChange: (angleDeg: number | null) => void;
  onInteractStart: () => void;
}

/**
 * Interactive pearl-white & rose-gold steering wheel widget.
 * Supports smooth mouse/touch drag rotation (-180° to +180°) with automatic self-centering on release.
 */
export function SteeringWheelControl({
  angleDeg,
  onManualChange,
  onInteractStart,
}: SteeringWheelControlProps) {
  const draggingRef = useRef(false);
  const startAngleRef = useRef(0);
  const startWheelRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const getPointerAngle = (clientX: number, clientY: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onInteractStart();
    draggingRef.current = true;
    startAngleRef.current = getPointerAngle(e.clientX, e.clientY);
    startWheelRef.current = angleDeg;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const current = getPointerAngle(e.clientX, e.clientY);
    let delta = current - startAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const next = Math.max(-180, Math.min(180, startWheelRef.current + delta));
    onManualChange(next);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    onManualChange(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none shrink-0">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Steering wheel angle"
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={Math.round(angleDeg)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative flex h-[76px] w-[76px] cursor-grab items-center justify-center rounded-full touch-none active:cursor-grabbing sm:h-[84px] sm:w-[84px]"
        title="Drag left or right to steer (A / D)"
      >
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full drop-shadow-[0_3px_8px_rgba(164,98,118,0.18)]"
          style={{
            transform: `rotate(${angleDeg}deg)`,
          }}
        >
          <defs>
            <linearGradient id="pwRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#F5E5EC" />
              <stop offset="100%" stopColor="#DFB7C2" />
            </linearGradient>
            <linearGradient id="pwGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ECC5CA" />
              <stop offset="50%" stopColor="#D3969E" />
              <stop offset="100%" stopColor="#B87882" />
            </linearGradient>
          </defs>

          {/* Outer pearl wheel rim */}
          <circle cx="60" cy="60" r="48" fill="none" stroke="url(#pwRim)" strokeWidth="12" />
          <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(196,134,150,0.45)" strokeWidth="1.2" />
          <circle cx="60" cy="60" r="42" fill="none" stroke="rgba(196,134,150,0.35)" strokeWidth="1.2" />

          {/* Top 12 o'clock centering stripe */}
          <rect x="57.5" y="6" width="5" height="12" rx="2" fill="#CC5A7F" />

          {/* Sculpted 3-spoke rose-gold core */}
          <path d="M18 62 L52 54 L52 66 L18 68 Z" fill="url(#pwGold)" />
          <path d="M102 62 L68 54 L68 66 L102 68 Z" fill="url(#pwGold)" />
          <path d="M53 68 L67 68 L65 104 L55 104 Z" fill="url(#pwGold)" />

          {/* Center pearl horn boss */}
          <circle cx="60" cy="60" r="19" fill="url(#pwRim)" stroke="url(#pwGold)" strokeWidth="2.5" />
          <circle cx="60" cy="60" r="7" fill="none" stroke="#CC5A7F" strokeWidth="1.8" />
        </svg>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#754E5E] cockpit-tabular">
        <span>Steer</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono text-[#3B1E2A]">
          {angleDeg > 0 ? '+' : ''}
          {Math.round(angleDeg)}°
        </span>
      </div>
    </div>
  );
}
