import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ITEMS } from '../data/items';
import { getLevelConfig, getLevelDisplayName, LEVELS } from '../data/levels';
import {
  FpsLimit,
  GameMode,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  InteractPrompt,
  InventorySlot,
  ItemId,
  LevelConfig,
  ProjectedExitMarker,
} from '../types/game';
import { audio } from './audio';
import { BuiltLevel, buildLevelScene, ColliderBox, ExitPortalInstance, WorldItemInstance } from './levelBuilder';
import { disposeAllCachedTextures, setTextureAnisotropy } from './textures';

const STORAGE_KEY = 'backrooms_fandom_save_v1';

// Module-scope reusable math objects (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _cTmp1 = new THREE.Color();
const _cTmp2 = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        // Dispose non-cached sign textures cleanly if tagged or just dispose material
        m.dispose();
      });
    }
  });
}

export class BackroomsEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envMap: THREE.Texture | null = null;
  private clock = new THREE.Clock();

  // Persistent lights
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;

  // Current level state
  private currentConfig: LevelConfig = LEVELS.level_0;
  private currentBuilt: BuiltLevel | null = null;

  // Player state
  private mode: GameMode = 'title';
  private playerPos = new THREE.Vector3(0, 0, 0);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private verticalVel = 0;
  private isGrounded = true;
  private yaw = 0;
  private pitch = 0;
  private headBobPhase = 0;
  private eyeHeight = 1.68;

  private health = 100;
  private maxHealth = 100;
  private sanity = 100;
  private maxSanity = 100;
  private stamina = 100;
  private maxStamina = 100;
  private battery = 100;
  private flashlightOn = false;
  private godMode = false;
  private vhsEnabled = true;
  private speedBoostTimer = 0;

  private levelElapsed = 0;
  private twoMinToastShown = false;
  private visitedLevels = new Set<string>(['level_0']);
  private inventory: (InventorySlot | null)[] = [null, null, null, null, null, null];
  private selectedSlot = 0;

  // Juice & feedback
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private damageFlash = 0;
  private nearbyThreat = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private deathCause: string | null = null;
  private isNightCycle = false;

  // Input state
  private keys = new Set<string>();
  private isPointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Loop & throttling
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private titleOrbitAngle = 0;
  private settings: GameSettings = {
    sensitivity: 1.0,
    fpsLimit: 0,
    quality: 'medium',
  };
  private lastRenderTimestamp = 0;
  private fpsFrames = 0;
  private fpsSampleStart = performance.now();
  private currentFps = 60;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onPointerLockChangeBound: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    // Load saved preferences & discovered levels
    this.loadSavedState();

    // Renderer setup following Three.js skill standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);
    setTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      260
    );

    // Mandatory studio environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    // Persistent lighting rig
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.55);
    this.keyLight = new THREE.DirectionalLight(0xfff4d6, 1.0);
    this.keyLight.position.set(22, 36, 18);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.left = -35;
      this.keyLight.shadow.camera.right = 35;
      this.keyLight.shadow.camera.top = 35;
      this.keyLight.shadow.camera.bottom = -35;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }

    this.flashlight = new THREE.SpotLight(0xfff5d6, 0, 34, Math.PI / 5.2, 0.48, 1.4);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.ambientLight, this.hemiLight, this.keyLight, this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Apply loaded graphics quality preset cleanly
    this.applyGraphicsQuality();

    // Starter inventory
    this.resetStarterInventory();

    // Build initial Level 0 backdrop for Title Screen live camera pan
    this.loadLevel('level_0', false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    this.emitHud();
    this.startLoop();
  }

  private loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.visitedLevels)) {
        parsed.visitedLevels.forEach((id: string) => this.visitedLevels.add(id));
      }
      if (typeof parsed.vhsEnabled === 'boolean') this.vhsEnabled = parsed.vhsEnabled;
      if (typeof parsed.muted === 'boolean') audio.setMuted(parsed.muted);
      if (parsed.settings && typeof parsed.settings === 'object') {
        const s = parsed.settings;
        if (typeof s.sensitivity === 'number' && s.sensitivity >= 0.2 && s.sensitivity <= 2.5) {
          this.settings.sensitivity = s.sensitivity;
        }
        if ([30, 60, 120, 0].includes(s.fpsLimit)) {
          this.settings.fpsLimit = s.fpsLimit as FpsLimit;
        }
        if (['low', 'medium', 'high', 'ultra'].includes(s.quality)) {
          this.settings.quality = s.quality as GraphicsQuality;
        }
      }
    } catch {
      // ignore corrupted save
    }
  }

  private saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          visitedLevels: Array.from(this.visitedLevels),
          vhsEnabled: this.vhsEnabled,
          muted: audio.isMuted(),
          settings: this.settings,
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  private applyGraphicsQuality() {
    const dpr = window.devicePixelRatio || 1;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const preset: Record<
      GraphicsQuality,
      {
        pixelRatio: number;
        shadows: boolean;
        shadowSize: number;
        far: number;
        aniso: number;
        envIntensity: number;
      }
    > = {
      low: {
        pixelRatio: Math.min(dpr, 0.65),
        shadows: false,
        shadowSize: 512,
        far: 150,
        aniso: 1,
        envIntensity: 0.18,
      },
      medium: {
        pixelRatio: Math.min(dpr, 1.0),
        shadows: false,
        shadowSize: 512,
        far: 200,
        aniso: Math.min(4, maxAniso),
        envIntensity: 0.28,
      },
      high: {
        pixelRatio: Math.min(dpr, 1.5),
        shadows: true,
        shadowSize: 1024,
        far: 260,
        aniso: Math.min(8, maxAniso),
        envIntensity: 0.35,
      },
      ultra: {
        pixelRatio: Math.min(dpr, 2.0),
        shadows: true,
        shadowSize: 2048,
        far: 320,
        aniso: maxAniso,
        envIntensity: 0.45,
      },
    };

    const p = preset[this.settings.quality];
    this.renderer.setPixelRatio(this.isSoftwareGl ? Math.min(p.pixelRatio, 1) : p.pixelRatio);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );

    const enableShadows = !this.isSoftwareGl && p.shadows;
    this.renderer.shadowMap.enabled = enableShadows;
    this.keyLight.castShadow = enableShadows;
    if (enableShadows) {
      if (this.keyLight.shadow.mapSize.width !== p.shadowSize) {
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
        this.keyLight.shadow.mapSize.set(p.shadowSize, p.shadowSize);
      }
    }
    this.renderer.shadowMap.needsUpdate = true;

    this.camera.far = p.far;
    this.camera.updateProjectionMatrix();
    this.scene.environmentIntensity = p.envIntensity;
    setTextureAnisotropy(p.aniso);
  }

  public updateSettings(patch: Partial<GameSettings>) {
    const qualityChanged = patch.quality !== undefined && patch.quality !== this.settings.quality;
    if (patch.sensitivity !== undefined) {
      this.settings.sensitivity = THREE.MathUtils.clamp(patch.sensitivity, 0.2, 2.5);
    }
    if (patch.fpsLimit !== undefined) {
      this.settings.fpsLimit = patch.fpsLimit;
    }
    if (patch.quality !== undefined) {
      this.settings.quality = patch.quality;
    }
    if (qualityChanged) {
      this.applyGraphicsQuality();
    }
    this.saveState();
    this.emitHud();
  }

  private resetStarterInventory() {
    this.inventory = [
      { itemId: 'flashlight', quantity: 1 },
      { itemId: 'almond_water', quantity: 2 },
      { itemId: 'firesalt', quantity: 1 },
      { itemId: 'battery', quantity: 1 },
      null,
      null,
    ];
    this.selectedSlot = 0;
  }

  public startGame() {
    audio.unlock();
    this.mode = 'playing';
    this.health = this.maxHealth;
    this.sanity = this.maxSanity;
    this.stamina = this.maxStamina;
    this.battery = 100;
    this.speedBoostTimer = 0;
    this.deathCause = null;
    this.resetStarterInventory();
    this.loadLevel('level_0', true);
    this.requestPointerLock();
    this.showToast('已切入 Level 0：尋找出口或撐過 2 分鐘獲取出口定位提示');
    this.emitHud();
  }

  public resumeGame() {
    if (this.mode === 'paused') {
      audio.unlock();
      this.mode = 'playing';
      this.requestPointerLock();
      this.emitHud();
    }
  }

  public pauseGame() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.keys.clear();
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  public respawnAtLevel0() {
    audio.unlock();
    this.mode = 'playing';
    this.health = this.maxHealth;
    this.sanity = this.maxSanity;
    this.stamina = this.maxStamina;
    this.battery = 100;
    this.speedBoostTimer = 0;
    this.deathCause = null;
    this.resetStarterInventory();
    this.loadLevel('level_0', true);
    this.requestPointerLock();
    this.showToast('死亡重生：你再次醒來於 Level 0 潮濕的黃色地毯上...');
    this.emitHud();
  }

  public returnToTitle() {
    this.mode = 'title';
    this.keys.clear();
    audio.stopAmbient();
    if (document.pointerLockElement) document.exitPointerLock();
    this.loadLevel('level_0', false);
    this.emitHud();
  }

  public toggleGodMode() {
    this.godMode = !this.godMode;
    if (this.godMode) {
      this.health = this.maxHealth;
      this.sanity = this.maxSanity;
      this.stamina = this.maxStamina;
      this.showToast('無敵模式已開啟：免疫所有傷害與實體追擊，並顯示本層全部出口位置');
    } else {
      this.showToast('無敵模式已關閉：恢復正常生存危險狀態');
    }
    this.emitHud();
  }

  public toggleVhs() {
    this.vhsEnabled = !this.vhsEnabled;
    this.saveState();
    this.showToast(this.vhsEnabled ? 'VHS 錄影機濾鏡：開啟' : 'VHS 錄影機濾鏡：關閉');
    this.emitHud();
  }

  public toggleMute() {
    audio.setMuted(!audio.isMuted());
    this.saveState();
    this.emitHud();
  }

  public toggleFlashlight() {
    const hasFlashlight = this.inventory.some((s) => s?.itemId === 'flashlight');
    if (!hasFlashlight) {
      this.showToast('背包中沒有手電筒');
      return;
    }
    if (!this.flashlightOn && this.battery <= 1 && !this.godMode) {
      this.showToast('手電筒電量耗盡！請使用鹼性電池補充');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    audio.playFlashlightClick();
    this.emitHud();
  }

  public selectSlot(index: number) {
    if (index < 0 || index >= this.inventory.length) return;
    this.selectedSlot = index;
    this.emitHud();
  }

  public useSlot(index = this.selectedSlot) {
    const slot = this.inventory[index];
    if (!slot) return;
    const def = ITEMS[slot.itemId];

    if (slot.itemId === 'flashlight') {
      this.toggleFlashlight();
      return;
    }

    let consumed = false;
    switch (slot.itemId) {
      case 'almond_water':
        this.sanity = Math.min(this.maxSanity, this.sanity + 40);
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.showToast('飲用杏仁水：理智 +40，生命 +25');
        consumed = true;
        break;
      case 'battery':
        this.battery = Math.min(100, this.battery + 60);
        this.showToast('更換電池：手電筒電量 +60%');
        consumed = true;
        break;
      case 'royal_ration':
        this.health = Math.min(this.maxHealth, this.health + 45);
        this.stamina = this.maxStamina;
        this.showToast('食用皇家口糧：生命 +45，體力全滿！');
        consumed = true;
        break;
      case 'moth_jelly':
        this.stamina = Math.min(this.maxStamina, this.stamina + 35);
        this.speedBoostTimer = 15;
        this.showToast('食用飛蛾果凍：獲得 15 秒高速奔跑！');
        consumed = true;
        break;
      case 'medkit':
        this.health = Math.min(this.maxHealth, this.health + 75);
        this.showToast('使用 M.E.G. 急救箱：生命 +75');
        consumed = true;
        break;
      case 'firesalt':
        this.triggerFiresaltBlast();
        consumed = true;
        break;
      case 'cute_plushie':
        this.sanity = Math.min(this.maxSanity, this.sanity + 25);
        this.showToast('緊抱可愛玩偶：理智 +25');
        consumed = true;
        break;
      case 'liquid_pain':
        if (!this.godMode) {
          this.health = Math.max(0, this.health - 45);
          this.sanity = Math.max(0, this.sanity - 25);
          this.damageFlash = 1;
          this.shakeIntensity = 0.55;
          audio.playDamage();
          this.showToast('劇痛！你不小心喝下了「液態痛苦」(-45 HP)');
          if (this.health <= 0) {
            this.triggerDeath('飲用了致命的液態痛苦 (Liquid Pain)');
          }
        } else {
          this.showToast('無敵模式免疫了液態痛苦的毒性！');
        }
        consumed = true;
        break;
    }

    if (consumed && def.consumable) {
      audio.playPickup();
      slot.quantity -= 1;
      if (slot.quantity <= 0) this.inventory[index] = null;
    }
    this.emitHud();
  }

  public dropSlot(index = this.selectedSlot) {
    const slot = this.inventory[index];
    if (!slot) return;
    if (slot.itemId === 'flashlight') {
      this.flashlightOn = false;
    }
    const name = ITEMS[slot.itemId].name;
    slot.quantity -= 1;
    if (slot.quantity <= 0) this.inventory[index] = null;
    this.showToast(`已丟棄：${name}`);
    this.emitHud();
  }

  public warpToLevel(levelId: string) {
    if (levelId === 'FRONTROOMS') {
      this.triggerVictory();
      return;
    }
    if (!LEVELS[levelId]) return;
    audio.unlock();
    this.loadLevel(levelId, true);
    if (this.mode === 'paused') {
      this.mode = 'playing';
      this.requestPointerLock();
    }
    this.emitHud();
  }

  public requestPointerLock() {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // fallback drag look still works
    }
  }

  private triggerFiresaltBlast() {
    audio.playFiresaltBlast();
    this.shakeIntensity = 0.35;
    let stunnedCount = 0;
    if (this.currentBuilt) {
      for (const ent of this.currentBuilt.entities) {
        if (!ent.hostile) continue;
        if (ent.position.distanceTo(this.playerPos) < 15) {
          ent.state = 'stunned';
          ent.stunTimer = 6.0;
          stunnedCount++;
        }
      }
    }
    this.showToast(
      stunnedCount > 0
        ? `火鹽爆裂！成功擊暈附近 ${stunnedCount} 個敵對實體 6 秒！`
        : '火鹽在前方炸裂出刺眼強光！'
    );
  }

  private addItemToInventory(itemId: ItemId): boolean {
    const def = ITEMS[itemId];
    // Stack into existing slot first
    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (slot && slot.itemId === itemId && slot.quantity < def.maxStack) {
        slot.quantity += 1;
        return true;
      }
    }
    // Otherwise place in first empty slot
    for (let i = 0; i < this.inventory.length; i++) {
      if (!this.inventory[i]) {
        this.inventory[i] = { itemId, quantity: 1 };
        return true;
      }
    }
    return false;
  }

  private loadLevel(levelId: string, playAudio: boolean) {
    if (this.currentBuilt) {
      this.scene.remove(this.currentBuilt.group);
      disposeObject3D(this.currentBuilt.group);
      this.currentBuilt = null;
    }

    const config = getLevelConfig(levelId);
    this.currentConfig = config;
    this.visitedLevels.add(config.id);
    this.saveState();

    this.levelElapsed = 0;
    this.twoMinToastShown = false;
    this.nearbyThreat = 0;
    this.isNightCycle = false;

    // Configure environment colors & fog
    this.scene.background = new THREE.Color(config.skyColor);
    this.scene.fog = new THREE.FogExp2(config.fogColor, config.fogDensity);
    this.ambientLight.color.set(config.ambientLightColor);
    this.ambientLight.intensity = config.ambientLightIntensity;
    this.hemiLight.color.set(config.hemiSkyColor);
    this.hemiLight.groundColor.set(config.hemiGroundColor);
    this.hemiLight.intensity = 0.55;
    this.keyLight.color.set(config.keyLightColor);
    this.keyLight.intensity = config.keyLightIntensity;

    // Build 3D level scene
    const built = buildLevelScene(config);
    this.currentBuilt = built;
    this.scene.add(built.group);

    this.playerPos.copy(built.spawnPos);
    this.playerVel.set(0, 0, 0);
    this.verticalVel = 0;
    this.isGrounded = true;
    this.yaw = built.spawnYaw;
    this.pitch = 0;

    // Auto-turn on flashlight in pitch black levels if battery available
    if ((config.id === 'level_6' || config.id === 'the_dark_metro') && this.battery > 5) {
      this.flashlightOn = true;
    }

    if (playAudio) {
      audio.playLevelTransition();
      audio.setAmbient(config.audioKind);
      if (config.specialNote) {
        this.showToast(config.specialNote);
      } else {
        this.showToast(`進入 ${config.code} · ${config.name} (${config.dangerClass})`);
      }
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 4.6;
  }

  private triggerDeath(cause: string) {
    if (this.godMode) return;
    this.mode = 'dead';
    this.deathCause = cause;
    this.keys.clear();
    audio.stopAmbient();
    audio.playDamage();
    if (document.pointerLockElement) document.exitPointerLock();
    this.emitHud();
  }

  private triggerVictory() {
    this.mode = 'victory';
    this.keys.clear();
    audio.stopAmbient();
    audio.playLevelTransition();
    if (document.pointerLockElement) document.exitPointerLock();
    this.emitHud();
  }

  private findClosestInteractable(): {
    prompt: InteractPrompt;
    exit?: ExitPortalInstance;
    item?: WorldItemInstance;
    isKitty?: boolean;
  } | null {
    if (!this.currentBuilt) return null;

    // 1. Check nearby items first
    let bestItem: WorldItemInstance | null = null;
    let bestItemDist = 2.6;
    for (const item of this.currentBuilt.items) {
      if (item.collected) continue;
      const d = item.position.distanceTo(this.playerPos);
      if (d < bestItemDist) {
        bestItemDist = d;
        bestItem = item;
      }
    }
    if (bestItem) {
      const def = ITEMS[bestItem.itemId];
      return {
        prompt: {
          type: 'item',
          label: `[E] 拾取 ${def.name}`,
          sublabel: def.enName,
        },
        item: bestItem,
      };
    }

    // 2. Check Kitty interaction in Level 974
    for (const ent of this.currentBuilt.entities) {
      if (ent.kind === 'kitty' && ent.position.distanceTo(this.playerPos) < 3.4) {
        const hasPlush = this.inventory.some((s) => s?.itemId === 'cute_plushie');
        return {
          prompt: {
            type: 'kitty',
            label: hasPlush ? '[E] 將可愛玩偶送給 Kitty → 傳送至 Level 399' : '[E] 向 Kitty 打招呼',
            sublabel: 'Kitty 是友善實體，喜歡可愛的玩偶',
          },
          isKitty: true,
        };
      }
    }

    // 3. Check nearby exits
    let bestExit: ExitPortalInstance | null = null;
    let bestExitDist = 3.2;
    for (const ex of this.currentBuilt.exits) {
      const d = ex.position.distanceTo(this.playerPos);
      if (d < Math.max(bestExitDist, ex.triggerRadius)) {
        bestExitDist = d;
        bestExit = ex;
      }
    }
    if (bestExit) {
      return {
        prompt: {
          type: bestExit.def.style === 'terminal' ? 'terminal' : 'exit',
          label: `[E] ${bestExit.def.label}`,
          sublabel: bestExit.def.description,
        },
        exit: bestExit,
      };
    }

    return null;
  }

  public interact() {
    if (this.mode !== 'playing') return;
    const hit = this.findClosestInteractable();
    if (!hit) return;

    if (hit.item) {
      const ok = this.addItemToInventory(hit.item.itemId);
      if (ok) {
        hit.item.collected = true;
        hit.item.mesh.visible = false;
        audio.playPickup();
        this.showToast(`拾取了 ${ITEMS[hit.item.itemId].name}`);
      } else {
        this.showToast('背包已滿！請先使用或丟棄 [X] 物品');
      }
      this.emitHud();
      return;
    }

    if (hit.isKitty) {
      const plushIdx = this.inventory.findIndex((s) => s?.itemId === 'cute_plushie');
      if (plushIdx >= 0) {
        const slot = this.inventory[plushIdx]!;
        slot.quantity -= 1;
        if (slot.quantity <= 0) this.inventory[plushIdx] = null;
        this.showToast('Kitty 開心地收下了可愛玩偶，並溫柔地將你送往 Level 399！');
        this.loadLevel('level_399', true);
      } else {
        this.sanity = Math.min(this.maxSanity, this.sanity + 15);
        this.showToast('Kitty 歪著頭安靜地看著你。你的理智平復了一些 (+15)');
      }
      this.emitHud();
      return;
    }

    if (hit.exit) {
      const target = hit.exit.def.targetLevelId;
      if (target === 'FRONTROOMS') {
        this.triggerVictory();
      } else {
        this.loadLevel(target, true);
        this.emitHud();
      }
    }
  }

  private resolveHorizontalCollisions(nextX: number, nextZ: number, radius: number, playerY: number): [number, number] {
    if (!this.currentBuilt) return [nextX, nextZ];
    let x = THREE.MathUtils.clamp(nextX, this.currentBuilt.worldBounds.minX, this.currentBuilt.worldBounds.maxX);
    let z = THREE.MathUtils.clamp(nextZ, this.currentBuilt.worldBounds.minZ, this.currentBuilt.worldBounds.maxZ);

    const checkBox = (b: ColliderBox) => {
      if (b.maxY !== undefined && playerY >= b.maxY - 0.15) return;
      if (b.minY !== undefined && playerY + 1.75 <= b.minY) return;
      const closestX = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest face
          const penLeft = Math.abs(x - b.minX);
          const penRight = Math.abs(b.maxX - x);
          const penTop = Math.abs(z - b.minZ);
          const penBottom = Math.abs(b.maxZ - z);
          const m = Math.min(penLeft, penRight, penTop, penBottom);
          if (m === penLeft) x = b.minX - radius;
          else if (m === penRight) x = b.maxX + radius;
          else if (m === penTop) z = b.minZ - radius;
          else z = b.maxZ + radius;
        }
      }
    };

    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.currentBuilt.colliders) checkBox(b);
    }
    return [x, z];
  }

  private updatePlayer(dt: number) {
    if (!this.currentBuilt) return;

    // Optional arrow-key camera turn support (scaled by sensitivity)
    const turnSpeed = 2.1 * this.settings.sensitivity;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    if (this.keys.has('ArrowUp')) this.pitch = Math.min(Math.PI / 2.2, this.pitch + 1.5 * this.settings.sensitivity * dt);
    if (this.keys.has('ArrowDown')) this.pitch = Math.max(-Math.PI / 2.2, this.pitch - 1.5 * this.settings.sensitivity * dt);

    // Build movement input vector
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW')) moveF += 1;
    if (this.keys.has('KeyS')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;

    const crouching = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moving = moveF !== 0 || moveR !== 0;

    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);

    const canSprint = wantsSprint && !crouching && moving && (this.stamina > 2 || this.godMode);
    let targetSpeed = 4.9;
    if (crouching) targetSpeed = 2.7;
    else if (canSprint) targetSpeed = this.currentConfig.id === 'level_exclaim' ? 8.2 : 7.6;
    if (this.speedBoostTimer > 0) targetSpeed *= 1.32;

    if (canSprint && !this.godMode) {
      const drain = this.currentConfig.id === 'level_exclaim' ? 7.5 : 15;
      this.stamina = Math.max(0, this.stamina - drain * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _v1.set(0, 0, 0);
    if (moving) {
      _v1.addScaledVector(_forward, moveF).addScaledVector(_right, moveR).normalize().multiplyScalar(targetSpeed);
    }

    // Smooth exponential damping for silky acceleration & braking
    const accelLambda = moving ? 12 : 14;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x, accelLambda, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z, accelLambda, dt);

    // Jump & gravity
    if (this.keys.has('Space') && this.isGrounded) {
      this.verticalVel = 5.4;
      this.isGrounded = false;
    }
    this.verticalVel -= 14.5 * dt;
    this.playerPos.y += this.verticalVel * dt;

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const [resolvedX, resolvedZ] = this.resolveHorizontalCollisions(nextX, nextZ, 0.48, this.playerPos.y);
    this.playerPos.x = resolvedX;
    this.playerPos.z = resolvedZ;

    const floorY = this.currentBuilt.groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.verticalVel = 0;
      this.isGrounded = true;
    } else if (this.playerPos.y - floorY < 0.28 && this.verticalVel <= 0) {
      // Smooth stair descent sticking
      this.playerPos.y = floorY;
      this.verticalVel = 0;
      this.isGrounded = true;
    }

    // Eye height smooth crouch & headbob
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const targetEye = crouching ? 1.12 : 1.68;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);

    if (horizSpeed > 0.45 && this.isGrounded) {
      this.headBobPhase += dt * (canSprint ? 13.5 : 8.5);
      audio.playFootstep(this.currentConfig.footstepSurface, canSprint);
    }

    const bobY = Math.sin(this.headBobPhase) * (canSprint ? 0.065 : 0.035) * Math.min(1, horizSpeed / 3);
    const bobX = Math.cos(this.headBobPhase * 0.5) * 0.025 * Math.min(1, horizSpeed / 3);

    // Decaying camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.25;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.25;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
    }

    this.camera.position.set(
      this.playerPos.x + bobX + shakeX,
      this.playerPos.y + this.eyeHeight + bobY + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // Update flashlight transform & battery
    if (this.flashlightOn) {
      if (!this.godMode) {
        this.battery = Math.max(0, this.battery - 1.15 * dt);
        if (this.battery <= 0) {
          this.flashlightOn = false;
          this.showToast('手電筒電量已耗盡！');
        }
      }
      this.flashlight.intensity = this.flashlightOn ? 4.2 : 0;
      this.camera.getWorldDirection(_camDir);
      this.flashlight.position.copy(this.camera.position);
      this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_camDir, 10);
    } else {
      this.flashlight.intensity = 0;
    }

    // Level-specific environmental rules (Sanity, Health drain, Level 998 Zones, Level 94 Day/Night)
    if (!this.godMode) {
      const drainMult = this.currentConfig.id === 'level_998' && this.playerPos.z < -30 ? 2.2 : 1;
      if (this.currentConfig.sanityDrainRate > 0) {
        this.sanity = Math.max(0, this.sanity - this.currentConfig.sanityDrainRate * drainMult * dt);
      } else if (this.currentConfig.sanityDrainRate < 0) {
        this.sanity = Math.min(this.maxSanity, this.sanity - this.currentConfig.sanityDrainRate * dt);
      }

      if (this.currentConfig.healthDrainRate > 0) {
        this.health = Math.max(0, this.health - this.currentConfig.healthDrainRate * dt);
        if (this.health <= 0) {
          this.triggerDeath(`在 ${this.currentConfig.code} 的極端環境中耗盡生命`);
          return;
        }
      }

      if (this.sanity <= 0) {
        this.health = Math.max(0, this.health - 2.2 * dt);
        if (this.health <= 0) {
          this.triggerDeath('理智徹底崩潰，迷失於後室之中');
          return;
        }
      }
    }

    // Level 998 (Zenith) dynamic 3-zone darkening based on player Z position
    if (this.currentConfig.archetype === 'zenith_expanse') {
      const t = THREE.MathUtils.clamp((24 - this.playerPos.z) / 68, 0, 1); // 0 = bright Zone 1, 1 = pitch-black Zone 3
      _cTmp1.set('#a8b5c4');
      _cTmp2.set('#05060a');
      _cTmp1.lerp(_cTmp2, t);
      (this.scene.background as THREE.Color).copy(_cTmp1);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_cTmp1);
        this.scene.fog.density = THREE.MathUtils.lerp(0.018, 0.085, t);
      }
      this.ambientLight.intensity = THREE.MathUtils.lerp(0.65, 0.08, t);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.05, 0.12, t);
    }

    // Level 94 (Motion) day / night cycle every 36 seconds
    if (this.currentConfig.archetype === 'motion_town') {
      const cycle = Math.sin((this.levelElapsed / 36) * Math.PI * 2);
      const nightFactor = THREE.MathUtils.clamp((-cycle - 0.1) * 1.4, 0, 1);
      this.isNightCycle = nightFactor > 0.5;
      _cTmp1.set('#8fd3f4').lerp(_cTmp2.set('#140c29'), nightFactor);
      (this.scene.background as THREE.Color).copy(_cTmp1);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_cTmp1);
        this.scene.fog.density = THREE.MathUtils.lerp(0.014, 0.038, nightFactor);
      }
      this.ambientLight.intensity = THREE.MathUtils.lerp(0.75, 0.24, nightFactor);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.35, 0.35, nightFactor);
    }
  }

  private updateEntities(dt: number, elapsed: number) {
    if (!this.currentBuilt) return;
    let maxThreat = 0;

    this.camera.getWorldDirection(_camDir);

    for (const ent of this.currentBuilt.entities) {
      ent.animPhase += dt * (ent.state === 'chase' ? 9.5 : 4.2);
      if (ent.attackCooldown > 0) ent.attackCooldown -= dt;

      // Ground entity cleanly
      ent.position.y = this.currentBuilt.groundHeightAt(ent.position.x, ent.position.z);

      const distToPlayer = ent.position.distanceTo(this.playerPos);

      // Peaceful entity (Kitty) OR God Mode active -> never attack or chase aggressively!
      if (!ent.hostile || this.godMode) {
        if (ent.kind === 'kitty') {
          // Kitty gently approaches to ~4.5m and gazes peacefully
          if (distToPlayer > 5.2 && distToPlayer < 22) {
            _v2.subVectors(this.playerPos, ent.position);
            _v2.y = 0;
            _v2.normalize();
            ent.position.addScaledVector(_v2, ent.speed * dt);
            ent.group.rotation.y = Math.atan2(_v2.x, _v2.z);
          } else {
            _v2.subVectors(this.playerPos, ent.position);
            ent.group.rotation.y = Math.atan2(_v2.x, _v2.z);
          }
        } else {
          // Hostile entity while God Mode ON: calmly patrol, ignore player completely
          ent.state = 'patrol';
          this.patrolEntity(ent, dt);
        }
      } else {
        // Normal Survival AI
        if (ent.state === 'stunned') {
          ent.stunTimer -= dt;
          if (ent.stunTimer <= 0) ent.state = 'patrol';
        } else {
          // Level 94 Animations only hunt during night cycle!
          const dormant = ent.kind === 'animation' && !this.isNightCycle;

          // Smiler flashlight recoil check
          let flashlightRecoil = false;
          if (ent.kind === 'smiler' && this.flashlightOn && distToPlayer < 13) {
            _v2.subVectors(ent.position, this.camera.position).normalize();
            if (_v2.dot(_camDir) > 0.86) {
              flashlightRecoil = true;
            }
          }

          if (dormant) {
            ent.state = 'patrol';
            this.patrolEntity(ent, dt * 0.45);
          } else if (flashlightRecoil) {
            ent.state = 'recoil';
            _v2.subVectors(ent.position, this.playerPos);
            _v2.y = 0;
            _v2.normalize();
            const [rx, rz] = this.resolveHorizontalCollisions(
              ent.position.x + _v2.x * ent.speed * 1.3 * dt,
              ent.position.z + _v2.z * ent.speed * 1.3 * dt,
              0.55,
              ent.position.y
            );
            ent.position.set(rx, ent.position.y, rz);
            ent.group.rotation.y = Math.atan2(-_v2.x, -_v2.z);
          } else if (distToPlayer < ent.detectionRange) {
            ent.state = 'chase';
            const threat = THREE.MathUtils.clamp(1 - distToPlayer / ent.detectionRange, 0, 1);
            if (threat > maxThreat) maxThreat = threat;

            _v2.subVectors(this.playerPos, ent.position);
            _v2.y = 0;
            const len = _v2.length();
            if (len > 0.1) {
              _v2.divideScalar(len);
              const moveSpeed = ent.chaseSpeed;
              const [nx, nz] = this.resolveHorizontalCollisions(
                ent.position.x + _v2.x * moveSpeed * dt,
                ent.position.z + _v2.z * moveSpeed * dt,
                0.55,
                ent.position.y
              );
              ent.position.set(nx, ent.position.y, nz);
              ent.group.rotation.y = Math.atan2(_v2.x, _v2.z);
            }

            // Melee Attack
            if (distToPlayer < ent.attackRange && ent.attackCooldown <= 0) {
              ent.attackCooldown = 1.15;
              this.health = Math.max(0, this.health - ent.damage);
              this.sanity = Math.max(0, this.sanity - 10);
              this.damageFlash = 1.0;
              this.shakeIntensity = 0.65;
              this.hitstopTimer = 0.055; // crisp 55ms combat hitstop
              audio.playDamage();
              if (this.health <= 0) {
                this.triggerDeath(`遭到 ${ent.name} 襲擊身亡`);
                return;
              }
            }
          } else {
            ent.state = 'patrol';
            this.patrolEntity(ent, dt);
          }
        }
      }

      // Apply transform & limb animations
      ent.group.position.copy(ent.position);
      const swing = Math.sin(ent.animPhase) * (ent.state === 'chase' ? 0.72 : 0.35);
      if (ent.parts.leftArm) ent.parts.leftArm.rotation.x = swing;
      if (ent.parts.rightArm) ent.parts.rightArm.rotation.x = -swing;
      if (ent.parts.leftLeg) ent.parts.leftLeg.rotation.x = -swing;
      if (ent.parts.rightLeg) ent.parts.rightLeg.rotation.x = swing;
      if (ent.parts.leftWing && ent.parts.rightWing) {
        const flap = Math.sin(elapsed * 18 + ent.animPhase) * 0.55;
        ent.parts.leftWing.rotation.z = flap;
        ent.parts.rightWing.rotation.z = -flap;
        ent.group.position.y += Math.sin(elapsed * 4 + ent.animPhase) * 0.25;
      }
      if (ent.kind === 'smiler') {
        ent.group.position.y += Math.sin(elapsed * 2.5 + ent.animPhase) * 0.16;
      }
    }

    this.nearbyThreat = maxThreat;
    if (maxThreat > 0.28 && !this.godMode) {
      audio.playHeartbeat(maxThreat);
    }
  }

  private patrolEntity(ent: { position: THREE.Vector3; patrolTarget: THREE.Vector3; homePos: THREE.Vector3; speed: number; group: THREE.Group }, dt: number) {
    _v2.subVectors(ent.patrolTarget, ent.position);
    _v2.y = 0;
    const dist = _v2.length();
    if (dist < 1.2) {
      ent.patrolTarget.set(
        ent.homePos.x + (Math.random() - 0.5) * 16,
        ent.homePos.y,
        ent.homePos.z + (Math.random() - 0.5) * 16
      );
    } else {
      _v2.divideScalar(dist);
      const [nx, nz] = this.resolveHorizontalCollisions(
        ent.position.x + _v2.x * ent.speed * dt,
        ent.position.z + _v2.z * ent.speed * dt,
        0.55,
        ent.position.y
      );
      ent.position.set(nx, ent.position.y, nz);
      ent.group.rotation.y = Math.atan2(_v2.x, _v2.z);
    }
  }

  private computeExitMarkers(): ProjectedExitMarker[] {
    const showHints = this.godMode || this.levelElapsed >= 120;
    if (!showHints || !this.currentBuilt) return [];

    const markers: ProjectedExitMarker[] = [];
    for (const ex of this.currentBuilt.exits) {
      _proj.copy(ex.position);
      _proj.y += 2.3;
      const distance = this.playerPos.distanceTo(ex.position);
      _proj.project(this.camera);
      const inFront = _proj.z < 1.0;
      let sx = (_proj.x + 1) * 0.5;
      let sy = (1 - _proj.y) * 0.5;

      if (!inFront) {
        sx = 1 - sx;
        sy = 0.92;
      }
      sx = THREE.MathUtils.clamp(sx, 0.06, 0.94);
      sy = THREE.MathUtils.clamp(sy, 0.12, 0.88);

      markers.push({
        id: ex.def.id,
        label: ex.def.label,
        targetName: ex.targetName,
        distance: Math.round(distance),
        screenX: sx,
        screenY: sy,
        inFront,
        accentColor: ex.def.accentColor,
      });
    }
    return markers;
  }

  private buildHudSnapshot(): HudSnapshot {
    const interactable = this.mode === 'playing' ? this.findClosestInteractable() : null;
    const runGoal = this.currentBuilt?.runGoalZ !== undefined ? 128 : 0;
    const runDist =
      this.currentBuilt?.runGoalZ !== undefined
        ? Math.max(0, Math.round(56 - this.playerPos.z))
        : 0;

    return {
      mode: this.mode,
      levelId: this.currentConfig.id,
      levelElapsed: this.levelElapsed,
      exitHintsActive: this.godMode || this.levelElapsed >= 120,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      sanity: Math.round(this.sanity),
      maxSanity: this.maxSanity,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      godMode: this.godMode,
      vhsEnabled: this.vhsEnabled,
      muted: audio.isMuted(),
      speedBoostTimer: Math.ceil(this.speedBoostTimer),
      isPointerLocked: this.isPointerLocked,
      nearbyThreat: this.nearbyThreat,
      damageFlash: this.damageFlash,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      selectedSlot: this.selectedSlot,
      interactPrompt: interactable?.prompt ?? null,
      exitMarkers: this.computeExitMarkers(),
      visitedLevels: Array.from(this.visitedLevels),
      toastMessage: this.toastMessage,
      deathCause: this.deathCause,
      levelRunDistance: runDist,
      levelRunGoal: runGoal,
      isNightCycle: this.isNightCycle,
      settings: { ...this.settings },
      currentFps: this.currentFps,
    };
  }

  private emitHud() {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;

      const nowMs = performance.now();
      if (!this.isSoftwareGl && this.settings.fpsLimit > 0) {
        const minFrameMs = (1000 / this.settings.fpsLimit) * 0.88;
        if (nowMs - this.lastRenderTimestamp < minFrameMs) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastRenderTimestamp = nowMs;

      // Measure real smoothed FPS over 0.5s window
      this.fpsFrames++;
      if (nowMs - this.fpsSampleStart >= 500) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / (nowMs - this.fpsSampleStart));
        this.fpsFrames = 0;
        this.fpsSampleStart = nowMs;
      }

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.getElapsedTime();

      // Update animated props & flickering ceiling lights
      if (this.currentBuilt) {
        for (const p of this.currentBuilt.animatedProps) {
          if (p.kind === 'bob') {
            p.obj.position.y = p.baseY + Math.sin(elapsed * 2.4 + p.phase) * 0.08;
            p.obj.rotation.y += dt * 1.1;
          } else if (p.kind === 'float') {
            p.obj.position.y = p.baseY + Math.sin(elapsed * 1.1 + p.phase) * 0.45;
          } else if (p.kind === 'spin') {
            p.obj.rotation.x += dt * 0.8;
            p.obj.rotation.y += dt * 1.2;
          } else if (p.kind === 'water') {
            p.obj.position.y = p.baseY + Math.sin(elapsed * 1.6) * 0.06;
          }
        }

        // Level ! dramatic red emergency strobe; other levels subtle realistic fluorescent flicker
        const isAlarm = this.currentConfig.archetype === 'run_corridor';
        this.currentBuilt.flickerLights.forEach((light, idx) => {
          if (isAlarm) {
            light.intensity = 1.2 + Math.abs(Math.sin(elapsed * 6.5 + idx * 0.6)) * 2.8;
          } else if (Math.sin(elapsed * 17 + idx * 3.1) > 0.96) {
            light.intensity = 0.6;
          } else {
            light.intensity = THREE.MathUtils.damp(light.intensity, 1.45, 8, dt);
          }
        });
      }

      if (this.mode === 'title') {
        // Atmospheric slow found-footage camera pan through Level 0
        this.titleOrbitAngle += dt * 0.14;
        this.camera.position.set(
          Math.sin(this.titleOrbitAngle) * 6.5,
          1.72 + Math.sin(elapsed * 0.9) * 0.06,
          4 + Math.cos(this.titleOrbitAngle) * 5.0
        );
        this.camera.lookAt(Math.sin(this.titleOrbitAngle + 0.6) * 14, 1.55, -14);
        this.flashlight.intensity = 0;
      } else if (this.mode === 'playing') {
        // Hitstop freeze on heavy entity attack
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.levelElapsed += dt;
          if (!this.twoMinToastShown && !this.godMode && this.levelElapsed >= 120) {
            this.twoMinToastShown = true;
            this.showToast('停留已超過 2 分鐘：已自動標記本層所有出口位置！');
          }
          this.updatePlayer(dt);
          this.updateEntities(dt, elapsed);
        }

        if (this.damageFlash > 0) {
          this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
        }
        if (this.toastTimer > 0) {
          this.toastTimer -= dt;
          if (this.toastTimer <= 0) this.toastMessage = null;
        }
      }

      this.renderer.render(this.scene, this.camera);

      // Throttled HUD sync so React reconciliation never bottlenecks WebGL
      this.hudEmitAccum += dt;
      const hudInterval = this.godMode || this.levelElapsed >= 120 ? 0.065 : 0.12;
      if (this.hudEmitAccum >= hudInterval) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }

      if (this.isSoftwareGl) afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) this.frameId = window.setTimeout(tick, 16);
    else this.frameId = requestAnimationFrame(tick);
  }

  // ================= EVENT HANDLERS =================
  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (e.code === 'Escape') {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
      return;
    }

    if (this.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    // Global quick toggles available during gameplay
    if (e.code === 'KeyV' && (this.mode === 'playing' || this.mode === 'paused')) {
      this.toggleVhs();
      return;
    }
    if (e.code === 'KeyG' && (this.mode === 'playing' || this.mode === 'paused')) {
      this.toggleGodMode();
      return;
    }
    if (e.code === 'KeyM' && (this.mode === 'playing' || this.mode === 'paused')) {
      this.toggleMute();
      return;
    }

    if (this.mode !== 'playing') return;

    this.keys.add(e.code);

    if (e.code === 'KeyF') this.toggleFlashlight();
    else if (e.code === 'KeyE') this.interact();
    else if (e.code === 'KeyQ') this.useSlot(this.selectedSlot);
    else if (e.code === 'KeyX') this.dropSlot(this.selectedSlot);
    else if (e.code === 'Digit1') this.selectSlot(0);
    else if (e.code === 'Digit2') this.selectSlot(1);
    else if (e.code === 'Digit3') this.selectSlot(2);
    else if (e.code === 'Digit4') this.selectSlot(3);
    else if (e.code === 'Digit5') this.selectSlot(4);
    else if (e.code === 'Digit6') this.selectSlot(5);
    else if (e.code === 'Tab' || e.code === 'KeyI') {
      e.preventDefault();
      this.pauseGame();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleBlur() {
    this.keys.clear();
    this.isDraggingLook = false;
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.mode !== 'playing') return;
    audio.unlock();
    if (!this.isPointerLocked) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 0) {
      // Left click while locked uses selected item or interacts
      const hit = this.findClosestInteractable();
      if (hit) this.interact();
      else this.useSlot(this.selectedSlot);
    }
  }

  private handleMouseUp() {
    this.isDraggingLook = false;
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.mode !== 'playing') return;
    const sens = 0.0022 * this.settings.sensitivity;
    if (this.isPointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -Math.PI / 2.2, Math.PI / 2.2);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const dragSens = 0.004 * this.settings.sensitivity;
      this.yaw -= dx * dragSens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * dragSens, -Math.PI / 2.2, Math.PI / 2.2);
    }
  }

  private handleWheel(e: WheelEvent) {
    if (this.mode !== 'playing') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectedSlot = (this.selectedSlot + dir + this.inventory.length) % this.inventory.length;
    this.emitHud();
  }

  private handlePointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    audio.stopAmbient();

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);

    if (this.currentBuilt) {
      disposeObject3D(this.currentBuilt.group);
    }
    this.envMap?.dispose();
    disposeAllCachedTextures();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
