import * as THREE from 'three';
import { ITEMS } from '../data/items';
import { getLevelDisplayName } from '../data/levels';
import { EntityKind, ItemId, LevelConfig, LevelExitDef } from '../types/game';
import { createEntity, EntityInstance } from './entities';
import { getProceduralTexture, makeSignTexture, TextureKey } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface ExitPortalInstance {
  def: LevelExitDef;
  position: THREE.Vector3;
  triggerRadius: number;
  mesh: THREE.Group;
  targetName: string;
}

export interface WorldItemInstance {
  id: string;
  itemId: ItemId;
  position: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

export interface BuiltLevel {
  group: THREE.Group;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  colliders: ColliderBox[];
  exits: ExitPortalInstance[];
  items: WorldItemInstance[];
  entities: EntityInstance[];
  flickerLights: THREE.PointLight[];
  animatedProps: { obj: THREE.Object3D; kind: 'float' | 'spin' | 'bob' | 'water'; baseY: number; phase: number }[];
  groundHeightAt: (x: number, z: number) => number;
  worldBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  runGoalZ?: number;
}

function addBox(
  parent: THREE.Group,
  colliders: ColliderBox[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  collide = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  if (collide) {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
    });
  }
  return mesh;
}

function buildExitDoor(
  def: LevelExitDef,
  pos: THREE.Vector3,
  rotY: number
): ExitPortalInstance {
  const group = new THREE.Group();
  group.position.copy(pos);
  group.rotation.y = rotY;
  const accent = new THREE.Color(def.accentColor);
  const targetName = getLevelDisplayName(def.targetLevelId);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.45,
    metalness: 0.6,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.2,
  });

  if (def.style === 'terminal') {
    // Composite retro desk + monitor + keyboard + glowing screen
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.85, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.7 })
    );
    desk.position.y = 0.425;
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.68, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xd4cfc4, roughness: 0.55 })
    );
    monitor.position.set(0, 1.2, -0.05);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.48), glowMat);
    screen.position.set(0, 1.22, 0.235);
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.06, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.65 })
    );
    kb.position.set(0, 0.88, 0.25);
    group.add(desk, monitor, screen, kb);
  } else if (def.style === 'altar') {
    // Level 999 Altar of Repentance
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.8, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a1f38, roughness: 0.75 })
    );
    base.position.y = 0.2;
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.7, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x3d2e52, roughness: 0.5 })
    );
    pedestal.position.y = 1.0;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat);
    orb.position.y = 2.05;
    group.add(base, pedestal, orb);
  } else if (def.style === 'rift' || def.style === 'portal') {
    // Swirling portal archway
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 10, 24), frameMat);
    ring.position.y = 1.65;
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 20),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    inner.position.y = 1.65;
    group.add(ring, inner);
  } else {
    // Architectural Door / Gate / Elevator / Train / Window (composite 6 parts)
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 0.28), frameMat);
    leftPost.position.set(-0.92, 1.375, 0);
    const rightPost = leftPost.clone();
    rightPost.position.x = 0.92;
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.24, 0.32), frameMat);
    header.position.set(0, 2.78, 0);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 2.6, 0.14),
      new THREE.MeshStandardMaterial({
        color: def.style === 'train' ? 0x3b4d63 : def.style === 'elevator' ? 0x8e99a6 : 0x3a3532,
        roughness: 0.42,
        metalness: def.style === 'elevator' || def.style === 'train' ? 0.72 : 0.2,
      })
    );
    doorPanel.position.set(0, 1.3, 0);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.1, 0.34), glowMat);
    strip.position.set(0, 2.68, 0.04);

    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6c35c, metalness: 0.9, roughness: 0.2 })
    );
    handle.position.set(0.62, 1.18, 0.14);

    const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.72), glowMat);
    windowPane.position.set(0, 1.85, 0.09);

    group.add(leftPost, rightPost, header, doorPanel, strip, handle, windowPane);
  }

  // Overhead readable Wiki Destination Sign
  const signTex = makeSignTexture(
    def.targetLevelId === 'FRONTROOMS' ? 'EXIT: FRONTROOMS' : def.targetLevelId.replace(/_/g, ' ').toUpperCase(),
    def.label,
    '#0d1016',
    def.accentColor
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.78),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(0, 3.35, 0.12);
  group.add(sign);

  return {
    def,
    position: pos.clone(),
    triggerRadius: 2.5,
    mesh: group,
    targetName,
  };
}

function buildWorldItemMesh(itemId: ItemId): THREE.Group {
  const def = ITEMS[itemId];
  const group = new THREE.Group();
  const baseColor = new THREE.Color(def.color);
  const accentColor = new THREE.Color(def.accent);

  const matA = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.35, metalness: 0.25 });
  const matB = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5, emissive: accentColor, emissiveIntensity: 0.35 });

  if (itemId === 'almond_water' || itemId === 'liquid_pain') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.38, 12), matA);
    body.position.y = 0.2;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.12, 10), matA);
    neck.position.y = 0.44;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), matB);
    cap.position.y = 0.52;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 12), matB);
    label.position.y = 0.22;
    group.add(body, neck, cap, label);
  } else if (itemId === 'medkit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.34), matA);
    box.position.y = 0.14;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.06), matB);
    crossH.position.y = 0.27;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.2), matB);
    crossV.position.y = 0.27;
    group.add(box, crossH, crossV);
  } else if (itemId === 'firesalt') {
    for (let i = 0; i < 3; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), matB);
      shard.scale.set(0.65, 1.6, 0.65);
      shard.position.set((i - 1) * 0.11, 0.22, (i % 2) * 0.06);
      shard.rotation.z = (i - 1) * 0.35;
      group.add(shard);
    }
  } else if (itemId === 'cute_plushie') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), matA);
    body.position.y = 0.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), matA);
    head.position.y = 0.42;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), matB);
    earL.position.set(-0.09, 0.56, 0);
    const earR = earL.clone();
    earR.position.x = 0.09;
    group.add(body, head, earL, earR);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), matA);
    base.position.y = 0.16;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10), matB);
    cap.position.y = 0.32;
    group.add(base, cap);
  }

  // Subtle floor ring so items are readable in dark levels
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.32, 18),
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  group.add(halo);

  return group;
}

// Composite 3D Prop Helpers (3–8 parts each)
function createArcadeCabinet(accentHex: number, broken = false): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1930, roughness: 0.45, metalness: 0.35 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: broken ? 0.4 : 1.4,
    roughness: 0.2,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.9), bodyMat);
  base.position.y = 1.1;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.64), screenMat);
  screen.position.set(0, 1.45, 0.46);
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 0.12), screenMat);
  marquee.position.set(0, 2.02, 0.44);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.38), new THREE.MeshStandardMaterial({ color: 0x332b4f, roughness: 0.5 }));
  deck.position.set(0, 1.02, 0.52);
  g.add(base, screen, marquee, deck);
  if (broken) {
    g.rotation.z = (Math.random() - 0.5) * 0.25;
  }
  return g;
}

function createHospitalBed(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x8d99ae, metalness: 0.75, roughness: 0.3 });
  const sheet = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 0.85 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 2.2), metal);
  frame.position.y = 0.62;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 2.08), sheet);
  mattress.position.y = 0.78;
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.65, 0.08), metal);
  headboard.position.set(0, 0.95, -1.06);
  g.add(frame, mattress, headboard);
  for (const [lx, lz] of [[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 6), metal);
    leg.position.set(lx, 0.31, lz);
    g.add(leg);
  }
  return g;
}

function createSubwayTrain(accentHex: number, rusted = false): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: rusted ? 0x3a2c2c : 0xcbd5e1,
    metalness: rusted ? 0.45 : 0.78,
    roughness: rusted ? 0.82 : 0.28,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: rusted ? 0.25 : 0.8,
    roughness: 0.3,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: rusted ? 0x1a141f : 0xfff3c4,
    emissive: rusted ? 0x2e1040 : 0xffdf85,
    emissiveIntensity: rusted ? 0.35 : 0.9,
    roughness: 0.2,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 14.5), hullMat);
  body.position.y = 1.95;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.35, 14.52), stripeMat);
  stripe.position.y = 1.45;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 14.2), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  roof.position.y = 3.6;
  const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 13.5), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
  bogie.position.y = 0.28;
  g.add(body, stripe, roof, bogie);
  for (let z = -5.2; z <= 5.2; z += 2.6) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.95, 1.5), winMat);
    win.position.set(0, 2.38, z);
    g.add(win);
  }
  return g;
}

function createHouse(colorHex: number, roofHex: number): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: getProceduralTexture('house_siding', 2, 2),
    color: colorHex,
    roughness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.82 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffd166, emissiveIntensity: 0.55, roughness: 0.25 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.6, 6.2), wallMat);
  base.position.y = 2.3;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 6.0;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.16), new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.7 }));
  door.position.set(0, 1.1, 3.12);
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.16), winMat);
  w1.position.set(-1.9, 2.6, 3.12);
  const w2 = w1.clone();
  w2.position.x = 1.9;
  g.add(base, roof, door, w1, w2);
  return g;
}

function createColumn(height: number, radius: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.08 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius, height - 0.7, 14), mat);
  shaft.position.y = height / 2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.5, 0.4, radius * 2.5), mat);
  base.position.y = 0.2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.6, 0.4, radius * 2.6), mat);
  cap.position.y = height - 0.2;
  g.add(shaft, base, cap);
  return g;
}

function createNeonPalm(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b1f47, roughness: 0.7 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 4.6, 8), trunkMat);
  trunk.position.y = 2.3;
  g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 2.2), leafMat);
    frond.position.set(Math.cos(a) * 0.9, 4.55, Math.sin(a) * 0.9);
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = 0.45;
    g.add(frond);
  }
  return g;
}

function createStreetLamp(colorHex = 0xffe0a3): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262a30, metalness: 0.75, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), poleMat);
  arm.position.set(0.65, 6.1, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  bulb.position.set(1.25, 5.95, 0);
  g.add(pole, arm, bulb);
  return g;
}

function addCeilingLightGrid(
  group: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height: number,
  step: number,
  colorHex: number,
  flickerLights: THREE.PointLight[],
  withPointLights = true,
  intensity = 1.4
) {
  const panelGeo = new THREE.BoxGeometry(1.8, 0.08, 0.85);
  const panelMat = new THREE.MeshBasicMaterial({ color: colorHex });
  let count = 0;
  for (let x = minX; x <= maxX; x += step) {
    for (let z = minZ; z <= maxZ; z += step) {
      const m = new THREE.Mesh(panelGeo, panelMat);
      m.position.set(x, height - 0.05, z);
      group.add(m);
      if (withPointLights && count < 3 && ((Math.round(x) + Math.round(z)) % 2 === 0)) {
        const pl = new THREE.PointLight(colorHex, intensity, step * 2.8);
        pl.position.set(x, height - 0.45, z);
        group.add(pl);
        flickerLights.push(pl);
        count++;
      }
    }
  }
}

function placeExitsOnSlots(
  group: THREE.Group,
  exitsDef: LevelExitDef[],
  slots: { pos: THREE.Vector3; rotY: number }[],
  exitsOut: ExitPortalInstance[]
) {
  exitsDef.forEach((def, idx) => {
    const slot = slots[idx % slots.length];
    const portal = buildExitDoor(def, slot.pos, slot.rotY);
    group.add(portal.mesh);
    exitsOut.push(portal);
  });
}

function spawnItemsAtSpots(
  group: THREE.Group,
  itemPool: ItemId[],
  spots: THREE.Vector3[],
  itemsOut: WorldItemInstance[],
  animatedProps: BuiltLevel['animatedProps']
) {
  if (itemPool.length === 0) return;
  spots.forEach((spot, idx) => {
    const itemId = itemPool[idx % itemPool.length];
    const mesh = buildWorldItemMesh(itemId);
    mesh.position.copy(spot);
    group.add(mesh);
    itemsOut.push({
      id: `item_${idx}_${itemId}`,
      itemId,
      position: spot.clone(),
      mesh,
      collected: false,
    });
    animatedProps.push({ obj: mesh, kind: 'bob', baseY: spot.y, phase: idx * 1.1 });
  });
}

function spawnEntitiesAtSpots(
  group: THREE.Group,
  roster: { kind: EntityKind; count: number }[],
  spots: THREE.Vector3[],
  entitiesOut: EntityInstance[]
) {
  let spotIdx = 0;
  roster.forEach((entry) => {
    for (let i = 0; i < entry.count; i++) {
      const sp = spots[spotIdx % spots.length].clone();
      sp.x += (Math.random() - 0.5) * 1.2;
      sp.z += (Math.random() - 0.5) * 1.2;
      const ent = createEntity(`ent_${entry.kind}_${spotIdx}`, entry.kind, sp);
      group.add(ent.group);
      entitiesOut.push(ent);
      spotIdx++;
    }
  });
}

export function buildLevelScene(config: LevelConfig): BuiltLevel {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const exits: ExitPortalInstance[] = [];
  const items: WorldItemInstance[] = [];
  const entities: EntityInstance[] = [];
  const flickerLights: THREE.PointLight[] = [];
  const animatedProps: BuiltLevel['animatedProps'] = [];

  let spawnPos = new THREE.Vector3(0, 0, 0);
  let spawnYaw = 0;
  let worldBounds = { minX: -28, maxX: 28, minZ: -28, maxZ: 28 };
  let groundHeightAt = (_x: number, _z: number) => 0;
  let runGoalZ: number | undefined;

  const makeMat = (
    key: TextureKey,
    rx: number,
    ry: number,
    roughness = 0.85,
    metalness = 0.05,
    color = 0xffffff
  ) =>
    new THREE.MeshStandardMaterial({
      map: getProceduralTexture(key, rx, ry),
      roughness,
      metalness,
      color,
    });

  // Helper to build standard bounded indoor box room
  const buildRoomShell = (
    w: number,
    h: number,
    d: number,
    floorKey: TextureKey,
    wallKey: TextureKey,
    ceilKey: TextureKey,
    floorRough = 0.88,
    wallRough = 0.82
  ) => {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      makeMat(floorKey, Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(d / 4)), floorRough)
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      makeMat(ceilKey, Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(d / 4)), 0.9)
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = h;
    group.add(ceil);

    const wallMatX = makeMat(wallKey, Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)), wallRough);
    const wallMatZ = makeMat(wallKey, Math.max(1, Math.round(d / 4)), Math.max(1, Math.round(h / 4)), wallRough);

    addBox(group, colliders, 0, h / 2, -d / 2, w, h, 0.8, wallMatX);
    addBox(group, colliders, 0, h / 2, d / 2, w, h, 0.8, wallMatX);
    addBox(group, colliders, -w / 2, h / 2, 0, 0.8, h, d, wallMatZ);
    addBox(group, colliders, w / 2, h / 2, 0, 0.8, h, d, wallMatZ);
    worldBounds = { minX: -w / 2 + 1, maxX: w / 2 - 1, minZ: -d / 2 + 1, maxZ: d / 2 - 1 };
  };

  switch (config.archetype) {
    // ================= LEVEL 0: THE LOBBY =================
    case 'lobby_maze': {
      buildRoomShell(54, 4.2, 54, 'l0_carpet', 'l0_wallpaper', 'l0_ceiling', 0.94, 0.85);
      const wallMat = makeMat('l0_wallpaper', 2, 1, 0.85);
      const pillarMat = makeMat('l0_wallpaper', 1, 1, 0.85);

      // Iconic asymmetrical Backrooms Level 0 partition walls & columns
      const walls: [number, number, number, number][] = [
        [-12, -16, 12, 0.6],
        [10, -18, 10, 0.6],
        [-18, -4, 0.6, 14],
        [-6, -6, 0.6, 10],
        [6, -8, 12, 0.6],
        [16, -2, 0.6, 14],
        [-14, 8, 12, 0.6],
        [4, 6, 0.6, 14],
        [14, 14, 14, 0.6],
        [-4, 18, 14, 0.6],
        [-20, 16, 0.6, 12],
      ];
      walls.forEach(([x, z, w, d]) => addBox(group, colliders, x, 2.1, z, w, 4.2, d, wallMat));
      for (const [px, pz] of [[-10, 0], [10, 0], [0, -14], [0, 12], [-18, -18], [18, 18]]) {
        addBox(group, colliders, px, 2.1, pz, 1.4, 4.2, 1.4, pillarMat);
      }

      addCeilingLightGrid(group, -20, 20, -20, 20, 4.2, 10, 0xfff5c0, flickerLights, true, 1.5);
      spawnPos.set(0, 0, 2);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(24.8, 0, -20), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-24.8, 0, -22), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, -25.8), rotY: 0 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-4, 0, -12),
          new THREE.Vector3(12, 0, -4),
          new THREE.Vector3(-16, 0, 12),
          new THREE.Vector3(16, 0, 18),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-18, 0, -15), new THREE.Vector3(18, 0, 12)], entities);
      break;
    }

    // ================= LEVEL 1: HABITABLE ZONE =================
    case 'warehouse': {
      buildRoomShell(60, 5.8, 60, 'concrete_floor', 'concrete_wall', 'concrete_floor', 0.85, 0.85);
      const colMat = makeMat('concrete_wall', 1, 2, 0.88);
      const crateMat = makeMat('wood_crate', 1, 1, 0.78);

      for (let x = -20; x <= 20; x += 10) {
        for (let z = -20; z <= 20; z += 10) {
          if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
          addBox(group, colliders, x, 2.9, z, 1.4, 5.8, 1.4, colMat);
        }
      }
      // M.E.G. supply crate stacks & puddles
      for (const [cx, cz] of [[-7, -5], [8, -12], [-15, 8], [14, 15], [5, 8], [-12, -16]]) {
        addBox(group, colliders, cx, 0.75, cz, 1.5, 1.5, 1.5, crateMat);
        addBox(group, colliders, cx + 1.6, 0.55, cz + 0.2, 1.1, 1.1, 1.1, crateMat);
      }
      const puddleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.65 });
      for (const [px, pz] of [[3, -6], [-8, 4], [12, 2]]) {
        const p = new THREE.Mesh(new THREE.CircleGeometry(2.4, 16), puddleMat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(px, 0.02, pz);
        group.add(p);
      }

      addCeilingLightGrid(group, -22, 22, -22, 22, 5.8, 11, 0xe2e8f0, flickerLights, true, 1.45);
      spawnPos.set(0, 0, 0);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -28.8), rotY: 0 },
          { pos: new THREE.Vector3(28.8, 0, -10), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-28.8, 0, 8), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(28.8, 0, 18), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, 28.8), rotY: Math.PI },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-7, 1.5, -5),
          new THREE.Vector3(8, 1.5, -12),
          new THREE.Vector3(-15, 1.5, 8),
          new THREE.Vector3(14, 1.5, 15),
          new THREE.Vector3(5, 1.5, 8),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-22, 0, -20), new THREE.Vector3(22, 0, 20)], entities);
      break;
    }

    // ================= LEVEL 2: PIPE DREAMS =================
    case 'pipe_corridor': {
      buildRoomShell(44, 3.8, 72, 'concrete_floor', 'pipe_wall', 'dark_metal', 0.82, 0.72);
      const wallMat = makeMat('pipe_wall', 4, 1, 0.68, 0.35);
      const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6b4b35, metalness: 0.75, roughness: 0.4 });

      // Long parallel maintenance corridors with connecting cross-passages
      addBox(group, colliders, -8, 1.9, -12, 0.9, 3.8, 36, wallMat);
      addBox(group, colliders, 8, 1.9, 10, 0.9, 3.8, 38, wallMat);
      addBox(group, colliders, -8, 1.9, 20, 0.9, 3.8, 22, wallMat);
      addBox(group, colliders, 8, 1.9, -22, 0.9, 3.8, 20, wallMat);

      // Overhead 3D pipes running lengthwise
      for (const px of [-15, -3, 3, 15]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 70, 10), pipeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(px, 3.35, 0);
        group.add(pipe);
      }

      addCeilingLightGrid(group, -16, 16, -28, 28, 3.8, 14, 0xffaa66, flickerLights, true, 1.15);
      spawnPos.set(0, 0, 28);
      spawnYaw = 0;

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -34.8), rotY: 0 },
          { pos: new THREE.Vector3(20.8, 0, -24), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-20.8, 0, 26), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0, 8),
          new THREE.Vector3(-15, 0, -6),
          new THREE.Vector3(15, 0, 4),
          new THREE.Vector3(0, 0, -22),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-14, 0, -18), new THREE.Vector3(14, 0, -10), new THREE.Vector3(0, 0, -14)],
        entities
      );
      break;
    }

    // ================= LEVEL 3: ELECTRICAL STATION =================
    case 'electrical_halls': {
      buildRoomShell(54, 4.0, 54, 'concrete_floor', 'brick_wall', 'dark_metal', 0.85, 0.85);
      const brickMat = makeMat('brick_wall', 3, 1, 0.88);
      const machMat = new THREE.MeshStandardMaterial({ color: 0x38404a, metalness: 0.72, roughness: 0.42 });

      const walls: [number, number, number, number][] = [
        [-10, -12, 16, 0.8],
        [12, -10, 14, 0.8],
        [-14, 4, 0.8, 18],
        [0, 2, 0.8, 16],
        [14, 8, 0.8, 18],
        [-6, 16, 16, 0.8],
      ];
      walls.forEach(([x, z, w, d]) => addBox(group, colliders, x, 2.0, z, w, 4.0, d, brickMat));

      // Electrical transformer cages
      for (const [mx, mz] of [[-18, -18], [18, -18], [-6, -4], [8, 12], [18, 18]]) {
        addBox(group, colliders, mx, 1.3, mz, 2.2, 2.6, 1.8, machMat);
        const indicator = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.25, 0.1),
          new THREE.MeshBasicMaterial({ color: 0xffb703 })
        );
        indicator.position.set(mx, 2.1, mz + 0.94);
        group.add(indicator);
      }

      addCeilingLightGrid(group, -20, 20, -20, 20, 4.0, 12, 0xffd166, flickerLights, true, 1.0);
      spawnPos.set(-4, 0, 22);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(-25.8, 0, -20), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(25.8, 0, -18), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(25.8, 0, 20), rotY: -Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-8, 0, 10),
          new THREE.Vector3(8, 0, -4),
          new THREE.Vector3(-18, 0, -4),
          new THREE.Vector3(16, 0, -22),
          new THREE.Vector3(4, 0, 18),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-18, 0, -10),
          new THREE.Vector3(18, 0, 4),
          new THREE.Vector3(6, 0, -20),
          new THREE.Vector3(-8, 0, -20),
          new THREE.Vector3(20, 0, -14),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL 4 & LEVEL 4.4: OFFICE / BLOOD OFFICE =================
    case 'office':
    case 'blood_office': {
      const isBlood = config.archetype === 'blood_office';
      buildRoomShell(
        56,
        4.2,
        56,
        isBlood ? 'blood_carpet' : 'office_carpet',
        isBlood ? 'blood_wall' : 'office_wall',
        'l0_ceiling',
        0.88,
        0.75
      );
      const cubicleMat = new THREE.MeshStandardMaterial({
        color: isBlood ? 0x5c2e30 : 0x99a5b0,
        roughness: 0.72,
      });
      const deskMat = new THREE.MeshStandardMaterial({
        color: isBlood ? 0x3b2020 : 0xd6cfc2,
        roughness: 0.55,
      });

      // Cubicle rows & desks
      for (let x = -18; x <= 18; x += 9) {
        for (let z = -16; z <= 12; z += 9) {
          if (Math.abs(x) < 5 && Math.abs(z) < 5) continue;
          addBox(group, colliders, x, 0.85, z, 3.6, 1.7, 0.24, cubicleMat);
          addBox(group, colliders, x, 0.42, z + 0.9, 2.4, 0.84, 1.1, deskMat);
        }
      }

      // Rainy / Blood-Sea panoramic windows along north wall
      const winColor = isBlood ? 0x991119 : 0x5e7487;
      for (let x = -20; x <= 20; x += 8) {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 2.4),
          new THREE.MeshBasicMaterial({ color: winColor })
        );
        win.position.set(x, 2.3, -27.55);
        group.add(win);
      }

      addCeilingLightGrid(
        group,
        -20,
        20,
        -20,
        20,
        4.2,
        10,
        isBlood ? 0xff4d4d : 0xf1f5f9,
        flickerLights,
        true,
        isBlood ? 1.15 : 1.55
      );
      spawnPos.set(0, 0, 20);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -26.8), rotY: 0 },
          { pos: new THREE.Vector3(26.8, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-26.8, 0, -14), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(26.8, 0, 14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-26.8, 0, 14), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-9, 0.88, -6),
          new THREE.Vector3(9, 0.88, -6),
          new THREE.Vector3(-18, 0.88, 3),
          new THREE.Vector3(18, 0.88, 3),
          new THREE.Vector3(0, 0, -18),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-16, 0, -18), new THREE.Vector3(16, 0, -18), new THREE.Vector3(0, 0, -8)],
        entities
      );
      break;
    }

    // ================= LEVEL 5: TERROR HOTEL =================
    case 'terror_hotel': {
      buildRoomShell(52, 5.2, 64, 'hotel_carpet', 'hotel_wall', 'hotel_wall', 0.85, 0.7);
      const wallMat = makeMat('hotel_wall', 3, 1, 0.72);
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, metalness: 0.85, roughness: 0.25 });

      // Grand corridor walls & ornate pillars
      addBox(group, colliders, -10, 2.6, -6, 0.9, 5.2, 34, wallMat);
      addBox(group, colliders, 10, 2.6, 6, 0.9, 5.2, 34, wallMat);

      for (let z = -22; z <= 22; z += 11) {
        const chand = new THREE.Group();
        chand.position.set(0, 4.4, z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 18), goldMat);
        ring.rotation.x = Math.PI / 2;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
        chand.add(ring, bulb);
        group.add(chand);
        const pl = new THREE.PointLight(0xffcb80, 1.8, 18);
        pl.position.set(0, 4.1, z);
        group.add(pl);
        flickerLights.push(pl);
      }

      spawnPos.set(0, 0, 24);
      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -30.8), rotY: 0 },
          { pos: new THREE.Vector3(24.8, 0, -16), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-24.8, 0, -16), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(-24.8, 0, 18), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-17, 0, -10),
          new THREE.Vector3(17, 0, -6),
          new THREE.Vector3(0, 0, -16),
          new THREE.Vector3(16, 0, 16),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-18, 0, -20), new THREE.Vector3(18, 0, -18), new THREE.Vector3(0, 0, -6)],
        entities
      );
      break;
    }

    // ================= LEVEL 6: LIGHTS OUT =================
    case 'lights_out': {
      buildRoomShell(54, 4.4, 54, 'dark_metal', 'dark_metal', 'dark_metal', 0.65, 0.58);
      const wallMat = makeMat('dark_metal', 2, 1, 0.6, 0.55);

      const walls: [number, number, number, number][] = [
        [-12, -14, 14, 0.8],
        [10, -14, 14, 0.8],
        [-14, 2, 0.8, 16],
        [0, -2, 0.8, 16],
        [14, 4, 0.8, 16],
        [-6, 14, 16, 0.8],
      ];
      walls.forEach(([x, z, w, d]) => addBox(group, colliders, x, 2.2, z, w, 4.4, d, wallMat));

      spawnPos.set(0, 0, 22);
      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -25.8), rotY: 0 },
          { pos: new THREE.Vector3(25.8, 0, -16), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-25.8, 0, -16), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(25.8, 0, 16), rotY: -Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-6, 0, 16),
          new THREE.Vector3(8, 0, 4),
          new THREE.Vector3(-18, 0, -6),
          new THREE.Vector3(16, 0, -20),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-18, 0, -18), new THREE.Vector3(18, 0, -12), new THREE.Vector3(4, 0, -10)],
        entities
      );
      break;
    }

    // ================= LEVEL 7: THALASSOPHOBIA =================
    case 'flooded_ocean': {
      // Endless dark ocean floor + wooden floating piers & ruined house foyer
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(360, 360),
        makeMat('water_surface', 45, 45, 0.16, 0.35)
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.y = -0.15;
      group.add(ocean);
      animatedProps.push({ obj: ocean, kind: 'water', baseY: -0.15, phase: 0 });

      const woodMat = makeMat('wood_crate', 4, 1, 0.82);
      const deckMat = makeMat('wood_crate', 2, 2, 0.82);

      // Connected floating boardwalks over the dark ocean
      const walkways: [number, number, number, number][] = [
        [0, 18, 12, 12],     // starting flooded foyer platform
        [0, -4, 5, 36],      // main pier going north
        [-16, -12, 28, 5],   // west pier
        [16, -16, 28, 5],    // east pier
        [0, -28, 14, 12],    // deep ocean cave platform
      ];
      walkways.forEach(([x, z, w, d]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), woodMat);
        m.position.set(x, 0.0, z);
        m.receiveShadow = true;
        group.add(m);
      });

      // Submerged ruin pillars rising from ocean
      for (const [rx, rz] of [[-12, 4], [14, 6], [-22, -26], [24, -26], [10, -22]]) {
        const ruin = createColumn(9, 1.1, 0x384d5e);
        ruin.position.set(rx, -1.5, rz);
        ruin.rotation.z = (Math.random() - 0.5) * 0.15;
        group.add(ruin);
      }

      // Starting house frame walls
      addBox(group, colliders, -5.8, 2.2, 18, 0.6, 4.4, 12, deckMat);
      addBox(group, colliders, 5.8, 2.2, 18, 0.6, 4.4, 12, deckMat);

      worldBounds = { minX: -32, maxX: 32, minZ: -34, maxZ: 25 };
      spawnPos.set(0, 0, 20);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0.15, -31), rotY: 0 },
          { pos: new THREE.Vector3(27, 0.15, -16), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0.15, 23.5), rotY: Math.PI },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0.16, 6),
          new THREE.Vector3(-22, 0.16, -12),
          new THREE.Vector3(16, 0.16, -16),
          new THREE.Vector3(0, 0.16, -24),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-18, 0, -12), new THREE.Vector3(18, 0, -16)], entities);
      break;
    }

    // ================= LEVEL 8: CAVE SYSTEM =================
    case 'cavern': {
      buildRoomShell(62, 7.5, 62, 'cavern_rock', 'cavern_rock', 'cavern_rock', 0.95, 0.95);
      const rockMat = makeMat('cavern_rock', 2, 2, 0.94);
      const oreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.2, roughness: 0.3 });

      // Stalagmites & rock formations
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * Math.PI * 2;
        const r = 10 + (i % 3) * 7.5;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        if (Math.hypot(x, z - 20) < 6) continue;
        const h = 3.2 + (i % 4) * 1.1;
        const rock = new THREE.Mesh(new THREE.ConeGeometry(1.6, h, 7), rockMat);
        rock.position.set(x, h / 2, z);
        group.add(rock);
        colliders.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 1.2, maxZ: z + 1.2 });

        if (i % 4 === 0) {
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), oreMat);
          crystal.position.set(x + 1.3, 0.6, z);
          group.add(crystal);
          const pl = new THREE.PointLight(0x38bdf8, 1.1, 12);
          pl.position.set(x + 1.3, 1.4, z);
          group.add(pl);
        }
      }

      spawnPos.set(0, 0, 24);
      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -29.8), rotY: 0 },
          { pos: new THREE.Vector3(-29.8, 0, -8), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(29.8, 0, -12), rotY: -Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-8, 0, 12),
          new THREE.Vector3(10, 0, 6),
          new THREE.Vector3(-12, 0, -14),
          new THREE.Vector3(14, 0, -16),
          new THREE.Vector3(0, 0, -4),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-16, 0, -18),
          new THREE.Vector3(16, 0, -18),
          new THREE.Vector3(-20, 0, 4),
          new THREE.Vector3(20, 0, 4),
          new THREE.Vector3(0, 0, -16),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL 9: THE SUBURBS (NIGHT) =================
    case 'suburbs_night': {
      // Extended grass & asphalt outdoor midnight town
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(340, 340),
        makeMat('grass_motion', 40, 40, 0.95, 0.0, 0x263829)
      );
      ground.rotation.x = -Math.PI / 2;
      group.add(ground);

      const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(10, 110), makeMat('asphalt', 1, 16, 0.88));
      roadNS.rotation.x = -Math.PI / 2;
      roadNS.position.y = 0.025;
      const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(110, 10), makeMat('asphalt', 16, 1, 0.88));
      roadEW.rotation.x = -Math.PI / 2;
      roadEW.position.y = 0.03;
      group.add(roadNS, roadEW);

      // Suburban houses along streets
      const houseSpots: [number, number, number][] = [
        [-14, -18, Math.PI / 2],
        [-14, -32, Math.PI / 2],
        [14, -18, -Math.PI / 2],
        [14, -32, -Math.PI / 2],
        [-14, 18, Math.PI / 2],
        [14, 18, -Math.PI / 2],
        [-28, -14, 0],
        [28, -14, 0],
      ];
      const palette = [0x8b95a1, 0x9c8b78, 0x76857d, 0x8a7985];
      houseSpots.forEach(([hx, hz, ry], idx) => {
        const h = createHouse(palette[idx % palette.length], 0x2a2d36);
        h.position.set(hx, 0, hz);
        h.rotation.y = ry;
        group.add(h);
        colliders.push({ minX: hx - 3.4, maxX: hx + 3.4, minZ: hz - 3.4, maxZ: hz + 3.4 });
      });

      // Midnight streetlamps
      for (const [lx, lz] of [[-6, -24], [6, -12], [-6, 12], [6, 26], [-22, -6], [22, 6]]) {
        const lamp = createStreetLamp(0xffd28a);
        lamp.position.set(lx, 0, lz);
        group.add(lamp);
      }

      worldBounds = { minX: -42, maxX: 42, minZ: -44, maxZ: 40 };
      spawnPos.set(0, 0, 30);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -40), rotY: 0 },
          { pos: new THREE.Vector3(38, 0, 0), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-38, 0, 0), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, 38), rotY: Math.PI },
          { pos: new THREE.Vector3(-24, 0, -34), rotY: Math.PI / 4 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-5, 0, 14),
          new THREE.Vector3(6, 0, -6),
          new THREE.Vector3(-18, 0, 4),
          new THREE.Vector3(20, 0, -4),
          new THREE.Vector3(0, 0, -26),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-18, 0, -24),
          new THREE.Vector3(18, 0, -24),
          new THREE.Vector3(-26, 0, 10),
          new THREE.Vector3(26, 0, 10),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL !: RUN FOR YOUR LIFE! =================
    case 'run_corridor': {
      // Iconic 140m red flashing hospital sprint corridor!
      const len = 148;
      buildRoomShell(9.2, 4.2, len, 'hospital_floor', 'hospital_wall', 'l0_ceiling', 0.55, 0.72);
      runGoalZ = -len / 2 + 4;

      // Hospital beds & obstacle gurneys to weave around while sprinting
      for (let z = 44; z >= -58; z -= 11) {
        const side = Math.round(z) % 2 === 0 ? -2.3 : 2.3;
        const bed = createHospitalBed();
        bed.position.set(side, 0, z);
        bed.rotation.y = (Math.random() - 0.5) * 0.45;
        group.add(bed);
        colliders.push({ minX: side - 0.8, maxX: side + 0.8, minZ: z - 1.1, maxZ: z + 1.1 });
      }

      // Flashing crimson emergency beacons along corridor ceiling
      for (let z = 62; z >= -64; z -= 14) {
        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 0.25, 0.4),
          new THREE.MeshBasicMaterial({ color: 0xff1a1a })
        );
        beacon.position.set(0, 4.05, z);
        group.add(beacon);
        if (flickerLights.length < 8) {
          const pl = new THREE.PointLight(0xff1e1e, 2.5, 22);
          pl.position.set(0, 3.6, z);
          group.add(pl);
          flickerLights.push(pl);
        }
      }

      spawnPos.set(0, 0, 56);
      spawnYaw = 0;

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -72.8), rotY: 0 },
          { pos: new THREE.Vector3(3.6, 0, -68), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-3.8, 0, -8), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0, 36),
          new THREE.Vector3(-1.5, 0, 12),
          new THREE.Vector3(1.5, 0, -18),
          new THREE.Vector3(0, 0, -44),
        ],
        items,
        animatedProps
      );
      // Horde spawns right behind player at +68Z and charges down the hallway!
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-2.4, 0, 68),
          new THREE.Vector3(-1.0, 0, 70),
          new THREE.Vector3(0, 0, 69),
          new THREE.Vector3(1.2, 0, 70),
          new THREE.Vector3(2.4, 0, 68),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL 94: MOTION =================
    case 'motion_town': {
      // Extended vivid green rolling meadow + pastel stop-motion houses + floating Castle of Transparent Mountain
      const meadow = new THREE.Mesh(
        new THREE.PlaneGeometry(360, 360),
        makeMat('grass_motion', 48, 48, 0.9)
      );
      meadow.rotation.x = -Math.PI / 2;
      group.add(meadow);

      const path = new THREE.Mesh(
        new THREE.PlaneGeometry(6.5, 90),
        new THREE.MeshStandardMaterial({ color: 0xe9d8a6, roughness: 0.9 })
      );
      path.rotation.x = -Math.PI / 2;
      path.position.y = 0.025;
      group.add(path);

      const pastelColors = [0xffadad, 0xffd6a5, 0xfdffb6, 0xcaffbf, 0x9bf6ff, 0xbdb2ff];
      const spots: [number, number, number][] = [
        [-13, 14, Math.PI / 2],
        [13, 14, -Math.PI / 2],
        [-13, -4, Math.PI / 2],
        [13, -4, -Math.PI / 2],
        [-13, -22, Math.PI / 2],
        [13, -22, -Math.PI / 2],
      ];
      spots.forEach(([hx, hz, ry], idx) => {
        const house = createHouse(pastelColors[idx % pastelColors.length], 0xe63946);
        house.position.set(hx, 0, hz);
        house.rotation.y = ry;
        group.add(house);
        colliders.push({ minX: hx - 3.4, maxX: hx + 3.4, minZ: hz - 3.4, maxZ: hz + 3.4 });
      });

      // Iconic floating Castle of Transparent Mountain on the north horizon!
      const castle = new THREE.Group();
      castle.position.set(0, 14, -52);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(16, 12, 8), new THREE.MeshStandardMaterial({ color: 0x72efdd, transparent: true, opacity: 0.65, roughness: 0.25 }));
      hill.position.y = -4;
      const keep = new THREE.Mesh(new THREE.BoxGeometry(10, 9, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
      keep.position.y = 5;
      castle.add(hill, keep);
      for (const tx of [-5.2, 5.2]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
        tower.position.set(tx, 6.5, 3);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.5, 10), new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.4 }));
        spire.position.set(tx, 14.5, 3);
        castle.add(tower, spire);
      }
      group.add(castle);
      animatedProps.push({ obj: castle, kind: 'float', baseY: 14, phase: 0 });

      worldBounds = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };
      spawnPos.set(0, 0, 28);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -36), rotY: 0 },
          { pos: new THREE.Vector3(24, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, 36), rotY: Math.PI },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-4, 0, 12),
          new THREE.Vector3(5, 0, -8),
          new THREE.Vector3(-18, 0, -14),
          new THREE.Vector3(18, 0, 4),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-22, 0, -12), new THREE.Vector3(22, 0, -12), new THREE.Vector3(0, 0, -24)],
        entities
      );
      break;
    }

    // ================= LEVEL 399 & LEVEL 399.1: NEON ARCADE / BROKEN ARCADE =================
    case 'neon_arcade':
    case 'broken_arcade': {
      const broken = config.archetype === 'broken_arcade';
      buildRoomShell(
        60,
        5.4,
        60,
        'arcade_carpet',
        broken ? 'broken_neon_wall' : 'neon_wall',
        'dark_metal',
        0.72,
        0.55
      );
      const neonColors = broken ? [0xff1e56, 0x9d0208, 0x7209b7] : [0x00f5d4, 0xff2a9d, 0xfacc15, 0x8b5cf6];

      // Rows of composite 3D arcade cabinets
      let ci = 0;
      for (let x = -18; x <= 18; x += 9) {
        for (let z = -16; z <= 12; z += 5.5) {
          if (Math.abs(x) < 4 && Math.abs(z) < 6) continue;
          const cab = createArcadeCabinet(neonColors[ci % neonColors.length], broken && ci % 2 === 0);
          cab.position.set(x, 0, z);
          cab.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
          group.add(cab);
          colliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: z - 0.65, maxZ: z + 0.65 });
          ci++;
        }
      }

      addCeilingLightGrid(
        group,
        -22,
        22,
        -22,
        22,
        5.4,
        14,
        broken ? 0xff2a6d : 0xd946ef,
        flickerLights,
        true,
        broken ? 1.2 : 1.7
      );
      spawnPos.set(0, 0, 22);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -28.8), rotY: 0 },
          { pos: new THREE.Vector3(28.8, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-28.8, 0, -14), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(28.8, 0, 12), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-28.8, 0, 12), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, 28.8), rotY: Math.PI },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0, 8),
          new THREE.Vector3(-12, 0, -6),
          new THREE.Vector3(12, 0, -6),
          new THREE.Vector3(0, 0, -18),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-18, 0, -18), new THREE.Vector3(18, 0, -18), new THREE.Vector3(0, 0, -14)],
        entities
      );
      break;
    }

    // ================= LEVEL 513: SYNTHWAVE AQUASCAPE =================
    case 'synthwave_aqua': {
      buildRoomShell(56, 6.5, 68, 'synth_grid', 'neon_wall', 'dark_metal', 0.25, 0.5);
      // Shallow glowing water layer over grid
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 66),
        new THREE.MeshStandardMaterial({ color: 0x00d9ff, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.34 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.05;
      group.add(water);

      // Glowing neon palms & cyan arch ribs
      for (let z = -24; z <= 24; z += 12) {
        const palmL = createNeonPalm(0xff2a9d);
        palmL.position.set(-14, 0, z);
        const palmR = createNeonPalm(0x00f5d4);
        palmR.position.set(14, 0, z);
        group.add(palmL, palmR);
        colliders.push({ minX: -14.6, maxX: -13.4, minZ: z - 0.6, maxZ: z + 0.6 });
        colliders.push({ minX: 13.4, maxX: 14.6, minZ: z - 0.6, maxZ: z + 0.6 });
      }

      addCeilingLightGrid(group, -18, 18, -24, 24, 6.5, 16, 0x00f5d4, flickerLights, true, 1.6);
      spawnPos.set(0, 0, 26);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -32.8), rotY: 0 },
          { pos: new THREE.Vector3(26.8, 0, -8), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-26.8, 0, -8), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-6, 0.08, 8), new THREE.Vector3(6, 0.08, -8), new THREE.Vector3(0, 0.08, -20)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(0, 0, -16)], entities);
      break;
    }

    // ================= LEVEL 514: VAPORWAVE MANSION =================
    case 'vaporwave_mansion': {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), makeMat('marble_checker', 38, 38, 0.25, 0.1));
      ground.rotation.x = -Math.PI / 2;
      group.add(ground);

      // Giant glowing retro sunset sphere on horizon
      const sun = new THREE.Mesh(
        new THREE.CircleGeometry(28, 32),
        new THREE.MeshBasicMaterial({ color: 0xff9f43 })
      );
      sun.position.set(0, 26, -110);
      group.add(sun);

      // Classical marble colonnade & vaporwave villa facade walls
      const wallMat = makeMat('vapor_wall', 3, 1, 0.38);
      addBox(group, colliders, -18, 3.2, -16, 0.9, 6.4, 28, wallMat);
      addBox(group, colliders, 18, 3.2, -16, 0.9, 6.4, 28, wallMat);

      for (let z = -26; z <= 22; z += 8) {
        for (const cx of [-10, 10]) {
          const col = createColumn(6.5, 0.72, 0xfaf5ff);
          col.position.set(cx, 0, z);
          group.add(col);
          colliders.push({ minX: cx - 0.85, maxX: cx + 0.85, minZ: z - 0.85, maxZ: z + 0.85 });
        }
      }
      for (const [px, pz] of [[-14, 16], [14, 16], [-14, -2], [14, -2]]) {
        const palm = createNeonPalm(0xf472b6);
        palm.position.set(px, 0, pz);
        group.add(palm);
      }

      worldBounds = { minX: -34, maxX: 34, minZ: -36, maxZ: 34 };
      spawnPos.set(0, 0, 26);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -32), rotY: 0 },
          { pos: new THREE.Vector3(26, 0, -10), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-26, 0, -10), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0, 10),
          new THREE.Vector3(-14, 0, -14),
          new THREE.Vector3(14, 0, -14),
          new THREE.Vector3(0, 0, -22),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-14, 0, -22), new THREE.Vector3(14, 0, -18)], entities);
      break;
    }

    // ================= LEVEL 666: WELCOME TO HELL =================
    case 'hell_corridor': {
      buildRoomShell(46, 6.2, 68, 'hell_obsidian', 'hell_obsidian', 'hell_obsidian', 0.85, 0.88);
      // Glowing lava channels flanking central obsidian bridge
      const magmaMat = new THREE.MeshStandardMaterial({
        map: getProceduralTexture('hell_magma', 2, 16),
        emissive: 0xff3b00,
        emissiveIntensity: 1.4,
        roughness: 0.4,
      });
      for (const lx of [-13, 13]) {
        const lava = new THREE.Mesh(new THREE.PlaneGeometry(10, 64), magmaMat);
        lava.rotation.x = -Math.PI / 2;
        lava.position.set(lx, 0.03, 0);
        group.add(lava);
      }

      // Iconic "WELCOME TO HELL" glowing monolithic banner at entrance
      const hellSign = new THREE.Mesh(
        new THREE.PlaneGeometry(9.5, 2.4),
        new THREE.MeshBasicMaterial({
          map: makeSignTexture('WELCOME TO HELL', 'LEVEL 666 — DO NOT LOOK BACK', '#1a0200', '#ff3b00'),
          side: THREE.DoubleSide,
        })
      );
      hellSign.position.set(0, 4.4, 14);
      group.add(hellSign);

      for (let z = -24; z <= 24; z += 12) {
        const colL = createColumn(6.2, 0.9, 0x1a0c0c);
        colL.position.set(-7, 0, z);
        const colR = createColumn(6.2, 0.9, 0x1a0c0c);
        colR.position.set(7, 0, z);
        group.add(colL, colR);
        colliders.push({ minX: -8, maxX: -6, minZ: z - 1, maxZ: z + 1 });
        colliders.push({ minX: 6, maxX: 8, minZ: z - 1, maxZ: z + 1 });
      }

      addCeilingLightGrid(group, -12, 12, -26, 26, 6.2, 16, 0xff4500, flickerLights, true, 2.0);
      spawnPos.set(0, 0, 26);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -32.8), rotY: 0 },
          { pos: new THREE.Vector3(21.8, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-21.8, 0, -14), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-3, 0, 8), new THREE.Vector3(3, 0, -10), new THREE.Vector3(0, 0, -22)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-12, 0, -18),
          new THREE.Vector3(12, 0, -18),
          new THREE.Vector3(0, 0, -12),
          new THREE.Vector3(0, 0, -24),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL 699: THE AZURE DEEP =================
    case 'azure_deep': {
      buildRoomShell(60, 8.5, 60, 'pool_tile_dark', 'pool_tile_dark', 'pool_tile_dark', 0.35, 0.45);
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 58),
        new THREE.MeshStandardMaterial({
          map: getProceduralTexture('azure_water', 10, 10),
          emissive: 0x0369a1,
          emissiveIntensity: 0.45,
          roughness: 0.12,
          transparent: true,
          opacity: 0.72,
        })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.08;
      group.add(water);

      // Towering brutalist tiled monolith columns
      for (let x = -20; x <= 20; x += 10) {
        for (let z = -20; z <= 20; z += 10) {
          if (Math.abs(x) < 5 && Math.abs(z) < 5) continue;
          addBox(group, colliders, x, 4.25, z, 2.2, 8.5, 2.2, makeMat('pool_tile_dark', 1, 3, 0.4));
        }
      }

      addCeilingLightGrid(group, -20, 20, -20, 20, 8.5, 16, 0x38bdf8, flickerLights, true, 1.8);
      spawnPos.set(0, 0, 24);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -28.8), rotY: 0 },
          { pos: new THREE.Vector3(28.8, 0, -12), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-28.8, 0, -12), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-5, 0.1, 10),
          new THREE.Vector3(6, 0.1, -6),
          new THREE.Vector3(-14, 0.1, -16),
          new THREE.Vector3(14, 0.1, -16),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-18, 0, -18), new THREE.Vector3(18, 0, -18), new THREE.Vector3(0, 0, -12)],
        entities
      );
      break;
    }

    // ================= LEVEL 799: STARLIGHT STATION =================
    case 'starlight_station': {
      // Elevated starlit railway platform floating in cosmic void
      const plat = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 76), makeMat('starlight_floor', 6, 18, 0.25, 0.35));
      plat.position.y = -0.6;
      group.add(plat);

      // Starfield dome particles
      const starPos = new Float32Array(900 * 3);
      for (let i = 0; i < 900; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.6;
        const r = 70 + Math.random() * 40;
        starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        starPos[i * 3 + 1] = Math.cos(phi) * r - 10;
        starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      group.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe0e7ff, size: 0.7 })));

      // Glowing memory monoliths + parked Starlight Express train
      for (let z = -26; z <= 26; z += 13) {
        const monoL = createColumn(5.8, 0.55, 0x312e81);
        monoL.position.set(-8.5, 0, z);
        const monoR = createColumn(5.8, 0.55, 0x312e81);
        monoR.position.set(8.5, 0, z);
        group.add(monoL, monoR);
        const pl = new THREE.PointLight(0x818cf8, 1.5, 16);
        pl.position.set(0, 5.2, z);
        group.add(pl);
      }

      const train = createSubwayTrain(0x818cf8, false);
      train.position.set(13.8, -0.4, -4);
      group.add(train);

      worldBounds = { minX: -11, maxX: 11, minZ: -36, maxZ: 36 };
      spawnPos.set(0, 0, 28);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(10.5, 0, -4), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, -35), rotY: 0 },
          { pos: new THREE.Vector3(-10.5, 0, -14), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-4, 0, 12), new THREE.Vector3(4, 0, -8), new THREE.Vector3(0, 0, -24)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-5, 0, -18)], entities);
      break;
    }

    // ================= LEVEL 922: ESCHERIAN STAIRWELL =================
    case 'escher_stairwell': {
      // Climbable multi-tier concrete stairwell wrapping around a misty endless central atrium!
      const wallMat = makeMat('escher_concrete', 4, 4, 0.82);
      const stairMat = makeMat('escher_concrete', 2, 4, 0.78);

      // Outer 28x28 tall stairwell shaft walls
      const shaftSize = 28;
      const shaftH = 26;
      addBox(group, colliders, 0, shaftH / 2, -shaftSize / 2, shaftSize, shaftH, 0.8, wallMat);
      addBox(group, colliders, 0, shaftH / 2, shaftSize / 2, shaftSize, shaftH, 0.8, wallMat);
      addBox(group, colliders, -shaftSize / 2, shaftH / 2, 0, 0.8, shaftH, shaftSize, wallMat);
      addBox(group, colliders, shaftSize / 2, shaftH / 2, 0, 0.8, shaftH, shaftSize, wallMat);

      // Base floor
      const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(shaftSize, shaftSize), stairMat);
      baseFloor.rotation.x = -Math.PI / 2;
      group.add(baseFloor);

      // Build 3 connected upward sloped ramps + landings around the perimeter (0m -> 4m -> 8m -> 12m)
      interface RampSeg {
        minX: number;
        maxX: number;
        minZ: number;
        maxZ: number;
        hFn: (x: number, z: number) => number;
      }
      const ramps: RampSeg[] = [];
      const addLanding = (cx: number, cz: number, w: number, d: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), stairMat);
        m.position.set(cx, y - 0.25, cz);
        group.add(m);
        ramps.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, hFn: () => y });
      };
      const addSlopeZ = (cx: number, zStart: number, zEnd: number, width: number, yStart: number, yEnd: number) => {
        const len = Math.abs(zEnd - zStart);
        const dy = yEnd - yStart;
        const slopeLen = Math.hypot(len, dy);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.4, slopeLen), stairMat);
        mesh.position.set(cx, (yStart + yEnd) / 2 - 0.2, (zStart + zEnd) / 2);
        mesh.rotation.x = Math.atan2(dy, zEnd - zStart);
        group.add(mesh);
        ramps.push({
          minX: cx - width / 2,
          maxX: cx + width / 2,
          minZ: Math.min(zStart, zEnd),
          maxZ: Math.max(zStart, zEnd),
          hFn: (_x, z) => THREE.MathUtils.lerp(yStart, yEnd, THREE.MathUtils.clamp((z - zStart) / (zEnd - zStart), 0, 1)),
        });
      };
      const addSlopeX = (cz: number, xStart: number, xEnd: number, width: number, yStart: number, yEnd: number) => {
        const len = Math.abs(xEnd - xStart);
        const dy = yEnd - yStart;
        const slopeLen = Math.hypot(len, dy);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.4, width), stairMat);
        mesh.position.set((xStart + xEnd) / 2, (yStart + yEnd) / 2 - 0.2, cz);
        mesh.rotation.z = Math.atan2(dy, xEnd - xStart);
        group.add(mesh);
        ramps.push({
          minX: Math.min(xStart, xEnd),
          maxX: Math.max(xStart, xEnd),
          minZ: cz - width / 2,
          maxZ: cz + width / 2,
          hFn: (x, _z) => THREE.MathUtils.lerp(yStart, yEnd, THREE.MathUtils.clamp((x - xStart) / (xEnd - xStart), 0, 1)),
        });
      };

      // West ramp going north (y: 0 -> 4)
      addSlopeZ(-10, 8, -8, 6, 0, 4);
      addLanding(-10, -10.5, 6.5, 5.5, 4);
      // North ramp going east (y: 4 -> 8)
      addSlopeX(-10.5, -7, 7, 5.5, 4, 8);
      addLanding(10.5, -10.5, 6.5, 5.5, 8);
      // East ramp going south (y: 8 -> 12)
      addSlopeZ(10.5, -7.5, 7.5, 5.5, 8, 12);
      addLanding(10.5, 10.5, 6.5, 5.5, 12);
      // Top bridge across south (y: 12)
      addLanding(0, 10.5, 15, 5.5, 12);

      // Decorative central Escher floating arches
      for (const ay of [5, 11, 17]) {
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 1.4), wallMat);
        bridge.position.set(0, ay, 0);
        bridge.rotation.y = ay * 0.4;
        group.add(bridge);
      }

      groundHeightAt = (x, z) => {
        let best = 0;
        for (const r of ramps) {
          if (x >= r.minX - 0.4 && x <= r.maxX + 0.4 && z >= r.minZ - 0.4 && z <= r.maxZ + 0.4) {
            best = Math.max(best, r.hFn(x, z));
          }
        }
        return best;
      };

      worldBounds = { minX: -13, maxX: 13, minZ: -13, maxZ: 13 };
      spawnPos.set(-10, 0, 10);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 12, 13.0), rotY: Math.PI },       // Summit door -> Level 998
          { pos: new THREE.Vector3(10.5, 8, -13.0), rotY: 0 },          // Mid landing -> The End
          { pos: new THREE.Vector3(-10, 4, -13.0), rotY: 0 },           // First landing -> Level 94
          { pos: new THREE.Vector3(6, 0, 13.0), rotY: Math.PI },        // Ground floor -> Level 995
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-10, 4.1, -10.5),
          new THREE.Vector3(10.5, 8.1, -10.5),
          new THREE.Vector3(10.5, 12.1, 10.5),
        ],
        items,
        animatedProps
      );
      break;
    }

    // ================= LEVEL 974: KITTY'S HOUSE =================
    case 'kittys_house': {
      buildRoomShell(32, 4.6, 32, 'kitty_wood', 'kitty_wall', 'kitty_wall', 0.65, 0.72);
      const pinkMat = new THREE.MeshStandardMaterial({ color: 0xffa6d3, roughness: 0.6 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff5fa, roughness: 0.45 });

      // Cozy pastel living room sofa, table, rug, pink lamps
      const rug = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), new THREE.MeshStandardMaterial({ color: 0xff85c0, roughness: 0.92 }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.025, 0);
      group.add(rug);

      addBox(group, colliders, -8, 0.55, 0, 2.2, 1.1, 6.2, pinkMat);
      addBox(group, colliders, -8.8, 1.15, 0, 0.6, 1.3, 6.2, pinkMat);
      addBox(group, colliders, 0, 0.4, 0, 2.8, 0.8, 1.8, whiteMat);
      addBox(group, colliders, 9, 0.5, -8, 4.5, 1.0, 2.4, whiteMat);

      addCeilingLightGrid(group, -10, 10, -10, 10, 4.6, 10, 0xffe6f2, flickerLights, true, 1.65);
      spawnPos.set(0, 0, 11);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -14.8), rotY: 0 },
          { pos: new THREE.Vector3(14.8, 0, 2), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-14.8, 0, 10), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(0, 0.82, 0), new THREE.Vector3(9, 1.02, -8), new THREE.Vector3(-5, 0, -10)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(4, 0, -7)], entities);
      break;
    }

    // ================= LEVEL 995: REALITY ALIGNED HOUSES =================
    case 'aligned_houses': {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), makeMat('grass_motion', 40, 40, 0.9, 0, 0x454f5e));
      ground.rotation.x = -Math.PI / 2;
      group.add(ground);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 130), makeMat('asphalt', 1, 20, 0.85));
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0.025;
      group.add(road);

      const vivid = [0xf59e0b, 0x3b82f6, 0xef4444, 0x10b981, 0xa855f7];
      for (let i = 0; i < 6; i++) {
        const z = -34 + i * 13;
        const hL = createHouse(vivid[i % vivid.length], 0x1e293b);
        hL.position.set(-12, 0, z);
        hL.rotation.y = Math.PI / 2;
        const hR = createHouse(vivid[(i + 2) % vivid.length], 0x1e293b);
        hR.position.set(12, 0, z);
        hR.rotation.y = -Math.PI / 2;
        group.add(hL, hR);
        colliders.push({ minX: -15.4, maxX: -8.6, minZ: z - 3.4, maxZ: z + 3.4 });
        colliders.push({ minX: 8.6, maxX: 15.4, minZ: z - 3.4, maxZ: z + 3.4 });
      }

      worldBounds = { minX: -28, maxX: 28, minZ: -44, maxZ: 42 };
      spawnPos.set(0, 0, 34);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -40), rotY: 0 },
          { pos: new THREE.Vector3(-8, 0, -8), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(8, 0, 14), rotY: -Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-3, 0, 16), new THREE.Vector3(3, 0, -2), new THREE.Vector3(-3, 0, -22), new THREE.Vector3(3, 0, -32)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-4, 0, -16), new THREE.Vector3(4, 0, -28)], entities);
      break;
    }

    // ================= LEVEL 998: ZENITH (3 LIGHT/DARK ZONES) =================
    case 'zenith_expanse': {
      // Vast flat cloud-concrete expanse transitioning from bright Zone 1 -> Dusk Zone 2 -> Pitch-Black Zone 3!
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), makeMat('zenith_cloud', 45, 45, 0.82));
      floor.rotation.x = -Math.PI / 2;
      group.add(floor);

      // Zone marker pillars along the path into the deep darkness
      const markers: [number, string, string][] = [
        [24, 'ZONE 1 — SAFE', '#e2e8f0'],
        [-6, 'ZONE 2 — TWILIGHT', '#f59e0b'],
        [-38, 'ZONE 3 — PITCH BLACK', '#ef4444'],
      ];
      markers.forEach(([mz, label, color]) => {
        const gateL = createColumn(6.5, 0.85, 0x475569);
        gateL.position.set(-10, 0, mz);
        const gateR = createColumn(6.5, 0.85, 0x475569);
        gateR.position.set(10, 0, mz);
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(7.2, 1.9),
          new THREE.MeshBasicMaterial({ map: makeSignTexture(label, 'LEVEL 998 · ZENITH', '#0f172a', color), side: THREE.DoubleSide })
        );
        sign.position.set(0, 5.4, mz);
        group.add(gateL, gateR, sign);
      });

      // Massive dark monolith at far end of Zone 3
      const monolith = new THREE.Mesh(
        new THREE.BoxGeometry(6, 18, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x09050f, roughness: 0.35, metalness: 0.6 })
      );
      monolith.position.set(0, 9, -76);
      group.add(monolith);

      worldBounds = { minX: -48, maxX: 48, minZ: -74, maxZ: 46 };
      spawnPos.set(0, 0, 36);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -70), rotY: 0 },        // Zone 3 monolith -> Level 999
          { pos: new THREE.Vector3(0, 0, 42), rotY: Math.PI },   // Zone 1 return -> Level 922
          { pos: new THREE.Vector3(16, 0, 34), rotY: -Math.PI / 2 }, // Zone 1 side -> Level 995
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-4, 0, 20),
          new THREE.Vector3(5, 0, 0),
          new THREE.Vector3(-6, 0, -24),
          new THREE.Vector3(6, 0, -48),
          new THREE.Vector3(0, 0, -58),
        ],
        items,
        animatedProps
      );
      // Entities concentrated in Zone 2 & Zone 3!
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-12, 0, -24),
          new THREE.Vector3(12, 0, -34),
          new THREE.Vector3(-14, 0, -52),
          new THREE.Vector3(14, 0, -54),
          new THREE.Vector3(0, 0, -60),
        ],
        entities
      );
      break;
    }

    // ================= LEVEL 999: ISLAND OF THE VOID =================
    case 'void_island': {
      // Basalt island floating over an infinite dark violet void with towering judgment monoliths
      const island = new THREE.Mesh(
        new THREE.CylinderGeometry(28, 18, 5, 16),
        makeMat('basalt_rock', 8, 8, 0.92)
      );
      island.position.y = -2.5;
      group.add(island);

      // Ring of 10 tall ominous obsidian pillars around the central Altar of Repentance
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const px = Math.cos(a) * 18;
        const pz = Math.sin(a) * 18;
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 12 + (i % 3) * 3, 2.1),
          makeMat('basalt_rock', 1, 4, 0.85)
        );
        pillar.position.set(px, 6, pz);
        pillar.rotation.y = a;
        group.add(pillar);
        colliders.push({ minX: px - 1.2, maxX: px + 1.2, minZ: pz - 1.2, maxZ: pz + 1.2 });
      }

      const altarLight = new THREE.PointLight(0xe9d5ff, 2.5, 28);
      altarLight.position.set(0, 4.5, 0);
      group.add(altarLight);

      worldBounds = { minX: -25, maxX: 25, minZ: -25, maxZ: 25 };
      spawnPos.set(0, 0, 18);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, 0), rotY: 0 },        // Central Altar of Repentance -> Level 0
          { pos: new THREE.Vector3(0, 0, -22), rotY: 0 },      // Shrine -> The End
          { pos: new THREE.Vector3(-22, 0, 0), rotY: Math.PI / 2 }, // Abyss cliff -> The Void
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(8, 0, 10), new THREE.Vector3(-8, 0, -10)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(12, 0, -12)], entities);
      break;
    }

    // ================= LEVEL [REDACTED] =================
    case 'redacted_glitch': {
      buildRoomShell(48, 5.2, 48, 'redacted_wall', 'redacted_wall', 'dark_metal', 0.4, 0.4);
      const censorMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const errMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e, wireframe: true });

      // Floating black censor bars & red glitch cubes
      for (let i = 0; i < 16; i++) {
        const x = ((i % 4) - 1.5) * 10;
        const z = (Math.floor(i / 4) - 1.5) * 10;
        if (Math.abs(x) < 4 && Math.abs(z - 14) < 5) continue;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 0.45), censorMat);
        bar.position.set(x, 2.2 + (i % 3) * 0.6, z);
        group.add(bar);
        animatedProps.push({ obj: bar, kind: 'float', baseY: bar.position.y, phase: i * 0.8 });

        if (i % 3 === 0) {
          const cube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), errMat);
          cube.position.set(x, 1.4, z + 2);
          group.add(cube);
          animatedProps.push({ obj: cube, kind: 'spin', baseY: 1.4, phase: i });
        }
      }

      addCeilingLightGrid(group, -16, 16, -16, 16, 5.2, 16, 0xff3b3b, flickerLights, true, 1.4);
      spawnPos.set(0, 0, 18);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -22.8), rotY: 0 },
          { pos: new THREE.Vector3(22.8, 0, -8), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-22.8, 0, -8), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-8, 0, 8), new THREE.Vector3(8, 0, -6), new THREE.Vector3(0, 0, -14)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-14, 0, -14), new THREE.Vector3(14, 0, -14), new THREE.Vector3(0, 0, -8)],
        entities
      );
      break;
    }

    // ================= THE END: PUBLIC LIBRARY =================
    case 'the_end_library': {
      buildRoomShell(46, 5.4, 48, 'office_carpet', 'bookshelf_wall', 'l0_ceiling', 0.88, 0.78);
      const shelfMat = makeMat('bookshelf_wall', 2, 1, 0.8);

      // Towering parallel library bookshelves
      for (const sx of [-14, -7, 7, 14]) {
        addBox(group, colliders, sx, 2.2, -10, 1.2, 4.4, 14, shelfMat);
        addBox(group, colliders, sx, 2.2, 10, 1.2, 4.4, 14, shelfMat);
      }

      // Iconic "THE END" neon header sign over the central computer bank
      const endSign = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 2.1),
        new THREE.MeshBasicMaterial({
          map: makeSignTexture('THE END', 'TERMINAL ACCESS — SELECT .EXE', '#17110b', '#facc15'),
          side: THREE.DoubleSide,
        })
      );
      endSign.position.set(0, 4.1, -6);
      group.add(endSign);

      addCeilingLightGrid(group, -16, 16, -16, 16, 5.4, 12, 0xffe8b8, flickerLights, true, 1.45);
      spawnPos.set(0, 0, 18);

      // 4 computer terminals in center aisle + 1 back door
      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(-2.6, 0, -2), rotY: 0.25 },
          { pos: new THREE.Vector3(2.6, 0, -2), rotY: -0.25 },
          { pos: new THREE.Vector3(-2.6, 0, -9), rotY: 0.25 },
          { pos: new THREE.Vector3(2.6, 0, -9), rotY: -0.25 },
          { pos: new THREE.Vector3(0, 0, -22.8), rotY: 0 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-10.5, 0, 4), new THREE.Vector3(10.5, 0, 4), new THREE.Vector3(0, 0, 6)],
        items,
        animatedProps
      );
      break;
    }

    // ================= LEVEL FUN & THE AFTERPARTY =================
    case 'level_fun':
    case 'the_afterparty': {
      const after = config.archetype === 'the_afterparty';
      buildRoomShell(
        52,
        4.6,
        52,
        after ? 'concrete_floor' : 'fun_floor',
        after ? 'afterparty_wall' : 'fun_wall',
        'l0_ceiling',
        0.78,
        0.75
      );
      const wallMat = makeMat(after ? 'afterparty_wall' : 'fun_wall', 2, 1, 0.78);
      const tableMat = new THREE.MeshStandardMaterial({ color: after ? 0x5c5346 : 0xffffff, roughness: 0.6 });

      // Partition walls & birthday party tables
      addBox(group, colliders, -10, 2.3, -8, 0.8, 4.6, 18, wallMat);
      addBox(group, colliders, 10, 2.3, 8, 0.8, 4.6, 18, wallMat);

      const balloonColors = [0xff595e, 0xffca3a, 0x1982c4, 0x8ac926, 0xff70c8];
      for (const [tx, tz] of [[-16, 10], [16, -10], [0, -14], [0, 4], [-16, -16], [16, 16]]) {
        const tbl = addBox(group, colliders, tx, 0.45, tz, 3.2, 0.9, 1.5, tableMat);
        if (after) tbl.rotation.z = 0.22;

        // Floating or deflated balloons
        for (let b = 0; b < 3; b++) {
          const bal = new THREE.Mesh(
            new THREE.SphereGeometry(0.26, 10, 10),
            new THREE.MeshStandardMaterial({
              color: balloonColors[(Math.abs(tx) + b) % balloonColors.length],
              roughness: after ? 0.85 : 0.25,
            })
          );
          if (after) {
            bal.scale.set(1.2, 0.35, 1.1);
            bal.position.set(tx + (b - 1) * 1.1, 0.12, tz + 1.2);
          } else {
            bal.scale.set(1, 1.2, 1);
            bal.position.set(tx + (b - 1) * 0.9, 2.8 + b * 0.25, tz);
            animatedProps.push({ obj: bal, kind: 'float', baseY: bal.position.y, phase: tx + b });
          }
          group.add(bal);
        }
      }

      addCeilingLightGrid(
        group,
        -18,
        18,
        -18,
        18,
        4.6,
        12,
        after ? 0xffc978 : 0xfff3c4,
        flickerLights,
        true,
        after ? 1.05 : 1.65
      );
      spawnPos.set(0, 0, 20);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -24.8), rotY: 0 },
          { pos: new THREE.Vector3(24.8, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-24.8, 0, -14), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(24.8, 0, 14), rotY: -Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(0, 0.92, 4),
          new THREE.Vector3(-16, 0.92, 10),
          new THREE.Vector3(16, 0.92, -10),
          new THREE.Vector3(0, 0.92, -14),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [new THREE.Vector3(-16, 0, -16), new THREE.Vector3(16, 0, -16), new THREE.Vector3(0, 0, -8)],
        entities
      );
      break;
    }

    // ================= BLUE HORIZON =================
    case 'blue_horizon': {
      // Sunlit endless turquoise pool & pure white ceramic tile complex with giant distant white spire
      const ocean = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), makeMat('azure_water', 48, 48, 0.1, 0.2));
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.y = 0.0;
      group.add(ocean);

      const tileMat = makeMat('pool_tile_white', 4, 4, 0.25);
      // White ceramic walkways & arches
      const platform = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, 58), tileMat);
      platform.position.set(0, -0.05, 0);
      group.add(platform);

      for (let z = -22; z <= 22; z += 11) {
        const colL = createColumn(7.2, 0.9, 0xf0f9ff);
        colL.position.set(-10, 0, z);
        const colR = createColumn(7.2, 0.9, 0xf0f9ff);
        colR.position.set(10, 0, z);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 1.8), tileMat);
        lintel.position.set(0, 7.2, z);
        group.add(colL, colR, lintel);
        colliders.push({ minX: -11, maxX: -9, minZ: z - 1, maxZ: z + 1 });
        colliders.push({ minX: 9, maxX: 11, minZ: z - 1, maxZ: z + 1 });
      }

      // Iconic towering white monolith spire rising into the sky on the north horizon
      const spire = new THREE.Mesh(
        new THREE.BoxGeometry(10, 85, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 })
      );
      spire.position.set(0, 42, -46);
      group.add(spire);

      worldBounds = { minX: -24, maxX: 24, minZ: -32, maxZ: 28 };
      spawnPos.set(0, 0.15, 22);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0.15, -28), rotY: 0 },
          { pos: new THREE.Vector3(13, 0.15, -10), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-13, 0.15, -10), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0.15, 27), rotY: Math.PI },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(-5, 0.18, 6), new THREE.Vector3(5, 0.18, -8), new THREE.Vector3(0, 0.18, -18)],
        items,
        animatedProps
      );
      break;
    }

    // ================= THE HUB =================
    case 'the_hub': {
      // Iconic long damp concrete asphalt tunnel lined on both sides with numbered level doors!
      buildRoomShell(18, 5.2, 82, 'asphalt', 'concrete_wall', 'concrete_floor', 0.72, 0.85);
      // Concrete tunnel ribs
      const ribMat = makeMat('concrete_wall', 1, 2, 0.88);
      for (let z = -34; z <= 34; z += 11) {
        addBox(group, colliders, -8.3, 2.6, z, 1.0, 5.2, 0.9, ribMat);
        addBox(group, colliders, 8.3, 2.6, z, 1.0, 5.2, 0.9, ribMat);
      }

      addCeilingLightGrid(group, -2, 2, -34, 34, 5.2, 12, 0xffebc2, flickerLights, true, 1.6);
      spawnPos.set(0, 0, 32);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(-8.2, 0, 20), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(8.2, 0, 20), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-8.2, 0, 4), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(8.2, 0, 4), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-8.2, 0, -12), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(8.2, 0, -12), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-8.2, 0, -28), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, -39.8), rotY: 0 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-3, 0, 16),
          new THREE.Vector3(3, 0, 0),
          new THREE.Vector3(-3, 0, -16),
          new THREE.Vector3(3, 0, -28),
          new THREE.Vector3(0, 0, 24),
        ],
        items,
        animatedProps
      );
      break;
    }

    // ================= THE METRO & THE DARK METRO =================
    case 'the_metro':
    case 'the_dark_metro': {
      const dark = config.archetype === 'the_dark_metro';
      buildRoomShell(
        34,
        5.6,
        74,
        dark ? 'dark_metro_tile' : 'concrete_floor',
        dark ? 'dark_metro_tile' : 'metro_tile',
        dark ? 'dark_metal' : 'concrete_floor',
        0.55,
        0.52
      );

      // Yellow tactile safety strips along both platform edges
      const stripMat = new THREE.MeshStandardMaterial({ color: dark ? 0x7c3aed : 0xeab308, roughness: 0.65 });
      for (const sx of [-9.5, 9.5]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 70), stripMat);
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(sx, 0.025, 0);
        group.add(strip);
      }

      // Parked composite subway trains along west & east tracks
      const trainSpecs: [number, number, number][] = [
        [-13.2, -16, 0x38bdf8],
        [-13.2, 16, 0x94a3b8],
        [13.2, -16, 0xe879f9],
        [13.2, 16, 0x818cf8],
      ];
      trainSpecs.forEach(([tx, tz, col]) => {
        const t = createSubwayTrain(col, dark);
        t.position.set(tx, 0, tz);
        group.add(t);
        colliders.push({ minX: tx - 1.7, maxX: tx + 1.7, minZ: tz - 7.3, maxZ: tz + 7.3 });
      });

      // Central support columns
      for (let z = -26; z <= 26; z += 13) {
        addBox(group, colliders, 0, 2.8, z, 1.3, 5.6, 1.3, makeMat(dark ? 'dark_metal' : 'metro_tile', 1, 2, 0.5));
      }

      addCeilingLightGrid(
        group,
        -6,
        6,
        -28,
        28,
        5.6,
        14,
        dark ? 0xc026d3 : 0xf8fafc,
        flickerLights,
        true,
        dark ? 0.95 : 1.7
      );
      spawnPos.set(0, 0, 28);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(-10.4, 0, 16), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(-10.4, 0, -16), rotY: Math.PI / 2 },
          { pos: new THREE.Vector3(10.4, 0, 16), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(10.4, 0, -16), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(0, 0, 35.8), rotY: Math.PI },
          { pos: new THREE.Vector3(0, 0, -35.8), rotY: 0 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [
          new THREE.Vector3(-4, 0, 12),
          new THREE.Vector3(4, 0, -4),
          new THREE.Vector3(-4, 0, -20),
          new THREE.Vector3(4, 0, 20),
        ],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(
        group,
        config.entities,
        [
          new THREE.Vector3(-6, 0, -24),
          new THREE.Vector3(6, 0, -24),
          new THREE.Vector3(-6, 0, -6),
          new THREE.Vector3(6, 0, 6),
        ],
        entities
      );
      break;
    }

    // ================= THE VOID =================
    case 'the_void': {
      // Pitch-black abyss with floating fractured concrete debris bridges & distant swirling stardust
      const debrisMat = makeMat('basalt_rock', 3, 3, 0.9);
      const platforms: [number, number, number, number][] = [
        [0, 16, 10, 10],
        [0, -2, 4.5, 28],
        [-14, -14, 24, 4.5],
        [14, -14, 24, 4.5],
        [0, -28, 12, 12],
      ];
      platforms.forEach(([x, z, w, d]) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), debrisMat);
        p.position.set(x, -0.6, z);
        group.add(p);
      });

      // Floating drifting shards in the abyss
      for (let i = 0; i < 26; i++) {
        const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.8, 0), debrisMat);
        const angle = (i / 26) * Math.PI * 2;
        const r = 18 + (i % 4) * 9;
        shard.position.set(Math.cos(angle) * r, (i % 5) * 3 - 4, Math.sin(angle) * r - 6);
        group.add(shard);
        animatedProps.push({ obj: shard, kind: 'float', baseY: shard.position.y, phase: i * 0.7 });
      }

      // Faint purple-white void dust
      const dustPos = new Float32Array(600 * 3);
      for (let i = 0; i < 600; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 90;
        dustPos[i * 3 + 1] = (Math.random() - 0.5) * 45;
        dustPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      group.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xa5b4fc, size: 0.25 })));

      worldBounds = { minX: -26, maxX: 26, minZ: -34, maxZ: 22 };
      spawnPos.set(0, 0, 17);

      placeExitsOnSlots(
        group,
        config.exits,
        [
          { pos: new THREE.Vector3(0, 0, -31), rotY: 0 },
          { pos: new THREE.Vector3(24, 0, -14), rotY: -Math.PI / 2 },
          { pos: new THREE.Vector3(-24, 0, -14), rotY: Math.PI / 2 },
        ],
        exits
      );
      spawnItemsAtSpots(
        group,
        config.itemPool,
        [new THREE.Vector3(0, 0, 4), new THREE.Vector3(0, 0, -18)],
        items,
        animatedProps
      );
      spawnEntitiesAtSpots(group, config.entities, [new THREE.Vector3(-16, 0, -14), new THREE.Vector3(16, 0, -14)], entities);
      break;
    }
  }

  return {
    group,
    spawnPos,
    spawnYaw,
    colliders,
    exits,
    items,
    entities,
    flickerLights,
    animatedProps,
    groundHeightAt,
    worldBounds,
    runGoalZ,
  };
}
