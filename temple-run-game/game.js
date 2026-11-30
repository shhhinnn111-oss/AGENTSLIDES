// ============================ PLAYER (procedural 3D model) ============================
function createPlayer() {
  playerGroup = new THREE.Group();
  const matBody = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerBody, roughness: 0.6, metalness: 0.1 });
  const matPants = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerPants, roughness: 0.7, metalness: 0.05 });
  const matHead = new THREE.MeshStandardMaterial({ color: CFG.COLORS.playerHead, roughness: 0.8, metalness: 0 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9, metalness: 0 });
  const matShoe = new THREE.MeshStandardMaterial({ color: 0x222, roughness: 0.5, metalness: 0.2 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.7), matBody);
  torso.position.y = 0.0; torso.castShadow = true; torso.receiveShadow = true;
  playerGroup.add(torso);
  const pants = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.65), matPants);
  pants.position.set(0, -0.72, 0); pants.castShadow = true; pants.receiveShadow = true;
  playerGroup.add(pants);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 24), matHead);
  head.position.y = 1.45; head.castShadow = true; playerGroup.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 24), matHair);
  hair.position.set(0, 1.45, 0.22); hair.scale.set(1, 0.9, 0.75); playerGroup.add(hair);
  const armGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.9, 12);
  const leftArm = new THREE.Mesh(armGeo, matBody); leftArm.position.set(-0.62, 0.15, 0); leftArm.rotation.z = 0.25; leftArm.castShadow = true; playerGroup.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, matBody); rightArm.position.set(0.62, 0.15, 0); rightArm.rotation.z = -0.25; rightArm.castShadow = true; playerGroup.add(rightArm);
  const legGeo = new THREE.CylinderGeometry(0.2, 0.2, 1.0, 12);
  const leftLeg = new THREE.Mesh(legGeo, matPants); leftLeg.position.set(-0.22, -1.3, 0); leftLeg.castShadow = true; playerGroup.add(leftLeg);
  const rightLeg = new THREE.Mesh(legGeo, matPants); rightLeg.position.set(0.22, -1.3, 0); rightLeg.castShadow = true; playerGroup.add(rightLeg);
  const shoeGeo = new THREE.BoxGeometry(0.32, 0.22, 0.55);
  const leftShoe = new THREE.Mesh(shoeGeo, matShoe); leftShoe.position.set(-0.22, -1.85, 0.1); leftShoe.castShadow = true; playerGroup.add(leftShoe);
  const rightShoe = new THREE.Mesh(shoeGeo, matShoe); rightShoe.position.set(0.22, -1.85, 0.1); rightShoe.castShadow = true; playerGroup.add(rightShoe);
  playerGroup.userData = { leftArm, rightArm, leftLeg, rightLeg, torso, pants };
  playerGroup.position.set(CFG.LANES[laneIndex], 1.5, 0); playerGroup.castShadow = true;
  player = { mesh: playerGroup, z: 0, x: CFG.LANES[laneIndex], y: 1.5, radius: 0.5, height: 2.6, slideHeight: 1.1, onGround: true };
  scene.add(playerGroup);
}

/**
 * Temple Run 3D — Endless Runner
 * Built with Three.js (ES modules). Fully procedural 3D models — no external
 * model files required. Works on desktop and mobile.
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
  LANES: [-4, 0, 4],
  LANE_COUNT: 3,
  BASE_SPEED: 10,
  SPEED_INCREMENT: 0.15,
  MAX_SPEED: 26,
  LANE_SWITCH_SPEED: 16,
  GRAVITY: 38,
  JUMP_FORCE: 15.5,
  JUMP_HEIGHT_OFFSET: 2.6,
  SLIDE_DURATION: 0.9,
  SLIDE_Y_OFFSET: -1.1,
  SEGMENT_LENGTH: 22,
  SPAWN_AHEAD: 120,
  REMOVE_BEHIND: 40,
  ROAD_WIDTH: 13,
  ROAD_SEGMENT_Z: 22,
  CAM_OFFSET: new THREE.Vector3(0, 5.5, -13),
  CAM_LOOK_AHEAD: 14,
  COLORS: {
    road: 0x3a3a3a,
    roadEdge: 0x8b7355,
    pillar: 0xd4c5a8,
    pillarTop: 0xb09b6e,
    playerBody: 0xff5e3a,
    playerHead: 0xeac3a5,
    playerPants: 0x2b3a67,
    coin: 0xffd700,
    wall: 0x6b5b4b,
    lowBarrier: 0x8d6e4a,
    treeTrunk: 0x4a3728,
    treeLeaf: 0x2d5a27,
    danger: 0xff3b3b,
  },
};

// ============================ GLOBALS ============================
let scene, camera, renderer, clock;
let player, playerGroup;
let roadContainer, obstacleContainer, coinContainer, decorContainer;
let lightSun, lightAmbient, lightHemi;

let score = 0, distance = 0, coins = 0;
let speed = CFG.BASE_SPEED;
let gameState = 'MENU';
let isMobile = /Android|webOS|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(navigator.userAgent);

let laneIndex = 1;
let targetX = CFG.LANES[laneIndex];
let playerY = 0;
let velocityY = 0;
let isJumping = false;
let slideTimer = 0;
let bobTime = 0;

let obstacles = [];
let coinsList = [];
let roadSegments = [];

let lastSpawnZ = 0;

const HUD = {
  coins: document.getElementById('coins'),
  distance: document.getElementById('distance'),
  score: document.getElementById('score'),
};

// ============================ INIT ============================
function init() {
  const container = document.getElementById('game-container');

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1021, 0.018);

  camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.set(CFG.CAM_OFFSET.x, CFG.CAM_OFFSET.y, CFG.CAM_OFFSET.z);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  lightAmbient = new THREE.AmbientLight(0xffffff, 0.45);
  scene.add(lightAmbient);

  lightHemi = new THREE.HemisphereLight(0x87ceeb, 0x2a2a4a, 0.6);
  scene.add(lightHemi);

  lightSun = new THREE.DirectionalLight(0xfff5e1, 1.1);
  lightSun.position.set(40, 60, 20);
  lightSun.castShadow = true;
  lightSun.shadow.mapSize.width = 2048;
  lightSun.shadow.mapSize.height = 2048;
  lightSun.shadow.camera.near = 0.5;
  lightSun.shadow.camera.far = 150;
  lightSun.shadow.camera.left = -70;
  lightSun.shadow.camera.right = 70;
  lightSun.shadow.camera.top = 70;
  lightSun.shadow.camera.bottom = -70;
  lightSun.shadow.bias = -0.0005;
  scene.add(lightSun);

  roadContainer = new THREE.Group();
  obstacleContainer = new THREE.Group();
  coinContainer = new THREE.Group();
  decorContainer = new THREE.Group();
  scene.add(roadContainer, obstacleContainer, coinContainer, decorContainer);

  createPlayer();

  lastSpawnZ = -CFG.SEGMENT_LENGTH * 2;
  spawnRoadAhead();

  clock = new THREE.Clock();

  setupInput();
  window.addEventListener('resize', onResize);

  animate();
}
// ============================ WORLD BUILDERS ============================
function createRoadSegment(z) {
  const group = new THREE.Group();
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(CFG.ROAD_WIDTH, 0.4, CFG.ROAD_SEGMENT_Z),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.road, roughness: 0.9, metalness: 0.1 })
  );
  road.position.set(0, -0.2, z); road.receiveShadow = true; group.add(road);
  const edgeL = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.5, CFG.ROAD_SEGMENT_Z),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.roadEdge, roughness: 0.8 })
  );
  edgeL.position.set(-CFG.ROAD_WIDTH / 2 - 0.3, 0.05, z); edgeL.receiveShadow = true; group.add(edgeL);
  const edgeR = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.5, CFG.ROAD_SEGMENT_Z),
    new THREE.MeshStandardMaterial({ color: CFG.COLORS.roadEdge, roughness: 0.8 })
  );
  edgeR.position.set(CFG.ROAD_WIDTH / 2 + 0.3, 0.05, z); edgeR.receiveShadow = true; group.add(edgeR);
  const dashGeo = new THREE.BoxGeometry(0.5, 0.45, 1.6);
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.4 });
  for (let i = -6; i <= 6; i += 4) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(0, 0.23, z + i * CFG.ROAD_SEGMENT_Z / 6); dash.receiveShadow = true; group.add(dash);
  }
  roadContainer.add(group); roadSegments.push({ mesh: group, z }); return group;
}
function spawnRoadAhead() {
  const targetZ = player.z + CFG.SPAWN_AHEAD + CFG.ROAD_SEGMENT_Z;
  let z = lastSpawnZ + CFG.SEGMENT_LENGTH;
  while (z <= targetZ) {
    createRoadSegment(z);
    if (Math.random() < 0.7) { createPillar(-CFG.ROAD_WIDTH / 2 - 1.6, z); createPillar(CFG.ROAD_WIDTH / 2 + 1.6, z); }
    if (Math.random() < 0.35) { createTree(Math.random() < 0.5 ? -CFG.ROAD_WIDTH / 2 - 3.5 : CFG.ROAD_WIDTH / 2 + 3.5, z + (Math.random() - 0.5) * 6); }
    z += CFG.SEGMENT_LENGTH;
  }
  lastSpawnZ = z - CFG.SEGMENT_LENGTH;
}
function createPillar(x, z) {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 5, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.pillar, roughness: 0.8 }));
  shaft.position.y = 2.3; shaft.castShadow = true; shaft.receiveShadow = true; group.add(shaft);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.pillarTop, roughness: 0.8 }));
  top.position.y = 5.0; top.castShadow = true; group.add(top);
  group.position.set(x, 0, z); decorContainer.add(group);
}
function createTree(x, z) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 4.5, 12), new THREE.MeshStandardMaterial({ color: CFG.COLORS.treeTrunk, roughness: 0.9 }));
  trunk.position.y = 2.2; trunk.castShadow = true; trunk.receiveShadow = true; group.add(trunk);
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 20), new THREE.MeshStandardMaterial({ color: CFG.COLORS.treeLeaf, roughness: 1 }));
  leaves.position.y = 5.4; leaves.castShadow = true; group.add(leaves);
  group.position.set(x, 0, z); decorContainer.add(group);
}

function createObstacle(type, laneX, z) {
  const group = new THREE.Group(); let mesh; let boxHalf = { x: 1, y: 1, z: 1 };
  if (type === 'wall') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 1.0), new THREE.MeshStandardMaterial({ color: CFG.COLORS.wall, roughness: 0.9 }));
    mesh.position.y = 1.7; boxHalf = { x: 1.6, y: 1.7, z: 0.5 };
  } else if (type === 'low') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: CFG.COLORS.lowBarrier, roughness: 0.9 }));
    mesh.position.y = 0.55; boxHalf = { x: 2.0, y: 0.55, z: 0.4 };
  } else if (type === 'post') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.0, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.wall, roughness: 0.9 }));
    mesh.position.y = 1.5; boxHalf = { x: 0.5, y: 1.5, z: 0.5 };
  }
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  group.position.set(laneX, 0, z); group.userData.type = type;
  obstacleContainer.add(group);
  obstacles.push({ mesh: group, type, z, lane: laneX, box: boxHalf, active: true }); return group;
}
function createCoin(laneX, z) {
  const group = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.18, 16, 32), new THREE.MeshStandardMaterial({ color: CFG.COLORS.coin, roughness: 0.3, metalness: 0.9 }));
  torus.rotation.x = Math.PI / 2; torus.castShadow = true; group.add(torus);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 16), new THREE.MeshStandardMaterial({ color: CFG.COLORS.coin, roughness: 0.3, metalness: 0.9 }));
  core.rotation.x = Math.PI / 2; core.position.y = 0; core.castShadow = true; group.add(core);
  group.position.set(laneX, 0.6, z); coinContainer.add(group);
  coinsList.push({ mesh: group, z, lane: laneX, collected: false, baseY: 0.6 }); return group;
}

// ============================ SPAWNING ============================
function spawnSegmentObstacles(segmentZ) {
  const roll = Math.random(); const laneCount = CFG.LANES.length;
  if (roll < 0.55) {
    const lane = CFG.LANES[Math.floor(Math.random() * laneCount)];
    const type = Math.random() < 0.45 ? 'wall' : Math.random() < 0.6 ? 'low' : 'post';
    createObstacle(type, lane, segmentZ + (Math.random() - 0.5) * 6);
  } else if (roll < 0.75) {
    const used = new Set();
    for (let i = 0; i < 2; i++) { let lane; do { lane = CFG.LANES[Math.floor(Math.random() * laneCount)]; } while (used.has(lane)); used.add(lane); const type = Math.random() < 0.5 ? 'wall' : 'post'; createObstacle(type, lane, segmentZ + (Math.random() - 0.5) * 6); }
  }
  for (let i = 0; i < 3; i++) { if (Math.random() < 0.55) { const lane = CFG.LANES[Math.floor(Math.random() * laneCount)]; createCoin(lane, segmentZ + (Math.random() - 0.5) * 8 + (i - 1) * 3); } }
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
    const press = () => { if (gameState !== 'PLAYING') return; if (action === 'laneLeft') changeLane(-1); else if (action === 'laneRight') changeLane(1); else if (action === 'jump') doJump(); else if (action === 'slide') doSlide(); };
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
  playerY = 1.5; velocityY = 0; isJumping = false; slideTimer = 0; bobTime = 0;
  gameState = 'PLAYING';
  obstacleContainer.clear(); coinContainer.clear(); decorContainer.clear();
  obstacles = []; coinsList = []; roadSegments = []; roadContainer.clear();
  playerGroup.position.set(CFG.LANES[1], 1.5, 0); playerGroup.rotation.set(0, 0, 0);
  player.z = 0; player.x = CFG.LANES[1]; player.y = 1.5; player.onGround = true;
  document.getElementById('start-screen').classList.remove('active');
  document.getElementById('gameover-screen').classList.remove('active');
  document.getElementById('ui').classList.add('mobile');
  updateHUD();
  lastSpawnZ = -CFG.SEGMENT_LENGTH * 2; spawnRoadAhead();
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
  const p = player;
  const slide = slideTimer > 0;
  const cy = playerGroup.position.y;          // true visual height (stand / jump / slide)
  const dzMax = 3;                            // hit zone: obstacle is right at / just ahead of player
  const laneTol = 1.7;
  for (const ob of obstacles) {
    if (!ob.active) continue;
    const dz = ob.z - p.z;
    if (dz < 0 || dz > dzMax) continue;       // only collide when about to reach it
    const dx = ob.lane - p.x;
    if (Math.abs(dx) > laneTol) continue;     // different lane -> safe
    let clearH = 2.3; let slideSafe = false;
    if (ob.type === 'wall') { clearH = 2.4; slideSafe = false; }      // must jump high
    else if (ob.type === 'low') { clearH = 2.4; slideSafe = true; }   // slide under or jump
    else { clearH = 2.0; slideSafe = true; }                          // post: slide or jump
    const safe = (slideSafe && slide) || (isJumping && cy > clearH);
    if (!safe) { handleHit(); return; }
  }
  for (const c of coinsList) {
    if (c.collected) continue;
    const dz = c.z - p.z; if (Math.abs(dz) > 2.5) continue;
    const dx = c.lane - p.x; if (Math.abs(dx) > 1.6) continue; collectCoin(c);
  }
}
function handleHit() { gameOver(); }
function collectCoin(c) { c.collected = true; c.mesh.visible = false; coins += 1; score += 50; updateHUD(); spawnCoinParticle(c.mesh.position.clone()); }
function spawnCoinParticle(pos) { const count = 6; const group = new THREE.Group(); const particles = []; for (let i = 0; i < count; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: 0xffd700 })); m.position.copy(pos); m.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4 + 3, (Math.random() - 0.5) * 4); m.userData.life = 0.5; group.add(m); particles.push(m); } scene.add(group); if (!window._coinParticles) window._coinParticles = []; window._coinParticles.push({ group, particles, t: 0 }); }

// ============================ UPDATE ============================
function update(dt) { if (gameState !== 'PLAYING') return; speed = Math.min(CFG.MAX_SPEED, speed + CFG.SPEED_INCREMENT * dt); player.z += speed * dt; distance += speed * dt; score += dt * 2; const curX = playerGroup.position.x; const diff = targetX - curX; const maxStep = CFG.LANE_SWITCH_SPEED * dt; playerGroup.position.x = curX + Math.max(-maxStep, Math.min(maxStep, diff)); player.x = playerGroup.position.x; if (isJumping) { playerY += velocityY * dt; velocityY -= CFG.GRAVITY * dt; if (playerY <= 1.5) { playerY = 1.5; isJumping = false; velocityY = 0; } } else if (slideTimer > 0) { slideTimer -= dt; if (slideTimer < 0) slideTimer = 0; } else { playerY = 1.5; } let finalY = playerY; if (slideTimer > 0) finalY = 1.5 + CFG.SLIDE_Y_OFFSET; playerGroup.position.y = finalY; player.y = finalY; if (!isJumping && slideTimer <= 0) { bobTime += dt * 14; playerGroup.position.y = 1.5 + Math.sin(bobTime) * 0.18; playerGroup.rotation.z = -Math.sign(diff) * 0.05 * Math.min(1, Math.abs(diff) / 2); animateLimbs(dt); } else { playerGroup.rotation.z = 0; const lg = playerGroup.userData; lg.leftArm.rotation.x = 0.6; lg.rightArm.rotation.x = 0.6; lg.leftLeg.rotation.x = -0.4; lg.rightLeg.rotation.x = -0.4; } if (slideTimer > 0) { const s = 1 - 0.5 * (slideTimer / CFG.SLIDE_DURATION); playerGroup.scale.set(1, Math.max(0.4, 1 - s * 0.55), 1); playerGroup.position.y = 1.5 + CFG.SLIDE_Y_OFFSET + s * 0.6; } else { if (!isJumping) playerGroup.scale.set(1, 1, 1); } camera.position.x += ((playerGroup.position.x + CFG.CAM_OFFSET.x) - camera.position.x) * 0.15; camera.position.y += (((1.5 + CFG.CAM_OFFSET.y)) - camera.position.y) * 0.15; camera.position.z += (((player.z + CFG.CAM_LOOK_AHEAD) + CFG.CAM_OFFSET.z) - camera.position.z) * 0.15; camera.lookAt(playerGroup.position.x, 1.5 + 1.2, player.z + CFG.CAM_LOOK_AHEAD); spawnRoadAhead(); const segIndex = Math.floor((player.z + CFG.SPAWN_AHEAD) / CFG.SEGMENT_LENGTH); const boundaryZ = segIndex * CFG.SEGMENT_LENGTH; if (boundaryZ > lastSpawnZ + CFG.SEGMENT_LENGTH * 0.5) { spawnSegmentObstacles(boundaryZ); lastSpawnZ = boundaryZ; } for (let i = obstacles.length - 1; i >= 0; i--) { const ob = obstacles[i]; if (!ob.active) { obstacles.splice(i, 1); continue; } ob.mesh.rotation.y += dt * 0.5; if (ob.z < player.z - CFG.REMOVE_BEHIND) { ob.active = false; obstacleContainer.remove(ob.mesh); obstacles.splice(i, 1); } } for (let i = coinsList.length - 1; i >= 0; i--) { const c = coinsList[i]; if (c.collected) { if (c.mesh.parent) coinContainer.remove(c.mesh); coinsList.splice(i, 1); continue; } c.mesh.position.y = c.baseY + Math.sin(player.z * 2 + i) * 0.25; c.mesh.rotation.y += dt * 3; c.mesh.rotation.z += dt * 2; if (c.z < player.z - CFG.REMOVE_BEHIND) { coinContainer.remove(c.mesh); coinsList.splice(i, 1); } } if (window._coinParticles) { for (let i = window._coinParticles.length - 1; i >= 0; i--) { const pt = window._coinParticles[i]; pt.t += dt; let alive = false; for (const m of pt.particles) { m.position.x += m.userData.vel.x * dt; m.position.y += m.userData.vel.y * dt; m.position.z += m.userData.vel.z * dt; m.userData.vel.y -= CFG.GRAVITY * 0.6 * dt; m.scale.setScalar(Math.max(0, 1 - pt.t / 0.5)); if (pt.t < 0.5) alive = true; } if (!alive) { scene.remove(pt.group); window._coinParticles.splice(i, 1); } } } if (Math.abs(player.x) > CFG.ROAD_WIDTH / 2 + 2.5) { handleHit(); } checkCollisions(); updateHUD(); }
function animateLimbs(dt) { const lg = playerGroup.userData; const t = performance.now() * 0.005; const swing = Math.sin(t * 4) * 0.9; lg.leftArm.rotation.x = swing; lg.rightArm.rotation.x = -swing; lg.leftLeg.rotation.x = -swing * 0.9; lg.rightLeg.rotation.x = swing * 0.9; lg.torso.position.y = Math.sin(t * 4) * 0.06; }
function updateHUD() { HUD.coins.textContent = coins; HUD.distance.textContent = Math.floor(distance) + 'm'; HUD.score.textContent = Math.floor(score); }
// ============================ RENDER / RESIZE ============================
function onResize() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); }
function animate() { requestAnimationFrame(animate); const dt = Math.min(clock.getDelta(), 0.05); update(dt); renderer.render(scene, camera); }
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
function PhaserRandom() { return Math.random(); }

