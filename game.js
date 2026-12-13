const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let W = window.innerWidth, H = window.innerHeight;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Persistent State
const defaultSave = {
  cash: 300,
  stageIdx: 0,
  vehicle: 'none',
  skin: 'dummy',
  ownedVehicles: ['none'],
  ownedSkins: ['dummy'],
  powerLv: 1,
  boostLv: 1,
  runs: 0,
  dailyClaimedDate: '',
  missions: { fractures: 0, tnts: 0, distance: 0 },
  missionClaimed: { fractures: false, tnts: false, distance: false }
};
let save = Object.assign({}, defaultSave, JSON.parse(localStorage.getItem('rb3d_save_v1') || '{}'));
function persist() { localStorage.setItem('rb3d_save_v1', JSON.stringify(save)); updateHUD(); }

// Runtime State
let state = 'AIM';
let aiming = false, aimStart = { x: 0, y: 0 }, aimCurr = { x: 0, y: 0 };
let camX = 0, shake = 0, slowMoTimer = 0, xrayTimer = 0;
let runScore = 0, runFractures = 0, runTnts = 0, runStartX = 160, runMaxX = 160;
let boostCharges = 2, lastRunCash = 0, doubledClaimed = false;
let particles = [], floatingTexts = [], activeTraps = [], bgTowers = [];

// 3D Depth Projection Helper (True Extruded 3D Perspective Offset)
const DEPTH_DX = 22;
const DEPTH_DY = -14;

function draw3DBox(x, y, w, h, dScale, frontCol, topCol, sideCol, strokeCol = null) {
  const dx = DEPTH_DX * dScale;
  const dy = DEPTH_DY * dScale;

  // Top 3D Face
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fillStyle = topCol;
  ctx.fill();

  // Right 3D Side Face
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w + dx, y + h + dy);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = sideCol;
  ctx.fill();

  // Front Face
  ctx.fillStyle = frontCol;
  ctx.fillRect(x, y, w, h);
  if (strokeCol) {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }
}

function draw3DCylinder(cx, cy, r, dScale, frontCol, sideCol, ringCol = null) {
  const dx = DEPTH_DX * dScale;
  const dy = DEPTH_DY * dScale;
  // Back cap & extruded body
  ctx.fillStyle = sideCol;
  ctx.beginPath();
  ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.7, cy - r * 0.7);
  ctx.lineTo(cx + dx - r * 0.7, cy + dy - r * 0.7);
  ctx.lineTo(cx + dx + r * 0.7, cy + dy + r * 0.7);
  ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
  ctx.closePath();
  ctx.fill();

  // Front glossy disc
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, frontCol);
  grad.addColorStop(1, sideCol);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (ringCol) {
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

// Ragdoll Articulated Verlet Body
let points = [], sticks = [];
const GROUND_Y = 490;

function getSkin() { return GAME_DATA.skins.find(s => s.id === save.skin) || GAME_DATA.skins[0]; }
function getVehicle() { return GAME_DATA.vehicles.find(v => v.id === save.vehicle) || GAME_DATA.vehicles[0]; }
function getStage() { return GAME_DATA.stages[save.stageIdx % GAME_DATA.stages.length]; }

function generateBg3DCity() {
  bgTowers = [];
  for (let i = 0; i < 28; i++) {
    bgTowers.push({
      x: i * 160 - 100,
      w: 65 + (i % 4) * 22,
      h: 130 + ((i * 53) % 210),
      depth: 0.5 + (i % 3) * 0.25
    });
  }
}

function buildRagdoll(x, y) {
  points = [
    { id: 'head', x: x, y: y - 50, ox: x, oy: y - 50, r: 14 },
    { id: 'chest', x: x, y: y - 24, ox: x, oy: y - 24, r: 13 },
    { id: 'pelvis', x: x, y: y, ox: x, oy: y, r: 12 },
    { id: 'lHand', x: x - 24, y: y - 20, ox: x - 24, oy: y - 20, r: 7 },
    { id: 'rHand', x: x + 24, y: y - 20, ox: x + 24, oy: y - 20, r: 7 },
    { id: 'lFoot', x: x - 15, y: y + 34, ox: x - 15, oy: y + 34, r: 8 },
    { id: 'rFoot', x: x + 15, y: y + 34, ox: x + 15, oy: y + 34, r: 8 }
  ];
  sticks = [
    [0, 1, 25], [1, 2, 24],
    [1, 3, 27], [1, 4, 27],
    [2, 5, 35], [2, 6, 35],
    [0, 2, 49], [3, 4, 44], [5, 6, 28]
  ];
}

function resetStage() {
  const st = getStage();
  state = 'AIM';
  aiming = false;
  camX = 0; shake = 0; slowMoTimer = 0; xrayTimer = 0;
  runScore = 0; runFractures = 0; runTnts = 0;
  boostCharges = 1 + save.boostLv;
  doubledClaimed = false;
  particles = []; floatingTexts = [];
  generateBg3DCity();
  activeTraps = st.traps.map(t => Object.assign({ triggered: false, angle: 0 }, t));
  buildRagdoll(st.ramp.x1 + 38, st.ramp.y1 - 36);
  runStartX = points[1].x; runMaxX = runStartX;
  document.getElementById('aimHint').style.display = 'block';
  document.getElementById('boostBtn').style.display = 'none';
  document.getElementById('slamBtn').style.display = 'none';
  document.getElementById('resetBtn').style.display = 'none';
  document.getElementById('resultModal').classList.remove('active');
  updateHUD();
}

function spawnParticles(x, y, color, count = 16, speed = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.3 + Math.random()) * speed;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.5,
      life: 30 + Math.random() * 18, maxLife: 48, color, size: 4 + Math.random() * 5
    });
  }
}

function spawnText(x, y, text, color = '#facc15') {
  floatingTexts.push({ x, y, text, color, life: 48 });
}

function triggerImpact(x, y, pts, label, heavy = false) {
  runScore += pts;
  runFractures++;
  save.missions.fractures++;
  xrayTimer = heavy ? 30 : 15;
  if (heavy) slowMoTimer = 20;
  shake = Math.min(20, shake + (heavy ? 13 : 6));
  const skin = getSkin();
  spawnParticles(x, y, skin.spark, heavy ? 26 : 12, heavy ? 10 : 5);
  spawnText(x, y - 24, label, heavy ? '#f43f5e' : '#38bdf8');
  GameBridge.playTone(heavy ? 'tnt' : 'impact');
  GameBridge.vibrate(heavy ? 65 : 25);
}

// Launch Touch/Mouse Controls
canvas.addEventListener('pointerdown', e => {
  GameBridge.ensureAudio();
  if (state !== 'AIM') return;
  aiming = true;
  aimStart = { x: e.clientX, y: e.clientY };
  aimCurr = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (!aiming || state !== 'AIM') return;
  aimCurr = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', () => {
  if (!aiming || state !== 'AIM') return;
  aiming = false;
  const dx = Math.max(45, Math.min(265, aimStart.x - aimCurr.x));
  const dy = Math.max(-225, Math.min(60, aimStart.y - aimCurr.y));
  const veh = getVehicle();
  const powerMult = (1 + (save.powerLv - 1) * 0.14) * veh.speedMult;
  const vx = (dx * 0.118) * powerMult;
  const vy = (dy * 0.118 - 3.6) * powerMult;

  points.forEach(p => {
    p.ox = p.x - vx;
    p.oy = p.y - vy;
  });
  state = 'FLYING';
  document.getElementById('aimHint').style.display = 'none';
  GameBridge.playTone('launch');
  GameBridge.vibrate(42);
  document.getElementById('boostBtn').style.display = 'inline-block';
  document.getElementById('boostBtn').textContent = `🔥 JET BOOST (${boostCharges})`;
  document.getElementById('slamBtn').style.display = 'inline-block';
  document.getElementById('resetBtn').style.display = 'inline-block';
});

document.getElementById('boostBtn').addEventListener('click', () => {
  if (state !== 'FLYING' || boostCharges <= 0) return;
  boostCharges--;
  const veh = getVehicle();
  const boost = 14.5 * veh.boostPower;
  points.forEach(p => { p.ox -= boost; p.oy += 5.8; });
  shake = 11;
  spawnParticles(points[1].x, points[1].y, '#f97316', 22, 8.5);
  spawnText(points[1].x, points[1].y - 32, '3D JET BOOST!', '#fb923c');
  GameBridge.playTone('launch');
  GameBridge.vibrate(45);
  document.getElementById('boostBtn').textContent = `🔥 JET BOOST (${boostCharges})`;
});

document.getElementById('slamBtn').addEventListener('click', () => {
  if (state !== 'FLYING') return;
  points.forEach(p => { p.oy -= 17; });
  spawnText(points[1].x, points[1].y - 28, 'GRAVITY SLAM!', '#e879f9');
  GameBridge.playTone('impact');
});

document.getElementById('resetBtn').addEventListener('click', () => finishRun());

let settleFrames = 0;
function updatePhysics() {
  const st = getStage();
  const subSteps = slowMoTimer > 0 ? 1 : 2;
  if (slowMoTimer > 0) slowMoTimer--;
  if (xrayTimer > 0) xrayTimer--;
  if (shake > 0) shake *= 0.85;

  for (let step = 0; step < subSteps; step++) {
    points.forEach(p => {
      const vx = (p.x - p.ox) * 0.992;
      const vy = (p.y - p.oy) * 0.992;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx;
      p.y += vy + st.gravity * 0.55;

      const r = st.ramp;
      if (p.x >= r.x1 && p.x <= r.x2) {
        const t = (p.x - r.x1) / (r.x2 - r.x1);
        const ry = r.y1 + t * (r.y2 - r.y1);
        if (p.y + p.r > ry && p.y - p.r < ry + 26) {
          p.y = ry - p.r;
          p.ox = p.x - vx * 1.015;
        }
      }

      if (p.y + p.r > GROUND_Y) {
        const impactVy = p.y - p.oy;
        p.y = GROUND_Y - p.r;
        p.ox = p.x - vx * 0.82;
        p.oy = p.y + impactVy * 0.38;
        if (impactVy > 7.5 && step === 0) {
          triggerImpact(p.x, p.y, Math.round(impactVy * 12), `+${Math.round(impactVy * 12)} IMPACT!`);
        }
      }
    });

    for (let iter = 0; iter < 4; iter++) {
      sticks.forEach(([i, j, dist]) => {
        const a = points[i], b = points[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - d) / d * 0.5;
        a.x -= dx * diff; a.y -= dy * diff;
        b.x += dx * diff; b.y += dy * diff;
      });
    }

    const cx = points[1].x, cy = points[1].y;
    activeTraps.forEach(tr => {
      tr.angle += 0.15;
      if (tr.type === 'tnt' && !tr.triggered) {
        if (Math.hypot(cx - tr.x, cy - tr.y) < tr.r + 30) {
          tr.triggered = true;
          runTnts++; save.missions.tnts++;
          points.forEach(p => { p.ox -= 15.5; p.oy += 16.5; });
          triggerImpact(tr.x, tr.y, 350, '3D TNT BLAST +350!', true);
        }
      } else if (tr.type === 'saw') {
        if (Math.hypot(cx - tr.x, cy - tr.y) < tr.r + 25) {
          points.forEach(p => { p.ox -= 6.5; p.oy += 5.5; });
          if (Math.random() < 0.25) triggerImpact(tr.x, tr.y, 125, 'SAW SLICE +125!');
        }
      } else if (tr.type === 'bounce') {
        if (cx > tr.x - tr.w / 2 && cx < tr.x + tr.w / 2 && Math.abs(cy - tr.y) < 28) {
          points.forEach(p => { p.oy = p.y + 18.5; p.ox -= 7.5; });
          runScore += 160;
          spawnText(tr.x, tr.y - 28, 'TURBO PAD +160!', '#22c55e');
          GameBridge.playTone('bounce');
          GameBridge.vibrate(35);
        }
      } else if (tr.type === 'glass' && !tr.triggered) {
        if (Math.abs(cx - tr.x) < 26 && cy > tr.y && cy < tr.y + tr.h) {
          tr.triggered = true;
          spawnParticles(tr.x, cy, '#bae6fd', 26, 7.5);
          triggerImpact(tr.x, cy, 250, 'CRYSTAL SHATTER +250!');
        }
      } else if (tr.type === 'bumper') {
        const d = Math.hypot(cx - tr.x, cy - tr.y);
        if (d < tr.r + 25) {
          const nx = (cx - tr.x) / (d || 1), ny = (cy - tr.y) / (d || 1);
          points.forEach(p => { p.ox = p.x - nx * 16.5; p.oy = p.y - ny * 16.5; });
          runScore += 190;
          spawnParticles(tr.x, tr.y, '#e879f9', 16, 6.5);
          spawnText(tr.x, tr.y - 28, '3D BUMPER +190!', '#e879f9');
          GameBridge.playTone('bounce');
        }
      } else if (tr.type === 'target' && !tr.triggered) {
        if (Math.hypot(cx - tr.x, cy - tr.y) < tr.r + 24) {
          tr.triggered = true;
          triggerImpact(tr.x, tr.y, 650, '3D BULLSEYE +650!', true);
        }
      }
    });
  }

  runMaxX = Math.max(runMaxX, points[1].x);
  const targetCam = Math.max(0, points[1].x - W * 0.32);
  camX += (targetCam - camX) * 0.12;

  const avgSpeed = points.reduce((acc, p) => acc + Math.hypot(p.x - p.ox, p.y - p.oy), 0) / points.length;
  if (avgSpeed < 0.45 && points[1].y > GROUND_Y - 62) {
    settleFrames++;
    if (settleFrames > 55) finishRun();
  } else {
    settleFrames = 0;
  }
}

function finishRun() {
  if (state === 'RESULT') return;
  state = 'RESULT';
  settleFrames = 0;
  save.runs++;
  const distMeters = Math.max(1, Math.round((runMaxX - runStartX) / 14));
  save.missions.distance += distMeters;
  const distBonus = distMeters * 4;
  const totalPts = runScore + distBonus;
  lastRunCash = Math.max(40, Math.round(totalPts / 6));
  save.cash += lastRunCash;
  persist();
  GameBridge.notifyRunCompleted(save.runs);

  document.getElementById('resStage').textContent = `Stage ${getStage().id}: ${getStage().name}`;
  document.getElementById('resDist').textContent = `${distMeters} m (+${distBonus} pts)`;
  document.getElementById('resHits').textContent = `${runFractures} Hits / ${runTnts} TNTs`;
  document.getElementById('resCash').textContent = `+$${lastRunCash}`;
  const dblBtn = document.getElementById('doubleCashBtn');
  dblBtn.style.display = 'block';
  dblBtn.textContent = `⚡ CLAIM 2X BONUS (+$${lastRunCash} EXTRA)`;
  document.getElementById('resultModal').classList.add('active');
}

function draw() {
  const st = getStage();
  const skin = getSkin();
  const veh = getVehicle();

  // Sky Gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, st.skyTop);
  grad.addColorStop(1, st.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  const sx = (Math.random() - 0.5) * shake;
  const sy = (Math.random() - 0.5) * shake;
  const scaleY = H / 580;
  ctx.scale(scaleY, scaleY);

  // 1. Parallax 3D Skyline Towers (Background Layer)
  ctx.save();
  ctx.translate(-camX * 0.28 + sx * 0.4, sy * 0.4);
  bgTowers.forEach(tw => {
    draw3DBox(
      tw.x, GROUND_Y - tw.h, tw.w, tw.h, tw.depth,
      'rgba(15, 23, 42, 0.72)',
      'rgba(56, 189, 248, 0.16)',
      'rgba(7, 11, 22, 0.85)'
    );
  });
  ctx.restore();

  // Main World Camera
  ctx.translate(-camX + sx, sy);

  // 2. True 3D Perspective Floor Slab & Grid Lines
  const floorDepthY = GROUND_Y - 52;
  ctx.fillStyle = st.floorColor;
  ctx.fillRect(-200, floorDepthY, 4200, 52);

  // Perspective receding lines on the 3D floor plane
  ctx.strokeStyle = st.gridColor;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  for (let gx = -140; gx < 3600; gx += 140) {
    ctx.beginPath();
    ctx.moveTo(gx, GROUND_Y);
    ctx.lineTo(gx + 65, floorDepthY);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Front Ground Edge
  ctx.fillStyle = '#030712';
  ctx.fillRect(-200, GROUND_Y, 4200, 140);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-200, GROUND_Y, 4200, 4);

  // Distance Markers
  for (let gx = 160; gx < 3400; gx += 280) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.font = '900 11px sans-serif';
    ctx.fillText(`${Math.round((gx - runStartX) / 14)}m`, gx, GROUND_Y + 18);
  }

  // 3. True 3D Extruded Launch Ramp
  const r = st.ramp;
  const rdx = 34, rdy = -22;
  // Ramp 3D Top Deck
  ctx.beginPath();
  ctx.moveTo(r.x1, r.y1);
  ctx.lineTo(r.x1 + rdx, r.y1 + rdy);
  ctx.lineTo(r.x2 + rdx, r.y2 + rdy);
  ctx.lineTo(r.x2, r.y2);
  ctx.closePath();
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ramp Front Side
  ctx.beginPath();
  ctx.moveTo(r.x1, r.y1);
  ctx.lineTo(r.x2, r.y2);
  ctx.lineTo(r.x2, GROUND_Y);
  ctx.lineTo(r.x1, GROUND_Y);
  ctx.closePath();
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();

  // 4. 3D Extruded Traps
  activeTraps.forEach(tr => {
    if (tr.type === 'tnt' && !tr.triggered) {
      draw3DBox(tr.x - 18, tr.y - 24, 36, 48, 0.75, '#ef4444', '#fca5a5', '#991b1b', '#fef08a');
      ctx.fillStyle = '#fef08a'; ctx.font = '900 11px sans-serif';
      ctx.fillText('TNT', tr.x - 11, tr.y + 4);
    } else if (tr.type === 'saw') {
      draw3DCylinder(tr.x, tr.y, tr.r, 0.55, '#cbd5e1', '#475569', '#f43f5e');
      ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.angle);
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3;
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(-tr.r + 4, 0); ctx.lineTo(tr.r - 4, 0); ctx.stroke();
      }
      ctx.restore();
    } else if (tr.type === 'bounce') {
      draw3DBox(tr.x - tr.w / 2, tr.y, tr.w, tr.h, 0.9, '#22c55e', '#86efac', '#15803d');
    } else if (tr.type === 'glass' && !tr.triggered) {
      draw3DBox(tr.x - tr.w / 2, tr.y, tr.w, tr.h, 0.85, 'rgba(186, 230, 253, 0.38)', 'rgba(224, 242, 254, 0.6)', 'rgba(56, 189, 248, 0.35)', '#7dd3fc');
    } else if (tr.type === 'bumper') {
      draw3DCylinder(tr.x, tr.y, tr.r, 0.7, '#c084fc', '#6b21a8', '#f0abfc');
    } else if (tr.type === 'target') {
      draw3DCylinder(tr.x, tr.y, tr.r, 0.65, tr.triggered ? '#22c55e' : '#f43f5e', '#881337');
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * 0.25, 0, Math.PI * 2); ctx.fill();
    }
  });

  // 5. 3D Aiming Trajectory Arc
  if (state === 'AIM') {
    const dx = aiming ? Math.max(45, Math.min(265, aimStart.x - aimCurr.x)) : 145;
    const dy = aiming ? Math.max(-225, Math.min(60, aimStart.y - aimCurr.y)) : -82;
    for (let t = 1; t <= 12; t++) {
      const px = points[1].x + dx * 0.118 * t * 2.2;
      const py = points[1].y + (dy * 0.118 - 3.6) * t * 2.2 + 0.5 * st.gravity * Math.pow(t * 2.2, 2);
      draw3DCylinder(px, py, 4.5, 0.25, '#38bdf8', '#0369a1');
    }
  }

  // 6. Ground Shadow under Ragdoll
  const shadowScale = Math.max(0.25, 1 - (GROUND_Y - points[2].y) / 420);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(points[2].x + 10, GROUND_Y - 14, 28 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Equipped 3D Vehicle Hull
  if (veh.id !== 'none') {
    draw3DBox(points[2].x - 24, points[2].y - 6, 48, 18, 0.65, veh.color, '#ffffff', '#1e293b');
  }

  // 8. 3D Shaded Articulated Ragdoll Limbs + X-Ray Mode
  const isXray = xrayTimer > 0;
  ctx.lineCap = 'round';
  sticks.slice(0, 6).forEach(([i, j]) => {
    // 3D Depth Shadow Stroke
    ctx.strokeStyle = isXray ? '#0284c7' : skin.accent;
    ctx.lineWidth = isXray ? 7 : 13;
    ctx.beginPath();
    ctx.moveTo(points[i].x + 4, points[i].y - 3);
    ctx.lineTo(points[j].x + 4, points[j].y - 3);
    ctx.stroke();

    // Main Lit 3D Limb
    ctx.strokeStyle = isXray ? '#7dd3fc' : skin.primary;
    ctx.lineWidth = isXray ? 4 : 10;
    ctx.beginPath();
    ctx.moveTo(points[i].x, points[i].y);
    ctx.lineTo(points[j].x, points[j].y);
    ctx.stroke();
  });

  // 3D Sphere Head
  draw3DCylinder(points[0].x, points[0].y, 14, 0.35, isXray ? '#e0f2fe' : skin.primary, skin.accent);

  // 9. 3D Debris Particles & Floating Popups
  particles.forEach((pt, idx) => {
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.25; pt.life--;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    draw3DBox(pt.x, pt.y, pt.size, pt.size, 0.3, pt.color, '#ffffff', '#0f172a');
    if (pt.life <= 0) particles.splice(idx, 1);
  });
  ctx.globalAlpha = 1;

  floatingTexts.forEach((ft, idx) => {
    ft.y -= 1.15; ft.life--;
    ctx.fillStyle = '#090d16';
    ctx.font = '900 16px sans-serif';
    ctx.fillText(ft.text, ft.x - 28, ft.y + 2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x - 30, ft.y);
    if (ft.life <= 0) floatingTexts.splice(idx, 1);
  });

  ctx.restore();
}

function loop() {
  if (state === 'FLYING') updatePhysics();
  draw();
  requestAnimationFrame(loop);
}

// UI & Modals
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2200);
}

function updateHUD() {
  document.getElementById('cashDisplay').textContent = `$${save.cash}`;
  document.getElementById('stageDisplay').textContent = `3D STAGE ${getStage().id}`;
  document.getElementById('scoreDisplay').textContent = `PTS ${runScore}`;
}

function renderGarage(tab = 'vehicles') {
  const grid = document.getElementById('garageGrid');
  grid.innerHTML = '';
  if (tab === 'vehicles') {
    GAME_DATA.vehicles.forEach(v => {
      const owned = save.ownedVehicles.includes(v.id);
      const eq = save.vehicle === v.id;
      const card = document.createElement('div');
      card.className = `item-card ${eq ? 'selected' : ''}`;
      card.innerHTML = `<div style="font-size:28px">${v.icon}</div><div style="font-weight:800;font-size:13px">${v.name}</div><div style="font-size:11px;color:#94a3b8">Speed ${Math.round(v.speedMult*100)}%</div>`;
      const btn = document.createElement('button');
      btn.className = `item-btn ${eq ? 'equipped' : (owned ? '' : 'locked')}`;
      btn.textContent = eq ? 'EQUIPPED' : (owned ? 'EQUIP' : `BUY $${v.cost}`);
      btn.onclick = () => {
        if (owned) { save.vehicle = v.id; persist(); renderGarage('vehicles'); }
        else if (save.cash >= v.cost) { save.cash -= v.cost; save.ownedVehicles.push(v.id); save.vehicle = v.id; GameBridge.playTone('coin'); persist(); renderGarage('vehicles'); }
        else showToast('Not enough cash!');
      };
      card.appendChild(btn); grid.appendChild(card);
    });
  } else if (tab === 'skins') {
    GAME_DATA.skins.forEach(s => {
      const owned = save.ownedSkins.includes(s.id);
      const eq = save.skin === s.id;
      const card = document.createElement('div');
      card.className = `item-card ${eq ? 'selected' : ''}`;
      card.innerHTML = `<div style="width:28px;height:28px;border-radius:50%;background:${s.primary};margin:0 auto 6px;border:2px solid #fff"></div><div style="font-weight:800;font-size:13px">${s.name}</div>`;
      const btn = document.createElement('button');
      btn.className = `item-btn ${eq ? 'equipped' : (owned ? '' : 'locked')}`;
      btn.textContent = eq ? 'EQUIPPED' : (owned ? 'EQUIP' : `BUY $${s.cost}`);
      btn.onclick = () => {
        if (owned) { save.skin = s.id; persist(); renderGarage('skins'); }
        else if (save.cash >= s.cost) { save.cash -= s.cost; save.ownedSkins.push(s.id); save.skin = s.id; GameBridge.playTone('coin'); persist(); renderGarage('skins'); }
        else showToast('Not enough cash!');
      };
      card.appendChild(btn); grid.appendChild(card);
    });
  } else {
    const pCost = save.powerLv * 300;
    const bCost = save.boostLv * 350;
    grid.innerHTML = `
      <div class="item-card">
        <div style="font-size:26px">💪</div>
        <div style="font-weight:800">Launch Power</div>
        <div style="font-size:12px;color:#38bdf8">Level ${save.powerLv}</div>
        <button class="item-btn locked" id="upgPower">UPGRADE $${pCost}</button>
      </div>
      <div class="item-card">
        <div style="font-size:26px">🔥</div>
        <div style="font-weight:800">Jet Fuel Cells</div>
        <div style="font-size:12px;color:#38bdf8">${1 + save.boostLv} Charges</div>
        <button class="item-btn locked" id="upgBoost">UPGRADE $${bCost}</button>
      </div>`;
    document.getElementById('upgPower').onclick = () => {
      if (save.cash >= pCost) { save.cash -= pCost; save.powerLv++; GameBridge.playTone('coin'); persist(); renderGarage('upgrades'); }
      else showToast('Not enough cash!');
    };
    document.getElementById('upgBoost').onclick = () => {
      if (save.cash >= bCost) { save.cash -= bCost; save.boostLv++; GameBridge.playTone('coin'); persist(); renderGarage('upgrades'); }
      else showToast('Not enough cash!');
    };
  }
}

function renderMissions() {
  const list = document.getElementById('missionsList');
  const defs = [
    { key: 'fractures', title: 'Score 25 3D Impact Hits', target: 25, reward: 300 },
    { key: 'tnts', title: 'Detonate 8 TNT Crates', target: 8, reward: 400 },
    { key: 'distance', title: 'Fly 600m Total Distance', target: 600, reward: 500 }
  ];
  list.innerHTML = '';
  defs.forEach(d => {
    const val = Math.min(d.target, save.missions[d.key] || 0);
    const done = val >= d.target;
    const claimed = save.missionClaimed[d.key];
    const row = document.createElement('div');
    row.className = 'mission-row';
    row.innerHTML = `<div style="flex:1"><div style="font-weight:800;font-size:13px">${d.title}</div><div style="font-size:11px;color:#94a3b8">${val}/${d.target}</div><div class="bar-bg"><div class="bar-fill" style="width:${(val/d.target)*100}%"></div></div></div>`;
    const btn = document.createElement('button');
    btn.className = `item-btn ${claimed ? 'equipped' : (done ? 'locked' : '')}`;
    btn.style.width = '90px';
    btn.textContent = claimed ? 'DONE' : (done ? `+$${d.reward}` : 'ACTIVE');
    btn.onclick = () => {
      if (done && !claimed) {
        save.missionClaimed[d.key] = true; save.cash += d.reward; GameBridge.playTone('coin'); persist(); renderMissions();
      }
    };
    row.appendChild(btn); list.appendChild(row);
  });
}

document.getElementById('garageBtn').onclick = () => { renderGarage('vehicles'); document.getElementById('garageModal').classList.add('active'); };
document.getElementById('missionsBtn').onclick = () => { renderMissions(); document.getElementById('missionsModal').classList.add('active'); };
document.getElementById('settingsBtn').onclick = () => {
  document.getElementById('toggleSound').textContent = GameBridge.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF';
  document.getElementById('toggleHaptics').textContent = GameBridge.hapticsEnabled ? '📳 Vibration: ON' : '📴 Vibration: OFF';
  document.getElementById('settingsModal').classList.add('active');
};
document.getElementById('dailyBtn').onclick = () => {
  const today = new Date().toDateString();
  if (save.dailyClaimedDate === today) { showToast('Daily gift already claimed today!'); return; }
  save.dailyClaimedDate = today; save.cash += 350; GameBridge.playTone('coin'); persist(); showToast('🎁 Daily Bonus +$350 Claimed!');
};

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.onclick = () => document.getElementById(btn.dataset.close).classList.remove('active');
});
document.querySelectorAll('.tab-btn').forEach(tb => {
  tb.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(x => x.classList.remove('active'));
    tb.classList.add('active');
    renderGarage(tb.dataset.tab);
  };
});
document.getElementById('toggleSound').onclick = () => {
  GameBridge.soundEnabled = !GameBridge.soundEnabled; GameBridge.saveSettings();
  document.getElementById('toggleSound').textContent = GameBridge.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF';
};
document.getElementById('toggleHaptics').onclick = () => {
  GameBridge.hapticsEnabled = !GameBridge.hapticsEnabled; GameBridge.saveSettings();
  document.getElementById('toggleHaptics').textContent = GameBridge.hapticsEnabled ? '📳 Vibration: ON' : '📴 Vibration: OFF';
};
document.getElementById('privacyBtn').onclick = () => GameBridge.openPrivacyPolicy();

document.getElementById('doubleCashBtn').onclick = () => {
  if (doubledClaimed) return;
  GameBridge.requestRewardedBonus('DOUBLE_CASH', () => {
    doubledClaimed = true;
    save.cash += lastRunCash;
    persist();
    GameBridge.playTone('coin');
    document.getElementById('doubleCashBtn').style.display = 'none';
    showToast(`⚡ Bonus +$${lastRunCash} Added!`);
  });
};
document.getElementById('nextStageBtn').onclick = () => { save.stageIdx++; persist(); resetStage(); };
document.getElementById('retryStageBtn').onclick = () => resetStage();

GameBridge.init();
resetStage();
loop();
