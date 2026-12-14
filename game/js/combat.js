/* Emberfall Tactics — combat.js
   Damage forecasting (the panel players trust), attack resolution with
   hit/crit/counter/flanking/terrain, abilities, status effects, XP/levels. */
'use strict';
EF.chargeBonus = u => (u.cls === 'thornlancer' && u.movedTiles >= 4) ? 3 : 0;
EF.oathguard = function (defender) {
  if (defender.side !== 'hero') return 0;
  return EF.G.units.some(u => u.hp > 0 && u.cls === 'bladewarden' && u !== defender &&
    EF.manhattan(u.x, u.y, defender.x, defender.y) === 1) ? 2 : 0;
};
/* The forecast: exact numbers shown before confirming an attack. */
EF.forecast = function (attacker, defender, ability) {
  const terr = EF.terrainAt(defender.x, defender.y);
  const flank = EF.flankBonus(attacker, defender);
  const pierce = ability && ability.name === 'Piercing Shot';
  let atk = ability ? ability.power + Math.floor(attacker.atk / 3)
                    : attacker.atk + EF.chargeBonus(attacker);
  atk += EF.relicAtkBonus(attacker, defender); // Emberheart / Linked Banner / Executioner
  if (attacker.rng[1] > 1 && EF.terrainChar(attacker.x, attacker.y) === 'H') atk += 1;
  const def = EF.effDef(defender) + (pierce ? 0 : terr.def) + EF.oathguard(defender)
    + EF.relicDefBonus(defender);             // Aegis Banner
  const dmg = Math.max(1, atk - def + flank.dmg);
  const hit = EF.clamp(attacker.hit - terr.evade + flank.hit +
    EF.relicHitBonus(attacker), 30, 100);     // Hawkeye Lens
  const crit = attacker.crit + (flank.pincer ? 10 : 0) + EF.relicCritBonus(attacker);
  let counter = null;
  if (!ability && defender.hp > dmg && defender.atk > 0 &&
      EF.inRange(defender, attacker.x, attacker.y, defender.rng[0], defender.rng[1]) &&
      EF.hasLoS(defender.x, defender.y, attacker.x, attacker.y)) {
    const aTerr = EF.terrainAt(attacker.x, attacker.y);
    counter = { dmg: Math.max(1, defender.atk + EF.relicAtkBonus(defender, attacker) -
                  EF.effDef(attacker) - aTerr.def - EF.relicDefBonus(attacker)),
                hit: EF.clamp(defender.hit - aTerr.evade +
                  EF.relicHitBonus(defender), 30, 100) };
  }
  return { dmg, hit, crit, counter, flank, terrName: terr.name,
           lethal: dmg >= defender.hp + (defender.status.shield || 0) };
};
EF.applyDamage = function (target, amount, source, label) {
  let left = amount;
  if (target.status.shield > 0) {
    const absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed; left -= absorbed;
    if (target.status.shield <= 0) delete target.status.shield;
  }
  target.hp = Math.max(0, target.hp - left);
  target.flash = 0.35;
  const c = EF.tileCenter(target.x, target.y);
  EF.floatText(c.x, c.y - 34, (label || '') + '-' + amount, '#ffd2a0', amount >= 12);
  EF.burst(c.x, c.y, target.side === 'hero' ? '#7ec8ff' : '#ff9a5e', 12, 110);
  if (target.hp <= 0 && !target.dead) EF.onDeath(target, source);
  return left;
};
EF.onDeath = function (unit, killer) {
  unit.dead = true;
  const c = EF.tileCenter(unit.x, unit.y);
  EF.burst(c.x, c.y, unit.color, 30, 150);
  EF.floatText(c.x, c.y - 46, unit.name + ' falls!', '#ff8a7a', true);
  EF.log(unit.name + ' has fallen.', unit.side === 'hero' ? '#ff9a8a' : '#ffd98a');
  EF.audio.play(unit.side === 'hero' ? 'heroDown' : 'foeDown');
  if (unit.side === 'foe') {
    EF.G.kills++;
    const gold = Math.round(unit.goldValue * EF.difficulty().gold *
      EF.relicGoldMultiplier());              // Gilded Idol
    EF.G.goldEarned += gold; EF.G.save.gold += gold;
    if (killer && killer.side === 'hero') {
      EF.gainXp(killer, unit.xpValue);
      EF.relicOnKill(killer);                 // Vampire Fang lifesteal
    }
  }
  if (unit.side === 'npc') EF.G.npcAlive = false;
  EF.G.queue = EF.G.queue.filter(u => u !== unit);
};
EF.gainXp = function (hero, amount) {
  hero.xp += amount;
  EF.G.xpEarned[hero.name] = (EF.G.xpEarned[hero.name] || 0) + amount;
  while (hero.xp >= 100) {
    hero.xp -= 100; hero.lvl++;
    hero.maxhp += 3; hero.hp = Math.min(hero.maxhp, hero.hp + 6);
    if (hero.lvl % 2 === 0) hero.atk += 1; else hero.def += 1;
    EF.G.levelUps.push(hero.name + ' reached level ' + hero.lvl + '!');
    const c = EF.tileCenter(hero.x, hero.y);
    EF.floatText(c.x, c.y - 52, 'LEVEL ' + hero.lvl + '!', '#ffe98a', true);
    EF.burst(c.x, c.y, '#ffe98a', 26, 130);
    EF.audio.play('levelup');
    EF.log(hero.name + ' reached level ' + hero.lvl + '!', '#ffe98a');
  }
  if (hero.entryRef) { hero.entryRef.lvl = hero.lvl; hero.entryRef.xp = hero.xp; }
};
EF.applyStatus = function (target, status, source) {
  if (!status) return;
  if (status === 'cleanse') {
    for (const k of ['burn','poison','stun','slow','sunder']) delete target.status[k];
    return;
  }
  if (status === 'shield') {
    const amount = (source && source.cls === 'runesmith') ? 10 : 8;
    target.status.shield = Math.max(target.status.shield || 0,
      amount + (target.cls === 'runesmith' ? 4 : 0));
    return;
  }
  target.status[status] = status === 'stun' ? 1 : 2;
  const c = EF.tileCenter(target.x, target.y);
  EF.floatText(c.x, c.y - 48, EF.STATUS[status].icon + ' ' + EF.STATUS[status].name, '#c8e8ff');
};
/* Resolve a basic attack. Returns after animations are queued by caller. */
EF.resolveAttack = function (attacker, defender) {
  const f = EF.forecast(attacker, defender, null);
  attacker.lunge = 0.3; attacker.lungeTx = defender.x; attacker.lungeTy = defender.y;
  const ranged = EF.manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  if (ranged) EF.spawnProjectile(attacker, defender, attacker.color);
  EF.audio.play(ranged ? 'shoot' : 'slash');
  if (!EF.chance(f.hit)) {
    const c = EF.tileCenter(defender.x, defender.y);
    EF.floatText(c.x, c.y - 36, 'MISS', '#b8c4d4', true);
    EF.log(attacker.name + ' attacks ' + defender.name + ' — miss (' + f.hit + '%).');
    EF.gainXpSafe(attacker, 6);
  } else {
    const crit = EF.chance(f.crit);
    const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
    if (crit) { EF.G.shake = 0.35; EF.audio.play('crit'); }
    EF.log(attacker.name + ' hits ' + defender.name + ' for ' + dmg +
      (crit ? ' CRITICAL!' : '') + (f.flank.pincer ? ' (pincer flank)' : '') + '.',
      crit ? '#ffe98a' : undefined);
    EF.applyDamage(defender, dmg, attacker, crit ? 'CRIT ' : '');
    if (defender.hp > 0 && attacker.side === 'hero' && EF.hasRelic('frost-sigil'))
      EF.applyStatus(defender, 'slow', attacker);   // Frost Sigil on-hit Slow
    EF.gainXpSafe(attacker, defender.hp <= 0 ? 0 : 14);
  }
  if (f.counter && defender.hp > 0 && attacker.hp > 0) {
    defender.lunge = 0.3; defender.lungeTx = attacker.x; defender.lungeTy = attacker.y;
    if (EF.chance(f.counter.hit)) {
      EF.log(defender.name + ' counters for ' + f.counter.dmg + '.');
      EF.applyDamage(attacker, f.counter.dmg, defender, '↩ ');
    } else {
      const c = EF.tileCenter(attacker.x, attacker.y);
      EF.floatText(c.x, c.y - 36, 'counter MISS', '#b8c4d4');
    }
  }
};
EF.gainXpSafe = function (unit, amount) { if (unit.side === 'hero' && amount) EF.gainXp(unit, amount); };
EF.spawnProjectile = function (from, to, color) {
  const a = EF.tileCenter(from.x, from.y), b = EF.tileCenter(to.x, to.y);
  EF.G.projectiles.push({ x: a.x, y: a.y - 14, tx: b.x, ty: b.y - 14, t: 0, color });
};
/* Resolve an ability on a target tile (AoE diamond around it). */
EF.resolveAbility = function (caster, ability, tx, ty) {
  const tiles = EF.diamond(tx, ty, ability.radius);
  EF.audio.play(ability.kind === 'heal' ? 'heal' : ability.kind === 'buff' ? 'buff' : 'nova');
  EF.G.shake = Math.max(EF.G.shake, ability.radius > 0 ? 0.22 : 0.1);
  for (const t of tiles) {
    const c = EF.tileCenter(t.x, t.y);
    EF.burst(c.x, c.y, ability.kind === 'heal' ? '#8ae8b0' : '#ff9a5e', 10, 90);
  }
  const affected = [];
  for (const t of tiles) {
    const u = EF.unitAt(t.x, t.y); if (!u) continue;
    if (ability.kind === 'heal' && u.side === 'hero') {
      const healed = Math.min(ability.power, u.maxhp - u.hp);
      u.hp += healed; EF.applyStatus(u, ability.status, caster);
      const c = EF.tileCenter(u.x, u.y);
      EF.floatText(c.x, c.y - 36, '+' + healed + ' HP', '#8ae8b0', true);
      affected.push(u.name + ' +' + healed);
    } else if (ability.kind === 'buff' && u.side === 'hero') {
      EF.applyStatus(u, ability.status, caster);
      if (ability.name === 'Fleet Hooves') u.hp = Math.min(u.maxhp, u.hp + 4);
      affected.push(u.name);
    } else if ((ability.kind === 'damage' || ability.kind === 'debuff') && u.side !== 'hero') {
      const f = EF.forecast(caster, u, ability);
      if (EF.chance(Math.min(100, f.hit + 12))) {
        EF.applyDamage(u, f.dmg, caster, ability.icon + ' ');
        if (u.hp > 0) EF.applyStatus(u, ability.status, caster);
        if (ability.name === 'Thorn Charge' && u.hp > 0) EF.knockback(caster, u);
        affected.push(u.name + ' -' + f.dmg);
      } else affected.push(u.name + ' dodged');
    }
  }
  EF.log(caster.name + ' uses ' + ability.name + (affected.length ? ': ' + affected.join(', ') : ' — no effect') + '.',
    '#ffd98a');
  EF.gainXpSafe(caster, 12);
};
EF.knockback = function (from, target) {
  const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y);
  const nx = target.x + dx, ny = target.y + dy;
  if (EF.passable(nx, ny, target) && !EF.unitAt(nx, ny)) {
    target.x = nx; target.y = ny;
    EF.log(target.name + ' is knocked back!');
  }
};
/* Start-of-activation effects: burn/poison ticks, vent hazard, shrine heal,
   cleric passive, cooldown decay. Returns false if the unit dies/stunned. */
EF.activationStart = function (unit) {
  unit.movedTiles = 0;
  unit.cd = unit.cd.map(c => Math.max(0, c - 1));
  if (unit.bossCd > 0) unit.bossCd--;
  const c = EF.tileCenter(unit.x, unit.y);
  if (unit.status.burn) {
    const dmg = 4; unit.status.burn--;
    if (!unit.status.burn) delete unit.status.burn;
    EF.log(unit.name + ' burns for ' + dmg + '.');
    EF.applyDamage(unit, dmg, null, '🔥 ');
    if (unit.hp <= 0) return false;
  }
  if (unit.status.poison) {
    unit.status.poison--; if (!unit.status.poison) delete unit.status.poison;
    EF.log(unit.name + ' suffers 3 poison damage.');
    EF.applyDamage(unit, 3, null, '☠ ');
    if (unit.hp <= 0) return false;
  }
  const ch = EF.terrainChar(unit.x, unit.y);
  if (ch === 'V') { EF.log(unit.name + ' stands on an ember vent: 4 damage!');
    EF.applyDamage(unit, 4, null, '🌋 '); if (unit.hp <= 0) return false; }
  if (ch === 'S' && unit.hp < unit.maxhp) {
    unit.hp = Math.min(unit.maxhp, unit.hp + 6);
    EF.floatText(c.x, c.y - 36, 'shrine +6', '#8ae8b0');
  }
  if (unit.cls === 'tidecleric') unit.hp = Math.min(unit.maxhp, unit.hp + 3);
  for (const k of ['haste','slow','sunder'])
    if (unit.status[k]) { unit.status[k]--; if (!unit.status[k]) delete unit.status[k]; }
  if (unit.status.stun) {
    delete unit.status.stun;
    EF.floatText(c.x, c.y - 40, '💫 STUNNED — turn skipped', '#ffe98a', true);
    EF.log(unit.name + ' is stunned and loses the turn.', '#ffe98a');
    return false;
  }
  return true;
};
