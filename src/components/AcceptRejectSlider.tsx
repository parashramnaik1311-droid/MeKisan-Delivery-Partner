"use client";

import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { useApp } from "./AppProvider";

interface AcceptRejectSliderProps {
  disabled?: boolean;
  busy?: boolean;
  onAccept: () => void;
  onReject: () => void;
}

export function AcceptRejectSlider({
  disabled = false,
  busy = false,
  onAccept,
  onReject,
}: AcceptRejectSliderProps) {
  const { t } = useApp();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number | null>(null);
  const [maxOffset, setMaxOffset] = useState(110);
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || busy) return;
    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    setMaxOffset(Math.max(70, rect.width / 2 - 34));
    startXRef.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startXRef.current === null || disabled || busy) return;
    const delta = e.clientX - startXRef.current;
    const clamped = Math.max(-maxOffset, Math.min(maxOffset, delta));
    setOffsetX(clamped);
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    const ratio = offsetX / maxOffset;

    setDragging(false);
    startXRef.current = null;

    if (ratio >= 0.65) {
      setOffsetX(maxOffset);
      onAccept();
      return;
    }

    if (ratio <= -0.65) {
      setOffsetX(-maxOffset);
      onReject();
      return;
    }

    setOffsetX(0);
  };

  const progressRight = Math.max(0, Math.min(1, offsetX / maxOffset));
  const progressLeft = Math.max(0, Math.min(1, -offsetX / maxOffset));

  return (
    <div className="space-y-2.5">
      {/* Big Dual-Direction Slider Track */}
      <div
        ref={trackRef}
        className="relative h-16 rounded-full overflow-hidden select-none touch-none border-2 border-emerald-400/50 bg-slate-900 shadow-xl flex items-center justify-between px-4"
      >
        {/* Left Reject Fill */}
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 to-red-500/40 pointer-events-none transition-opacity"
          style={{
            width: "52%",
            opacity: 0.3 + progressLeft * 0.7,
          }}
        />

        {/* Right Accept Fill */}
        <div
          className="absolute inset-y-0 right-0 bg-gradient-to-l from-emerald-600 to-emerald-500/40 pointer-events-none transition-opacity"
          style={{
            width: "52%",
            opacity: 0.3 + progressRight * 0.7,
          }}
        />

        {/* Left Reject Label */}
        <div className="relative z-10 flex items-center gap-1 text-red-200 font-black text-xs pointer-events-none">
          <ChevronLeft className="w-4 h-4 animate-pulse" />
          <span>{t.slideToReject.replace("← ", "")}</span>
        </div>

        {/* Right Accept Label */}
        <div className="relative z-10 flex items-center gap-1 text-emerald-200 font-black text-xs pointer-events-none">
          <span>{t.slideToAccept.replace(" →", "")}</span>
          <ChevronRight className="w-4 h-4 animate-pulse" />
        </div>

        {/* Center Draggable Thumb */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translateX(calc(-50% + ${offsetX}px))`,
            transition: dragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="absolute left-1/2 top-1/2 -translate-y-1/2 z-20 w-14 h-14 rounded-full bg-[#FDD835] text-emerald-950 shadow-2xl border-4 border-white flex items-center justify-center cursor-grab active:cursor-grabbing"
        >
          {busy ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : progressRight > 0.45 ? (
            <Check className="w-6 h-6 text-emerald-800 stroke-[3]" />
          ) : progressLeft > 0.45 ? (
            <X className="w-6 h-6 text-red-700 stroke-[3]" />
          ) : (
            <div className="flex items-center">
              <ChevronLeft className="w-4 h-4 -mr-1" />
              <ChevronRight className="w-4 h-4 -ml-1" />
            </div>
          )}
        </div>
      </div>

      <p className="text-[10px] text-center text-slate-500 dark:text-slate-400 font-semibold">
        {t.slideHint}
      </p>

      {/* Quick Tap Fallback Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={onReject}
          className="py-2.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
        >
          <X className="w-4 h-4" />
          <span>{t.slideToReject.replace("← ", "")}</span>
        </button>

        <button
          type="button"
          disabled={disabled || busy}
          onClick={onAccept}
          className="py-2.5 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4 text-[#FDD835]" />
          )}
          <span>{t.slideToAccept.replace(" →", "")}</span>
        </button>
      </div>
    </div>
  );
}
