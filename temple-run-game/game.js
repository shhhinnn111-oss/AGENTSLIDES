/**
 * Temple Run 3D — Endless Runner (Three.js)
 * Fully procedural 3D models, no external assets. Desktop + mobile.
 *
 * Controls:
 *   ← → / A D   : switch lanes
 *   ↑ W / Space : jump
 *   ↓ S         : slide
 *   Touch buttons on mobile
 */

import * as THREE from 'three';

// ============================ CONFIG ============================
const CFG = {
  LANES: [-3.6, 0, 3.6],
  LANE_COUNT: 3,
  BASE_SPEED: 12,
  SPEED_INCREMENT: 0.08,
  MAX_SPEED: 30,
  LANE_SWITCH_SPEED: 18,
  GRAVITY: 42,
  JUMP_FORCE: 17,
  STAND_Y: 1.7,
  SLIDE_DURATION: 0.75,
  SLIDE_Y_OFFSET: -1.05,
  SEGMENT_LENGTH: 26,
  SPAWN_AHEAD: 160,
  REMOVE_BEHIND: 70,
  ROAD_WIDTH: 14,
  ROAD_SEGMENT_Z: 26,
  CAM_OFFSET: new THREE.Vector3(0, 6.5, -15),
  CAM_LOOK_AHEAD: 20,
  COLORS: {
    road: 0x3a3a3a,
    roadEdge: 0x8b7355,
    pillar: 0xd4c5a8,
    pillarTop: 0xb09b6e,
    playerBody: 0xff5e3a,
    playerHead: 0xeac3a5,
    playerPants: 0x2b3a67,
    coin: 0xffd700,
    wall: 0x7a6a54,
    lowBarrier: 0x8d6e4a,
    treeTrunk: 0x4a3728,
    treeLeaf: 0x2d5a27,
  },
};

// ============================ GLOBALS ============================
let scene, camera, renderer, clock;
let playerGroup;
let roadContainer, obstacleContainer, coinContainer, decorContainer;
let lightSun, lightAmbient, lightHemi;

let score = 0, distance = 0, coins = 0;
let speed = CFG.BASE_SPEED;
let gameState = 'MENU';

let laneIndex = 1;
let targetX = CFG.LANES[laneIndex];
let playerY = CFG.STAND_Y;
let velocityY = 0;
let isJumping = false;
let slideTimer = 0;
let bobTime = 0;

let obstacles = [];
let coinsList = [];
let roadSegments = [];
let lastSpawnZ = 0;
let lastObstacleSpawnZ = 0;

const HUD = {
  coins: document.getElementById('coins'),
  distance: document.getElementById('distance'),
  score: document.getElementById('score'),
};

// ============================ INIT ============================
function init() {
  const container = document.getElementById('game-container');

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1021, 0.017);

  camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
  camera.position.set(CFG.CAM_OFFSET.x, CFG.CAM_OFFSET.y, CFG.CAM_OFFSET.z);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  lightAmbient = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(lightAmbient);

  lightHemi = new THREE.HemisphereLight(0x87ceeb, 0x222244, 0.5);
  scene.add(lightHemi);

  lightSun = new THREE.DirectionalLight(0xfff0d9, 1.2);
  lightSun.position.set(50, 70, 30);
  lightSun.castShadow = true;
  lightSun.shadow.mapSize.width = 2048;
  lightSun.shadow.mapSize.height = 2048;
  lightSun.shadow.camera.near = 0.5;
  lightSun.shadow.camera.far = 160;
  lightSun.shadow.camera.left = -80;
  lightSun.shadow.camera.right = 80;
  lightSun.shadow.camera.top = 80;
  lightSun.shadow.camera.bottom = -80;
  lightSun.shadow.bias = -0.0005;
  scene.add(lightSun);

  roadContainer = new THREE.Group();
  obstacleContainer = new THREE.Group();
  coinContainer = new THREE.Group();
  decorContainer = new THREE.Group();
  scene.add(roadContainer, obstacleContainer, coinContainer, decorContainer);

  createPlayer();

  lastSpawnZ = -CFG.SEGMENT_LENGTH * 2;
  lastObstacleSpawnZ = -CFG.SEGMENT_LENGTH * 2;
  spawnRoadAhead();

  clock = new THREE.Clock();

  setupInput();
  window.addEventListener('resize', onResize);

  animate();
}
// ============================ PLAYER (procedural 3D model) ============================
function createPlayer() {
  playerGroup = new THREE.Group();
  const matBody = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerBody, roughness: 0.6, metalness: 0.1 });
  const matPants = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerPants, roughness: 0.7, metalness: 0.05 });
  const matHead = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerHead, roughness: 0.8, metalness: 0 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9, metalness: 0 });
  const matShoe = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.2 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.65), matBody);
  torso.position.y = 0; torso.castShadow = true; torso.receiveShadow = true;
  playerGroup.add(torso);
  const pants = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.6), matPants);
  pants.position.set(0, -0.7, 0); pants.castShadow = true; pants.receiveShadow = true;
  playerGroup.add(pants);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 22), matHead);
  head.position.y = 1.5; head.castShadow = true;
  playerGroup.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.43, 22, 22), matHair);
  hair.position.set(0, 1.5, 0.2); hair.scale.set(1, 0.85, 0.7);
  playerGroup.add(hair);
  const armGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.85, 12);
  const leftArm = new THREE.Mesh(armGeo, matBody);
  leftArm.position.set(-0.58, 0.12, 0); leftArm.rotation.z = 0.3; leftArm.castShadow = true;
  playerGroup.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, matBody);
  rightArm.position.set(0.58, 0.12, 0); rightArm.rotation.z = -0.3; rightArm.castShadow = true;
  playerGroup.add(rightArm);
  const legGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.95, 12);
  const leftLeg = new THREE.Mesh(legGeo, matPants);
  leftLeg.position.set(-0.2, -1.25, 0); leftLeg.castShadow = true;
  playerGroup.add(leftLeg);
  const rightLeg = new THREE.Mesh(legGeo, matPants);
  rightLeg.position.set(0.2, -1.25, 0); rightLeg.castShadow = true;
  playerGroup.add(rightLeg);
  const shoeGeo = new THREE.BoxGeometry(0.3, 0.2, 0.5);
  const leftShoe = new THREE.Mesh(shoeGeo, matShoe);
  leftShoe.position.set(-0.2, -1.8, 0.05); leftShoe.castShadow = true;
  playerGroup.add(leftShoe);
  const rightShoe = new THREE.Mesh(shoeGeo, matShoe);
  rightShoe.position.set(0.2, -1.8, 0.05); rightShoe.castShadow = true;
  playerGroup.add(rightShoe);
  playerGroup.userData = { leftArm, rightArm, leftLeg, rightLeg, torso };
  playerGroup.position.set(CFG.LANES[laneIndex], CFG.STAND_Y, 0);
  playerGroup.castShadow = true;
  scene.add(playerGroup);
}

// ============================ WORLD BUILDERS ============================
function createRoadSegment(z) {
  const group = new THREE.Group();
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(CFG.ROAD_WIDTH, 0.4, CFG.ROAD_SEGMENT_Z),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.road, roughness: 0.9, metalness: 0.1 })
  );
  road.position.set(0, -0.2, z); road.receiveShadow = true;
  group.add(road);
  const edgeMat = new THREE.MeshStandardMaterial({ color: CFG.COLORS.roadEdge, roughness: 0.8 });
  const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, CFG.ROAD_SEGMENT_Z), edgeMat);
  edgeL.position.set(-CFG.ROAD_WIDTH / 2 - 0.35, 0.075, z); edgeL.receiveShadow = true;
  group.add(edgeL);
  const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, CFG.ROAD_SEGMENT_Z), edgeMat);
  edgeR.position.set(CFG.ROAD_WIDTH / 2 + 0.35, 0.075, z); edgeR.receiveShadow = true;
  group.add(edgeR);
  const dashGeo = new THREE.BoxGeometry(0.5, 0.45, 1.8);
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.4 });
  const nDash = CFG.ROAD_SEGMENT_Z / 3.5;
  for (let i = 0; i < nDash; i++) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(0, 0.24, z - CFG.ROAD_SEGMENT_Z / 2 + 2 + i * 3.5);
    dash.receiveShadow = true; group.add(dash);
  }
  roadContainer.add(group);
  roadSegments.push({ mesh: group, z });
  return group;
}
function spawnRoadAhead() {
  const targetZ = playerGroup.position.z + CFG.SPAWN_AHEAD + CFG.ROAD_SEGMENT_Z;
  let z = lastSpawnZ + CFG.SEGMENT_LENGTH;
  while (z <= targetZ) {
    createRoadSegment(z);
    if (Math.random() < 0.75) { createPillar(-CFG.ROAD_WIDTH / 2 - 2, z); createPillar(CFG.ROAD_WIDTH / 2 + 2, z); }
    if (Math.random() < 0.4) { const sx = Math.random() < 0.5 ? -CFG.ROAD_WIDTH / 2 - 4 : CFG.ROAD_WIDTH / 2 + 4; createTree(sx, z + (Math.random() - 0.5) * 8); }
    z += CFG.SEGMENT_LENGTH;
  }
  lastSpawnZ = z - CFG.SEGMENT_LENGTH;
}

function createPillar(x, z) {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.45, 5, 14),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.pillar, roughness: 0.8 })
  );
  shaft.position.y = 2.4; shaft.castShadow = true; shaft.receiveShadow = true;
  group.add(shaft);
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.8, 14),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.pillarTop, roughness: 0.8 })
  );
  top.position.y = 5.2; top.castShadow = true;
  group.add(top);
  group.position.set(x, 0, z);
  decorContainer.add(group);
}
function createTree(x, z) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.5, 4.2, 12),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.treeTrunk, roughness: 0.9 })
  );
  trunk.position.y = 2.0; trunk.castShadow = true; trunk.receiveShadow = true;
  group.add(trunk);
  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 18, 18),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.treeLeaf, roughness: 1 })
  );
  leaves.position.y = 5.0; leaves.castShadow = true;
  group.add(leaves);
  group.position.set(x, 0, z);
  decorContainer.add(group);
}
function createObstacle(type, laneX, z) {
  const group = new THREE.Group();
  let mesh;
  if (type === 'wall') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.2, 0.9), new THREE.MeshStandardMaterial({ color: CFG.COLORS.wall, roughness: 0.9 }));
    mesh.position.y = 1.6;
    group.userData = { type, top: 3.2, slideSafe: false, jumpClearY: 2.5 };
  } else if (type === 'low') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 0.8), new THREE.MeshStandardMaterial({ color: CFG.COLORS.lowBarrier, roughness: 0.9 }));
    mesh.position.y = 0.5;
    group.userData = { type, top: 1.0, slideSafe: true, jumpClearY: 2.3 };
  } else {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.0, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.wall, roughness: 0.9 }));
    mesh.position.y = 1.5;
    group.userData = { type, top: 3.0, slideSafe: true, jumpClearY: 2.0 };
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  group.position.set(laneX, 0, z);
  obstacleContainer.add(group);
  obstacles.push({ mesh: group, z, lane: laneX, userData: group.userData, active: true });
  return group;
}
function createCoin(laneX, z) {
  const group = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.18, 16, 32), new THREE.MeshStandardMaterial({ color: CFG.COLORS.coin, roughness: 0.3, metalness: 0.9 }));
  torus.rotation.x = Math.PI / 2; torus.castShadow = true; group.add(torus);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.coin, roughness: 0.3, metalness: 0.9 }));
  core.rotation.x = Math.PI / 2; core.position.y = 0; core.castShadow = true; group.add(core);
  group.position.set(laneX, 0.7, z);
  coinContainer.add(group);
  coinsList.push({ mesh: group, z, lane: laneX, collected: false, baseY: 0.7 });
  return group;
}

// ============================ SPAWNING ============================
function spawnSegmentObstacles(segmentZ) {
  const laneCount = CFG.LANES.length;
  const roll = Math.random();
  if (roll < 0.5) {
    const lane = CFG.LANES[Math.floor(Math.random() * laneCount)];
    const r = Math.random();
    const type = r < 0.4 ? 'wall' : r < 0.75 ? 'low' : 'post';
    createObstacle(type, lane, segmentZ + (Math.random() - 0.5) * 4);
  } else if (roll < 0.72) {
    const used = new Set();
    for (let i = 0; i < 2; i++) {
      let lane;
      do { lane = CFG.LANES[Math.floor(Math.random() * laneCount)]; } while (used.has(lane));
      used.add(lane);
      const type = Math.random() < 0.5 ? 'wall' : 'post';
      createObstacle(type, lane, segmentZ + (Math.random() - 0.5) * 4);
    }
  }
  for (let i = 0; i < 3; i++) {
    if (Math.random() < 0.6) {
      const lane = CFG.LANES[Math.floor(Math.random() * laneCount)];
      createCoin(lane, segmentZ + (Math.random() - 0.5) * 10 + (i - 1) * 4);
    }
  }
}
// ============================ INPUT ============================
function setupInput() {
  window.addEventListener('keydown', (e) => {
    if (gameState === 'MENU' && (e.code === 'Space' || e.code === 'Enter')) startGame();
    if (gameState === 'GAMEOVER' && (e.code === 'Space' || e.code === 'Enter')) startGame();
    if (gameState !== 'PLAYING') return;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': changeLane(-1); break;
      case 'ArrowRight': case 'KeyD': changeLane(1); break;
      case 'ArrowUp': case 'KeyW': case 'Space': doJump(); break;
      case 'ArrowDown': case 'KeyS': doSlide(); break;
    }
  });
  document.querySelectorAll('.ctrl-btn').forEach(btn => {
    const action = btn.dataset.action;
    const press = () => { if (gameState !== 'PLAYING') return;
      if (action === 'laneLeft') changeLane(-1);
      else if (action === 'laneRight') changeLane(1);
      else if (action === 'jump') doJump();
      else if (action === 'slide') doSlide(); };
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); press(); }, { passive: false });
    btn.addEventListener('mousedown', press);
  });
}
function changeLane(dir) { const ni = laneIndex + dir; if (ni < 0 || ni >= CFG.LANE_COUNT) return; laneIndex = ni; targetX = CFG.LANES[laneIndex]; }
function doJump() { if (isJumping || slideTimer > 0) return; isJumping = true; velocityY = CFG.JUMP_FORCE; }
function doSlide() { if (isJumping || slideTimer > 0) return; slideTimer = CFG.SLIDE_DURATION; }

// ============================ GAME STATE ============================
function startGame() {
  score = 0; distance = 0; coins = 0; speed = CFG.BASE_SPEED;
  laneIndex = 1; targetX = CFG.LANES[1];
  playerY = CFG.STAND_Y; velocityY = 0; isJumping = false; slideTimer = 0; bobTime = 0;
  gameState = 'PLAYING';
  obstacleContainer.clear(); coinContainer.clear(); decorContainer.clear();
  obstacles = []; coinsList = []; roadSegments = []; roadContainer.clear();
  playerGroup.position.set(CFG.LANES[1], CFG.STAND_Y, 0);
  playerGroup.rotation.set(0, 0, 0); playerGroup.scale.set(1, 1, 1);
  document.getElementById('start-screen').classList.remove('active');
  document.getElementById('gameover-screen').classList.remove('active');
  document.getElementById('ui').classList.add('mobile');
  updateHUD();
  lastSpawnZ = -CFG.SEGMENT_LENGTH * 2;
  lastObstacleSpawnZ = -CFG.SEGMENT_LENGTH * 2;
  spawnRoadAhead();
  for (let i = 1; i <= 6; i++) spawnSegmentObstacles(i * CFG.SEGMENT_LENGTH);
}
function gameOver() {
  gameState = 'GAMEOVER';
  document.getElementById('final-coins').textContent = coins;
  document.getElementById('final-distance').textContent = Math.floor(distance) + 'm';
  document.getElementById('final-score').textContent = Math.floor(score);
  document.getElementById('gameover-screen').classList.add('active');
}

// ============================ COLLISIONS ============================
function checkCollisions() {
  const px = playerGroup.position.x;
  const py = playerGroup.position.y;
  const pz = playerGroup.position.z;
  for (const ob of obstacles) {
    if (!ob.active) continue;
    const dz = ob.z - pz;
    if (dz < -1 || dz > 5) continue;
    const dx = ob.lane - px;
    if (Math.abs(dx) > 1.5) continue;
    const ud = ob.userData;
    const jumpingHigh = isJumping && py > ud.jumpClearY;
    const safe = (ud.slideSafe && slideTimer > 0) || jumpingHigh;
    if (!safe) { handleHit(); return; }
  }
  for (const c of coinsList) {
    if (c.collected) continue;
    const dz = c.z - pz; if (Math.abs(dz) > 2.2) continue;
    const dx = c.lane - px; if (Math.abs(dx) > 1.5) continue; collectCoin(c);
  }
}
function handleHit() { gameOver(); }
function collectCoin(c) {
  c.collected = true; c.mesh.visible = false;
  coins += 1; score += 50; updateHUD();
  spawnCoinParticle(c.mesh.position.clone());
}
function spawnCoinParticle(pos) {
  const count = 6; const group = new THREE.Group(); const particles = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: 0xffd700 }));
    m.position.copy(pos);
    m.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5 + 4, (Math.random() - 0.5) * 5);
    group.add(m); particles.push(m);
  }
  scene.add(group);
  if (!window._coinParticles) window._coinParticles = [];
  window._coinParticles.push({ group, particles, t: 0 });
}

// ============================ UPDATE ============================
function update(dt) {
  if (gameState !== 'PLAYING') return;
  speed = Math.min(CFG.MAX_SPEED, speed + CFG.SPEED_INCREMENT * dt);
  const pz = playerGroup.position.z;
  playerGroup.position.z = pz + speed * dt;
  distance += speed * dt;
  score += dt * 2;

  const curX = playerGroup.position.x;
  const diff = targetX - curX;
  const maxStep = CFG.LANE_SWITCH_SPEED * dt;
  playerGroup.position.x = curX + Math.max(-maxStep, Math.min(maxStep, diff));

  if (isJumping) {
    playerY += velocityY * dt;
    velocityY -= CFG.GRAVITY * dt;
    if (playerY <= CFG.STAND_Y) { playerY = CFG.STAND_Y; isJumping = false; velocityY = 0; }
  } else if (slideTimer > 0) {
    slideTimer -= dt; if (slideTimer < 0) slideTimer = 0;
  } else { playerY = CFG.STAND_Y; }

  let finalY = playerY;
  if (slideTimer > 0) finalY = CFG.STAND_Y + CFG.SLIDE_Y_OFFSET;
  playerGroup.position.y = finalY;

  if (!isJumping && slideTimer <= 0) {
    bobTime += dt * 14;
    playerGroup.position.y = CFG.STAND_Y + Math.sin(bobTime) * 0.16;
    playerGroup.rotation.z = -Math.sign(diff) * 0.05 * Math.min(1, Math.abs(diff) / 2);
    animateLimbs(dt);
  } else {
    playerGroup.rotation.z = 0;
    const lg = playerGroup.userData;
    lg.leftArm.rotation.x = 0.7; lg.rightArm.rotation.x = 0.7;
    lg.leftLeg.rotation.x = -0.5; lg.rightLeg.rotation.x = -0.5;
  }

  if (slideTimer > 0) {
    const s = 1 - 0.5 * (slideTimer / CFG.SLIDE_DURATION);
    playerGroup.scale.set(1, Math.max(0.45, 1 - s * 0.5), 1);
    playerGroup.position.y = CFG.STAND_Y + CFG.SLIDE_Y_OFFSET + s * 0.55;
  } else if (!isJumping) {
    playerGroup.scale.set(1, 1, 1);
  }

  camera.position.x += ((playerGroup.position.x + CFG.CAM_OFFSET.x) - camera.position.x) * 0.14;
  camera.position.y += (((CFG.STAND_Y + CFG.CAM_OFFSET.y)) - camera.position.y) * 0.14;
  camera.position.z += (((playerGroup.position.z + CFG.CAM_LOOK_AHEAD) + CFG.CAM_OFFSET.z) - camera.position.z) * 0.14;
  camera.lookAt(playerGroup.position.x, CFG.STAND_Y + 1.4, playerGroup.position.z + CFG.CAM_LOOK_AHEAD);

  spawnRoadAhead();
  const segIndex = Math.floor((playerGroup.position.z + CFG.SPAWN_AHEAD) / CFG.SEGMENT_LENGTH);
  const boundaryZ = segIndex * CFG.SEGMENT_LENGTH;
  if (boundaryZ > lastObstacleSpawnZ + CFG.SEGMENT_LENGTH * 0.5) {
    spawnSegmentObstacles(boundaryZ);
    lastObstacleSpawnZ = boundaryZ;
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const ob = obstacles[i];
    if (!ob.active) { obstacles.splice(i, 1); continue; }
    ob.mesh.rotation.y += dt * 0.6;
    if (ob.z < playerGroup.position.z - CFG.REMOVE_BEHIND) { ob.active = false; obstacleContainer.remove(ob.mesh); obstacles.splice(i, 1); }
  }
  for (let i = coinsList.length - 1; i >= 0; i--) {
    const c = coinsList[i];
    if (c.collected) { if (c.mesh.parent) coinContainer.remove(c.mesh); coinsList.splice(i, 1); continue; }
    c.mesh.position.y = c.baseY + Math.sin(playerGroup.position.z * 2 + i) * 0.28;
    c.mesh.rotation.y += dt * 3; c.mesh.rotation.z += dt * 2;
    if (c.z < playerGroup.position.z - CFG.REMOVE_BEHIND) { coinContainer.remove(c.mesh); coinsList.splice(i, 1); }
  }
  if (window._coinParticles) {
    for (let i = window._coinParticles.length - 1; i >= 0; i--) {
      const pt = window._coinParticles[i]; pt.t += dt; let alive = false;
      for (const m of pt.particles) {
        m.position.x += m.userData.vel.x * dt; m.position.y += m.userData.vel.y * dt; m.position.z += m.userData.vel.z * dt;
        m.userData.vel.y -= CFG.GRAVITY * 0.6 * dt;
        m.scale.setScalar(Math.max(0, 1 - pt.t / 0.5));
        if (pt.t < 0.5) alive = true;
      }
      if (!alive) { scene.remove(pt.group); window._coinParticles.splice(i, 1); }
    }
  }
  if (Math.abs(playerGroup.position.x) > CFG.ROAD_WIDTH / 2 + 3) { handleHit(); }
  checkCollisions();
  updateHUD();
}
function animateLimbs(dt) {
  const lg = playerGroup.userData;
  const t = performance.now() * 0.005; const swing = Math.sin(t * 4) * 0.9;
  lg.leftArm.rotation.x = swing; lg.rightArm.rotation.x = -swing;
  lg.leftLeg.rotation.x = -swing * 0.9; lg.rightLeg.rotation.x = swing * 0.9;
  lg.torso.position.y = Math.sin(t * 4) * 0.05;
}
function updateHUD() {
  HUD.coins.textContent = coins;
  HUD.distance.textContent = Math.floor(distance) + 'm';
  HUD.score.textContent = Math.floor(score);
}
// ============================ RENDER / RESIZE ============================
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
}
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
function PhaserRandom() { return Math.random(); }

