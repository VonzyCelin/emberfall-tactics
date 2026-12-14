/* Emberfall Tactics — state.js
   Global game state, seeded RNG, save file, constants and small helpers.
   Everything hangs off one EF namespace; classic scripts, no modules, so the
   game runs from file:// as happily as from a web server. */
'use strict';
const EF = (() => {
  const W = 1280, H = 720;                 // canvas size
  const COLS = 14, ROWS = 9, TILE = 54;    // battle grid
  const BX = 24, BY = 112;                 // board origin (top-left pixel)
  const PX = 800, PW = 456;                // right-hand panel
  const SAVE_KEY = 'emberfall-tactics-save-v1';

  /* Seeded RNG (mulberry32) so ?seed= and ?shot= states are reproducible. */
  let seed = 20261213;
  function setSeed(n) { seed = (n >>> 0) || 1; }
  function rnd() {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));       // int in [a,b]
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const chance = p => rnd() * 100 < p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const manhattan = (x1, y1, x2, y2) => Math.abs(x1 - x2) + Math.abs(y1 - y2);
  const key = (x, y) => x + ',' + y;
  const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  /* Deterministic per-tile hash for terrain decoration (stable between frames). */
  function tileHash(x, y, salt) {
    let h = (x * 374761393 + y * 668265263 + (salt || 0) * 2246822519) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  const DIFFICULTIES = [
    { id: 'story',  name: 'Story',  foeHp: 0.85, foeAtk: -1, gold: 1.0, blurb: 'Gentler wraiths, full story.' },
    { id: 'warden', name: 'Warden', foeHp: 1.0,  foeAtk: 0,  gold: 1.25, blurb: 'The intended border war.' },
    { id: 'ashen',  name: 'Ashen',  foeHp: 1.18, foeAtk: 2,  gold: 1.6, blurb: 'For tacticians who count tiles.' },
  ];

  /* The whole game state. Screens: title | campaign | deploy | battle |
     victory | defeat | relic (the 1-of-3 relic draft). Modes (G.mode):
     campaign | daily | endless | skirmish. Battle phases live in G.phase. */
  const G = {
    screen: 'title', phase: 'idle', time: 0, muted: false, help: false,
    chapter: 0, turn: 1, units: [], queue: [], current: null, inspect: null,
    cursor: { x: 2, y: 4 }, hover: null, buttons: [],
    moveTiles: new Map(), attackTiles: new Set(), targetTiles: new Set(),
    pending: null,          // {kind:'attack'|'ability', unit, target, ability, forecast}
    movedFrom: null, log: [], floats: [], particles: [], projectiles: [],
    shake: 0, banner: null, animQueue: [], animT: 0, aiTimer: 0,
    kills: 0, totalFoes: 0, goldEarned: 0, xpEarned: {}, levelUps: [],
    surviveLeft: 0, seized: false, npcAlive: true, result: null,
    shot: null, tutorialStep: 0, deployPick: null, shopMsg: '',
    mode: 'campaign', wave: 1, modeScore: 0, mutators: [],
    dailySeedValue: 0, waveReinforced: false,
    draftChoices: [], draftAfter: 'campaign',
    save: null,
  };

  function freshSave() {
    return {
      unlocked: 1, stars: {}, bestTurns: {}, gold: 140, potions: 3, tonics: 1,
      difficulty: 1, permadeath: false, roster: null, muted: false, wins: 0,
      relics: [], pendingDrafts: 0, bestEndlessWave: 0, bestEndlessScore: 0,
      dailyBest: {},
    };
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      G.save = raw ? Object.assign(freshSave(), JSON.parse(raw)) : freshSave();
    } catch (e) { G.save = freshSave(); }
    G.muted = !!G.save.muted;
    return G.save;
  }
  function storeSave() {
    if (G.shot) return;                    // screenshot staging never writes saves
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { /* private mode */ }
  }
  function resetSave() { G.save = freshSave(); storeSave(); }

  function log(msg, color) {
    G.log.push({ msg, color: color || '#e8dcc4' });
    if (G.log.length > 40) G.log.shift();
  }
  function floatText(x, y, text, color, big) {
    G.floats.push({ x, y, text, color: color || '#fff', t: 0, big: !!big });
  }
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < (n || 14); i++) {
      const a = rnd() * Math.PI * 2, s = (speed || 90) * (0.3 + rnd() * 0.9);
      G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        t: 0, life: 0.45 + rnd() * 0.5, color, r: 2 + rnd() * 3 });
    }
  }
  const tileCenter = (x, y) => ({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 });
  const unitAt = (x, y) => G.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
  const heroes = () => G.units.filter(u => u.side === 'hero' && u.hp > 0);
  const foes = () => G.units.filter(u => u.side === 'foe' && u.hp > 0);
  const difficulty = () => DIFFICULTIES[G.save ? G.save.difficulty : 1];

  return { W, H, COLS, ROWS, TILE, BX, BY, PX, PW, G, DIFFICULTIES,
    setSeed, rnd, ri, pick, chance, clamp, manhattan, key, inGrid, tileHash,
    loadSave, storeSave, resetSave, log, floatText, burst, tileCenter,
    unitAt, heroes, foes, difficulty };
})();
