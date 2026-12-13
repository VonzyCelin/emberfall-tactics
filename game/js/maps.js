/* Emberfall Tactics — maps.js
   Terrain rules and the six campaign chapters. Maps are 14x9 character grids:
     . plain   F forest   H hill    ~ river    = bridge   R road
     U ruins   V ember vent (hazard)   # wall/cliff   S shrine (heals)
     G gate (seize point)              * ash field
   Each chapter lists hero deployment tiles and foe spawns [type, x, y]. */
'use strict';
EF.TERRAIN = {
  '.': { name: 'Plain',      cost: 1, def: 0, evade: 0,  blurb: 'Open ground.' },
  'F': { name: 'Emberwood',  cost: 2, def: 2, evade: 20, blurb: '+2 DEF, +20 evade. Slow going.' },
  'H': { name: 'High Hill',  cost: 2, def: 1, evade: 10, blurb: '+1 DEF/evade, +1 range & ATK for ranged.' },
  '~': { name: 'River',      cost: 99, def: 0, evade: 0, blurb: 'Impassable. Cross at bridges.' },
  '=': { name: 'Bridge',     cost: 1, def: 0, evade: 0,  blurb: 'A narrow crossing. Hold it.' },
  'R': { name: 'Old Road',   cost: 1, def: 0, evade: 0,  blurb: 'Firm footing, fast marching.' },
  'U': { name: 'Ruins',      cost: 2, def: 3, evade: 15, blurb: 'Broken walls: +3 DEF, +15 evade.' },
  'V': { name: 'Ember Vent', cost: 1, def: 0, evade: 0,  blurb: 'Hazard: 4 burn damage at turn start.' },
  '#': { name: 'Cliff Wall', cost: 99, def: 0, evade: 0, blurb: 'Impassable stone.' },
  'S': { name: 'Warden Shrine', cost: 1, def: 1, evade: 0, blurb: 'Heals 6 HP at turn start.' },
  'G': { name: 'Ashen Gate', cost: 1, def: 2, evade: 0,  blurb: 'Seize it: end a turn standing here.' },
  '*': { name: 'Ash Field',  cost: 1, def: 0, evade: -10, blurb: 'Choking ash: -10 evade.' },
};
EF.terrainAt = function (x, y) {
  const ch = EF.CHAPTERS[EF.G.chapter];
  if (!EF.inGrid(x, y)) return EF.TERRAIN['#'];
  return EF.TERRAIN[ch.grid[y][x]] || EF.TERRAIN['.'];
};
EF.terrainChar = function (x, y) {
  return EF.inGrid(x, y) ? EF.CHAPTERS[EF.G.chapter].grid[y][x] : '#';
};

EF.CHAPTERS = [
  {
    name: 'Chapter 1 · Emberfall Crossing', biome: 'ember', objective: 'rout',
    objectiveText: 'Defeat all foes', gold: 90,
    intro: 'Ash-wraiths have taken the river bridge. Wardens — take it back.',
    grid: [
      '....FF...HH...',
      '.FF....~~..U..',
      '...R...~~.FF..',
      '.S.R.F.~~.....',
      '..RRRRR==RRR..',
      '...R...~~..F..',
      '.FF..U.~~..HH.',
      '....F..~~.....',
      '..H....~~.FF..',
    ],
    deploy: [[1,3],[1,4],[1,5],[2,4],[0,4],[2,6]],
    foes: [['husk',9,3],['husk',10,5],['spitter',11,2],['husk',8,4],['shade',11,6],
           ['brute',12,4],['spitter',12,7],['husk',10,1],['shade',9,7],['acolyte',13,3]],
  },
  {
    name: 'Chapter 2 · The Drowned Chapel', biome: 'night', objective: 'boss',
    objectiveText: 'Defeat Sister Vex', gold: 120,
    intro: 'A drowned chapel, a bell that rings itself, and Sister Vex conducting.',
    grid: [
      'U..FF....FF..U',
      '...~~..UU..~~.',
      '.F.~~......~~.',
      '...==..SS..==.',
      '..R....UU....R',
      '.F..V......V..',
      '...~~..FF..~~.',
      '.U.~~......~~.',
      '....FF.UUU.FF.',
    ],
    deploy: [[1,3],[1,4],[1,5],[2,4],[0,4],[2,6]],
    foes: [['husk',10,4],['shade',11,2],['spitter',12,6],['acolyte',11,5],
           ['brute',10,6],['shade',9,1],['husk',12,3],['vex',13,4]],
  },
  {
    name: 'Chapter 3 · Snowline Vigil', biome: 'snow', objective: 'survive', survive: 6,
    objectiveText: 'Survive 6 turns', gold: 130,
    intro: 'Hold the shrine pass until dawn. The snow is full of teeth tonight.',
    grid: [
      '..FF..HH....FF',
      '.F....HH..U...',
      '....R.....FF..',
      '.U..R..S......',
      '..RRRRRRRRR...',
      '....R.....HH..',
      '.FF.R..U..HH..',
      '....R....FF...',
      '..H....FF...U.',
    ],
    deploy: [[5,3],[5,4],[5,5],[6,4],[4,4],[6,6]],
    foes: [['husk',12,1],['shade',13,4],['spitter',12,7],['brute',11,4],
           ['husk',1,1],['shade',0,6],['acolyte',13,2],['husk',12,5]],
    reinforcements: [{ turn: 3, foes: [['shade',13,0],['husk',0,0],['spitter',13,8]] },
                     { turn: 5, foes: [['brute',13,4],['shade',0,4]] }],
  },
  {
    name: 'Chapter 4 · Gate of Cinders', biome: 'volcano', objective: 'seize',
    objectiveText: 'Seize the Ashen Gate', gold: 150,
    intro: 'The gate breathes embers. Plant a warden on it and end the turn there.',
    grid: [
      '....V..##..V..',
      '.FF....##.FF..',
      '...U...##...U.',
      '.V...V....V...',
      '..RRRRRRRRRG..',
      '.V...V....V...',
      '...U...##...U.',
      '.FF....##.FF..',
      '....V..##..V..',
    ],
    deploy: [[1,3],[1,4],[1,5],[2,4],[0,4],[2,6]],
    foes: [['brute',10,4],['husk',9,2],['husk',9,6],['spitter',11,1],['spitter',11,7],
           ['shade',8,4],['acolyte',12,2],['warden_golem',12,6],['husk',10,3]],
  },
  {
    name: 'Chapter 5 · The Lantern Road', biome: 'coast', objective: 'protect',
    objectiveText: 'Protect Lantern-keeper Pell', gold: 160,
    intro: 'Pell carries the last road-lantern. If the light dies, the road dies.',
    grid: [
      '..FF..~~...FF.',
      '.F....~~..U...',
      '....R.~~......',
      '.U..R.==..F...',
      '..RRRRRRRRRR..',
      '....R.~~...HH.',
      '.FF.R.~~......',
      '....R.==..FF..',
      '..H...~~....U.',
    ],
    deploy: [[1,3],[1,4],[1,5],[2,4],[0,4],[2,6]],
    npc: { name: 'Pell', x: 3, y: 4 },
    foes: [['shade',11,2],['shade',12,6],['husk',10,4],['spitter',12,1],
           ['brute',11,5],['husk',9,7],['acolyte',13,4],['shade',9,1],['husk',12,3]],
  },
  {
    name: 'Chapter 6 · Throne of Ash', biome: 'throne', objective: 'boss',
    objectiveText: 'Defeat the Ashen King', gold: 260,
    intro: 'Everything the border lost sits on that throne. Take it back, wardens.',
    grid: [
      'U..V..####..VU',
      '..FF...##...FF',
      '.U.....*.....U',
      '...V..***..V..',
      '..RRRR*G*RRR..',
      '...V..***..V..',
      '.U.....*.....U',
      '..FF...##...FF',
      'U..V..####..VU',
    ],
    deploy: [[1,3],[1,4],[1,5],[2,4],[0,4],[2,6]],
    foes: [['brute',9,3],['brute',9,5],['spitter',11,1],['spitter',11,7],
           ['acolyte',11,4],['shade',8,1],['shade',8,7],['warden_golem',10,2],
           ['ashen_king',12,4]],
  },
];
/* Biome palettes: [plainA, plainB, accent, water, skyTint] */
EF.BIOMES = {
  ember:   { a:'#5d7a3a', b:'#547034', tree:'#2e5226', water:'#2e6f8e', road:'#b99a68', rock:'#8a7a66', glow:'#ff8a3c' },
  night:   { a:'#3c4a5e', b:'#35435a', tree:'#22384a', water:'#1d4e6e', road:'#8d8574', rock:'#6d7484', glow:'#9fd8ff' },
  snow:    { a:'#cfdbe8', b:'#c2d2e2', tree:'#33566b', water:'#7fb6d9', road:'#a8b4c2', rock:'#8fa0b4', glow:'#ffd9a0' },
  volcano: { a:'#5a4038', b:'#51382f', tree:'#3a2a26', water:'#c94f1e', road:'#9a7a5c', rock:'#6e5546', glow:'#ff6a22' },
  coast:   { a:'#6d8a4a', b:'#628040', tree:'#2f5c33', water:'#2a7fa8', road:'#c2a878', rock:'#96876e', glow:'#ffe08a' },
  throne:  { a:'#4c4258', b:'#443b50', tree:'#2c2438', water:'#7a3a8e', road:'#8a7a96', rock:'#6a5e7a', glow:'#ff5a3c' },
};
