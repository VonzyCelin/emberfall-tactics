/* Emberfall Tactics — campaign.js
   Roster persistence, chapter setup/deployment, initiative turn order,
   objective checks, victory/defeat bookkeeping and the between-map shop. */
'use strict';
EF.ensureRoster = function () {
  if (!EF.G.save.roster) {
    EF.G.save.roster = EF.ROSTER.map(r => ({ name: r.name, cls: r.cls, lvl: 1, xp: 0,
      weapon: 0, armor: 0, hpBonus: 0, alive: true }));
  }
  return EF.G.save.roster;
};
EF.setupChapter = function (idx, deployOnly) {
  const G = EF.G, ch = EF.CHAPTERS[idx];
  G.mode = 'campaign'; G.wave = 1; G.modeScore = 0; G.mutators = [];
  G.chapter = idx; G.turn = 1; G.kills = 0; G.goldEarned = 0;
  G.xpEarned = {}; G.levelUps = []; G.log = []; G.floats = []; G.particles = [];
  G.projectiles = []; G.pending = null; G.result = null; G.seized = false;
  G.npcAlive = true; G.surviveLeft = ch.survive || 0; G.tutorialStep = 0;
  const roster = EF.ensureRoster().filter(r => r.alive !== false);
  G.units = roster.slice(0, 6).map((entry, i) =>
    EF.makeHero(entry, ch.deploy[i][0], ch.deploy[i][1]));
  for (const [type, x, y] of ch.foes) G.units.push(EF.makeFoe(type, x, y, idx));
  if (ch.npc) G.units.push(EF.makeNpc(ch.npc));
  G.totalFoes = ch.foes.length +
    (ch.reinforcements || []).reduce((s, r) => s + r.foes.length, 0);
  EF.applyRelicsToHeroes();                   // Swiftwind Boots +1 MOV
  G.inspect = G.units[0]; G.current = null; G.queue = [];
  G.screen = deployOnly ? 'deploy' : 'battle';
  EF.log(ch.name + ' — ' + ch.objectiveText + '.', '#ffd98a');
  EF.log(ch.intro);
  if (!deployOnly) EF.startRound();
};
/* Initiative: every living combatant acts once per round, fastest first.
   Haste/slow shift the order; heroes win ties so players plan first. */
EF.buildQueue = function () {
  return EF.G.units.filter(u => u.hp > 0 && u.side !== 'npc')
    .sort((a, b) => EF.effSpd(b) - EF.effSpd(a) ||
      (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
};
EF.startRound = function () {
  const G = EF.G, ch = EF.CHAPTERS[G.chapter];
  EF.relicRoundStart();                       // Dawn Chalice heal
  EF.modeRoundStart();                        // Endless mid-wave reinforcements
  if (G.mode === 'campaign' && ch.reinforcements) for (const r of ch.reinforcements) {
    if (r.turn === G.turn && !r.spawned) {
      r.spawned = true;
      for (const [type, x, y] of r.foes)
        if (!EF.unitAt(x, y)) G.units.push(EF.makeFoe(type, x, y, G.chapter));
      EF.log('Reinforcements pour in from the dark!', '#ff9a8a');
      EF.banner('REINFORCEMENTS!');
    }
  }
  G.queue = EF.buildQueue();
  EF.nextActivation();
};
EF.banner = function (text, color) { EF.G.banner = { text, color: color || '#ffd98a', t: 0 }; };
EF.nextActivation = function () {
  const G = EF.G;
  if (EF.checkEnd()) return;
  G.current = null; G.pending = null; G.movedFrom = null;
  G.moveTiles = new Map(); G.attackTiles = new Set(); G.targetTiles = new Set();
  while (G.queue.length && G.queue[0].hp <= 0) G.queue.shift();
  if (!G.queue.length) {
    G.turn++;
    if (EF.CHAPTERS[G.chapter].objective === 'survive') G.surviveLeft--;
    EF.log('— Turn ' + G.turn + ' —', '#ffd98a');
    EF.banner('TURN ' + G.turn);
    EF.audio.play('turn');
    if (EF.checkEnd()) return;
    EF.startRound();
    return;
  }
  G.current = G.queue.shift();
  G.inspect = G.current;
  G.cursor = { x: G.current.x, y: G.current.y };
  if (!EF.activationStart(G.current)) {           // died to burn / stunned
    G.aiTimer = 0.55; G.phase = 'pause'; return;
  }
  if (G.current.side === 'hero') {
    G.phase = 'move';
    EF.refreshRanges();
    EF.log(G.current.name + "'s turn — move on blue, attack red, or use an ability.");
  } else {
    G.phase = 'enemy'; G.aiTimer = 0.5;
  }
};
EF.refreshRanges = function () {
  const G = EF.G, u = G.current;
  if (!u || u.side !== 'hero') { G.moveTiles = new Map(); G.attackTiles = new Set(); return; }
  G.moveTiles = G.movedFrom ? new Map([[EF.key(u.x, u.y), { x: u.x, y: u.y, cost: 0 }]])
                            : EF.reachable(u);
  G.attackTiles = EF.threatTiles(u, G.movedFrom ? null : G.moveTiles);
};
EF.endActivation = function () {
  const G = EF.G;
  if (G.current && G.current.side === 'hero' &&
      EF.terrainChar(G.current.x, G.current.y) === 'G') G.seized = true;
  G.phase = 'pause'; G.aiTimer = 0.32;
};
/* Shared end-of-battle bookkeeping for campaign and mode battles:
   sync levels/XP back to the roster, apply permadeath (or casual revival),
   never soft-lock an all-fallen roster, and persist the save. */
EF.finishBattleBookkeeping = function (win) {
  const G = EF.G;
  for (const u of G.units.filter(u => u.side === 'hero')) {
    if (!u.entryRef) continue;
    u.entryRef.lvl = u.lvl; u.entryRef.xp = u.xp;
    if (u.hp <= 0 && G.save.permadeath) u.entryRef.alive = false;
  }
  if (EF.ensureRoster().every(r => r.alive === false)) {
    G.save.roster = null; EF.ensureRoster();
    EF.log('A new band of wardens takes up the oath.');
  }
  EF.storeSave();
};
EF.checkEnd = function () {
  const G = EF.G;
  if (G.screen !== 'battle' || G.result) return !!G.result;
  if (EF.modeCheckEnd()) return true;         // Daily / Endless / Skirmish rules
  const ch = EF.CHAPTERS[G.chapter];
  const bossAlive = EF.foes().some(u => u.boss);
  let win = false, lose = false, why = '';
  if (EF.heroes().length === 0) { lose = true; why = 'Every warden has fallen.'; }
  else if (ch.objective === 'protect' && !G.npcAlive) { lose = true; why = "Pell's lantern went dark."; }
  else if (ch.objective === 'rout' && EF.foes().length === 0) { win = true; why = 'The crossing is yours.'; }
  else if (ch.objective === 'boss' && !bossAlive) { win = true; why = 'The boss has fallen!'; }
  else if (ch.objective === 'seize' && G.seized) { win = true; why = 'The Ashen Gate is seized!'; }
  else if (ch.objective === 'survive' && G.surviveLeft <= 0) { win = true; why = 'Dawn breaks. You held the pass.'; }
  else if (EF.foes().length === 0 && ch.objective !== 'survive') { win = true; why = 'No wraiths remain.'; }
  if (!win && !lose) return false;
  G.result = { win, why };
  G.phase = 'over'; G.aiTimer = 1.1;
  if (win) {
    const bonus = Math.round(ch.gold * EF.difficulty().gold);
    G.goldEarned += bonus; G.save.gold += bonus;
    G.save.unlocked = Math.max(G.save.unlocked, Math.min(EF.CHAPTERS.length, G.chapter + 2));
    const heroesAlive = EF.heroes().length;
    const stars = heroesAlive >= 5 && G.turn <= 8 ? 3 : heroesAlive >= 3 ? 2 : 1;
    G.result.stars = stars; G.result.bonus = bonus;
    G.save.stars[G.chapter] = Math.max(G.save.stars[G.chapter] || 0, stars);
    if (!G.save.bestTurns[G.chapter] || G.turn < G.save.bestTurns[G.chapter])
      G.save.bestTurns[G.chapter] = G.turn;
    G.save.wins++;
    EF.earnRelicDraft('campaign victory');    // choose 1 of 3 relics at camp
    EF.audio.play('victory');
  } else EF.audio.play('defeat');
  EF.finishBattleBookkeeping(win);
  return true;
};
/* Shop: buy for the inspected/selected roster entry. Returns a message. */
EF.buyItem = function (item, entry) {
  const s = EF.G.save;
  if (item.id === 'weapon' && entry.weapon >= 3) return entry.name + "'s weapon is fully forged.";
  if (item.id === 'armor' && entry.armor >= 3) return entry.name + "'s armor is fully forged.";
  if (s.gold < item.price) { EF.audio.play('error'); return 'Not enough gold (' + s.gold + 'g).'; }
  s.gold -= item.price;
  if (item.id === 'potion') s.potions++;
  else if (item.id === 'tonic') s.tonics++;
  else if (item.id === 'weapon') entry.weapon++;
  else if (item.id === 'armor') entry.armor++;
  EF.audio.play('coin'); EF.storeSave();
  return 'Bought ' + item.name + (item.id === 'weapon' || item.id === 'armor'
    ? ' for ' + entry.name : '') + '.';
};
EF.useItem = function (itemId) {
  const G = EF.G, u = G.current;
  if (!u || u.side !== 'hero' || G.phase === 'anim' || G.phase === 'enemy') return false;
  if (itemId === 'potion') {
    if (G.save.potions <= 0 || u.hp >= u.maxhp) { EF.audio.play('error'); return false; }
    G.save.potions--;
    const healed = Math.min(16, u.maxhp - u.hp); u.hp += healed;
    EF.floatText(...Object.values(EF.tileCenter(u.x, u.y)), '+' + healed + ' HP', '#8ae8b0', true);
    EF.log(u.name + ' drinks an Ember Potion (+' + healed + ' HP).');
  } else {
    if (G.save.tonics <= 0) { EF.audio.play('error'); return false; }
    G.save.tonics--;
    EF.applyStatus(u, 'cleanse', u); EF.applyStatus(u, 'shield', u);
    EF.log(u.name + ' uses a Warden Tonic: cleansed and shielded.');
  }
  EF.audio.play('heal'); EF.storeSave();
  return true;
};
