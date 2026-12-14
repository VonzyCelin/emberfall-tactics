/* Emberfall Tactics — units.js
   Six hero classes (two abilities + a passive each), eleven foe types including
   three bosses, status-effect definitions, shop items and unit construction. */
'use strict';
/* Ability kinds: damage (single/AoE), heal, buff (shield/haste), debuff.
   radius = AoE diamond radius around the target tile (0 = single target). */
EF.CLASSES = {
  bladewarden: { name:'Bladewarden', glyph:'⚔', color:'#e8b64c', cloak:'#8e2f26', skin:'#e8b88a',
    hp:34, atk:11, def:6, spd:7, mov:5, rng:[1,1], hit:92, crit:10,
    passive:'Oathguard: adjacent allies take -2 damage.',
    abilities:[
      { name:'Ember Arc', icon:'🔥', kind:'damage', power:7, range:1, radius:1, cd:3, status:'burn',
        blurb:'Sweeping fire: 7 dmg in a cross, sets burn.' },
      { name:'Rallying Shout', icon:'📣', kind:'buff', power:0, range:0, radius:1, cd:4, status:'shield',
        blurb:'Allies around you gain a 8 HP shield.' } ] },
  embermage: { name:'Embermage', glyph:'✦', color:'#ff7a3c', cloak:'#5e2a6e', skin:'#d99a6c',
    hp:24, atk:13, def:3, spd:6, mov:4, rng:[1,2], hit:88, crit:12,
    passive:'Kindling: burn you inflict deals +2 per tick.',
    abilities:[
      { name:'Cinder Nova', icon:'💥', kind:'damage', power:10, range:3, radius:1, cd:3, status:'burn',
        blurb:'10 dmg diamond blast at range 3, sets burn.' },
      { name:'Ashen Veil', icon:'🌫', kind:'debuff', power:2, range:3, radius:1, cd:4, status:'slow',
        blurb:'2 dmg and Slow (-3 SPD) in a diamond.' } ] },
  longbow: { name:'Longbow Ranger', glyph:'➹', color:'#7ec850', cloak:'#2f5c33', skin:'#c98a5a',
    hp:26, atk:11, def:4, spd:9, mov:5, rng:[2,3], hit:90, crit:18,
    passive:'High Ground: +1 range on hills (all ranged units).',
    abilities:[
      { name:'Piercing Shot', icon:'🏹', kind:'damage', power:9, range:4, radius:0, cd:2, status:null,
        blurb:'9 dmg at range 4, ignores terrain DEF.' },
      { name:'Snare Arrow', icon:'🕸', kind:'debuff', power:3, range:3, radius:0, cd:3, status:'stun',
        blurb:'3 dmg and Stun: foe skips its next turn.' } ] },
  tidecleric: { name:'Tidecleric', glyph:'✚', color:'#5ec8e8', cloak:'#245a7a', skin:'#e8c49a',
    hp:27, atk:9, def:4, spd:7, mov:4, rng:[1,2], hit:90, crit:5,
    passive:'Tideflow: heal 3 HP at the start of your turn.',
    abilities:[
      { name:'Mending Tide', icon:'💧', kind:'heal', power:14, range:3, radius:0, cd:1, status:null,
        blurb:'Restore 14 HP to an ally at range 3.' },
      { name:'Purifying Rain', icon:'🌧', kind:'heal', power:7, range:2, radius:1, cd:4, status:'cleanse',
        blurb:'Heal allies 7 in a diamond, cleanse status.' } ] },
  thornlancer: { name:'Thornlancer', glyph:'♞', color:'#c85a8e', cloak:'#6e2a44', skin:'#b87a52',
    hp:30, atk:12, def:5, spd:10, mov:7, rng:[1,1], hit:90, crit:14,
    passive:'Charge: +3 ATK if you moved 4+ tiles this turn.',
    abilities:[
      { name:'Thorn Charge', icon:'🌹', kind:'damage', power:8, range:1, radius:0, cd:2, status:'poison',
        blurb:'8 dmg, poisons, and knocks the foe back.' },
      { name:'Fleet Hooves', icon:'💨', kind:'buff', power:0, range:0, radius:0, cd:3, status:'haste',
        blurb:'Haste yourself (+3 SPD) and heal 4.' } ] },
  runesmith: { name:'Runesmith', glyph:'ᚱ', color:'#b48ae8', cloak:'#3c2a5e', skin:'#8a6248',
    hp:29, atk:10, def:7, spd:5, mov:4, rng:[1,2], hit:88, crit:8,
    passive:'Runeplate: shield effects on you are +4 stronger.',
    abilities:[
      { name:'Rune of Warding', icon:'🛡', kind:'buff', power:0, range:2, radius:0, cd:2, status:'shield',
        blurb:'Give an ally a 10 HP shield.' },
      { name:'Sundering Rune', icon:'⚡', kind:'debuff', power:5, range:3, radius:0, cd:3, status:'sunder',
        blurb:'5 dmg and Sunder (-3 DEF for 2 turns).' } ] },
};
EF.ROSTER = [
  { name:'Kael',  cls:'bladewarden' }, { name:'Sera', cls:'embermage' },
  { name:'Wren',  cls:'longbow' },     { name:'Mira', cls:'tidecleric' },
  { name:'Dain',  cls:'thornlancer' }, { name:'Odessa', cls:'runesmith' },
];
EF.FOES = {
  husk:    { name:'Ash Husk', glyph:'♟', color:'#9a8a7a', cloak:'#4a4038', hp:22, atk:9,  def:3, spd:5, mov:4, rng:[1,1], hit:85, crit:5,  xp:22, gold:8 },
  shade:   { name:'Gloom Shade', glyph:'♞', color:'#7a6ec8', cloak:'#2c2450', hp:19, atk:10, def:2, spd:11, mov:6, rng:[1,1], hit:90, crit:15, xp:30, gold:12 },
  spitter: { name:'Cinder Spitter', glyph:'♜', color:'#e86a3c', cloak:'#5e2a18', hp:18, atk:10, def:2, spd:6, mov:4, rng:[2,3], hit:85, crit:8, xp:30, gold:12 },
  brute:   { name:'Cinder Brute', glyph:'♟', color:'#c84a3c', cloak:'#4a1e18', hp:38, atk:13, def:5, spd:4, mov:4, rng:[1,1], hit:82, crit:8, xp:44, gold:18 },
  acolyte: { name:'Ash Acolyte', glyph:'♝', color:'#c8b45e', cloak:'#5e5224', hp:20, atk:8, def:3, spd:7, mov:4, rng:[1,2], hit:88, crit:5, xp:36, gold:16, healer:true },
  warden_golem:{ name:'Gate Golem', glyph:'♜', color:'#8a9ab0', cloak:'#3c4656', hp:46, atk:12, def:9, spd:3, mov:3, rng:[1,1], hit:85, crit:5, xp:60, gold:30 },
  vex:     { name:'Sister Vex', glyph:'♛', color:'#e85ab0', cloak:'#4a1440', hp:44, atk:13, def:5, spd:9, mov:5, rng:[1,3], hit:90, crit:14, xp:120, gold:80, boss:true,
             bossAbility:{ name:'Bell Toll', power:9, radius:1, range:4, cd:3 } },
  ashen_king:{ name:'The Ashen King', glyph:'♚', color:'#ffb45e', cloak:'#33150f', hp:72, atk:16, def:7, spd:8, mov:5, rng:[1,2], hit:92, crit:16, xp:220, gold:200, boss:true,
             bossAbility:{ name:'Thronefire', power:12, radius:1, range:4, cd:3 } },
  ash_rider:{ name:'Ash Rider', glyph:'♞', color:'#e8a04c', cloak:'#5e3418', hp:24, atk:12, def:3, spd:12, mov:7, rng:[1,1], hit:90, crit:16, xp:42, gold:20 },
  pyre_archer:{ name:'Pyre Archer', glyph:'➹', color:'#ff9a5e', cloak:'#6e2a10', hp:20, atk:12, def:2, spd:8, mov:4, rng:[2,4], hit:88, crit:12, xp:44, gold:20 },
  cinder_matriarch:{ name:'The Cinder Matriarch', glyph:'♛', color:'#ff6a4c', cloak:'#4a1008', hp:84, atk:17, def:6, spd:9, mov:5, rng:[1,3], hit:92, crit:15, xp:300, gold:280, boss:true,
             bossAbility:{ name:'Pyre Choir', power:13, radius:1, range:4, cd:3 } },
};
EF.STATUS = {
  burn:   { icon:'🔥', name:'Burn',   blurb:'4 damage at turn start.' },
  poison: { icon:'☠',  name:'Poison', blurb:'3 damage at turn start.' },
  stun:   { icon:'💫', name:'Stun',   blurb:'Skips the next turn.' },
  shield: { icon:'🛡', name:'Shield', blurb:'Absorbs damage first.' },
  haste:  { icon:'💨', name:'Haste',  blurb:'+3 SPD in the turn order.' },
  slow:   { icon:'🐌', name:'Slow',   blurb:'-3 SPD in the turn order.' },
  sunder: { icon:'⚡', name:'Sunder', blurb:'-3 DEF.' },
};
EF.ITEMS = [
  { id:'potion', name:'Ember Potion', icon:'🧪', price:30, blurb:'Heal 16 HP. Use in battle (free action once).' },
  { id:'tonic',  name:'Warden Tonic', icon:'🍶', price:45, blurb:'Cleanse status + 10 HP shield in battle.' },
  { id:'weapon', name:'Forge Weapon +1', icon:'⚒', price:90, blurb:'+1 ATK for the selected warden (max +3).' },
  { id:'armor',  name:'Forge Armor +1', icon:'🛡', price:90, blurb:'+1 DEF for the selected warden (max +3).' },
];
let uid = 1;
EF.makeHero = function (entry, x, y) {
  const c = EF.CLASSES[entry.cls];
  const lvl = entry.lvl || 1, bonus = lvl - 1;
  const maxhp = c.hp + bonus * 3 + (entry.hpBonus || 0);
  return { id: uid++, side:'hero', name:entry.name, cls:entry.cls, className:c.name,
    glyph:c.glyph, color:c.color, cloak:c.cloak, skin:c.skin, x, y,
    hp:maxhp, maxhp, atk:c.atk + Math.floor(bonus * 0.8) + (entry.weapon || 0),
    def:c.def + Math.floor(bonus * 0.5) + (entry.armor || 0),
    spd:c.spd, mov:c.mov, rng:c.rng.slice(), hit:c.hit, crit:c.crit,
    lvl, xp:entry.xp || 0, weapon:entry.weapon || 0, armor:entry.armor || 0,
    abilities:c.abilities, passive:c.passive, cd:[0,0], status:{}, boss:false,
    movedTiles:0, px:0, py:0, lunge:0, flash:0, dead:false, entryRef:entry };
};
EF.makeFoe = function (type, x, y, chapterIdx) {
  const f = EF.FOES[type], d = EF.difficulty(), scale = 1 + chapterIdx * 0.07;
  const maxhp = Math.round(f.hp * scale * d.foeHp);
  return { id: uid++, side:'foe', name:f.name, cls:type, className:f.boss ? 'Boss' : 'Ash-wraith',
    glyph:f.glyph, color:f.color, cloak:f.cloak, skin:'#cbb59a', x, y,
    hp:maxhp, maxhp, atk:f.atk + Math.round(chapterIdx * 0.6) + d.foeAtk,
    def:f.def, spd:f.spd, mov:f.mov, rng:f.rng.slice(), hit:f.hit, crit:f.crit,
    lvl:chapterIdx + 1, xpValue:f.xp, goldValue:f.gold, healer:!!f.healer,
    boss:!!f.boss, bossAbility:f.bossAbility || null, bossCd:1,
    abilities:[], passive:f.boss ? 'Boss: unleashes an AoE when its cooldown ends.' :
      (f.healer ? 'Mends wounded wraiths.' : 'Serves the Ashen Court.'),
    cd:[0,0], status:{}, movedTiles:0, px:0, py:0, lunge:0, flash:0, dead:false };
};
EF.makeNpc = function (npc) {
  return { id: uid++, side:'npc', name:npc.name, cls:'lanternkeeper', className:'Lantern-keeper',
    glyph:'🏮', color:'#ffd98a', cloak:'#6e5224', skin:'#e8b88a', x:npc.x, y:npc.y,
    hp:26, maxhp:26, atk:0, def:2, spd:6, mov:0, rng:[0,0], hit:0, crit:0, lvl:1,
    abilities:[], passive:'Keep the lantern lit. Pell must survive.',
    cd:[0,0], status:{}, movedTiles:0, px:0, py:0, lunge:0, flash:0, dead:false };
};
EF.effSpd = u => u.spd + (u.status.haste ? 3 : 0) - (u.status.slow ? 3 : 0)
  + ((u.side === 'hero' && EF.hasRelic && EF.hasRelic('storm-banner')) ? 2 : 0);
EF.effDef = u => Math.max(0, u.def - (u.status.sunder ? 3 : 0));
EF.statusList = u => Object.keys(u.status).filter(k => u.status[k] > 0);
