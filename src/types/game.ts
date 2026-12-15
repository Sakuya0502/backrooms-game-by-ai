export type DangerClassCode =
  | 'Class 0'
  | 'Class 1'
  | 'Class 2'
  | 'Class 3'
  | 'Class 4'
  | 'Class 5'
  | 'Class !'
  | 'Class Deadzone'
  | 'Class Undetermined'
  | 'Class Party'
  | 'Class Habitable';

export type LevelArchetype =
  | 'lobby_maze'         // Level 0
  | 'warehouse'          // Level 1
  | 'pipe_corridor'      // Level 2
  | 'electrical_halls'   // Level 3
  | 'office'             // Level 4
  | 'blood_office'       // Level 4.4
  | 'terror_hotel'       // Level 5
  | 'lights_out'         // Level 6
  | 'flooded_ocean'      // Level 7
  | 'cavern'             // Level 8
  | 'suburbs_night'      // Level 9
  | 'run_corridor'       // Level !
  | 'motion_town'        // Level 94
  | 'neon_arcade'        // Level 399
  | 'broken_arcade'      // Level 399.1
  | 'synthwave_aqua'     // Level 513
  | 'vaporwave_mansion'  // Level 514
  | 'hell_corridor'      // Level 666
  | 'azure_deep'         // Level 699
  | 'starlight_station'  // Level 799
  | 'escher_stairwell'   // Level 922
  | 'kittys_house'       // Level 974
  | 'aligned_houses'     // Level 995
  | 'zenith_expanse'     // Level 998
  | 'void_island'        // Level 999
  | 'redacted_glitch'    // Level [REDACTED]
  | 'the_end_library'    // The End
  | 'level_fun'          // Level Fun
  | 'the_afterparty'     // The Afterparty
  | 'blue_horizon'       // Blue Horizon
  | 'the_hub'            // The Hub
  | 'the_metro'          // The Metro
  | 'the_dark_metro'     // The Dark Metro
  | 'the_void';          // The Void

export type EntityKind =
  | 'bacteria'
  | 'smiler'
  | 'skin_stealer'
  | 'hound'
  | 'partygoer'
  | 'deathmoth'
  | 'animation'
  | 'kitty'
  | 'horde_runner';

export type ItemId =
  | 'almond_water'
  | 'flashlight'
  | 'battery'
  | 'royal_ration'
  | 'moth_jelly'
  | 'medkit'
  | 'firesalt'
  | 'cute_plushie'
  | 'liquid_pain';

export type AmbientAudioKind =
  | 'fluorescent_hum'
  | 'industrial_drone'
  | 'alarm_sprint'
  | 'hotel_vinyl'
  | 'ocean_waves'
  | 'cavern_drip'
  | 'suburban_wind'
  | 'synthwave_pad'
  | 'hell_rumble'
  | 'party_music'
  | 'metro_hum'
  | 'void_whisper'
  | 'library_quiet'
  | 'pool_echo'
  | 'glitch_static';

export interface LevelExitDef {
  id: string;
  targetLevelId: string; // 'FRONTR00MS' triggers escape victory ending
  label: string;
  description: string;
  style: 'door' | 'portal' | 'elevator' | 'window' | 'vent' | 'terminal' | 'train' | 'rift' | 'altar' | 'gate' | 'stair';
  accentColor: string;
}

export interface LevelConfig {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  dangerClass: DangerClassCode;
  dangerLabel: string;
  dangerTraits: [string, string, string];
  dangerColor: string;
  description: string;
  archetype: LevelArchetype;
  isOutdoor: boolean;
  audioKind: AmbientAudioKind;
  footstepSurface: 'carpet' | 'concrete' | 'metal' | 'water' | 'wood' | 'tile' | 'grass';
  skyColor: string;
  fogColor: string;
  fogDensity: number;
  ambientLightColor: string;
  ambientLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  keyLightColor: string;
  keyLightIntensity: number;
  sanityDrainRate: number; // per second
  healthDrainRate: number; // per second (e.g. Void / Hell)
  entities: { kind: EntityKind; count: number }[];
  itemPool: ItemId[];
  exits: LevelExitDef[];
  specialNote?: string;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  enName: string;
  description: string;
  color: string;
  accent: string;
  usable: boolean;
  consumable: boolean;
  maxStack: number;
}

export interface InventorySlot {
  itemId: ItemId;
  quantity: number;
}

export interface ProjectedExitMarker {
  id: string;
  label: string;
  targetName: string;
  distance: number;
  screenX: number; // 0..1
  screenY: number; // 0..1
  inFront: boolean;
  accentColor: string;
}

export interface InteractPrompt {
  type: 'exit' | 'item' | 'kitty' | 'terminal';
  label: string;
  sublabel: string;
}

export type GameMode = 'title' | 'playing' | 'paused' | 'dead' | 'victory';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type FpsLimit = 30 | 60 | 120 | 0; // 0 = unlimited

export interface GameSettings {
  sensitivity: number; // 0.2 .. 2.5 (default 1.0)
  fpsLimit: FpsLimit;
  quality: GraphicsQuality;
}

export interface HudSnapshot {
  mode: GameMode;
  levelId: string;
  levelElapsed: number; // seconds in current level
  exitHintsActive: boolean; // true if godMode || levelElapsed >= 120
  health: number;
  maxHealth: number;
  sanity: number;
  maxSanity: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  flashlightOn: boolean;
  godMode: boolean;
  vhsEnabled: boolean;
  muted: boolean;
  speedBoostTimer: number;
  isPointerLocked: boolean;
  nearbyThreat: number; // 0..1 proximity danger factor
  damageFlash: number; // 0..1
  inventory: (InventorySlot | null)[];
  selectedSlot: number;
  interactPrompt: InteractPrompt | null;
  exitMarkers: ProjectedExitMarker[];
  visitedLevels: string[];
  toastMessage: string | null;
  deathCause: string | null;
  levelRunDistance: number; // for Level ! progress
  levelRunGoal: number;
  isNightCycle: boolean; // for Level 94
  settings: GameSettings;
  currentFps: number;
}
