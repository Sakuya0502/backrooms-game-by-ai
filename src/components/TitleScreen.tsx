import React, { useState } from 'react';
import { Shield, Tv, Volume2, VolumeX, Play, Settings, X } from 'lucide-react';
import { GameSettings } from '../types/game';
import { SettingsPanel } from './SettingsPanel';

interface TitleScreenProps {
  vhsEnabled: boolean;
  godMode: boolean;
  muted: boolean;
  settings: GameSettings;
  currentFps: number;
  visitedCount: number;
  totalLevels: number;
  onStart: () => void;
  onToggleVhs: () => void;
  onToggleGodMode: () => void;
  onToggleMute: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  vhsEnabled,
  godMode,
  muted,
  settings,
  currentFps,
  visitedCount,
  totalLevels,
  onStart,
  onToggleVhs,
  onToggleGodMode,
  onToggleMute,
  onUpdateSettings,
}) => {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 select-none bg-gradient-to-b from-black/70 via-black/30 to-black/82">
      {/* Top Archive Header */}
      <div className="flex items-center justify-between text-xs font-mono tracking-widest text-amber-200/80">
        <div className="flex items-center gap-3">
          <span className="border border-amber-300/40 bg-black/65 px-2.5 py-1 text-amber-300">
            M.E.G. FANDOM ARCHIVE
          </span>
          <span className="hidden sm:inline text-amber-100/60 tabular-nums">
            DISCOVERED LEVELS: {visitedCount} / {totalLevels}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-1.5 border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs font-mono text-zinc-200 hover:border-amber-400 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>設定</span>
          </button>

          <button
            onClick={onToggleVhs}
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
              vhsEnabled
                ? 'border-amber-400/70 bg-amber-950/80 text-amber-200'
                : 'border-zinc-700 bg-black/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Tv className="h-3.5 w-3.5" />
            <span>VHS {vhsEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={onToggleGodMode}
            className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
              godMode
                ? 'border-emerald-400/80 bg-emerald-950/85 text-emerald-200'
                : 'border-zinc-700 bg-black/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>無敵模式 {godMode ? 'ON' : 'OFF'}</span>
          </button>

          <button
            onClick={onToggleMute}
            className="flex items-center gap-1.5 border border-zinc-700 bg-black/70 px-2.5 py-1.5 text-xs font-mono text-zinc-300 hover:border-amber-300/60 cursor-pointer"
            title="切換音效"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Center Bespoke Inline SVG Title Lockup */}
      <div className="my-auto flex flex-col items-start max-w-2xl">
        <div className="mb-3 font-mono text-xs uppercase tracking-[0.28em] text-amber-300/90">
          FANDOM WIKI CANON · 34 ICONIC LEVELS · FIRST-PERSON 3D SURVIVAL
        </div>

        <svg
          viewBox="0 0 680 124"
          className="w-full max-w-[580px] drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
          role="img"
          aria-label="THE BACKROOMS"
        >
          <defs>
            <linearGradient id="brTitleGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#e5c158" />
              <stop offset="100%" stopColor="#9c7a26" />
            </linearGradient>
          </defs>
          <rect x="0" y="6" width="6" height="108" fill="#eab308" />
          <text
            x="22"
            y="62"
            fill="url(#brTitleGrad)"
            fontFamily="'Courier New', ui-monospace, monospace"
            fontWeight="900"
            fontSize="62"
            letterSpacing="6"
          >
            THE BACKROOMS
          </text>
          <line x1="22" y1="78" x2="650" y2="78" stroke="#eab308" strokeOpacity="0.45" strokeWidth="1.5" />
          <text
            x="24"
            y="107"
            fill="#e4dcc0"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            fontWeight="600"
            fontSize="21"
            letterSpacing="4"
          >
            後室檔案庫 3D 生存探索 · LEVEL 0 ~ THE VOID
          </text>
        </svg>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-amber-50/85 bg-black/55 border-l-2 border-amber-400/70 px-4 py-2.5">
          依據 Fandom Backrooms Wiki 嚴格打造 34 個經典層級與完整出入口拓撲。面對笑靨、派對客、獵犬與竊皮者，善用背包補給生存下去——若於同一層級停留超過 2 分鐘，系統將自動定位出口方向。
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={onStart}
            className="group flex items-center gap-3 border-2 border-amber-400 bg-amber-400 px-7 py-3.5 font-mono text-base font-bold tracking-widest text-zinc-950 transition-transform hover:scale-[1.02] hover:bg-amber-300 active:scale-[0.98] cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>切入後室 / ENTER LEVEL 0</span>
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 border border-amber-300/50 bg-black/75 px-5 py-3.5 font-mono text-sm font-semibold text-amber-200 hover:border-amber-300 hover:bg-zinc-900 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>靈敏度 / 幀數 / 畫質</span>
          </button>
        </div>
      </div>

      {/* Flat Single-Line Control Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/15 pt-3 font-mono text-xs text-amber-100/70">
        <span>
          WASD 移動 · Shift 衝刺 · Space 跳躍 · E 互動/拾取 · F 手電筒 · 1-6/Q 使用背包 · V 切換 VHS · G 無敵模式 · Esc 暫停與設定
        </span>
        <span className="text-amber-300/75">PRESS ENTER TO START</span>
      </div>

      {/* Title Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border border-amber-400/50 bg-zinc-950 text-zinc-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div className="font-mono text-sm font-bold tracking-wider text-amber-300">
                系統設定 // 靈敏度 · 幀數 · 畫質
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="border border-zinc-700 p-1 text-zinc-400 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">
              <SettingsPanel
                settings={settings}
                currentFps={currentFps}
                vhsEnabled={vhsEnabled}
                muted={muted}
                onUpdateSettings={onUpdateSettings}
                onToggleVhs={onToggleVhs}
                onToggleMute={onToggleMute}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
