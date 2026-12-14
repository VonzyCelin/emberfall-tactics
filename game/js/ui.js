/* Emberfall Tactics — ui.js
   HUD (objective/turn/gold), right-hand unit card + action buttons + damage
   forecast, combat log, and the title / campaign / shop / victory / help
   screens. Buttons register themselves each frame for main.js hit-testing. */
'use strict';
EF.ui = (() => {
  const D = EF.draw;
  const ctx = () => D.ctx;
  function button(x, y, w, h, label, action, opts) {
    const o = opts || {}, G = EF.G;
    const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w &&
                  G.mouse.y >= y && G.mouse.y <= y + h;
    D.rr(x, y, w, h, 9);
    ctx().fillStyle = o.disabled ? '#332a30' : o.primary ? (hover ? '#a86a28' : '#8a5420')
      : hover ? '#4a3542' : '#382832';
    ctx().fill();
    ctx().strokeStyle = o.primary ? '#ffb45e' : '#8a6238';
    ctx().lineWidth = o.primary ? 2.5 : 1.6; ctx().stroke();
    D.text(label, x + w / 2, y + h / 2 + 1, o.size || 16,
      o.disabled ? '#8a7a72' : '#ffe9c8', 'center', true);
    if (!o.disabled) G.buttons.push({ x, y, w, h, action });
    return hover;
  }
  /* Word-wrap for relic cards / mode blurbs (canvas text has no wrapping). */
  function wrap(str, x, y, maxW, size, color, lh, align) {
    const words = str.split(' '); let line = '', yy = y;
    ctx().font = (size) + 'px Georgia, serif';
    for (const w of words) {
      if (ctx().measureText(line + w).width > maxW && line) {
        D.text(line.trim(), x, yy, size, color, align || 'left'); line = ''; yy += lh;
      }
      line += w + ' ';
    }
    if (line.trim()) D.text(line.trim(), x, yy, size, color, align || 'left');
    return yy + lh;
  }
  function topBar() {
    const G = EF.G, ch = EF.CHAPTERS[G.chapter];
    D.panel(16, 10, 1248, 44, 'rgba(24,16,22,0.95)');
    D.text('🔥 EMBERFALL TACTICS', 30, 32, 21, '#ffb45e', 'left', true);
    if (G.screen === 'battle' || G.screen === 'deploy' || G.screen === 'victory' || G.screen === 'defeat') {
      D.text(G.mode === 'campaign' ? ch.name : EF.modeLabel(), 330, 32, 17, '#f3e7d3', 'left', true);
      let obj = '🎯 ' + EF.modeObjectiveText();
      if (G.mode !== 'campaign') obj += '  ·  ☠ ' + G.kills + '/' + G.totalFoes;
      else if (ch.objective === 'rout' || ch.objective === 'boss')
        obj += '  ' + G.kills + '/' + G.totalFoes;
      if (G.mode === 'campaign' && ch.objective === 'survive')
        obj += '  (' + Math.max(0, G.surviveLeft) + ' turns left)';
      D.text(obj, G.mode === 'campaign' ? 720 : 538, 32, 16, '#ffd98a', 'left', true);
      D.shadowText('TURN ' + G.turn, 1062, 32, 24, '#fff', 'center', true);
    }
    D.text('🪙 ' + G.save.gold + 'g', 1136, 32, 17, '#ffe98a', 'left', true);
    D.text(G.muted ? '🔇 M' : '🔊 M', 1236, 32, 15, '#c8b8a8', 'center', true);
  }
  function statBox(x, y, label, value, color) {
    D.rr(x, y, 64, 46, 8); ctx().fillStyle = '#2c2028'; ctx().fill();
    ctx().strokeStyle = '#6e4e34'; ctx().lineWidth = 1.4; ctx().stroke();
    D.text(label, x + 32, y + 12, 11, '#c8a878', 'center', true);
    D.text(value, x + 32, y + 31, 20, color || '#fff', 'center', true);
  }
  function unitCard(u, x, y, w) {
    if (!u) return;
    D.panel(x, y, w, 196);
    ctx().fillStyle = u.cloak; ctx().beginPath(); ctx().arc(x + 42, y + 42, 28, 0, 7); ctx().fill();
    ctx().strokeStyle = u.color; ctx().lineWidth = 3; ctx().stroke();
    D.text(u.glyph, x + 42, y + 43, 30, '#fff', 'center', true);
    D.text(u.name, x + 82, y + 28, 25, '#fff', 'left', true);
    D.text(u.className + ' · Lv ' + u.lvl + (u.boss ? ' · BOSS' : ''),
      x + 82, y + 54, 15, u.color, 'left', true);
    const sts = EF.statusList(u);
    D.text(sts.length ? sts.map(s => EF.STATUS[s].icon + ' ' + EF.STATUS[s].name).join('  ')
                      : (u.side === 'hero' ? 'XP ' + u.xp + '/100' : 'Ash-wraith of the court'),
      x + 82, y + 76, 14, '#c8e8ff', 'left');
    /* HP bar */
    D.rr(x + 18, y + 88, w - 36, 20, 6); ctx().fillStyle = '#1a1216'; ctx().fill();
    const frac = Math.max(0, u.hp / u.maxhp);
    ctx().fillStyle = frac > 0.5 ? '#5ed86a' : frac > 0.25 ? '#ffb45e' : '#ff5e4c';
    if (frac > 0) { D.rr(x + 18, y + 88, (w - 36) * frac, 20, 6); ctx().fill(); }
    D.shadowText('HP ' + u.hp + ' / ' + u.maxhp, x + w / 2, y + 99, 16, '#fff', 'center', true);
    const labels = [['ATK', u.atk], ['DEF', EF.effDef(u)], ['SPD', EF.effSpd(u)],
                    ['MOV', u.mov], ['RNG', u.rng[0] + '–' + u.rng[1]], ['CRIT', u.crit + '%']];
    labels.forEach(([l, v], i) => statBox(x + 14 + i * 72, y + 118, l, v));
    D.text('✦ ' + u.passive, x + 16, y + 180, 13.5, '#d8c8a8', 'left');
  }
  function forecastPanel(f, attacker, defender, ability, x, y, w) {
    D.panel(x, y, w, 128, 'rgba(44,22,18,0.96)');
    D.text('⚔ DAMAGE FORECAST', x + 16, y + 20, 16, '#ffb45e', 'left', true);
    D.text(attacker.name + ' → ' + defender.name + (ability ? ' · ' + ability.name : ''),
      x + w - 16, y + 20, 15, '#f3e7d3', 'right', true);
    const big = (label, val, bx, color) => {
      D.text(label, bx, y + 46, 12, '#c8a878', 'center', true);
      D.shadowText(val, bx, y + 72, 30, color, 'center', true);
    };
    big('DAMAGE', f.dmg + (f.lethal ? ' ☠' : ''), x + 62, '#ffd98a');
    big('HIT', f.hit + '%', x + 160, '#fff');
    big('CRIT', f.crit + '%', x + 252, '#ffe98a');
    big('COUNTER', f.counter ? f.counter.dmg + ' · ' + f.counter.hit + '%' : 'none',
      x + 366, f.counter ? '#ff9a8a' : '#8ae8b0');
    let note = defender.name + ' on ' + f.terrName;
    if (f.flank.pincer) note += ' · PINCER FLANK +' + f.flank.hit + ' hit';
    else if (f.flank.allies) note += ' · flanked by ' + f.flank.allies;
    if (f.lethal) note += ' · LETHAL!';
    const relicNotes = EF.relicForecastNotes(attacker, defender);
    if (relicNotes.length) note = relicNotes.join(' · ') +
      (f.flank.pincer ? ' · PINCER!' : '') + (f.lethal ? ' · LETHAL!' : '');
    D.text(note, x + 16, y + 108, 14, '#e8dcc4', 'left', true);
  }
  function logPanel() {
    const G = EF.G;
    D.panel(16, 610, 768, 96, 'rgba(24,16,22,0.94)');
    D.text('📜 COMBAT LOG', 30, 628, 13, '#c8a878', 'left', true);
    D.text('Click: select/move/attack · Arrows+Enter: cursor · Tab: inspect · Space: wait · H: help · M: mute',
      770, 628, 12.5, '#9a8a7a', 'right');
    G.log.slice(-3).forEach((entry, i) =>
      D.text(entry.msg, 30, 650 + i * 19, 15, entry.color, 'left'));
  }
  function rightPanel() {
    const G = EF.G, x = EF.PX, w = EF.PW;
    unitCard(G.inspect || G.current, x, 112, w);
    let y = 318;
    if (G.pending && G.pending.forecast) {
      forecastPanel(G.pending.forecast, G.pending.unit, G.pending.target,
        G.pending.ability, x, y, w);
      y += 138;
      button(x, y, 220, 44, '⚔ CONFIRM ATTACK', () => EF.confirmPending(), { primary: true, size: 17 });
      button(x + 236, y, 220, 44, '✕ Cancel (Esc)', () => EF.cancelPending(), { size: 16 });
      y += 54;
    } else if (G.current && G.current.side === 'hero' &&
               ['move', 'action', 'target'].includes(G.phase)) {
      const u = G.current;
      D.text(G.phase === 'target' ? '🎯 Choose a target tile (orange) — Esc cancels'
        : G.movedFrom ? 'Moved. Now attack, use an ability, or Wait. Undo is free.'
        : 'Your move: blue = move · red = attack range after moving',
        x + 4, y + 12, 15, '#ffd98a', 'left', true);
      y += 28;
      u.abilities.forEach((ab, i) => {
        const cd = u.cd[i];
        button(x, y, 220, 52, ab.icon + ' ' + ab.name + (cd ? '  (CD ' + cd + ')' : ''),
          () => EF.chooseAbility(i), { disabled: cd > 0, size: 16 });
        D.text(ab.blurb, x + 230, y + 14, 12.5, '#d8c8a8', 'left');
        D.text('Range ' + ab.range + (ab.radius ? ' · AoE ◆' + ab.radius : '') + ' · CD ' + ab.cd,
          x + 230, y + 34, 12.5, '#9a8a7a', 'left');
        y += 60;
      });
      button(x, y, 140, 42, '⏳ Wait (Space)', () => EF.waitTurn(), { size: 15 });
      button(x + 152, y, 140, 42, '↩ Undo move', () => EF.undoMove(),
        { disabled: !G.movedFrom, size: 15 });
      button(x + 304, y, 152, 42, '🧪 Potion ×' + G.save.potions,
        () => EF.useItem('potion'), { disabled: G.save.potions <= 0, size: 15 });
      y += 52;
      button(x, y, 220, 38, '🍶 Warden Tonic ×' + G.save.tonics,
        () => EF.useItem('tonic'), { disabled: G.save.tonics <= 0, size: 15 });
      button(x + 236, y, 220, 38, '🏳 Retreat to camp', () => EF.retreat(), { size: 15 });
      y += 48;
    } else if (G.current && G.current.side === 'foe') {
      D.panel(x, y, w, 74, 'rgba(44,22,18,0.94)');
      D.text('👹 ' + G.current.name + ' is acting…', x + w / 2, y + 26, 19, '#ff9a8a', 'center', true);
      D.text('Watch the turn order — plan your next warden.', x + w / 2, y + 52, 14, '#d8c8a8', 'center');
      y += 84;
    }
    /* terrain tooltip for hovered/cursor tile */
    const t = G.hover && EF.inGrid(G.hover.x, G.hover.y) ? G.hover : G.cursor;
    if (t && EF.inGrid(t.x, t.y)) {
      const terr = EF.terrainAt(t.x, t.y), occ = EF.unitAt(t.x, t.y);
      D.panel(x, Math.max(y, 612), w, 94, 'rgba(24,16,22,0.94)');
      D.text('🗺 ' + terr.name + '  (' + t.x + ',' + t.y + ')' +
        (occ ? ' — ' + occ.name + ' HP ' + occ.hp + '/' + occ.maxhp : ''),
        x + 16, Math.max(y, 612) + 24, 16, '#fff', 'left', true);
      D.text(terr.blurb + '  Move cost ' + (terr.cost >= 99 ? '—' : terr.cost) +
        ' · DEF +' + terr.def + ' · Evade ' + terr.evade,
        x + 16, Math.max(y, 612) + 50, 14, '#d8c8a8', 'left');
      D.text('Forest/ruins/hills protect. Vents burn. Bridges choke. Flank for +hit.',
        x + 16, Math.max(y, 612) + 74, 13, '#9a8a7a', 'left');
    }
  }
  function backdrop() {
    const c = ctx(), g = c.createLinearGradient(0, 0, 0, EF.H);
    g.addColorStop(0, '#2a1a20'); g.addColorStop(0.55, '#1d1318'); g.addColorStop(1, '#120d12');
    c.fillStyle = g; c.fillRect(0, 0, EF.W, EF.H);
    for (let i = 0; i < 46; i++) {                       // drifting embers
      const x = (EF.tileHash(i, 7, 3) * EF.W + EF.G.time * (8 + i % 5 * 4)) % EF.W;
      const y = EF.H - ((EF.tileHash(i, 9, 4) * EF.H + EF.G.time * (14 + i % 7 * 5)) % EF.H);
      c.fillStyle = 'rgba(255,' + (140 + i % 60) + ',60,' + (0.25 + 0.4 * Math.abs(Math.sin(EF.G.time * 2 + i))) + ')';
      c.beginPath(); c.arc(x, y, 1.6 + (i % 3), 0, 7); c.fill();
    }
  }
  function title() {
    const G = EF.G;
    backdrop();
    /* painted borderland: hills, river, ember sky */
    const c = ctx();
    const sky = c.createLinearGradient(0, 0, 0, 460);
    sky.addColorStop(0, '#3c2438'); sky.addColorStop(0.6, '#8e4426'); sky.addColorStop(1, '#e8873c');
    c.fillStyle = sky; c.fillRect(0, 0, EF.W, 470);
    c.fillStyle = '#ffd98a'; c.shadowColor = '#ffb45e'; c.shadowBlur = 50;
    c.beginPath(); c.arc(980, 150, 54, 0, 7); c.fill(); c.shadowBlur = 0;
    for (const [base, col] of [[330, '#5e3a4a'], [400, '#402a34'], [470, '#2a1c24']]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, base);
      for (let x = 0; x <= EF.W; x += 80)
        c.lineTo(x, base - 40 - EF.tileHash(x / 80, base, 5) * 90);
      c.lineTo(EF.W, EF.H); c.lineTo(0, EF.H); c.closePath(); c.fill();
    }
    c.fillStyle = '#1d1318'; c.fillRect(0, 560, EF.W, 160);
    D.shadowText('EMBERFALL', 640, 150, 96, '#fff3da', 'center', true);
    D.shadowText('T A C T I C S', 640, 222, 54, '#ffb45e', 'center', true);
    D.text('Six wardens. Eight chapters. One ash-choked borderland to take back — tile by tile.',
      640, 268, 20, '#ffe9c8', 'center');
    D.text('Campaign · Daily Seed · Endless Skirmish · relic drafts · terrain & flanking · exact damage forecasts',
      640, 296, 16, '#e8c8a8', 'center');
    button(460, 322, 360, 56, '🗺  CAMPAIGN — 6 CHAPTERS', () => { G.screen = 'campaign'; }, { primary: true, size: 20 });
    button(310, 392, 210, 50, '📅 Daily Seed', () => EF.setupMode('daily'), { size: 18 });
    button(535, 392, 210, 50, '♾ Endless Skirmish', () => EF.setupMode('endless'), { size: 18 });
    button(760, 392, 210, 50, '⚔ Skirmish', () => EF.setupMode('skirmish'), { size: 18 });
    button(490, 456, 300, 44, '📖  How to play (H)', () => { G.help = true; }, { size: 17 });
    if (G.save.wins || G.save.unlocked > 1)
      D.text('Chapter ' + Math.min(EF.CHAPTERS.length, G.save.unlocked) + ' unlocked · ' + G.save.wins +
        ' victories · ' + EF.ownedRelics().length + '/' + EF.RELICS.length + ' relics · best Endless wave ' +
        (G.save.bestEndlessWave || 0) + ' · ' + G.save.gold + ' gold',
        640, 528, 16, '#ffd98a', 'center', true);
    D.text('Mouse + keyboard · saves automatically · M mute', 640, 668, 15, '#9a8a7a', 'center');
  }
  function campaign() {
    const G = EF.G, roster = EF.ensureRoster();
    backdrop(); topBar();
    D.text('🗺 THE EMBERFALL CAMPAIGN', 40, 84, 27, '#ffb45e', 'left', true);
    D.text('Pick a chapter, forge gear, then deploy. Stars and best turns are kept.',
      40, 112, 15, '#d8c8a8', 'left');
    /* chapter nodes along a winding road */
    ctx().strokeStyle = '#8a6238'; ctx().lineWidth = 4; ctx().setLineDash([10, 8]);
    ctx().beginPath();
    EF.CHAPTERS.forEach((ch, i) => {
      const x = 110 + i * 128, y = 196 + Math.sin(i * 1.4) * 34;
      i ? ctx().lineTo(x, y) : ctx().moveTo(x, y);
    });
    ctx().stroke(); ctx().setLineDash([]);
    EF.CHAPTERS.forEach((ch, i) => {
      const x = 110 + i * 128, y = 196 + Math.sin(i * 1.4) * 34;
      const locked = i + 1 > G.save.unlocked, sel = G.chapter === i;
      ctx().fillStyle = locked ? '#332a30' : sel ? '#8a5420' : '#4a3542';
      ctx().beginPath(); ctx().arc(x, y, 34, 0, 7); ctx().fill();
      ctx().strokeStyle = sel ? '#ffe98a' : '#8a6238'; ctx().lineWidth = sel ? 4 : 2; ctx().stroke();
      D.text(locked ? '🔒' : (i + 1) + '', x, y - 4, 26, '#fff', 'center', true);
      const stars = G.save.stars[i] || 0;
      D.text('★'.repeat(stars) + '☆'.repeat(3 - stars), x, y + 18, 13, '#ffd94c', 'center', true);
      if (!locked) G.buttons.push({ x: x - 34, y: y - 34, w: 68, h: 68,
        action: () => { G.chapter = i; EF.audio.play('select'); } });
    });
    const ch = EF.CHAPTERS[G.chapter];
    D.panel(40, 268, 760, 104);
    D.text(ch.name, 60, 292, 22, '#fff', 'left', true);
    D.text('🎯 ' + ch.objectiveText + '   ·   reward ' + ch.gold + 'g' +
      (G.save.bestTurns[G.chapter] ? '   ·   best: ' + G.save.bestTurns[G.chapter] + ' turns' : ''),
      60, 320, 16, '#ffd98a', 'left', true);
    D.text(ch.intro, 60, 348, 15.5, '#e8dcc4', 'left');
    /* squad roster cards */
    D.text('🛡 YOUR WARDENS  (click a card to forge for them)', 40, 398, 18, '#ffb45e', 'left', true);
    roster.forEach((r, i) => {
      const c = EF.CLASSES[r.cls], x = 40 + i * 128, y = 412, sel = G.shopTarget === i;
      D.rr(x, y, 118, 132, 12);
      ctx().fillStyle = r.alive === false ? '#2a2026' : sel ? '#4a3220' : '#2c2028'; ctx().fill();
      ctx().strokeStyle = sel ? '#ffe98a' : c.color; ctx().lineWidth = sel ? 3.5 : 2; ctx().stroke();
      ctx().fillStyle = c.cloak; ctx().beginPath(); ctx().arc(x + 59, y + 38, 24, 0, 7); ctx().fill();
      ctx().strokeStyle = c.color; ctx().lineWidth = 2.5; ctx().stroke();
      D.text(c.glyph, x + 59, y + 36, 26, '#fff', 'center', true);
      D.text(r.name, x + 59, y + 70, 19, '#fff', 'center', true);
      D.text(c.name, x + 59, y + 90, 12.5, c.color, 'center', true);
      D.text(r.alive === false ? '☠ FALLEN' : 'Lv ' + r.lvl + ' · XP ' + r.xp + '/100',
        x + 59, y + 108, 13, r.alive === false ? '#ff8a7a' : '#d8c8a8', 'center', true);
      G.buttons.push({ x, y, w: 118, h: 132, action: () => { G.shopTarget = i; EF.audio.play('click'); } });
    });
    /* relic collection strip: owned relics bend every battle's math */
    const owned = EF.ownedRelics();
    D.panel(40, 552, 760, 32, 'rgba(34,28,16,0.94)');
    D.text('🏺 RELICS ' + owned.length + '/' + EF.RELICS.length + ':  ' + (owned.length
      ? owned.map(r => r.icon + ' ' + r.name).join('   ')
      : 'win a battle to draft your first relic (choose 1 of 3)'),
      56, 568, 14.5, '#ffe98a', 'left', true);
    if (G.save.pendingDrafts > 0)
      button(596, 556, 196, 24, '✦ DRAFT A RELIC (' + G.save.pendingDrafts + ')',
        () => EF.openRelicDraft('campaign'), { primary: true, size: 13 });
    /* shop + settings, right column */
    const sx = 830, entry = roster[G.shopTarget || 0] || roster[0];
    D.panel(sx, 84, 410, 330);
    D.text('⚒ CAMP FORGE & SUPPLIES', sx + 20, 110, 19, '#ffb45e', 'left', true);
    D.text('Forging for: ' + entry.name + ' (' + EF.CLASSES[entry.cls].name + ')',
      sx + 20, 136, 15, '#ffd98a', 'left', true);
    EF.ITEMS.forEach((item, i) => {
      const y = 152 + i * 56;
      button(sx + 16, y, 378, 48,
        item.icon + ' ' + item.name + ' — ' + item.price + 'g' +
        (item.id === 'potion' ? '  (have ' + G.save.potions + ')' :
         item.id === 'tonic' ? '  (have ' + G.save.tonics + ')' : ''),
        () => { G.shopMsg = EF.buyItem(item, entry); }, { size: 16 });
    });
    D.text(G.shopMsg || 'Potions and tonics are used mid-battle.', sx + 20, 392, 14, '#8ae8b0', 'left');
    D.panel(sx, 428, 410, 140);
    D.text('⚙ WAR COUNCIL', sx + 20, 452, 18, '#ffb45e', 'left', true);
    EF.DIFFICULTIES.forEach((d, i) =>
      button(sx + 16 + i * 128, 470, 118, 40, d.name,
        () => { G.save.difficulty = i; EF.storeSave(); },
        { primary: G.save.difficulty === i, size: 15 }));
    D.text(EF.difficulty().blurb, sx + 20, 526, 14, '#d8c8a8', 'left');
    /* deploy + toggles */
    button(40, 592, 360, 56, '⚔ DEPLOY — ' + ch.name.split('·')[1].trim(),
      () => EF.setupChapter(G.chapter, true), { primary: true, size: 19 });
    button(420, 592, 180, 56, G.save.permadeath ? '☠ Permadeath ON' : '💚 Casual revive',
      () => { G.save.permadeath = !G.save.permadeath; EF.storeSave(); }, { size: 15 });
    button(616, 592, 184, 56, '↺ Reset campaign',
      () => { EF.resetSave(); G.chapter = 0; G.shopMsg = 'A fresh oath is sworn.'; }, { size: 15 });
    D.text('Difficulty and permadeath apply to the next battle. Progress saves automatically.',
      40, 672, 14, '#9a8a7a', 'left');
    /* the three extra modes, beside Deploy */
    button(830, 592, 130, 56, '📅 Daily Seed', () => EF.setupMode('daily'), { size: 15 });
    button(968, 592, 140, 56, '♾ Endless', () => EF.setupMode('endless'), { size: 15 });
    button(1116, 592, 124, 56, '⚔ Skirmish', () => EF.setupMode('skirmish'), { size: 15 });
    D.text('Best Endless wave ' + (G.save.bestEndlessWave || 0) + ' · score ' +
      (G.save.bestEndlessScore || 0), 1035, 672, 14, '#9a8a7a', 'center');
  }
  function deployBar() {
    const G = EF.G;
    D.panel(16, 610, 768, 96, 'rgba(24,16,22,0.94)');
    D.text('🚩 DEPLOYMENT — click a warden, then a blue tile to reposition. Enemies wait on the right.',
      30, 636, 16, '#ffd98a', 'left', true);
    D.text(G.mode === 'campaign' ? EF.CHAPTERS[G.chapter].intro
      : EF.modeLabel() + ' — ' + EF.modeObjectiveText() + '. Relics: ' +
        (EF.ownedRelics().map(r => r.icon + ' ' + r.name).join(', ') || 'none yet'),
      30, 664, 15, '#e8dcc4', 'left');
    button(EF.PX, 610, EF.PW, 56, '⚔ BEGIN BATTLE — TURN 1',
      () => { G.screen = 'battle'; EF.banner('TURN 1'); EF.startRound(); },
      { primary: true, size: 20 });
    button(EF.PX, 674, EF.PW, 32, '← Back to camp', () => { G.screen = 'campaign'; }, { size: 15 });
  }
  function endScreen() {
    const G = EF.G, win = G.result && G.result.win;
    backdrop(); topBar(); D.ribbon(); D.board(); rightPanel(); logPanel();
    ctx().fillStyle = 'rgba(10,6,10,0.55)'; ctx().fillRect(0, 54, EF.W, EF.H - 54);
    D.panel(340, 150, 600, 420, win ? 'rgba(34,30,16,0.97)' : 'rgba(40,18,18,0.97)');
    D.shadowText(win ? '🏆 VICTORY!' : '☠ DEFEAT', 640, 205, 52,
      win ? '#ffe98a' : '#ff8a7a', 'center', true);
    D.text(G.result.why, 640, 248, 19, '#f3e7d3', 'center');
    if (win) D.text('★'.repeat(G.result.stars) + '☆'.repeat(3 - G.result.stars),
      640, 288, 44, '#ffd94c', 'center', true);
    const rows = [
      ['Turns taken', G.turn], ['Foes defeated', G.kills + ' / ' + G.totalFoes],
      ['Gold earned', '+' + G.goldEarned + 'g'],
      ['Wardens standing', EF.heroes().length + ' / ' + G.units.filter(u => u.side === 'hero').length],
    ];
    if (G.mode === 'endless') rows.push(['Waves survived', Math.max(0, G.wave - 1) +
      ' · score ' + (G.modeScore + G.kills * 10)]);
    if (G.mode === 'daily' || G.mode === 'skirmish')
      rows.push(['Mode score', G.modeScore]);
    rows.forEach(([l, v], i) => {
      D.text(l, 470, 336 + i * 30, 17, '#c8a878', 'left', true);
      D.text(v + '', 810, 336 + i * 30, 17, '#fff', 'right', true);
    });
    const xpLines = Object.entries(G.xpEarned).map(([n, v]) => n + ' +' + v + ' XP').join(' · ');
    if (xpLines) D.text(xpLines, 640, 462, 14.5, '#8ae8b0', 'center');
    if (G.levelUps.length) D.text('⬆ ' + G.levelUps.join('  '), 640, 486, 15, '#ffe98a', 'center', true);
    const hasNext = win && G.mode === 'campaign' && G.chapter + 1 < EF.CHAPTERS.length;
    const draftReady = win && G.save.pendingDrafts > 0;
    if (draftReady) button(420, 504, 440, 48, '🏺 CLAIM YOUR RELIC DRAFT — 1 OF 3',
      () => { if (hasNext) G.chapter++; EF.openRelicDraft('campaign'); },
      { primary: true, size: 17 });
    else if (hasNext) button(420, 504, 440, 48, '➡ NEXT CHAPTER — ' +
      EF.CHAPTERS[G.chapter + 1].name.split('·')[1].trim(),
      () => { G.chapter++; G.screen = 'campaign'; }, { primary: true, size: 17 });
    else button(420, 504, 440, 48, win && G.mode === 'campaign'
      ? '👑 CAMPAIGN COMPLETE — TO CAMP' : '↺ REGROUP AT CAMP',
      () => { G.screen = 'campaign'; }, { primary: true, size: 17 });
  }
  function help() {
    ctx().fillStyle = 'rgba(8,5,8,0.72)'; ctx().fillRect(0, 0, EF.W, EF.H);
    D.panel(240, 70, 800, 580, 'rgba(28,20,26,0.98)');
    D.text('📖 HOW TO PLAY EMBERFALL TACTICS', 640, 108, 27, '#ffb45e', 'center', true);
    const lines = [
      ['Goal', 'Complete each chapter objective: rout foes, fell the boss, survive, seize the gate, or protect Pell.'],
      ['Turn order', 'Every unit acts once per round, fastest first (see the ribbon). Haste/Slow shift the order.'],
      ['Move', 'On a warden’s turn, blue tiles are reachable (terrain costs apply; foe zone-of-control stops you).'],
      ['Attack', 'Red tiles are weapon range. Click a foe for the exact damage forecast, then CONFIRM. Foes counter!'],
      ['Flanking', 'Allies beside your target add +hit/+damage; a pincer (opposite sides) adds even more.'],
      ['Terrain', 'Forest/ruins/hills: +DEF & evade. Hills extend ranged range. Vents burn 4. Shrines heal 6.'],
      ['Abilities', 'Each warden has 2 abilities with cooldowns: AoE fire, heals, shields, stuns, knockback…'],
      ['Status', '🔥burn ☠poison 💫stun 🛡shield 💨haste 🐌slow ⚡sunder — icons ride above each unit.'],
      ['Campaign', 'XP levels wardens up; gold buys potions/tonics and forge upgrades between chapters.'],
      ['Relics', 'Win a battle, draft 1 of 3 relics. Effects are live in every forecast.'],
      ['Modes', 'Daily Seed + mutators · Endless waves (boss every 5th) · Skirmish rout.'],
      ['Keys', 'Arrows/WASD cursor · Enter confirm · Esc cancel · Tab inspect · Space wait · H help · M mute.'],
    ];
    lines.forEach(([k, v], i) => {
      D.text(k, 280, 140 + i * 40, 16, '#ffd98a', 'left', true);
      D.text(v, 400, 140 + i * 40, 14, '#f3e7d3', 'left');
    });
    button(520, 604, 240, 38, 'Close (H / Esc)', () => { EF.G.help = false; }, { primary: true, size: 16 });
  }
  /* The relic draft: choose 1 of 3 relics between battles. Cards show the
     exact combat effect; owned relics line the bottom so builds read at
     a glance. Clicking a card claims that relic immediately. */
  function relicDraft() {
    const G = EF.G;
    backdrop(); topBar();
    D.shadowText('🏺 RELIC DRAFT', 640, 104, 44, '#ffe98a', 'center', true);
    D.text('The wardens claim one relic from the ash-vault. Choose wisely — ' +
      'relics bend every forecast, counter and turn that follows.',
      640, 142, 17, '#f3e7d3', 'center');
    G.draftChoices.forEach((relic, i) => {
      const x = 70 + i * 390, y = 176, w = 360, h = 348;
      const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w &&
                    G.mouse.y >= y && G.mouse.y <= y + h;
      D.panel(x, y, w, h, hover ? 'rgba(52,40,20,0.98)' : 'rgba(30,22,26,0.97)');
      ctx().strokeStyle = relic.color; ctx().lineWidth = hover ? 4 : 2.5;
      D.rr(x + 6, y + 6, w - 12, h - 12, 10); ctx().stroke();
      ctx().fillStyle = '#241820'; ctx().beginPath();
      ctx().arc(x + w / 2, y + 78, 46, 0, 7); ctx().fill();
      ctx().strokeStyle = relic.color; ctx().lineWidth = 3; ctx().stroke();
      D.text(relic.icon, x + w / 2, y + 80, 48, '#fff', 'center', true);
      D.text(relic.name, x + w / 2, y + 152, 29, '#fff', 'center', true);
      D.text('✦ ' + relic.rarity.toUpperCase() + ' RELIC ✦', x + w / 2, y + 182,
        14, relic.color, 'center', true);
      wrap(relic.blurb, x + w / 2, y + 218, w - 56, 17, '#ffe9c8', 24, 'center');
      wrap(relic.detail, x + w / 2, y + 272, w - 56, 14.5, '#c8b8a8', 21, 'center');
      button(x + 55, y + h - 58, w - 110, 42, 'CLAIM ' + relic.icon + ' ' +
        relic.name.toUpperCase(), () => EF.chooseRelic(relic.id),
        { primary: true, size: 15 });
      G.buttons.push({ x, y, w, h: h - 66, action: () => EF.chooseRelic(relic.id) });
    });
    const owned = EF.ownedRelics();
    D.panel(70, 544, 1140, 66, 'rgba(24,16,22,0.94)');
    D.text('YOUR RELICS ' + owned.length + '/' + EF.RELICS.length + '', 96, 566, 15, '#c8a878', 'left', true);
    D.text(owned.length ? owned.map(r => r.icon + ' ' + r.name).join('    ')
      : 'none yet — this draft is your first', 96, 592, 17, '#ffe98a', 'left', true);
    D.text(G.draftAfter === 'endless'
      ? 'Claim one and wave ' + G.wave + ' begins at once.'
      : 'Then: forge gear, try the Daily Seed or Endless Skirmish, or deploy.',
      1184, 579, 15, '#d8c8a8', 'right');
    D.text('Relics stack with forge upgrades, passives, terrain, flanking and status effects.',
      640, 648, 15, '#9a8a7a', 'center');
  }
  return { button, topBar, unitCard, forecastPanel, logPanel, rightPanel,
           title, campaign, deployBar, endScreen, help, backdrop, relicDraft };
})();
