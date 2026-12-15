import React from 'react';
import { getLevelConfig } from '../data/levels';

interface VhsOverlayProps {
  enabled: boolean;
  levelId: string;
  elapsedSeconds: number;
  threat: number;
}

function formatTimecode(sec: number): string {
  const s = Math.floor(sec);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const VhsOverlay: React.FC<VhsOverlayProps> = ({
  enabled,
  levelId,
  elapsedSeconds,
  threat,
}) => {
  if (!enabled) return null;
  const lv = getLevelConfig(levelId);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle CRT scanlines */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.42) 0px, rgba(0,0,0,0.42) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {/* Vignette & subtle chromatic edge */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 58%, rgba(0,0,0,0.58) 100%)',
          boxShadow:
            threat > 0.25
              ? `inset 0 0 ${Math.round(45 + threat * 65)}px rgba(200, 20, 20, ${0.25 + threat * 0.35})`
              : 'inset 3px 0 0 rgba(255,0,70,0.08), inset -3px 0 0 rgba(0,220,255,0.08)',
        }}
      />

      {/* Moving VHS tracking noise line */}
      <div
        className="vhs-tracking-bar absolute left-0 right-0 h-12 opacity-20"
        style={{
          background:
            'linear-gradient(180deg, transparent, rgba(255,255,255,0.28) 45%, rgba(0,0,0,0.35) 55%, transparent)',
        }}
      />

      {/* Camcorder corner markings */}
      <div className="absolute bottom-20 left-5 font-mono text-[11px] tracking-widest text-amber-100/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-red-600" />
          <span>REC</span>
          <span className="tabular-nums">{formatTimecode(elapsedSeconds)}</span>
        </div>
        <div className="mt-0.5 text-[10px] text-amber-100/55">
          PLAY ▶ SP · {lv.code} · CAM-04
        </div>
      </div>

      <div className="absolute bottom-20 right-5 font-mono text-[11px] tracking-widest text-amber-100/65 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        VHS HI-FI // 1998-06-14
      </div>
    </div>
  );
};
