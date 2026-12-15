import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { TitleScreen } from './components/TitleScreen';
import { VhsOverlay } from './components/VhsOverlay';
import { LEVEL_ORDER } from './data/levels';
import { BackroomsEngine } from './engine/BackroomsEngine';
import { HudSnapshot } from './types/game';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  levelId: 'level_0',
  levelElapsed: 0,
  exitHintsActive: false,
  health: 100,
  maxHealth: 100,
  sanity: 100,
  maxSanity: 100,
  stamina: 100,
  maxStamina: 100,
  battery: 100,
  flashlightOn: false,
  godMode: false,
  vhsEnabled: true,
  muted: false,
  speedBoostTimer: 0,
  isPointerLocked: false,
  nearbyThreat: 0,
  damageFlash: 0,
  inventory: [null, null, null, null, null, null],
  selectedSlot: 0,
  interactPrompt: null,
  exitMarkers: [],
  visitedLevels: ['level_0'],
  toastMessage: null,
  deathCause: null,
  levelRunDistance: 0,
  levelRunGoal: 0,
  isNightCycle: false,
  settings: {
    sensitivity: 1.0,
    fpsLimit: 0,
    quality: 'medium',
  },
  currentFps: 60,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BackroomsEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new BackroomsEngine(mountRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-zinc-950">
      {/* Isolated WebGL Canvas Container — React state updates never unmount this */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Toggleable VHS Camcorder Visual Effect */}
      <VhsOverlay
        enabled={hud.vhsEnabled}
        levelId={hud.levelId}
        elapsedSeconds={hud.levelElapsed}
        threat={hud.nearbyThreat}
      />

      {/* Title Screen over live Level 0 camera pan */}
      {hud.mode === 'title' && (
        <TitleScreen
          vhsEnabled={hud.vhsEnabled}
          godMode={hud.godMode}
          muted={hud.muted}
          settings={hud.settings}
          currentFps={hud.currentFps}
          visitedCount={hud.visitedLevels.length}
          totalLevels={LEVEL_ORDER.length}
          onStart={() => engineRef.current?.startGame()}
          onToggleVhs={() => engineRef.current?.toggleVhs()}
          onToggleGodMode={() => engineRef.current?.toggleGodMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onUpdateSettings={(patch) => engineRef.current?.updateSettings(patch)}
        />
      )}

      {/* Playing HUD, Pause/Inventory/Wiki Codex, Death & Victory Modals */}
      {hud.mode !== 'title' && (
        <GameHud
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onPause={() => engineRef.current?.pauseGame()}
          onRespawn={() => engineRef.current?.respawnAtLevel0()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onToggleGodMode={() => engineRef.current?.toggleGodMode()}
          onToggleVhs={() => engineRef.current?.toggleVhs()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
          onUseSlot={(idx) => engineRef.current?.useSlot(idx)}
          onDropSlot={(idx) => engineRef.current?.dropSlot(idx)}
          onWarpLevel={(levelId) => engineRef.current?.warpToLevel(levelId)}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
          onUpdateSettings={(patch) => engineRef.current?.updateSettings(patch)}
        />
      )}
    </div>
  );
}
