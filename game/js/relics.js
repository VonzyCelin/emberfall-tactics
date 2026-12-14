/* Emberfall Tactics — relics.js
   The relic draft: after every campaign victory (and every third Endless
   wave) the wardens choose 1 of 3 relics. Twelve relics, each one wired into
   real combat math — forecast damage/hit/crit, counter damage, movement,
   round-start healing, kill gold, lifesteal and on-hit Slow — never a
   cosmetic badge. Owned relics persist in the save file and stack with
   forge upgrades, passives, terrain and flanking. */
'use strict';

/* rarity only colours the draft card; every effect below is live code. */
EF.RELICS = [
  { id: 'emberheart', icon: '❤', name: 'Emberheart', rarity: 'rare', color: '#ff7a3c',
    blurb: '+2 ATK for every warden, in every forecast and counter.',
    detail: 'Basic attacks, abilities and counters all hit 2 harder.' },
  { id: 'linked-banner', icon: '⚑', name: 'Linked Banner', rarity: 'epic', color: '#ffd94c',
    blurb: '+1 ATK per adjacent ally (max +2) — fight shoulder to shoulder.',
    detail: 'Rewards the pincer formations flanking already encourages.' },
  { id: 'aegis-banner', icon: '🛡', name: 'Aegis Banner', rarity: 'rare', color: '#5ec8ff',
    blurb: '+2 DEF for every warden against attacks and counters.',
    detail: 'Stacks with Oathguard, terrain DEF and shields.' },
  { id: 'hawkeye', icon: '🎯', name: 'Hawkeye Lens', rarity: 'rare', color: '#7ec850',
    blurb: '+8 HIT and +6 CRIT for every warden attack.',
    detail: 'Forest and ruins evade matter much less. Snipers rejoice.' },
  { id: 'swift-boots', icon: '👢', name: 'Swiftwind Boots', rarity: 'common', color: '#8ae8b0',
    blurb: '+1 MOV for every warden, every turn.',
    detail: 'Longer blue zones: reach bridges, shrines and pincers sooner.' },
  { id: 'frost-sigil', icon: '❄', name: 'Frost Sigil', rarity: 'epic', color: '#9fd8ff',
    blurb: 'Warden basic attacks also apply Slow (-3 SPD).',
    detail: 'Struck wraiths slide down the turn-order ribbon.' },
  { id: 'vampire-fang', icon: '🩸', name: 'Vampire Fang', rarity: 'epic', color: '#e85ab0',
    blurb: 'A warden who fells a foe heals 6 HP.',
    detail: 'Aggression is sustain: finish weakened wraiths to recover.' },
  { id: 'dawn-chalice', icon: '🏆', name: 'Dawn Chalice', rarity: 'rare', color: '#ffe98a',
    blurb: 'Every warden heals 3 HP at the start of each round.',
    detail: 'Outlast survive chapters and long Endless waves.' },
  { id: 'gold-idol', icon: '🪙', name: 'Gilded Idol', rarity: 'common', color: '#ffb45e',
    blurb: '+50% gold from every foe felled.',
    detail: 'Funds forge upgrades and potions twice as fast.' },
  { id: 'storm-banner', icon: '🌩', name: 'Storm Banner', rarity: 'rare', color: '#8ad8ff',
    blurb: '+2 SPD for every warden in the turn order.',
    detail: 'Wardens act earlier every round — seize tempo before wraiths move.' },
  { id: 'ironwood-heart', icon: '🌳', name: 'Ironwood Heart', rarity: 'rare', color: '#9ae88a',
    blurb: '+6 max HP for every warden, healed on claim.',
    detail: 'A deeper health pool for boss fights and long Endless waves.' },
  { id: 'executioner-seal', icon: '🪓', name: "Executioner's Seal", rarity: 'epic', color: '#ff8a6a',
    blurb: '+4 ATK against foes below half HP.',
    detail: 'Shown live in the forecast — finish wounded wraiths before they counter.' },
];
EF.relicById = id => EF.RELICS.find(r => r.id === id) || null;
EF.ownedRelics = function () {
  const ids = (EF.G.save && EF.G.save.relics) || [];
  return ids.map(EF.relicById).filter(Boolean);
};
EF.hasRelic = id => !!EF.G.save && (EF.G.save.relics || []).includes(id);

/* ---- live combat modifiers, called from combat.js forecast/resolution ---- */
EF.relicAtkBonus = function (attacker, defender) {
  if (!attacker || attacker.side !== 'hero') return 0;
  let bonus = EF.hasRelic('emberheart') ? 2 : 0;
  if (defender && EF.hasRelic('executioner-seal') && defender.hp * 2 < defender.maxhp)
    bonus += 4;
  if (EF.hasRelic('linked-banner')) {
    const adjacent = EF.G.units.filter(u => u.hp > 0 && u !== attacker &&
      u.side === 'hero' && EF.manhattan(u.x, u.y, attacker.x, attacker.y) === 1).length;
    bonus += Math.min(2, adjacent);
  }
  return bonus;
};
EF.relicDefBonus = defender =>
  (defender && defender.side === 'hero' && EF.hasRelic('aegis-banner')) ? 2 : 0;
EF.relicHitBonus = attacker =>
  (attacker && attacker.side === 'hero' && EF.hasRelic('hawkeye')) ? 8 : 0;
EF.relicCritBonus = attacker =>
  (attacker && attacker.side === 'hero' && EF.hasRelic('hawkeye')) ? 6 : 0;
EF.relicGoldMultiplier = () => EF.hasRelic('gold-idol') ? 1.5 : 1;
/* Names of relics currently bending this forecast, for the forecast panel. */
EF.relicForecastNotes = function (attacker, defender) {
  const notes = [];
  if (attacker.side === 'hero') {
    if (EF.hasRelic('emberheart')) notes.push('❤ Emberheart +2 ATK');
    if (EF.hasRelic('linked-banner') && EF.relicAtkBonus(attacker) >
        (EF.hasRelic('emberheart') ? 2 : 0)) notes.push('⚑ Linked Banner');
    if (EF.hasRelic('hawkeye')) notes.push('🎯 Hawkeye +8 HIT');
    if (EF.hasRelic('frost-sigil')) notes.push('❄ Frost Sigil: Slow on hit');
    if (EF.hasRelic('executioner-seal') && defender.hp * 2 < defender.maxhp)
      notes.push("🪓 Executioner's Seal +4 ATK");
  }
  if (defender.side === 'hero' && EF.hasRelic('aegis-banner'))
    notes.push('🛡 Aegis Banner +2 DEF');
  return notes;
};
/* Swiftwind Boots: applied to freshly built heroes at battle setup. */
EF.applyRelicsToHeroes = function () {
  for (const u of EF.heroes()) {
    if (EF.hasRelic('swift-boots') && !u.relicBoots) { u.mov += 1; u.relicBoots = true; }
    if (EF.hasRelic('ironwood-heart') && !u.relicHeart) {
      u.maxhp += 6; u.hp += 6; u.relicHeart = true;
    }
  }
};
/* Dawn Chalice: round-start heal, called from campaign.startRound. */
EF.relicRoundStart = function () {
  if (!EF.hasRelic('dawn-chalice')) return;
  for (const u of EF.heroes()) {
    if (u.hp >= u.maxhp) continue;
    u.hp = Math.min(u.maxhp, u.hp + 3);
    const c = EF.tileCenter(u.x, u.y);
    EF.floatText(c.x, c.y - 36, '🏆 +3', '#ffe98a');
  }
};
/* Vampire Fang: kill sustain, called from combat.onDeath. */
EF.relicOnKill = function (killer) {
  if (!killer || killer.side !== 'hero' || killer.hp <= 0) return;
  if (!EF.hasRelic('vampire-fang')) return;
  const healed = Math.min(6, killer.maxhp - killer.hp);
  if (healed <= 0) return;
  killer.hp += healed;
  const c = EF.tileCenter(killer.x, killer.y);
  EF.floatText(c.x, c.y - 48, '🩸 +' + healed + ' HP', '#e85ab0', true);
  EF.log(killer.name + "'s Vampire Fang drinks deep (+" + healed + ' HP).', '#e85ab0');
};

/* ---- the draft itself ---- */
/* Three unowned relics, shuffled with the seeded RNG so ?seed= drafts and
   screenshot staging are reproducible. Fewer if the vault is nearly full. */
EF.rollRelicDraft = function () {
  const pool = EF.RELICS.filter(r => !EF.hasRelic(r.id)).slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(EF.rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  EF.G.draftChoices = pool.slice(0, 3);
  return EF.G.draftChoices;
};
/* Open the draft screen. `after` names where choosing leads: 'campaign'
   (between chapters) or 'endless' (straight back into the next wave). */
EF.openRelicDraft = function (after) {
  if (!EF.rollRelicDraft().length) {          // vault complete: no draft owed
    EF.G.save.pendingDrafts = 0; EF.storeSave();
    EF.G.screen = 'campaign'; return false;
  }
  EF.G.draftAfter = after || 'campaign';
  EF.G.screen = 'relic';
  EF.audio.play('levelup');
  return true;
};
EF.chooseRelic = function (id) {
  const relic = EF.relicById(id);
  if (!relic || EF.hasRelic(id)) return false;
  EF.G.save.relics = EF.G.save.relics || [];
  EF.G.save.relics.push(id);
  if (EF.G.save.pendingDrafts > 0) EF.G.save.pendingDrafts--;
  EF.G.shopMsg = 'Relic claimed: ' + relic.icon + ' ' + relic.name + ' — ' + relic.blurb;
  EF.log('Relic claimed: ' + relic.name + '.', '#ffe98a');
  EF.audio.play('victory');
  EF.storeSave();
  if (EF.G.draftAfter === 'endless' && EF.G.mode === 'endless') {
    EF.G.screen = 'battle';               // next wave already spawned
    EF.banner('WAVE ' + EF.G.wave + '!');
  } else EF.G.screen = 'campaign';
  return true;
};
/* Earn a draft: campaign victories and every third Endless wave. */
EF.earnRelicDraft = function (why) {
  if (EF.RELICS.every(r => EF.hasRelic(r.id))) return false;
  EF.G.save.pendingDrafts = (EF.G.save.pendingDrafts || 0) + 1;
  EF.log('A relic draft awaits (' + why + ') — choose 1 of 3 at camp.', '#ffe98a');
  return true;
};
