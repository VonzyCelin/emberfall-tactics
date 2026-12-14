/* Emberfall Tactics — modes.js
   Four ways to play: the eight-chapter Campaign, plus three battle modes that
   reuse the campaign maps, roster, relics and AI with their own rules:
     · Daily Seed — one seeded battle per calendar day, same for everyone,
       with two daily mutators and a stored best score.
     · Endless Skirmish — escalating reinforcement waves, a boss every fifth
       wave, mid-wave reinforcements, score chase, relic draft every 3 waves.
     · Skirmish — a quick random rout on a random map.
   Mode battles deploy like chapters, then fight to rout (daily/skirmish)
   or until the wardens fall (endless). Gold, XP, levels and relics earned
   in any mode persist into the campaign save. */
'use strict';

EF.MODES = [
  { id: 'campaign', icon: '🗺', name: 'Campaign',
    blurb: 'Eight hand-made chapters: rout, boss, survive, seize, protect, epilogue.' },
  { id: 'daily', icon: '📅', name: 'Daily Seed',
    blurb: "Today's seeded battle + 2 mutators. Same fight for everyone." },
  { id: 'endless', icon: '♾', name: 'Endless Skirmish',
    blurb: 'Wave after wave of wraiths. Boss every 5th. How long can you hold?' },
  { id: 'skirmish', icon: '⚔', name: 'Skirmish',
    blurb: 'A quick random rout on a random map. Warm up the wardens.' },
];
/* Daily mutators: two are picked deterministically from the date seed and
   applied to the spawned foes / rewards for that one battle. */
EF.MUTATORS = [
  { id: 'swift', icon: '💨', name: 'Swift Wraiths', blurb: 'Foes +1 SPD, +1 MOV.',
    apply: foes => foes.forEach(u => { u.spd += 1; u.mov += 1; }) },
  { id: 'iron', icon: '🛡', name: 'Ironhide Court', blurb: 'Foes +2 DEF, -10 HIT.',
    apply: foes => foes.forEach(u => { u.def += 2; u.hit -= 10; }) },
  { id: 'frenzy', icon: '🔥', name: 'Ember Frenzy', blurb: 'Foes +2 ATK, -4 HP.',
    apply: foes => foes.forEach(u => { u.atk += 2; u.maxhp = Math.max(6, u.maxhp - 4);
      u.hp = Math.min(u.hp, u.maxhp); }) },
  { id: 'rich', icon: '🪙', name: 'Rich Spoils', blurb: 'Foes carry double gold.',
    apply: foes => foes.forEach(u => { u.goldValue *= 2; }) },
  { id: 'learned', icon: '📚', name: 'War Lessons', blurb: 'Foes worth +50% XP.',
    apply: foes => foes.forEach(u => { u.xpValue = Math.round(u.xpValue * 1.5); }) },
  { id: 'frail', icon: '🌫', name: 'Frail Ash', blurb: 'Foes -20% HP, +10 CRIT.',
    apply: foes => foes.forEach(u => { u.maxhp = Math.round(u.maxhp * 0.8);
      u.hp = u.maxhp; u.crit += 10; }) },
];
EF.dailySeed = function (date) {
  const d = date || new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
};
EF.modeLabel = function () {
  const G = EF.G;
  if (G.mode === 'daily') return '📅 Daily Seed ' + G.dailySeedValue;
  if (G.mode === 'endless') return '♾ Endless · Wave ' + G.wave;
  if (G.mode === 'skirmish') return '⚔ Skirmish';
  return EF.CHAPTERS[G.chapter].name;
};
EF.modeObjectiveText = function () {
  const G = EF.G;
  if (G.mode === 'daily') return 'Rout · ' +
    G.mutators.map(m => m.icon + ' ' + m.name).join(' + ');
  if (G.mode === 'endless') return 'Survive the waves · score ' + G.modeScore;
  if (G.mode === 'skirmish') return 'Rout every wraith';
  return EF.CHAPTERS[G.chapter].objectiveText;
};

/* Foe composition by "budget": tougher types unlock as the budget grows,
   so daily fights, skirmishes and late Endless waves all escalate alike. */
const FOE_POOL = [
  ['husk', 10], ['shade', 8], ['spitter', 8], ['acolyte', 5],
  ['brute', 5], ['warden_golem', 2], ['ash_rider', 4], ['pyre_archer', 4],
];
EF.rollFoeType = function (power) {
  const pool = FOE_POOL.filter(([type]) =>
    type !== 'warden_golem' || power >= 4).filter(([type]) =>
    type !== 'brute' || power >= 2).filter(([type]) =>
    (type !== 'ash_rider' && type !== 'pyre_archer') || power >= 3);
  let total = pool.reduce((s, [, w]) => s + w, 0), roll = EF.rnd() * total;
  for (const [type, w] of pool) { roll -= w; if (roll <= 0) return type; }
  return 'husk';
};
/* Free spawn tiles on the foe side of the current map (right columns,
   passable, unoccupied), shuffled with the seeded RNG. */
EF.spawnTiles = function (count) {
  const tiles = [];
  for (let x = EF.COLS - 1; x >= 7; x--) for (let y = 0; y < EF.ROWS; y++)
    if (EF.terrainAt(x, y).cost < 99 && !EF.unitAt(x, y)) tiles.push({ x, y });
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(EF.rnd() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles.slice(0, count);
};
EF.spawnModeFoes = function (count, power) {
  const spawned = [];
  for (const t of EF.spawnTiles(count)) {
    const foe = EF.makeFoe(EF.rollFoeType(power), t.x, t.y, Math.min(5, power));
    EF.G.units.push(foe); spawned.push(foe);
  }
  EF.G.totalFoes += spawned.length;
  return spawned;
};

/* Start a mode battle: build the chapter shell (roster, map, deploy zone),
   swap its scripted foes for the mode's own, then go to deployment. */
EF.setupMode = function (mode) {
  const G = EF.G;
  G.mode = mode; G.wave = 1; G.modeScore = 0; G.mutators = [];
  G.waveReinforced = false; G.dailySeedValue = 0;
  let mapIdx, foeCount, power;
  if (mode === 'daily') {
    G.dailySeedValue = EF.dailySeed();
    EF.setSeed(G.dailySeedValue);                 // same fight all day
    mapIdx = G.dailySeedValue % EF.CHAPTERS.length;
    const picks = EF.MUTATORS.slice();
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(EF.rnd() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    G.mutators = picks.slice(0, 2);
    foeCount = 9; power = 3;
  } else if (mode === 'endless') {
    mapIdx = EF.ri(0, EF.CHAPTERS.length - 1);
    foeCount = 6; power = 1;
  } else {                                        // skirmish
    mapIdx = EF.ri(0, EF.CHAPTERS.length - 1);
    foeCount = 8; power = 2;
  }
  const keepMutators = G.mutators, keepSeed = G.dailySeedValue;
  EF.setupChapter(mapIdx, true);                  // deploy screen, roster placed
  G.mode = mode;                                  // setupChapter resets to campaign
  G.mutators = keepMutators; G.dailySeedValue = keepSeed;
  G.wave = 1; G.modeScore = 0;
  G.units = G.units.filter(u => u.side === 'hero');
  G.totalFoes = 0; G.kills = 0;
  const foes = EF.spawnModeFoes(foeCount, power);
  for (const m of G.mutators) m.apply(foes);
  EF.applyRelicsToHeroes();
  G.inspect = G.units[0];
  EF.log(EF.modeLabel() + ' — ' + EF.modeObjectiveText() + '.', '#ffd98a');
  if (mode === 'daily')
    EF.log('Mutators: ' + G.mutators.map(m => m.icon + ' ' + m.name +
      ' (' + m.blurb + ')').join(' · '), '#9fd8ff');
  if (mode === 'endless')
    EF.log('Hold the line: reinforcements arrive mid-wave, a boss every 5th wave.', '#ff9a8a');
  EF.audio.play('select');
};

/* Endless: clear a wave -> heal a little, bank score, spawn the next,
   bigger wave (boss on every 5th), draft a relic every 3rd cleared wave. */
EF.nextEndlessWave = function () {
  const G = EF.G;
  const cleared = G.wave;
  G.modeScore += cleared * 100 + G.kills * 10;
  G.save.bestEndlessWave = Math.max(G.save.bestEndlessWave || 0, cleared);
  G.save.bestEndlessScore = Math.max(G.save.bestEndlessScore || 0, G.modeScore);
  const bonus = 30 + cleared * 10;
  G.goldEarned += bonus; G.save.gold += bonus;
  for (const u of EF.heroes())
    u.hp = Math.min(u.maxhp, u.hp + Math.ceil(u.maxhp * 0.25));
  G.wave++; G.turn = 1; G.waveReinforced = false;
  const count = Math.min(11, 5 + G.wave);
  EF.spawnModeFoes(count, Math.min(6, 1 + Math.floor(G.wave / 2)));
  if (G.wave % 5 === 0) {                          // boss wave
    const tile = EF.spawnTiles(1)[0];
    if (tile) {
      const boss = EF.makeFoe(G.wave % 15 === 0 ? 'cinder_matriarch' : (G.wave % 10 === 0 ? 'ashen_king' : 'vex'),
        tile.x, tile.y, Math.min(5, G.wave / 2));
      G.units.push(boss); G.totalFoes++;
      EF.log('👑 ' + boss.name + ' leads wave ' + G.wave + '!', '#ff8a7a');
    }
  }
  EF.log('Wave ' + cleared + ' cleared! +' + bonus + 'g, wardens mend 25%. ' +
    'Wave ' + G.wave + ' approaches…', '#8ae8b0');
  EF.audio.play('victory');
  EF.storeSave();
  if (cleared % 3 === 0 && EF.earnRelicDraft('Endless wave ' + cleared)) {
    G.save.pendingDrafts--;                       // spent immediately below
    EF.openRelicDraft('endless');
    return 'draft';
  }
  EF.banner('WAVE ' + G.wave + '!');
  return 'wave';
};
/* Mid-wave reinforcement beat, called when a new round begins. */
EF.modeRoundStart = function () {
  const G = EF.G;
  if (G.mode !== 'endless' || G.waveReinforced || G.turn < 4) return;
  G.waveReinforced = true;
  const spawned = EF.spawnModeFoes(Math.min(4, 1 + Math.floor(G.wave / 2)),
    Math.min(6, 1 + Math.floor(G.wave / 2)));
  if (spawned.length) {
    EF.log('Reinforcements pour in from the dark! (' + spawned.length + ' more wraiths)', '#ff9a8a');
    EF.banner('REINFORCEMENTS!');
    EF.audio.play('error');
  }
};
/* Mode end-of-battle rules, consulted by campaign.checkEnd before the
   chapter objectives. Returns true when the battle is decided (or, for a
   cleared Endless wave, when the next wave has taken over). */
EF.modeCheckEnd = function () {
  const G = EF.G;
  if (G.mode === 'campaign' || G.screen !== 'battle' || G.result) return false;
  if (EF.heroes().length === 0) {
    G.result = { win: false, stars: 0, bonus: 0,
      why: G.mode === 'endless'
        ? 'The wardens held through wave ' + G.wave + ' · score ' + G.modeScore + '.'
        : 'Every warden has fallen.' };
    if (G.mode === 'endless') {
      G.save.bestEndlessWave = Math.max(G.save.bestEndlessWave || 0, G.wave - 1);
      G.save.bestEndlessScore = Math.max(G.save.bestEndlessScore || 0,
        G.modeScore + G.kills * 10);
    }
    G.phase = 'over'; G.aiTimer = 1.1;
    EF.audio.play('defeat');
    EF.finishBattleBookkeeping(false);
    return true;
  }
  if (EF.foes().length > 0) return false;
  if (G.mode === 'endless') { EF.nextEndlessWave(); return true; }
  /* Daily / Skirmish rout victory. */
  const bonus = G.mode === 'daily' ? 150 : 100;
  G.modeScore = Math.max(0, 1000 - G.turn * 40) + G.kills * 25 +
    EF.heroes().length * 50;
  G.goldEarned += bonus; G.save.gold += bonus;
  if (G.mode === 'daily') {
    G.save.dailyBest = G.save.dailyBest || {};
    const key = '' + G.dailySeedValue;
    G.save.dailyBest[key] = Math.max(G.save.dailyBest[key] || 0, G.modeScore);
  }
  G.result = { win: true, bonus, stars: EF.heroes().length >= 5 ? 3 :
      EF.heroes().length >= 3 ? 2 : 1,
    why: (G.mode === 'daily' ? 'Daily Seed ' + G.dailySeedValue + ' conquered'
      : 'Skirmish won') + ' · score ' + G.modeScore + '.' };
  G.phase = 'over'; G.aiTimer = 1.1;
  G.save.wins++;
  EF.audio.play('victory');
  EF.earnRelicDraft(G.mode === 'daily' ? 'Daily Seed victory' : 'Skirmish victory');
  EF.finishBattleBookkeeping(true);
  return true;
};
