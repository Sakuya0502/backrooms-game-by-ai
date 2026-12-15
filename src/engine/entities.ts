import * as THREE from 'three';
import { EntityKind } from '../types/game';

export interface EntityInstance {
  id: string;
  kind: EntityKind;
  name: string;
  hostile: boolean;
  group: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  state: 'patrol' | 'chase' | 'stunned' | 'recoil' | 'peaceful';
  speed: number;
  chaseSpeed: number;
  detectionRange: number;
  attackRange: number;
  damage: number;
  attackCooldown: number;
  stunTimer: number;
  animPhase: number;
  parts: {
    leftArm?: THREE.Object3D;
    rightArm?: THREE.Object3D;
    leftLeg?: THREE.Object3D;
    rightLeg?: THREE.Object3D;
    head?: THREE.Object3D;
    leftWing?: THREE.Object3D;
    rightWing?: THREE.Object3D;
  };
}

const ENTITY_NAMES: Record<EntityKind, string> = {
  bacteria: '細菌實體 (Bacteria)',
  smiler: '笑靨 (Smiler)',
  skin_stealer: '竊皮者 (Skin-Stealer)',
  hound: '獵犬 (Hound)',
  partygoer: '派對客 (Partygoer)',
  deathmoth: '死亡飛蛾 (Deathmoth)',
  animation: '動畫人偶 (Animation)',
  kitty: 'Kitty（友善實體）',
  horde_runner: '追擊實體群 (Entity Horde)',
};

function makePartyFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e0b93b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#9e1111';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  // Left & right eyes (=)
  ctx.beginPath();
  ctx.moveTo(38, 34);
  ctx.lineTo(38, 56);
  ctx.moveTo(90, 34);
  ctx.lineTo(90, 56);
  ctx.stroke();
  // Creepy wide smile
  ctx.beginPath();
  ctx.arc(64, 62, 34, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSmilerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  // Glowing white eyes
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(82, 86, 18, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(174, 86, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wide crescent grin with sharp teeth
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 124, 72, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const angle = 0.18 * Math.PI + (i / 7) * (0.64 * Math.PI);
    const x = 128 + Math.cos(angle) * 72;
    const y = 124 + Math.sin(angle) * 72;
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y + 10);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedPartyFace: THREE.CanvasTexture | null = null;
let cachedSmilerTex: THREE.CanvasTexture | null = null;

export function createEntity(
  id: string,
  kind: EntityKind,
  spawnPos: THREE.Vector3
): EntityInstance {
  const group = new THREE.Group();
  group.position.copy(spawnPos);
  const parts: EntityInstance['parts'] = {};

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c0e,
    roughness: 0.92,
    metalness: 0.1,
  });

  if (kind === 'smiler') {
    if (!cachedSmilerTex) cachedSmilerTex = makeSmilerTexture();
    // Smoky dark core + floating cloak tendrils + glowing face disc
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.95, metalness: 0.05 })
    );
    core.position.y = 1.65;
    group.add(core);

    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.35, 10),
      new THREE.MeshStandardMaterial({ color: 0x08080c, roughness: 0.98, transparent: true, opacity: 0.85 })
    );
    cloak.position.y = 0.92;
    group.add(cloak);

    const facePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.88),
      new THREE.MeshBasicMaterial({
        map: cachedSmilerTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    facePlane.position.set(0, 1.66, 0.56);
    group.add(facePlane);
    parts.head = facePlane;

    // 4 dark wisps
    for (let i = 0; i < 4; i++) {
      const wisp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 0.8, 6), darkMat);
      const a = (i / 4) * Math.PI * 2;
      wisp.position.set(Math.cos(a) * 0.42, 0.75, Math.sin(a) * 0.42);
      wisp.rotation.z = Math.cos(a) * 0.25;
      group.add(wisp);
    }

    const glow = new THREE.PointLight(0xffffff, 0.9, 6);
    glow.position.set(0, 1.7, 0.5);
    group.add(glow);
  } else if (kind === 'bacteria' || kind === 'horde_runner') {
    // Tall lanky tangled dark wire-frame silhouette (8+ parts)
    const wireMat = new THREE.MeshStandardMaterial({
      color: kind === 'horde_runner' ? 0x1a0808 : 0x121110,
      roughness: 0.85,
      metalness: 0.35,
    });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 1.15, 7), wireMat);
    torso.position.y = 1.65;
    group.add(torso);

    const ribRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 10), wireMat);
    ribRing.position.y = 1.95;
    ribRing.rotation.x = Math.PI / 2;
    group.add(ribRing);

    const head = new THREE.Group();
    head.position.set(0, 2.38, 0);
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), wireMat);
    head.add(skull);
    const eyeMat = new THREE.MeshBasicMaterial({ color: kind === 'horde_runner' ? 0xff2222 : 0xffe484 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eyeL.position.set(-0.08, 0.03, 0.21);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    head.add(eyeL, eyeR);
    group.add(head);
    parts.head = head;

    // Articulated long limbs
    const armGeo = new THREE.CylinderGeometry(0.04, 0.03, 1.25, 6);
    armGeo.translate(0, -0.6, 0);
    const leftArm = new THREE.Mesh(armGeo, wireMat);
    leftArm.position.set(-0.28, 2.12, 0);
    const rightArm = new THREE.Mesh(armGeo, wireMat);
    rightArm.position.set(0.28, 2.12, 0);
    group.add(leftArm, rightArm);
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;

    const legGeo = new THREE.CylinderGeometry(0.055, 0.04, 1.18, 6);
    legGeo.translate(0, -0.59, 0);
    const leftLeg = new THREE.Mesh(legGeo, wireMat);
    leftLeg.position.set(-0.14, 1.18, 0);
    const rightLeg = new THREE.Mesh(legGeo, wireMat);
    rightLeg.position.set(0.14, 1.18, 0);
    group.add(leftLeg, rightLeg);
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
  } else if (kind === 'partygoer') {
    if (!cachedPartyFace) cachedPartyFace = makePartyFaceTexture();
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd9b53b,
      roughness: 0.72,
      metalness: 0.05,
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.85, 6, 10), skinMat);
    torso.position.y = 1.45;
    group.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.52, 0.48),
      [skinMat, skinMat, skinMat, skinMat, new THREE.MeshStandardMaterial({ map: cachedPartyFace, roughness: 0.6 }), skinMat]
    );
    head.position.y = 2.26;
    group.add(head);
    parts.head = head;

    const armGeo = new THREE.CapsuleGeometry(0.09, 0.85, 4, 8);
    armGeo.translate(0, -0.45, 0);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.42, 1.88, 0);
    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.set(0.42, 1.88, 0);
    group.add(leftArm, rightArm);
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;

    // Red party balloon held on right hand
    const stringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stringMesh.position.set(0, -0.4, 0.25);
    const balloon = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.22, metalness: 0.1 })
    );
    balloon.scale.set(1, 1.2, 1);
    balloon.position.set(0, 0.15, 0.25);
    rightArm.add(stringMesh, balloon);

    const legGeo = new THREE.CapsuleGeometry(0.11, 0.75, 4, 8);
    legGeo.translate(0, -0.45, 0);
    const leftLeg = new THREE.Mesh(legGeo, skinMat);
    leftLeg.position.set(-0.18, 0.92, 0);
    const rightLeg = new THREE.Mesh(legGeo, skinMat);
    rightLeg.position.set(0.18, 0.92, 0);
    group.add(leftLeg, rightLeg);
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
  } else if (kind === 'kitty') {
    // Iconic 3m tall slender matte-black peaceful entity from Level 974
    const kittyMat = new THREE.MeshStandardMaterial({
      color: 0x070709,
      roughness: 0.96,
      metalness: 0.02,
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.05, 6, 12), kittyMat);
    torso.position.y = 1.92;
    group.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 8), kittyMat);
    neck.position.y = 2.6;
    group.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), kittyMat);
    head.scale.set(0.85, 1.25, 0.9);
    head.position.y = 2.86;
    group.add(head);
    parts.head = head;

    const armGeo = new THREE.CapsuleGeometry(0.06, 1.25, 4, 8);
    armGeo.translate(0, -0.62, 0);
    const leftArm = new THREE.Mesh(armGeo, kittyMat);
    leftArm.position.set(-0.32, 2.4, 0);
    const rightArm = new THREE.Mesh(armGeo, kittyMat);
    rightArm.position.set(0.32, 2.4, 0);
    group.add(leftArm, rightArm);
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;

    const legGeo = new THREE.CapsuleGeometry(0.075, 1.32, 4, 8);
    legGeo.translate(0, -0.68, 0);
    const leftLeg = new THREE.Mesh(legGeo, kittyMat);
    leftLeg.position.set(-0.14, 1.38, 0);
    const rightLeg = new THREE.Mesh(legGeo, kittyMat);
    rightLeg.position.set(0.14, 1.38, 0);
    group.add(leftLeg, rightLeg);
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
  } else if (kind === 'hound') {
    // Quadrupedal pale crouched hound with dark matted mane
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8f8275, roughness: 0.85, metalness: 0.05 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1513, roughness: 0.95 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 10), skinMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.68, 0);
    group.add(body);

    const head = new THREE.Group();
    head.position.set(0, 0.78, 0.56);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
    const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27, 0), hairMat);
    mane.position.set(0, 0.06, -0.05);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    eL.position.set(-0.08, 0.02, 0.19);
    const eR = eL.clone();
    eR.position.x = 0.08;
    head.add(skull, mane, eL, eR);
    group.add(head);
    parts.head = head;

    const legGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.68, 6);
    legGeo.translate(0, -0.34, 0);
    const fl = new THREE.Mesh(legGeo, skinMat);
    fl.position.set(-0.2, 0.68, 0.35);
    const fr = new THREE.Mesh(legGeo, skinMat);
    fr.position.set(0.2, 0.68, 0.35);
    const bl = new THREE.Mesh(legGeo, skinMat);
    bl.position.set(-0.2, 0.68, -0.35);
    const br = new THREE.Mesh(legGeo, skinMat);
    br.position.set(0.2, 0.68, -0.35);
    group.add(fl, fr, bl, br);
    parts.leftArm = fl;
    parts.rightArm = fr;
    parts.leftLeg = bl;
    parts.rightLeg = br;
  } else if (kind === 'deathmoth') {
    // Hovering winged insectoid
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.85 });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x8f7456,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.45, 6, 10), bodyMat);
    thorax.rotation.x = Math.PI / 2.4;
    thorax.position.y = 1.9;
    group.add(thorax);

    const wingGeo = new THREE.PlaneGeometry(0.95, 0.65);
    wingGeo.translate(0.47, 0, 0);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.14, 2.0, 0);
    const leftWingGeo = new THREE.PlaneGeometry(0.95, 0.65);
    leftWingGeo.translate(-0.47, 0, 0);
    const leftWing = new THREE.Mesh(leftWingGeo, wingMat);
    leftWing.position.set(-0.14, 2.0, 0);
    group.add(leftWing, rightWing);
    parts.leftWing = leftWing;
    parts.rightWing = rightWing;

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    eL.position.set(-0.09, 2.1, 0.25);
    const eR = eL.clone();
    eR.position.x = 0.09;
    group.add(eL, eR);
  } else if (kind === 'animation') {
    // Eerie pastel porcelain stop-motion puppet from Level 94
    const porcelainMat = new THREE.MeshStandardMaterial({
      color: 0xf4e8d8,
      roughness: 0.25,
      metalness: 0.05,
    });
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x457b9d, roughness: 0.65 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.9, 10), suitMat);
    torso.position.y = 1.35;
    group.add(torso);

    const head = new THREE.Group();
    head.position.y = 2.05;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), porcelainMat);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }));
    hat.position.y = 0.34;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0b });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eL.position.set(-0.09, 0.04, 0.23);
    const eR = eL.clone();
    eR.position.x = 0.09;
    head.add(face, hat, eL, eR);
    group.add(head);
    parts.head = head;

    const limbGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.85, 8);
    limbGeo.translate(0, -0.42, 0);
    const leftArm = new THREE.Mesh(limbGeo, porcelainMat);
    leftArm.position.set(-0.34, 1.72, 0);
    const rightArm = new THREE.Mesh(limbGeo, porcelainMat);
    rightArm.position.set(0.34, 1.72, 0);
    const leftLeg = new THREE.Mesh(limbGeo, suitMat);
    leftLeg.position.set(-0.15, 0.9, 0);
    const rightLeg = new THREE.Mesh(limbGeo, suitMat);
    rightLeg.position.set(0.15, 0.9, 0);
    group.add(leftArm, rightArm, leftLeg, rightLeg);
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
  } else {
    // skin_stealer: pale tall sagging humanoid with hollow eyes
    const paleMat = new THREE.MeshStandardMaterial({ color: 0xc9b9a6, roughness: 0.78, metalness: 0.04 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.92, 6, 10), paleMat);
    torso.position.y = 1.48;
    group.add(torso);

    const head = new THREE.Group();
    head.position.y = 2.25;
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), paleMat);
    cranium.scale.set(0.9, 1.18, 0.95);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe6eef5 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeMat);
    eL.position.set(-0.08, 0.04, 0.2);
    const eR = eL.clone();
    eR.position.x = 0.08;
    head.add(cranium, eL, eR);
    group.add(head);
    parts.head = head;

    const armGeo = new THREE.CapsuleGeometry(0.08, 0.88, 4, 8);
    armGeo.translate(0, -0.45, 0);
    const leftArm = new THREE.Mesh(armGeo, paleMat);
    leftArm.position.set(-0.38, 1.88, 0);
    const rightArm = new THREE.Mesh(armGeo, paleMat);
    rightArm.position.set(0.38, 1.88, 0);
    const legGeo = new THREE.CapsuleGeometry(0.095, 0.85, 4, 8);
    legGeo.translate(0, -0.45, 0);
    const leftLeg = new THREE.Mesh(legGeo, paleMat);
    leftLeg.position.set(-0.16, 0.96, 0);
    const rightLeg = new THREE.Mesh(legGeo, paleMat);
    rightLeg.position.set(0.16, 0.96, 0);
    group.add(leftArm, rightArm, leftLeg, rightLeg);
    parts.leftArm = leftArm;
    parts.rightArm = rightArm;
    parts.leftLeg = leftLeg;
    parts.rightLeg = rightLeg;
  }

  // Contact shadow disc under entity
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  group.add(shadowDisc);

  const isHostile = kind !== 'kitty';
  const speedMap: Record<EntityKind, [number, number, number, number]> = {
    // [patrolSpeed, chaseSpeed, detectionRange, damage]
    bacteria: [2.1, 4.4, 15, 22],
    smiler: [2.2, 5.1, 18, 28],
    skin_stealer: [1.9, 4.3, 15, 24],
    hound: [2.6, 5.7, 17, 26],
    partygoer: [2.4, 5.2, 18, 32],
    deathmoth: [2.8, 4.7, 16, 18],
    animation: [2.0, 5.0, 22, 24],
    kitty: [1.6, 2.2, 24, 0],
    horde_runner: [6.0, 6.45, 200, 45],
  };

  const [speed, chaseSpeed, detectionRange, damage] = speedMap[kind];

  return {
    id,
    kind,
    name: ENTITY_NAMES[kind],
    hostile: isHostile,
    group,
    position: spawnPos.clone(),
    velocity: new THREE.Vector3(),
    homePos: spawnPos.clone(),
    patrolTarget: spawnPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10)),
    state: isHostile ? 'patrol' : 'peaceful',
    speed,
    chaseSpeed,
    detectionRange,
    attackRange: kind === 'horde_runner' ? 1.9 : 1.75,
    damage,
    attackCooldown: 0,
    stunTimer: 0,
    animPhase: Math.random() * Math.PI * 2,
    parts,
  };
}
