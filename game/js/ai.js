/* Emberfall Tactics — ai.js
   Enemy decision-making: every foe scores every reachable tile against every
   target it could hit from there (damage, kills, low-HP focus, terrain safety,
   objective pressure), healers mend, bosses unleash AoE abilities. The chosen
   plan is returned as {path, action} for main.js to animate step by step. */
'use strict';
EF.aiPlan = function (unit) {
  const G = EF.G, reach = EF.reachable(unit);
  const targets = G.units.filter(u => u.hp > 0 && (u.side === 'hero' || u.side === 'npc'));
  const chapter = EF.CHAPTERS[G.chapter];

  /* Boss AoE: best diamond that catches 2+ wardens (or 1 nearly-dead one). */
  if (unit.boss && unit.bossAbility && unit.bossCd <= 0) {
    let best = null;
    for (let x = 0; x < EF.COLS; x++) for (let y = 0; y < EF.ROWS; y++) {
      if (!EF.inRange(unit, x, y, 1, unit.bossAbility.range)) continue;
      const caught = EF.diamond(x, y, unit.bossAbility.radius)
        .map(t => EF.unitAt(t.x, t.y)).filter(u => u && u.side === 'hero');
      if (!caught.length) continue;
      const score = caught.length * 30 + caught.reduce((s, u) =>
        s + (u.hp <= unit.bossAbility.power ? 40 : 10), 0);
      if (!best || score > best.score) best = { score, x, y, caught };
    }
    if (best && (best.caught.length >= 2 || best.score >= 70)) {
      unit.bossCd = unit.bossAbility.cd;
      return { path: [{ x: unit.x, y: unit.y }], action: { kind: 'bossAoE', x: best.x, y: best.y } };
    }
  }
  /* Healer acolytes mend the most wounded ally in reach, else keep distance. */
  if (unit.healer) {
    const wounded = EF.foes().filter(u => u !== unit && u.hp < u.maxhp * 0.75)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (wounded) {
      let bestTile = null;
      for (const node of reach.values()) {
        const d = EF.manhattan(node.x, node.y, wounded.x, wounded.y);
        if (d >= 1 && d <= 3 && (!bestTile || node.cost < bestTile.cost)) bestTile = node;
      }
      if (bestTile) return { path: EF.pathTo(reach, bestTile.x, bestTile.y),
        action: { kind: 'heal', target: wounded } };
    }
  }
  /* Score every (tile, target) attack; prefer kills, wounded and NPC targets,
     safe terrain, and not ending beside three wardens. */
  let best = null;
  for (const node of reach.values()) {
    const terr = EF.terrainAt(node.x, node.y);
    const probe = Object.assign({}, unit, { x: node.x, y: node.y });
    for (const target of targets) {
      if (!EF.inRange(probe, target.x, target.y, unit.rng[0], unit.rng[1])) continue;
      if (!EF.hasLoS(node.x, node.y, target.x, target.y)) continue;
      const f = EF.forecast(probe, target, null);
      let score = f.dmg * (f.hit / 100) * 4;
      if (f.lethal) score += 90;
      score += (1 - target.hp / target.maxhp) * 26;          // focus the wounded
      if (target.side === 'npc') score += 34;                // protect-objective pressure
      if (target.cls === 'tidecleric') score += 12;          // kill the healer first
      score += terr.def * 3 + terr.evade * 0.12;             // stand somewhere safe
      score -= node.cost * 0.6;
      const adjacentHeroes = EF.heroes().filter(h =>
        EF.manhattan(h.x, h.y, node.x, node.y) === 1).length;
      if (unit.rng[1] > 1) score -= adjacentHeroes * 9;      // ranged foes keep away
      if (f.counter) score -= f.counter.dmg * 1.6;
      score += EF.rnd() * 4;                                  // a little unpredictability
      if (!best || score > best.score)
        best = { score, node, target };
    }
  }
  if (best) return { path: EF.pathTo(reach, best.node.x, best.node.y),
                     action: { kind: 'attack', target: best.target } };

  /* No attack reachable: advance toward the nearest target (or the gate the
     wardens must seize), ending on the safest tile that closes distance. */
  const goal = chapter.objective === 'seize'
    ? (targets.slice().sort((a, b) =>
        EF.manhattan(unit.x, unit.y, a.x, a.y) - EF.manhattan(unit.x, unit.y, b.x, b.y))[0])
    : targets.slice().sort((a, b) =>
        EF.manhattan(unit.x, unit.y, a.x, a.y) - EF.manhattan(unit.x, unit.y, b.x, b.y))[0];
  if (!goal) return { path: [{ x: unit.x, y: unit.y }], action: { kind: 'wait' } };
  let bestNode = { x: unit.x, y: unit.y, cost: 0 }, bestScore = -1e9;
  for (const node of reach.values()) {
    const d = EF.manhattan(node.x, node.y, goal.x, goal.y);
    const terr = EF.terrainAt(node.x, node.y);
    let score = -d * 10 + terr.def * 2 + terr.evade * 0.1 - node.cost * 0.4;
    if (unit.rng[1] > 1 && d < 2) score -= 25;               // spitters back off
    if (EF.terrainChar(node.x, node.y) === 'V') score -= 30; // don't stand on vents
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { path: EF.pathTo(reach, bestNode.x, bestNode.y), action: { kind: 'wait' } };
};
/* Execute the non-movement part of an AI plan (called after path animation). */
EF.aiAct = function (unit, action) {
  if (!action || unit.hp <= 0) return;
  if (action.kind === 'attack' && action.target.hp > 0 &&
      EF.inRange(unit, action.target.x, action.target.y, unit.rng[0], unit.rng[1])) {
    EF.resolveAttack(unit, action.target);
  } else if (action.kind === 'heal' && action.target.hp > 0) {
    const healed = Math.min(12, action.target.maxhp - action.target.hp);
    action.target.hp += healed;
    const c = EF.tileCenter(action.target.x, action.target.y);
    EF.floatText(c.x, c.y - 36, '+' + healed + ' HP', '#c8b45e', true);
    EF.audio.play('heal');
    EF.log(unit.name + ' mends ' + action.target.name + ' for ' + healed + '.');
  } else if (action.kind === 'bossAoE') {
    const ab = unit.bossAbility;
    EF.G.shake = 0.45; EF.audio.play('nova');
    EF.log(unit.name + ' unleashes ' + ab.name + '!', '#ff8a7a');
    for (const t of EF.diamond(action.x, action.y, ab.radius)) {
      const c = EF.tileCenter(t.x, t.y);
      EF.burst(c.x, c.y, '#ff6a3c', 16, 130);
      const u = EF.unitAt(t.x, t.y);
      if (u && u.side === 'hero') {
        EF.applyDamage(u, Math.max(1, ab.power - Math.floor(EF.effDef(u) / 2)), unit, '🔥 ');
        if (u.hp > 0) EF.applyStatus(u, 'burn', unit);
      }
    }
    const c = EF.tileCenter(action.x, action.y);
    EF.floatText(c.x, c.y - 50, ab.name + '!', '#ffb45e', true);
  }
};
