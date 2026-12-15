import React, { useState } from 'react';
import {
  Battery,
  BookOpen,
  Compass,
  Flashlight,
  Heart,
  Brain,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Tv,
  Volume2,
  VolumeX,
  Zap,
  Backpack,
  Trash2,
  LogOut,
  Settings,
} from 'lucide-react';
import { ITEMS } from '../data/items';
import { getLevelConfig, getLevelDisplayName, LEVEL_ORDER, LEVELS } from '../data/levels';
import { GameSettings, HudSnapshot } from '../types/game';
import { SettingsPanel } from './SettingsPanel';

interface GameHudProps {
  hud: HudSnapshot;
  onResume: () => void;
  onPause: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onToggleGodMode: () => void;
  onToggleVhs: () => void;
  onToggleMute: () => void;
  onToggleFlashlight: () => void;
  onSelectSlot: (idx: number) => void;
  onUseSlot: (idx: number) => void;
  onDropSlot: (idx: number) => void;
  onWarpLevel: (levelId: string) => void;
  onRequestLock: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

function formatTimer(sec: number): string {
  const s = Math.floor(sec);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onResume,
  onPause,
  onRespawn,
  onReturnTitle,
  onToggleGodMode,
  onToggleVhs,
  onToggleMute,
  onToggleFlashlight,
  onSelectSlot,
  onUseSlot,
  onDropSlot,
  onWarpLevel,
  onRequestLock,
  onUpdateSettings,
}) => {
  const [pauseTab, setPauseTab] = useState<'inventory' | 'codex' | 'settings'>('inventory');
  const [codexFilter, setCodexFilter] = useState('');

  const level = getLevelConfig(hud.levelId);
  const remainingForHint = Math.max(0, Math.ceil(120 - hud.levelElapsed));

  return (
    <>
      {/* Damage Red Flash Overlay */}
      {hud.damageFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-20"
          style={{
            backgroundColor: `rgba(185, 20, 20, ${hud.damageFlash * 0.45})`,
          }}
        />
      )}

      {/* 3D Projected Exit Waypoint Markers (Active in God Mode OR after 2 minutes) */}
      {hud.mode === 'playing' && hud.exitHintsActive && (
        <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none">
          {hud.exitMarkers.map((m) => (
            <div
              key={m.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${m.screenX * 100}%`,
                top: `${m.screenY * 100}%`,
              }}
            >
              <div
                className="flex flex-col items-center px-2 py-1 text-center font-mono text-[11px] bg-black/82 border shadow-lg"
                style={{ borderColor: m.accentColor }}
              >
                <div className="flex items-center gap-1 font-bold" style={{ color: m.accentColor }}>
                  <Compass className="h-3 w-3 shrink-0" />
                  <span className="whitespace-nowrap max-w-[190px] truncate">{m.label}</span>
                </div>
                <div className="text-[10px] text-zinc-200 tabular-nums">
                  {m.distance}m {!m.inFront ? '(後方)' : ''}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Low-Occlusion Playing HUD */}
      {hud.mode === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 select-none">
          {/* TOP ROW: Level Danger Badge (Left) & Quick Toggles (Right) */}
          <div className="flex items-start justify-between gap-4">
            {/* Level Name & Survival Difficulty Class (Wiki Format) */}
            <div className="max-w-md border-l-4 bg-black/78 px-3.5 py-2.5 text-zinc-100 shadow-lg" style={{ borderLeftColor: level.dangerColor }}>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-sm font-bold tracking-wider text-amber-200">
                  {level.code}
                </span>
                <span className="text-sm font-semibold text-white">{level.name}</span>
                <span className="hidden sm:inline text-xs font-mono text-zinc-400">
                  ({level.subtitle})
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className="px-1.5 py-0.5 font-mono text-[11px] font-bold text-zinc-950"
                  style={{ backgroundColor: level.dangerColor }}
                >
                  {level.dangerClass}
                </span>
                <span className="text-[11px] text-zinc-300">{level.dangerTraits.join(' · ')}</span>
              </div>

              <div className="mt-1.5 flex items-center gap-3 font-mono text-[11px] text-zinc-400 tabular-nums">
                <span>停留時間 {formatTimer(hud.levelElapsed)}</span>
                {hud.godMode ? (
                  <span className="text-emerald-400 font-semibold">★ 無敵模式：顯示全部出口</span>
                ) : hud.exitHintsActive ? (
                  <span className="text-amber-300 font-semibold">★ 出口位置提示已開啟</span>
                ) : (
                  <span>出口提示倒數 {formatTimer(remainingForHint)}</span>
                )}
              </div>

              {hud.levelId === 'level_94' && (
                <div className="mt-1 font-mono text-[11px] text-sky-300">
                  {hud.isNightCycle ? '☾ 夜晚降臨：動畫人偶已甦醒狩獵！' : '☀ 白晝階段：暫時安全'}
                </div>
              )}
            </div>

            {/* Top-Right Compact Controls */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 font-mono text-xs">
              <button
                onClick={onToggleGodMode}
                className={`flex items-center gap-1.5 border px-2.5 py-1.5 cursor-pointer transition-colors ${
                  hud.godMode
                    ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                    : 'border-zinc-700 bg-black/75 text-zinc-300 hover:border-zinc-500'
                }`}
                title="切換無敵模式 [G]"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>無敵 [G]</span>
              </button>

              <button
                onClick={onToggleVhs}
                className={`flex items-center gap-1.5 border px-2.5 py-1.5 cursor-pointer transition-colors ${
                  hud.vhsEnabled
                    ? 'border-amber-400 bg-amber-950/85 text-amber-200'
                    : 'border-zinc-700 bg-black/75 text-zinc-300 hover:border-zinc-500'
                }`}
                title="開關 VHS 畫面濾鏡 [V]"
              >
                <Tv className="h-3.5 w-3.5" />
                <span>VHS [V]</span>
              </button>

              <button
                onClick={onToggleMute}
                className="flex items-center border border-zinc-700 bg-black/75 px-2 py-1.5 text-zinc-300 hover:border-zinc-500 cursor-pointer"
                title="靜音切換 [M]"
              >
                {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>

              <button
                onClick={() => {
                  setPauseTab('settings');
                  onPause();
                }}
                className="flex items-center gap-1.5 border border-zinc-700 bg-black/75 px-2.5 py-1.5 text-zinc-200 hover:border-amber-400 cursor-pointer"
                title="靈敏度、幀數與畫質設定"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>設定</span>
              </button>

              <button
                onClick={onPause}
                className="flex items-center gap-1.5 border border-zinc-700 bg-black/75 px-2.5 py-1.5 text-zinc-200 hover:border-amber-400 cursor-pointer"
                title="開啟背包、Wiki 層級檔案庫與暫停選單 [Esc]"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>檔案/背包 [Esc]</span>
              </button>
            </div>
          </div>

          {/* CENTER AREA: Crosshair, Level ! Run Bar, Toast & Interact Prompt */}
          <div className="relative flex flex-col items-center justify-center">
            {/* Level ! Distance Sprint Bar */}
            {hud.levelRunGoal > 0 && (
              <div className="mb-10 w-80 border border-red-500/70 bg-black/80 px-3 py-2 font-mono text-xs text-red-200">
                <div className="flex justify-between tabular-nums">
                  <span className="font-bold text-red-400">LEVEL ! 逃生距離</span>
                  <span>
                    {Math.min(hud.levelRunDistance, hud.levelRunGoal)}m / {hud.levelRunGoal}m
                  </span>
                </div>
                <div className="mt-1 h-2 w-full bg-red-950">
                  <div
                    className="h-full bg-red-500"
                    style={{
                      width: `${Math.min(100, (hud.levelRunDistance / hud.levelRunGoal) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Minimal Crosshair */}
            <div className="h-1.5 w-1.5 rounded-full bg-white/85 ring-2 ring-black/60" />

            {/* Interact Prompt */}
            {hud.interactPrompt && (
              <div className="mt-5 border border-amber-300/70 bg-black/88 px-4 py-2 text-center shadow-xl">
                <div className="font-mono text-sm font-bold text-amber-200">
                  {hud.interactPrompt.label}
                </div>
                <div className="mt-0.5 text-xs text-zinc-300">{hud.interactPrompt.sublabel}</div>
              </div>
            )}

            {/* Toast Notification */}
            {hud.toastMessage && (
              <div className="mt-4 max-w-lg border border-amber-400/50 bg-black/85 px-4 py-1.5 text-center font-mono text-xs text-amber-100">
                {hud.toastMessage}
              </div>
            )}

            {/* Subtle Click-to-Lock reminder if unlocked */}
            {!hud.isPointerLocked && (
              <button
                onClick={onRequestLock}
                className="pointer-events-auto mt-3 border border-zinc-600 bg-black/75 px-3 py-1 font-mono text-[11px] text-zinc-300 hover:border-amber-300 cursor-pointer"
              >
                點擊畫面鎖定滑鼠視角（或按住拖曳 / 方向鍵轉向）
              </button>
            )}
          </div>

          {/* BOTTOM ROW: Survival Vitals (Left) & 6-Slot Inventory Hotbar (Center) */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            {/* Vitals Cluster */}
            <div className="w-60 border border-zinc-800 bg-black/80 p-2.5 font-mono text-xs text-zinc-200">
              {/* Health */}
              <div className="flex items-center gap-2">
                <Heart className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                <div className="h-2 flex-1 bg-zinc-800">
                  <div
                    className="h-full bg-rose-500 transition-[width] duration-150"
                    style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right tabular-nums text-[11px]">
                  {hud.godMode ? 'INF' : hud.health}
                </span>
              </div>

              {/* Sanity */}
              <div className="mt-1.5 flex items-center gap-2">
                <Brain className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <div className="h-2 flex-1 bg-zinc-800">
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-150"
                    style={{ width: `${(hud.sanity / hud.maxSanity) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right tabular-nums text-[11px]">
                  {hud.godMode ? 'INF' : hud.sanity}
                </span>
              </div>

              {/* Stamina */}
              <div className="mt-1.5 flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <div className="h-2 flex-1 bg-zinc-800">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-150"
                    style={{ width: `${(hud.stamina / hud.maxStamina) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right tabular-nums text-[11px]">{hud.stamina}</span>
              </div>

              {/* Flashlight Battery */}
              <div className="mt-2 flex items-center justify-between border-t border-zinc-800 pt-1.5 text-[11px]">
                <button
                  onClick={onToggleFlashlight}
                  className="pointer-events-auto flex items-center gap-1.5 text-zinc-300 hover:text-amber-300 cursor-pointer"
                >
                  <Flashlight
                    className={`h-3.5 w-3.5 ${hud.flashlightOn ? 'text-amber-300' : 'text-zinc-500'}`}
                  />
                  <span>手電筒 [F] {hud.flashlightOn ? 'ON' : 'OFF'}</span>
                </button>
                <div className="flex items-center gap-1 tabular-nums text-zinc-400">
                  <Battery className="h-3.5 w-3.5" />
                  <span>{hud.battery}%</span>
                </div>
              </div>

              {hud.speedBoostTimer > 0 && (
                <div className="mt-1 text-[10px] text-amber-300 tabular-nums">
                  ⚡ 飛蛾果凍加速中：{hud.speedBoostTimer}s
                </div>
              )}
            </div>

            {/* Compact 6-Slot Inventory Hotbar */}
            <div className="pointer-events-auto mx-auto flex items-center gap-1.5 border border-zinc-800 bg-black/82 p-1.5">
              {hud.inventory.map((slot, idx) => {
                const selected = hud.selectedSlot === idx;
                const def = slot ? ITEMS[slot.itemId] : null;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (selected && slot) onUseSlot(idx);
                      else onSelectSlot(idx);
                    }}
                    className={`relative flex h-13 w-16 flex-col items-center justify-center border px-1 transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-950/70 text-amber-100'
                        : 'border-zinc-700 bg-zinc-950/90 text-zinc-400 hover:border-zinc-500'
                    }`}
                    title={def ? `${def.name} (${def.enName}) — 點擊或按 [Q] 使用` : `空欄位 ${idx + 1}`}
                  >
                    <span className="absolute left-1 top-0.5 font-mono text-[9px] text-zinc-500">
                      {idx + 1}
                    </span>
                    {def ? (
                      <>
                        <span
                          className="h-3 w-3 rounded-sm border border-white/30"
                          style={{ backgroundColor: def.accent }}
                        />
                        <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-zinc-100">
                          {def.name}
                        </span>
                        {slot && slot.quantity > 1 && (
                          <span className="absolute right-1 top-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                            x{slot.quantity}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="font-mono text-[10px] text-zinc-600">—</span>
                    )}
                  </button>
                );
              })}
              <div className="hidden md:flex flex-col justify-center pl-2 pr-1 font-mono text-[10px] text-zinc-400 leading-tight">
                <span>[Q] 使用</span>
                <span>[X] 丟棄</span>
              </div>
            </div>

            <div className="hidden lg:block w-60" />
          </div>
        </div>
      )}

      {/* PAUSE / INVENTORY / FANDOM WIKI CODEX MODAL */}
      {hud.mode === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4 select-none">
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col border border-amber-400/40 bg-zinc-950 text-zinc-100 shadow-2xl">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-5 py-3.5">
              <div>
                <div className="font-mono text-xs text-amber-400">
                  M.E.G. SURVIVAL TERMINAL // {level.code} · {level.name}
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">{level.dangerLabel}</div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={onResume}
                  className="flex items-center gap-1.5 bg-amber-400 px-4 py-1.5 font-mono text-xs font-bold text-zinc-950 hover:bg-amber-300 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>繼續探索</span>
                </button>
                <button
                  onClick={onReturnTitle}
                  className="flex items-center gap-1.5 border border-zinc-700 px-3 py-1.5 font-mono text-xs text-zinc-300 hover:border-zinc-500 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>主選單</span>
                </button>
              </div>
            </div>

            {/* Tabs & Quick System Switches */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/70 px-5 py-2">
              <div className="flex items-center gap-2 font-mono text-xs">
                <button
                  onClick={() => setPauseTab('inventory')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 cursor-pointer ${
                    pauseTab === 'inventory'
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Backpack className="h-3.5 w-3.5" />
                  <span>背包與當前層級情報</span>
                </button>
                <button
                  onClick={() => setPauseTab('codex')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 cursor-pointer ${
                    pauseTab === 'codex'
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>
                    Fandom 34 層級檔案庫 ({hud.visitedLevels.length}/{LEVEL_ORDER.length})
                  </span>
                </button>
                <button
                  onClick={() => setPauseTab('settings')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 cursor-pointer ${
                    pauseTab === 'settings'
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>靈敏度 / 幀數 / 畫質</span>
                </button>
              </div>

              <div className="flex items-center gap-2 font-mono text-xs">
                <button
                  onClick={onToggleGodMode}
                  className={`flex items-center gap-1 border px-2.5 py-1 cursor-pointer ${
                    hud.godMode
                      ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                      : 'border-zinc-700 text-zinc-400'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>無敵模式 {hud.godMode ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  onClick={onToggleVhs}
                  className={`flex items-center gap-1 border px-2.5 py-1 cursor-pointer ${
                    hud.vhsEnabled
                      ? 'border-amber-400 bg-amber-950 text-amber-200'
                      : 'border-zinc-700 text-zinc-400'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  <span>VHS {hud.vhsEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>

            {/* Modal Content Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {pauseTab === 'inventory' ? (
                <div className="grid gap-5 md:grid-cols-2">
                  {/* Left: Full Inventory Manager */}
                  <div>
                    <h3 className="font-mono text-xs uppercase tracking-widest text-amber-300 mb-3">
                      生存背包 (6 格)
                    </h3>
                    <div className="space-y-2">
                      {hud.inventory.map((slot, idx) => {
                        const def = slot ? ITEMS[slot.itemId] : null;
                        return (
                          <div
                            key={idx}
                            className={`flex items-center justify-between border p-2.5 ${
                              hud.selectedSlot === idx
                                ? 'border-amber-400/70 bg-amber-950/30'
                                : 'border-zinc-800 bg-zinc-900/60'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs text-zinc-500">#{idx + 1}</span>
                                {def ? (
                                  <>
                                    <span
                                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                                      style={{ backgroundColor: def.accent }}
                                    />
                                    <span className="font-semibold text-sm text-zinc-100">
                                      {def.name}
                                    </span>
                                    <span className="font-mono text-xs text-amber-300 tabular-nums">
                                      x{slot!.quantity}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs text-zinc-600">空欄位</span>
                                )}
                              </div>
                              {def && (
                                <p className="mt-1 text-xs text-zinc-400 leading-snug">
                                  {def.description}
                                </p>
                              )}
                            </div>

                            {def && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() => onUseSlot(idx)}
                                  className="border border-amber-400/60 bg-amber-400/15 px-2.5 py-1 font-mono text-xs text-amber-200 hover:bg-amber-400/30 cursor-pointer"
                                >
                                  使用
                                </button>
                                <button
                                  onClick={() => onDropSlot(idx)}
                                  className="border border-zinc-700 p-1 text-zinc-400 hover:border-red-500 hover:text-red-400 cursor-pointer"
                                  title="丟棄"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Current Level Fandom Wiki Dossier */}
                  <div className="space-y-4">
                    <div className="border border-zinc-800 bg-zinc-900/60 p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-bold text-amber-300">
                          {level.code} · {level.name}
                        </span>
                        <span
                          className="px-2 py-0.5 font-mono text-xs font-bold text-zinc-950"
                          style={{ backgroundColor: level.dangerColor }}
                        >
                          {level.dangerClass}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                        {level.description}
                      </p>
                    </div>

                    <div className="border border-zinc-800 bg-zinc-900/60 p-4">
                      <h4 className="font-mono text-xs uppercase tracking-wider text-amber-300 mb-2">
                        本層 Wiki 已知出口 ({level.exits.length})
                      </h4>
                      <ul className="space-y-2 text-xs">
                        {level.exits.map((ex) => (
                          <li
                            key={ex.id}
                            className="border-l-2 pl-2.5 py-0.5"
                            style={{ borderLeftColor: ex.accentColor }}
                          >
                            <div className="font-semibold text-zinc-100">{ex.label}</div>
                            <div className="text-zinc-400">{ex.description}</div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : pauseTab === 'settings' ? (
                <SettingsPanel
                  settings={hud.settings}
                  currentFps={hud.currentFps}
                  vhsEnabled={hud.vhsEnabled}
                  muted={hud.muted}
                  onUpdateSettings={onUpdateSettings}
                  onToggleVhs={onToggleVhs}
                  onToggleMute={onToggleMute}
                />
              ) : (
                /* Tab 2: All 34 Fandom Wiki Levels Codex */
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={codexFilter}
                      onChange={(e) => setCodexFilter(e.target.value)}
                      placeholder="搜尋層級名稱或編號 (例如 Level !、399、Kitty、Metro)..."
                      className="w-full sm:w-80 border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-amber-400"
                    />
                    <span className="font-mono text-[11px] text-zinc-400">
                      {hud.godMode
                        ? '無敵模式啟用中：可直接點擊「立即傳送」前往任何層級檢查'
                        : '開啟無敵模式 [G] 即可啟用快速傳送功能'}
                    </span>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {LEVEL_ORDER.filter((id) => {
                      if (!codexFilter.trim()) return true;
                      const q = codexFilter.toLowerCase();
                      const l = LEVELS[id];
                      return (
                        l.code.toLowerCase().includes(q) ||
                        l.name.toLowerCase().includes(q) ||
                        l.subtitle.toLowerCase().includes(q)
                      );
                    }).map((id) => {
                      const l = LEVELS[id];
                      const visited = hud.visitedLevels.includes(id);
                      const isCurrent = hud.levelId === id;
                      return (
                        <div
                          key={id}
                          className={`border p-3 ${
                            isCurrent
                              ? 'border-amber-400 bg-amber-950/30'
                              : 'border-zinc-800 bg-zinc-900/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                                {l.code}
                              </span>
                              <span className="text-xs font-semibold text-zinc-100 truncate">
                                {l.name}
                              </span>
                            </div>
                            <span
                              className="px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-950 shrink-0"
                              style={{ backgroundColor: l.dangerColor }}
                            >
                              {l.dangerClass}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-zinc-400 line-clamp-2">
                            {l.description}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono">
                            <span className="text-zinc-500 truncate">
                              出口：{l.exits.map((e) => getLevelDisplayName(e.targetLevelId).split(' · ')[0]).join(', ')}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              {visited && <span className="text-emerald-400">已探索</span>}
                              {hud.godMode && !isCurrent && (
                                <button
                                  onClick={() => onWarpLevel(id)}
                                  className="border border-emerald-400/60 bg-emerald-950 px-2 py-0.5 text-emerald-200 hover:bg-emerald-900 cursor-pointer"
                                >
                                  立即傳送
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DEATH MODAL — Returns player to Level 0 */}
      {hud.mode === 'dead' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/90 p-6 select-none">
          <div className="w-full max-w-md border-2 border-red-600/80 bg-zinc-950 p-7 text-center shadow-2xl">
            <Skull className="mx-auto h-12 w-12 text-red-500" />
            <h2 className="mt-3 font-mono text-2xl font-bold tracking-widest text-red-400">
              SIGNAL LOST // 已死亡
            </h2>
            <p className="mt-2 text-sm text-zinc-300">
              {hud.deathCause ?? '你在後室中喪失了生命跡象。'}
            </p>
            <p className="mt-2 font-mono text-xs text-zinc-500">
              根據後室規則，死亡後意識將重新切回 Level 0 大廳。
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={onRespawn}
                className="flex items-center justify-center gap-2 bg-red-600 px-5 py-3 font-mono text-sm font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>重新醒來於 LEVEL 0</span>
              </button>
              <button
                onClick={onReturnTitle}
                className="border border-zinc-700 px-4 py-2 font-mono text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                返回主畫面
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL — Escaped via Level 399 Glass Doors to The Frontrooms */}
      {hud.mode === 'victory' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-6 select-none">
          <div className="w-full max-w-lg border-2 border-teal-400/80 bg-zinc-950 p-7 text-center shadow-2xl">
            <Sparkles className="mx-auto h-12 w-12 text-teal-300" />
            <h2 className="mt-3 font-mono text-2xl font-bold tracking-widest text-teal-300">
              TRUE ENDING // 重返前室
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-200">
              你推開了 Level 399 霓虹天堂盡頭那扇灑滿陽光的純白玻璃大門。刺眼的現實日光將你包圍，潮濕黃色壁紙的嗡鳴終於遠去——你成功逃離了後室！
            </p>
            <div className="mt-4 border border-zinc-800 bg-zinc-900/70 p-3 font-mono text-xs text-amber-200 tabular-nums">
              本次共記錄探索層級：{hud.visitedLevels.length} / {LEVEL_ORDER.length}
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={onRespawn}
                className="bg-teal-400 px-5 py-2.5 font-mono text-xs font-bold text-zinc-950 hover:bg-teal-300 cursor-pointer"
              >
                再次切入 Level 0 探索
              </button>
              <button
                onClick={onReturnTitle}
                className="border border-zinc-700 px-5 py-2.5 font-mono text-xs text-zinc-300 hover:border-zinc-500 cursor-pointer"
              >
                返回主選單
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
