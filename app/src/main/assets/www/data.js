const GAME_DATA = {
  vehicles: [
    { id: 'none', name: 'Free Fall 3D Bot', cost: 0, speedMult: 1.0, boostPower: 1.0, color: '#38bdf8', icon: '🤖' },
    { id: 'cart', name: 'Steel Turbo Cart', cost: 400, speedMult: 1.18, boostPower: 1.15, color: '#f97316', icon: '🛒' },
    { id: 'board', name: 'Plasma Hoverboard', cost: 1100, speedMult: 1.32, boostPower: 1.32, color: '#22c55e', icon: '🛹' },
    { id: 'rocket', name: 'Titan Jet Pod', cost: 2500, speedMult: 1.5, boostPower: 1.65, color: '#facc15', icon: '🚀' }
  ],
  skins: [
    { id: 'dummy', name: 'Crash Dummy 3D', cost: 0, primary: '#facc15', accent: '#1e293b', spark: '#38bdf8' },
    { id: 'cyber', name: 'Neon Cyber Bot', cost: 600, primary: '#38bdf8', accent: '#0f172a', spark: '#f43f5e' },
    { id: 'crimson', name: 'Redline Stuntman', cost: 1400, primary: '#f43f5e', accent: '#fef08a', spark: '#facc15' },
    { id: 'gold', name: 'Titanium Gold 3D', cost: 3000, primary: '#fbbf24', accent: '#78350f', spark: '#a855f7' }
  ],
  stages: [
    {
      id: 1, name: 'Skyline Mega Ramp 3D', skyTop: '#070d1f', skyBot: '#16274c', floorColor: '#11192e', gridColor: '#2563eb', gravity: 0.42,
      ramp: { x1: 60, y1: 185, x2: 380, y2: 365 },
      traps: [
        { type: 'tnt', x: 520, y: 430, r: 24 },
        { type: 'bounce', x: 740, y: 472, w: 94, h: 18 },
        { type: 'saw', x: 960, y: 360, r: 35 },
        { type: 'glass', x: 1180, y: 305, w: 20, h: 155 },
        { type: 'tnt', x: 1420, y: 450, r: 24 },
        { type: 'target', x: 1730, y: 435, r: 54 }
      ]
    },
    {
      id: 2, name: 'Cyber Saw Foundry 3D', skyTop: '#120c18', skyBot: '#291738', floorColor: '#191324', gridColor: '#e11d48', gravity: 0.44,
      ramp: { x1: 60, y1: 165, x2: 365, y2: 355 },
      traps: [
        { type: 'saw', x: 510, y: 380, r: 36 },
        { type: 'tnt', x: 690, y: 450, r: 24 },
        { type: 'saw', x: 900, y: 300, r: 38 },
        { type: 'bounce', x: 1110, y: 472, w: 96, h: 18 },
        { type: 'glass', x: 1330, y: 260, w: 20, h: 160 },
        { type: 'tnt', x: 1560, y: 440, r: 24 },
        { type: 'target', x: 1870, y: 435, r: 54 }
      ]
    },
    {
      id: 3, name: 'Neon Pinball Vault 3D', skyTop: '#0d1333', skyBot: '#252b69', floorColor: '#13173b', gridColor: '#a855f7', gravity: 0.40,
      ramp: { x1: 60, y1: 175, x2: 375, y2: 345 },
      traps: [
        { type: 'bumper', x: 540, y: 330, r: 34 },
        { type: 'bumper', x: 720, y: 250, r: 34 },
        { type: 'bounce', x: 870, y: 472, w: 100, h: 18 },
        { type: 'tnt', x: 1130, y: 360, r: 24 },
        { type: 'bumper', x: 1350, y: 280, r: 36 },
        { type: 'glass', x: 1570, y: 290, w: 20, h: 155 },
        { type: 'target', x: 1890, y: 435, r: 54 }
      ]
    },
    {
      id: 4, name: 'Orbital Zero-G Station', skyTop: '#031d24', skyBot: '#0b3540', floorColor: '#08232b', gridColor: '#14b8a6', gravity: 0.27,
      ramp: { x1: 60, y1: 200, x2: 380, y2: 350 },
      traps: [
        { type: 'tnt', x: 560, y: 340, r: 24 },
        { type: 'saw', x: 820, y: 240, r: 38 },
        { type: 'bumper', x: 1080, y: 350, r: 36 },
        { type: 'tnt', x: 1350, y: 270, r: 24 },
        { type: 'saw', x: 1620, y: 370, r: 40 },
        { type: 'target', x: 1960, y: 435, r: 54 }
      ]
    },
    {
      id: 5, name: 'Titan Demolition Arena', skyTop: '#1c0b2e', skyBot: '#090d16', floorColor: '#150c24', gridColor: '#f59e0b', gravity: 0.45,
      ramp: { x1: 60, y1: 155, x2: 375, y2: 355 },
      traps: [
        { type: 'tnt', x: 495, y: 440, r: 24 },
        { type: 'bounce', x: 675, y: 472, w: 96, h: 18 },
        { type: 'saw', x: 885, y: 280, r: 38 },
        { type: 'glass', x: 1105, y: 240, w: 20, h: 160 },
        { type: 'bumper', x: 1325, y: 340, r: 35 },
        { type: 'tnt', x: 1545, y: 430, r: 24 },
        { type: 'saw', x: 1765, y: 330, r: 40 },
        { type: 'target', x: 2090, y: 435, r: 56 }
      ]
    }
  ]
};
