import React from 'react';
import { Gauge, Monitor, MousePointer2, RotateCcw, Tv, Volume2, VolumeX } from 'lucide-react';
import { FpsLimit, GameSettings, GraphicsQuality } from '../types/game';

interface SettingsPanelProps {
  settings: GameSettings;
  currentFps: number;
  vhsEnabled: boolean;
  muted: boolean;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleVhs: () => void;
  onToggleMute: () => void;
}

const FPS_OPTIONS: { value: FpsLimit; label: string; desc: string }[] = [
  { value: 30, label: '30 FPS', desc: '省電 / 復古錄影感' },
  { value: 60, label: '60 FPS', desc: '穩定 60 幀上限' },
  { value: 120, label: '120 FPS', desc: '高更新率螢幕' },
  { value: 0, label: '無上限 (推薦)', desc: '對齊螢幕更新率最流暢' },
];

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string; desc: string }[] = [
  { value: 'low', label: '低 (Low)', desc: '0.65x 解析度 · 關閉陰影 · 最佳流暢度' },
  { value: 'medium', label: '中 (Medium)', desc: '1.0x 解析度 · 關閉陰影 · 順暢推薦' },
  { value: 'high', label: '高 (High)', desc: '1.5x 解析度 · 1024 柔和陰影 · 高清細節' },
  { value: 'ultra', label: '極致 (Ultra)', desc: '原生 2x 解析度 · 2048 陰影 · 最大濾鏡' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  currentFps,
  vhsEnabled,
  muted,
  onUpdateSettings,
  onToggleVhs,
  onToggleMute,
}) => {
  return (
    <div className="space-y-5 font-mono">
      {/* Mouse Sensitivity */}
      <div className="border border-zinc-800 bg-zinc-900/65 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold tracking-wider">
            <MousePointer2 className="h-4 w-4" />
            <span>視角靈敏度 (SENSITIVITY)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-zinc-100 tabular-nums">
              {settings.sensitivity.toFixed(2)}x
            </span>
            <button
              onClick={() => onUpdateSettings({ sensitivity: 1.0 })}
              className="flex items-center gap-1 border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-400 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
              title="重設為預設值 1.00x"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重設</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <span className="text-[11px] text-zinc-500 tabular-nums">0.20x</span>
          <input
            type="range"
            min={0.2}
            max={2.5}
            step={0.05}
            value={settings.sensitivity}
            onChange={(e) => onUpdateSettings({ sensitivity: parseFloat(e.target.value) })}
            className="flex-1 accent-amber-400 cursor-pointer"
          />
          <span className="text-[11px] text-zinc-500 tabular-nums">2.50x</span>
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-400 font-sans">
          同時調整滑鼠鎖定轉向、滑鼠拖曳轉向與鍵盤方向鍵的視角旋轉速度。
        </p>
      </div>

      {/* Frame Rate Limit */}
      <div className="border border-zinc-800 bg-zinc-900/65 p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold tracking-wider">
            <Gauge className="h-4 w-4" />
            <span>目標幀數上限 (FPS LIMIT)</span>
          </div>
          <span className="border border-zinc-700 bg-black/70 px-2 py-0.5 text-[11px] text-emerald-300 tabular-nums">
            即時 FPS: {currentFps}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {FPS_OPTIONS.map((opt) => {
            const active = settings.fpsLimit === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => onUpdateSettings({ fpsLimit: opt.value })}
                className={`flex flex-col items-start border p-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-950/60 text-amber-100'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span className="mt-0.5 text-[10px] text-zinc-400 font-sans">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Graphics Quality */}
      <div className="border border-zinc-800 bg-zinc-900/65 p-4">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-bold tracking-wider mb-3">
          <Monitor className="h-4 w-4" />
          <span>畫面品質 (GRAPHICS QUALITY)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {QUALITY_OPTIONS.map((opt) => {
            const active = settings.quality === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => onUpdateSettings({ quality: opt.value })}
                className={`flex flex-col items-start border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-950/60 text-amber-100'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <span className="text-xs font-bold">{opt.label}</span>
                <span className="mt-1 text-[11px] text-zinc-400 font-sans">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Display & Audio Quick Switches */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          onClick={onToggleVhs}
          className={`flex items-center gap-2 border px-3.5 py-2 text-xs cursor-pointer ${
            vhsEnabled
              ? 'border-amber-400 bg-amber-950/70 text-amber-200'
              : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Tv className="h-3.5 w-3.5" />
          <span>VHS 錄影機濾鏡：{vhsEnabled ? '開啟' : '關閉'}</span>
        </button>

        <button
          onClick={onToggleMute}
          className={`flex items-center gap-2 border px-3.5 py-2 text-xs cursor-pointer ${
            !muted
              ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200'
              : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          <span>遊戲音效：{muted ? '已靜音' : '開啟'}</span>
        </button>
      </div>
    </div>
  );
};
