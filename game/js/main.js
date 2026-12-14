/* Emberfall Tactics — main.js
   Boot, input (mouse + keyboard), the frame loop, player actions (move /
   attack / ability / wait / undo), movement & AI animation queues, and the
   deterministic ?shot= states used for screenshots. ?seed= reseeds the RNG. */
'use strict';
(() => {
  const G = EF.G;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  EF.draw.init(ctx);
  G.mouse = { x: -99, y: -99 };
  G.shopTarget = 0;

  const params = new URLSearchParams(location.search);
  if (params.has('seed')) EF.setSeed(parseInt(params.get('seed'), 10) || 1);
  G.shot = params.get('shot');
  EF.loadSave();
  EF.ensureRoster();

  /* ---------------- player actions ---------------- */
  function animatePath(unit, path, done) {
    if (!path || path.length <= 1) { done && done(); return; }
    G.phase = 'anim';
    G.animQueue = path.slice(1).map(p => ({ unit, x: p.x, y: p.y }));
    G.animDone = done; G.animT = 0;
    unit.movedTiles += path.length - 1;
  }
  EF.confirmPending = function () {
    if (!G.pending) return;
    const p = G.pending; G.pending = null; G.targetTiles = new Set();
    if (p.ability) {
      p.unit.cd[p.abilityIndex] = p.ability.cd;
      EF.resolveAbility(p.unit, p.ability, p.tx, p.ty);
    } else EF.resolveAttack(p.unit, p.target);
    EF.endActivation();
  };
  EF.cancelPending = function () {
    G.pending = null; G.targetTiles = new Set();
    G.phase = G.movedFrom ? 'action' : 'move';
    EF.refreshRanges(); EF.audio.play('click');
  };
  EF.chooseAbility = function (i) {
    const u = G.current; if (!u || u.cd[i] > 0) return;
    const ab = u.abilities[i];
    if (ab.range === 0) {                       // self / aura: immediate forecast-free
      G.pending = { unit: u, ability: ab, abilityIndex: i, tx: u.x, ty: u.y, target: u,
        forecast: null };
      EF.confirmPending(); return;
    }
    G.phase = 'target'; G.pendingAbility = { ability: ab, index: i };
    G.targetTiles = EF.rangeBand(u, u.x, u.y, ab.kind === 'heal' || ab.kind === 'buff' ? 0 : 1, ab.range);
    EF.log(u.name + ' readies ' + ab.name + ' — pick a target tile.');
    EF.audio.play('select');
  };
  EF.waitTurn = function () {
    if (!G.current || G.current.side !== 'hero') return;
    if (G.phase === 'target' || G.pending) { EF.cancelPending(); return; }
    EF.log(G.current.name + ' waits, watching the ash.');
    EF.endActivation();
  };
  EF.undoMove = function () {
    if (!G.movedFrom || !G.current) return;
    G.current.x = G.movedFrom.x; G.current.y = G.movedFrom.y;
    G.current.movedTiles = 0; G.movedFrom = null; G.phase = 'move';
    EF.refreshRanges(); EF.audio.play('click');
    EF.log(G.current.name + ' steps back. Move undone.');
  };
  EF.retreat = function () { G.mode = 'campaign'; G.screen = 'campaign';
    EF.audio.play('click'); };

  function clickTile(x, y) {
    if (!EF.inGrid(x, y)) return;
    G.cursor = { x, y };
    const occ = EF.unitAt(x, y);
    if (G.screen === 'deploy') {
      if (occ && occ.side === 'hero') { G.deployPick = occ; G.inspect = occ; EF.audio.play('select'); return; }
      const zone = EF.CHAPTERS[G.chapter].deploy;
      if (G.deployPick && zone.some(([zx, zy]) => zx === x && zy === y) && !occ) {
        G.deployPick.x = x; G.deployPick.y = y; EF.audio.play('move');
        EF.log(G.deployPick.name + ' deploys at (' + x + ',' + y + ').');
        G.deployPick = null;
      }
      return;
    }
    if (G.screen !== 'battle') return;
    if (G.pending) {
      if (G.pending.target && occ === G.pending.target) { EF.confirmPending(); return; }
      EF.cancelPending(); return;
    }
    const u = G.current;
    if (G.phase === 'target' && G.pendingAbility) {
      const { ability: ab, index } = G.pendingAbility;
      if (!G.targetTiles.has(EF.key(x, y))) { EF.audio.play('error'); return; }
      const affected = EF.diamond(x, y, ab.radius).map(t => EF.unitAt(t.x, t.y)).filter(Boolean);
      const useful = affected.some(t =>
        (ab.kind === 'heal' || ab.kind === 'buff') ? t.side === 'hero' : t.side !== 'hero');
      if (!useful) { EF.audio.play('error'); EF.log('No valid target in that blast.'); return; }
      const target = occ || affected[0];
      G.pending = { unit: u, ability: ab, abilityIndex: index, tx: x, ty: y, target,
        forecast: (ab.kind === 'damage' || ab.kind === 'debuff') && target.side !== 'hero'
          ? EF.forecast(u, target, ab) : null };
      G.pendingAbility = null;
      if (!G.pending.forecast) EF.confirmPending();   // heal/buff: no forecast needed
      else EF.audio.play('select');
      return;
    }
    if (!u || u.side !== 'hero' || !['move', 'action'].includes(G.phase)) {
      if (occ) { G.inspect = occ; EF.audio.play('click'); }
      return;
    }
    /* attack a foe in weapon range from the current tile */
    if (occ && occ.side === 'foe' && EF.inRange(u, x, y, u.rng[0], u.rng[1]) &&
        EF.hasLoS(u.x, u.y, x, y)) {
      G.inspect = occ;
      G.pending = { unit: u, target: occ, ability: null, tx: x, ty: y,
        forecast: EF.forecast(u, occ, null) };
      EF.audio.play('select');
      return;
    }
    if (occ && occ.side === 'foe') {
      G.inspect = occ;
      EF.log(occ.name + ' is out of ' + u.name + "'s range — move closer (red zone shows reach).");
      EF.audio.play('error'); return;
    }
    if (occ && occ !== u) { G.inspect = occ; EF.audio.play('click'); return; }
    /* move */
    if (G.phase === 'move' && G.moveTiles.has(EF.key(x, y)) && !(x === u.x && y === u.y)) {
      const path = EF.pathTo(G.moveTiles, x, y);
      G.movedFrom = { x: u.x, y: u.y };
      EF.audio.play('move');
      animatePath(u, path, () => {
        G.phase = 'action'; EF.refreshRanges();
        EF.log(u.name + ' moves to (' + x + ',' + y + ') — ' +
          EF.terrainAt(x, y).name + '. Attack, ability, or Wait.');
      });
    }
  }

  /* ---------------- input ---------------- */
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * EF.W / r.width,
             y: (e.clientY - r.top) * EF.H / r.height };
  }
  canvas.addEventListener('mousemove', e => {
    G.mouse = toCanvas(e);
    const tx = Math.floor((G.mouse.x - EF.BX) / EF.TILE);
    const ty = Math.floor((G.mouse.y - EF.BY) / EF.TILE);
    G.hover = EF.inGrid(tx, ty) ? { x: tx, y: ty } : null;
  });
  canvas.addEventListener('click', e => {
    EF.audio.ensure(); canvas.focus();
    const p = toCanvas(e); G.mouse = p;
    for (let i = G.buttons.length - 1; i >= 0; i--) {
      const b = G.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        EF.audio.play('click'); b.action(); return;
      }
    }
    if (G.help) return;
    const tx = Math.floor((p.x - EF.BX) / EF.TILE);
    const ty = Math.floor((p.y - EF.BY) / EF.TILE);
    clickTile(tx, ty);
  });
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (G.pending || G.phase === 'target') EF.cancelPending();
  });
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    EF.audio.ensure();
    if (k === 'm') { G.muted = !G.muted; G.save.muted = G.muted;
      EF.audio.setMuted(G.muted); EF.storeSave(); return; }
    if (k === 'h') { G.help = !G.help; return; }
    if (G.help) { if (k === 'escape') G.help = false; return; }
    if (k === 'escape') {
      if (G.pending || G.phase === 'target') EF.cancelPending();
      else if (G.screen === 'battle' || G.screen === 'deploy') G.screen = 'campaign';
      return;
    }
    if (G.screen === 'title' && (k === 'enter' || k === ' ')) { G.screen = 'campaign'; return; }
    if (G.screen !== 'battle' && G.screen !== 'deploy') return;
    const moves = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1],
                    arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
    if (moves[k]) {
      e.preventDefault();
      G.cursor.x = EF.clamp(G.cursor.x + moves[k][0], 0, EF.COLS - 1);
      G.cursor.y = EF.clamp(G.cursor.y + moves[k][1], 0, EF.ROWS - 1);
      G.hover = { ...G.cursor };
      const occ = EF.unitAt(G.cursor.x, G.cursor.y);
      if (occ) G.inspect = occ;
    } else if (k === 'enter') clickTile(G.cursor.x, G.cursor.y);
    else if (k === ' ') { e.preventDefault(); EF.waitTurn(); }
    else if (k === 'tab') {
      e.preventDefault();
      const alive = G.units.filter(u => u.hp > 0);
      const idx = alive.indexOf(G.inspect);
      G.inspect = alive[(idx + 1) % alive.length];
      G.cursor = { x: G.inspect.x, y: G.inspect.y };
    } else if (k === '1' || k === '2') EF.chooseAbility(Number(k) - 1);
    else if (k === 'u') EF.undoMove();
    else if (k === 'p') EF.useItem('potion');
  });

  /* ---------------- frame loop ---------------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 1.5) G.banner = null; }
    for (const u of G.units) { if (u.flash > 0) u.flash -= dt; if (u.lunge > 0) u.lunge -= dt; }
    G.floats = G.floats.filter(f => (f.t += dt) < 1.25);
    G.particles = G.particles.filter(p => {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      return p.t < p.life;
    });
    G.projectiles = G.projectiles.filter(p => {
      p.t += dt * 3.2; p.x += (p.tx - p.x) * dt * 14; p.y += (p.ty - p.y) * dt * 14;
      return p.t < 1;
    });
    /* movement animation: one tile per 0.13s with a hop */
    if (G.phase === 'anim' && G.animQueue.length) {
      G.animT += dt;
      const step = G.animQueue[0], u = step.unit;
      const from = EF.tileCenter(u.x, u.y), to = EF.tileCenter(step.x, step.y);
      const k = Math.min(1, G.animT / 0.13);
      u.px = (to.x - from.x) * k; u.py = (to.y - from.y) * k - Math.sin(k * Math.PI) * 7;
      if (k >= 1) {
        u.x = step.x; u.y = step.y; u.px = 0; u.py = 0;
        G.animQueue.shift(); G.animT = 0;
        if (!G.animQueue.length) { const done = G.animDone; G.animDone = null; done && done(); }
      }
    }
    /* enemy activation + pauses between activations */
    if (G.screen === 'battle' && (G.phase === 'enemy' || G.phase === 'pause')) {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0) {
        if (G.phase === 'pause') {
          if (G.result) { G.screen = G.result.win ? 'victory' : 'defeat'; }
          else EF.nextActivation();
        } else {
          const u = G.current, plan = EF.aiPlan(u);
          animatePath(u, plan.path, () => {
            EF.aiAct(u, plan.action);
            EF.endActivation();
          });
          if (!plan.path || plan.path.length <= 1) { /* animatePath already called back */ }
        }
      }
    }
    if (G.screen === 'battle' && G.result && G.phase === 'over') {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0) G.screen = G.result.win ? 'victory' : 'defeat';
    }
    render();
    requestAnimationFrame(frame);
  }
  function render() {
    G.buttons = [];
    if (G.screen === 'title') EF.ui.title();
    else if (G.screen === 'campaign') EF.ui.campaign();
    else if (G.screen === 'relic') EF.ui.relicDraft();
    else if (G.screen === 'victory' || G.screen === 'defeat') EF.ui.endScreen();
    else {
      EF.ui.backdrop(); EF.ui.topBar(); EF.draw.ribbon(); EF.draw.board();
      EF.ui.rightPanel();
      if (G.screen === 'deploy') EF.ui.deployBar(); else EF.ui.logPanel();
      EF.draw.banner();
    }
    if (G.help) EF.ui.help();
  }

  /* ---------------- deterministic screenshot staging ---------------- */
  function stageShot(name) {
    EF.setSeed(424242);
    G.save.gold = 260; G.save.potions = 4; G.save.tonics = 2; G.save.unlocked = 8;
    G.save.stars = { 0: 3, 1: 2, 2: 3, 3: 2 };
    G.save.bestTurns = { 0: 6, 1: 8 };
    G.save.relics = ['linked-banner', 'hawkeye', 'swift-boots'];
    G.save.pendingDrafts = 1;
    G.save.bestEndlessWave = 7; G.save.bestEndlessScore = 2140;
    const roster = EF.ensureRoster();
    roster.forEach((r, i) => { r.lvl = 3 + (i % 3); r.xp = 40 + i * 9;
      r.weapon = i % 3; r.armor = (i + 1) % 3; });
    if (name === 'campaign') { G.chapter = 3; G.shopTarget = 1;
      G.shopMsg = 'Bought Forge Weapon +1 for Sera.'; G.screen = 'campaign'; return; }
    if (name === 'relic') {
      /* the 1-of-3 draft between chapters, three relics already owned */
      G.save.relics = ['hawkeye', 'swift-boots', 'gold-idol'];
      G.chapter = 3; G.mode = 'campaign';
      EF.openRelicDraft('campaign');
      G.draftChoices = ['executioner-seal', 'storm-banner', 'ironwood-heart']
        .map(EF.relicById);
      return;
    }
    if (name === 'endless') {
      /* Endless wave 5: boss-led reinforcement wave, relics live */
      EF.setupMode('endless');
      G.chapter = 5;                       // Throne of Ash map/biome
      G.wave = 5; G.turn = 6; G.kills = 14; G.modeScore = 1850;
      G.waveReinforced = true;
      const bossTile = { x: 9, y: 4 };
      if (!EF.unitAt(bossTile.x, bossTile.y)) {
        G.units.push(EF.makeFoe('vex', bossTile.x, bossTile.y, 4));
        G.totalFoes++;
      }
      EF.spawnModeFoes(2, 4);              // the mid-wave reinforcements
      G.totalFoes = G.kills + EF.foes().length;
      const heroes = EF.heroes(), foes = EF.foes();
      const hSpots = [[6,3],[4,2],[6,4],[4,6],[6,5],[2,4]];
      heroes.forEach((u, i) => { u.x = hSpots[i][0]; u.y = hSpots[i][1]; });
      const fSpots = [[8,3],[10,2],[8,6],[11,5],[10,7],[12,3],[11,1],[12,6]];
      let fi = 0;
      foes.forEach(u => {
        if (u.boss) { u.x = 9; u.y = 4; u.hp = 31; return; }
        if (fi < fSpots.length) { u.x = fSpots[fi][0]; u.y = fSpots[fi][1]; fi++; }
      });
      heroes[0].hp = 24; heroes[2].hp = 19; heroes[4].hp = 21;
      heroes[0].status.shield = 8; heroes[4].status.haste = 2;
      G.log = [];
      EF.log('Wave 4 cleared! +70g, wardens mend 25%. Wave 5 approaches…', '#8ae8b0');
      EF.log('👑 Sister Vex leads wave 5!', '#ff8a7a');
      EF.log('Reinforcements pour in from the dark! (2 more wraiths)', '#ff9a8a');
      EF.log('Wren snipes Sister Vex — 🎯 Hawkeye Lens bends the forecast.', '#ffd98a');
      G.current = heroes[2]; G.inspect = heroes[2]; G.phase = 'move';
      G.queue = EF.buildQueue().filter(u => u !== heroes[2]);
      G.cursor = { x: 9, y: 4 }; G.hover = { x: 9, y: 4 };
      G.movedFrom = null;
      EF.refreshRanges();
      const vex = foes.find(u => u.boss);
      G.pending = { unit: heroes[2], target: vex, ability: null, tx: 9, ty: 4,
        forecast: EF.forecast(heroes[2], vex, null) };
      G.screen = 'battle';
      return;
    }
    if (name === 'victory') {
      EF.setupChapter(5, false);
      G.turn = 7; G.kills = 9;
      G.units.filter(u => u.side === 'foe').forEach(u => { u.hp = 0; u.dead = true; });
      const spots = [[2,3],[3,5],[2,6],[11,3],[12,5],[11,6]];
      EF.heroes().forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1];
        u.hp = Math.max(9, u.maxhp - i * 4); });
      G.xpEarned = { Kael: 86, Sera: 112, Wren: 64, Mira: 58 };
      G.levelUps = ['Sera reached level 6!'];
      G.goldEarned = 412; G.queue = EF.buildQueue(); G.current = EF.heroes()[1];
      G.inspect = G.current;
      G.phase = 'over';
      G.result = { win: true, why: 'The Ashen King has fallen!', stars: 3, bonus: 260 };
      G.screen = 'victory'; return;
    }
    /* cover + attack: mid-battle chapter 1, turn 4, bridge fight */
    EF.setupChapter(0, false);
    G.turn = 4; G.kills = 3;
    const heroes = EF.heroes(), foes = EF.foes();
    const hSpots = [[5,4],[4,2],[3,5],[4,6],[6,3],[3,3]];
    heroes.forEach((u, i) => { u.x = hSpots[i][0]; u.y = hSpots[i][1]; });
    const fSpots = [[8,4],[9,3],[10,5],[11,2],[9,6],[12,4],[11,7]];
    foes.forEach((u, i) => {
      if (i < fSpots.length) { u.x = fSpots[i][0]; u.y = fSpots[i][1]; }
      else { u.hp = 0; u.dead = true; }
    });
    heroes[0].hp = 26; heroes[1].hp = 19; heroes[4].hp = 22;
    foes[0].hp = 15; foes[1].hp = 12; foes[3].hp = 18;
    foes[0].status.burn = 2; heroes[0].status.shield = 8;
    foes[2].status.poison = 2; heroes[4].status.haste = 2; foes[4].status.slow = 1;
    G.log = [];
    EF.log('Sera casts Cinder Nova: Ash Husk -11, Gloom Shade -9. 🔥');
    EF.log('Wren snipes Cinder Spitter for 12 (pincer flank).');
    EF.log('Kael hits Ash Husk for 9 — counter 4.');
    G.queue = EF.buildQueue().filter(u => u !== heroes[0]);
    G.current = heroes[0]; G.inspect = heroes[0]; G.phase = 'move';
    G.cursor = { x: 8, y: 4 }; G.hover = { x: 8, y: 4 };
    G.movedFrom = null;
    EF.refreshRanges();
    if (name === 'cover') {
      /* Wren the Longbow (range 2-3) is acting: her blue move zone and the
         big red weapon band read instantly, forecast vs the bridge husk is
         rules-true from her tile, wardens flank the crossing. */
      const spots = [[6,3],[4,2],[5,4],[4,6],[6,5],[3,3]];
      heroes.forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; });
      heroes[2].hp = 21; heroes[2].status.haste = 2;
      G.current = heroes[2]; G.inspect = heroes[2];
      G.queue = EF.buildQueue().filter(u => u !== heroes[2]);
      EF.refreshRanges();
      G.pending = { unit: heroes[2], target: foes[0], ability: null, tx: 8, ty: 4,
        forecast: EF.forecast(heroes[2], foes[0], null) };
    } else if (name === 'attack') {
      G.current = heroes[1]; G.inspect = heroes[1];
      heroes[1].x = 6; heroes[1].y = 2;
      G.queue = EF.buildQueue().filter(u => u !== heroes[1]);
      G.phase = 'target';
      G.pendingAbility = { ability: heroes[1].abilities[0], index: 0 };
      G.targetTiles = new Set(EF.diamond(9, 3, 1).map(t => EF.key(t.x, t.y)));
      G.moveTiles = new Map(); G.attackTiles = new Set();
      G.pending = { unit: heroes[1], target: foes[1], ability: heroes[1].abilities[0],
        abilityIndex: 0, tx: 9, ty: 3,
        forecast: EF.forecast(heroes[1], foes[1], heroes[1].abilities[0]) };
      G.cursor = { x: 9, y: 3 }; G.hover = { x: 9, y: 3 };
      EF.log('Sera readies Cinder Nova — diamond blast, sets 🔥 burn.');
    }
    G.screen = 'battle';
  }
  if (G.shot) {
    /* screenshot staging fills the window edge-to-edge (1280x720 render) */
    document.getElementById('stage').style.padding = '0';
    canvas.style.width = '1280px'; canvas.style.border = 'none';
    canvas.style.borderRadius = '0'; canvas.style.boxShadow = 'none';
    stageShot(G.shot);
  }
  /* expose for headless play-tests */
  window.__emberfall = { EF, G, clickTile, stageShot };
  requestAnimationFrame(frame);
})();
