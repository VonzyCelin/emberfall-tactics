/* Emberfall Tactics — render.js
   Canvas painting: terrain tiles with hand-drawn detail per biome, unit
   tokens with class silhouettes, HP bars, status icons, range overlays,
   turn-order ribbon, particles, floating combat text and projectiles. */
'use strict';
EF.draw = (() => {
  let ctx = null;
  const F = (size, bold) => (bold ? 'bold ' : '') + size + 'px Georgia, serif';
  function init(c) { ctx = c; }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function panel(x, y, w, h, fill) {
    rr(x, y, w, h, 12);
    ctx.fillStyle = fill || 'rgba(26,18,24,0.92)'; ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; ctx.stroke();
    rr(x + 3, y + 3, w - 6, h - 6, 9);
    ctx.strokeStyle = 'rgba(255,196,110,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  }
  function text(str, x, y, size, color, align, bold) {
    ctx.font = F(size, bold); ctx.fillStyle = color || '#f3e7d3';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function shadowText(str, x, y, size, color, align, bold) {
    ctx.font = F(size, bold); ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color || '#fff'; ctx.fillText(str, x, y);
  }

  /* ---------- terrain ---------- */
  function tile(x, y) {
    const G = EF.G, biome = EF.BIOMES[EF.CHAPTERS[G.chapter].biome];
    const px = EF.BX + x * EF.TILE, py = EF.BY + y * EF.TILE, S = EF.TILE;
    const ch = EF.terrainChar(x, y), h1 = EF.tileHash(x, y, 1), h2 = EF.tileHash(x, y, 2);
    ctx.fillStyle = (x + y) % 2 ? biome.a : biome.b;
    ctx.fillRect(px, py, S, S);
    /* ground speckle */
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 3; i++)
      ctx.fillRect(px + 6 + EF.tileHash(x, y, 10 + i) * 42, py + 6 + EF.tileHash(x, y, 20 + i) * 42, 3, 2);
    if (ch === '~' || (ch === '=' )) {
      ctx.fillStyle = biome.water; ctx.fillRect(px, py, S, S);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 14 + i * 24 + Math.sin(G.time * 2 + x + i * 2) * 2;
        ctx.beginPath(); ctx.moveTo(px + 6, wy);
        ctx.quadraticCurveTo(px + S / 2, wy - 5, px + S - 6, wy); ctx.stroke();
      }
    }
    if (ch === '=') {                                    // bridge planks
      ctx.fillStyle = '#9a7048'; ctx.fillRect(px, py + 8, S, S - 16);
      ctx.strokeStyle = '#6e4e2e'; ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { ctx.beginPath();
        ctx.moveTo(px + i * S / 4, py + 8); ctx.lineTo(px + i * S / 4, py + S - 8); ctx.stroke(); }
      ctx.fillStyle = '#7a5836'; ctx.fillRect(px, py + 5, S, 5); ctx.fillRect(px, py + S - 10, S, 5);
    }
    if (ch === 'R' || ch === 'G') {
      ctx.fillStyle = biome.road; ctx.fillRect(px + 3, py + 10, S - 6, S - 20);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let i = 0; i < 4; i++)
        ctx.beginPath(), ctx.arc(px + 10 + h1 * 34, py + 16 + i * 8, 3, 0, 7), ctx.fill();
    }
    if (ch === 'F') {                                    // emberwood pines
      for (const [ox, oy, s] of [[16, 34, 1], [36, 38, 0.8], [27, 20, 0.65]]) {
        ctx.fillStyle = '#5a3d24'; ctx.fillRect(px + ox - 2, py + oy, 4, 8);
        ctx.fillStyle = biome.tree;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(px + ox, py + oy - 22 * s + i * 8 * s);
          ctx.lineTo(px + ox - 11 * s + i * 2, py + oy - 4 * s + i * 6 * s);
          ctx.lineTo(px + ox + 11 * s - i * 2, py + oy - 4 * s + i * 6 * s);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = biome.glow;
        ctx.beginPath(); ctx.arc(px + ox + 4, py + oy - 12 * s, 1.8, 0, 7); ctx.fill();
      }
    }
    if (ch === 'H') {                                    // hill with contour + peak
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px + S/2, py + S/2 + 8, 20, 10, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = biome.rock;
      ctx.beginPath(); ctx.moveTo(px + 12, py + 40); ctx.lineTo(px + 27, py + 13);
      ctx.lineTo(px + 42, py + 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(px + 22, py + 21); ctx.lineTo(px + 27, py + 13);
      ctx.lineTo(px + 32, py + 21); ctx.lineTo(px + 27, py + 24); ctx.closePath(); ctx.fill();
    }
    if (ch === 'U') {                                    // ruins: broken pillars
      ctx.fillStyle = biome.rock;
      ctx.fillRect(px + 10, py + 16, 8, 26); ctx.fillRect(px + 36, py + 24, 8, 18);
      ctx.fillRect(px + 8, py + 12, 12, 5); ctx.fillRect(px + 20, py + 40, 16, 6);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px + 14, py + 18); ctx.lineTo(px + 12, py + 34); ctx.stroke();
      ctx.fillStyle = biome.glow; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(G.time * 3 + x);
      ctx.beginPath(); ctx.arc(px + 40, py + 20, 2.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (ch === 'V') {                                    // ember vent
      ctx.fillStyle = '#3a241c'; ctx.fillRect(px + 4, py + 4, S - 8, S - 8);
      ctx.strokeStyle = '#ff6a22'; ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ff6a22'; ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 38); ctx.lineTo(px + 24, py + 26);
      ctx.lineTo(px + 30, py + 34); ctx.lineTo(px + 44, py + 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 16, py + 14); ctx.lineTo(px + 28, py + 24); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffb45e';
      ctx.beginPath(); ctx.arc(px + 27, py + 28, 3 + Math.sin(G.time * 5 + x * 3) * 1, 0, 7); ctx.fill();
    }
    if (ch === '#') {                                    // cliff wall
      ctx.fillStyle = biome.rock; ctx.fillRect(px, py, S, S);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.moveTo(px, py + S); ctx.lineTo(px + 18, py + 14);
      ctx.lineTo(px + 30, py + S); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px + 26, py + S); ctx.lineTo(px + 42, py + 8);
      ctx.lineTo(px + S, py + S); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(px, py, S, 4);
    }
    if (ch === 'S') {                                    // shrine
      ctx.fillStyle = '#cbb98e'; ctx.fillRect(px + 14, py + 34, 26, 8);
      ctx.fillRect(px + 18, py + 20, 5, 15); ctx.fillRect(px + 31, py + 20, 5, 15);
      ctx.beginPath(); ctx.moveTo(px + 12, py + 20); ctx.lineTo(px + 27, py + 8);
      ctx.lineTo(px + 42, py + 20); ctx.closePath(); ctx.fillStyle = '#8e2f26'; ctx.fill();
      ctx.fillStyle = '#ffe98a'; ctx.shadowColor = '#ffcf5e'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(px + 27, py + 28, 4, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    }
    if (ch === 'G') {                                    // ashen gate
      ctx.fillStyle = '#4a3430';
      ctx.fillRect(px + 8, py + 10, 9, 36); ctx.fillRect(px + 37, py + 10, 9, 36);
      ctx.fillRect(px + 6, py + 6, 42, 9);
      ctx.fillStyle = '#ff6a22'; ctx.shadowColor = '#ff6a22'; ctx.shadowBlur = 12;
      ctx.fillRect(px + 19, py + 16, 16, 30); ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd98a'; text('⚑', px + 27, py + 10, 15, '#ffd98a', 'center', true);
    }
    if (ch === '*') {                                    // ash field
      ctx.fillStyle = 'rgba(200,190,180,0.35)';
      for (let i = 0; i < 5; i++)
        ctx.beginPath(), ctx.arc(px + 8 + EF.tileHash(x, y, 30 + i) * 38,
          py + 10 + EF.tileHash(x, y, 40 + i) * 34, 4, 0, 7), ctx.fill();
    }
    if (ch === '.') {                                    // grass tufts / flowers
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const gx = px + 10 + EF.tileHash(x, y, 50 + i) * 34, gy = py + 34 + h2 * 12;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
        ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 9); ctx.stroke();
      }
      if (h1 > 0.72) { ctx.fillStyle = biome.glow;
        ctx.beginPath(); ctx.arc(px + 14 + h2 * 26, py + 14 + h1 * 20, 2.2, 0, 7); ctx.fill(); }
    }
    ctx.strokeStyle = 'rgba(20,12,10,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
  }

  function overlays() {
    const G = EF.G;
    const paint = (set, fill, stroke) => {
      for (const k of set) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = fill;
        ctx.fillRect(EF.BX + x * EF.TILE + 2, EF.BY + y * EF.TILE + 2, EF.TILE - 4, EF.TILE - 4);
        ctx.strokeStyle = stroke; ctx.lineWidth = 2;
        ctx.strokeRect(EF.BX + x * EF.TILE + 2, EF.BY + y * EF.TILE + 2, EF.TILE - 4, EF.TILE - 4);
      }
    };
    if (G.screen === 'deploy') {
      paint(new Set(EF.CHAPTERS[G.chapter].deploy.map(([x, y]) => EF.key(x, y))),
        'rgba(70,150,255,0.30)', 'rgba(140,200,255,0.9)');
    }
    if (G.screen === 'battle') {
      paint(G.attackTiles, 'rgba(255,60,50,0.26)', 'rgba(255,110,90,0.75)');
      paint(new Set(G.moveTiles.keys()), 'rgba(60,140,255,0.34)', 'rgba(150,210,255,0.95)');
      paint(G.targetTiles, 'rgba(255,170,40,0.42)', 'rgba(255,220,120,1)');
      if (G.pending && G.pending.target) {
        const t = G.pending.target, px = EF.BX + t.x * EF.TILE, py = EF.BY + t.y * EF.TILE;
        ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 3.5;
        ctx.strokeRect(px + 1, py + 1, EF.TILE - 2, EF.TILE - 2);
        text('🎯', px + EF.TILE - 9, py + 10, 15, '#fff', 'center');
      }
      if (G.hover && EF.inGrid(G.hover.x, G.hover.y)) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
        ctx.strokeRect(EF.BX + G.hover.x * EF.TILE + 1, EF.BY + G.hover.y * EF.TILE + 1,
          EF.TILE - 2, EF.TILE - 2);
      }
      const cx = EF.BX + G.cursor.x * EF.TILE, cy = EF.BY + G.cursor.y * EF.TILE;
      ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 2.5;
      const L = 11;
      for (const [ox, oy, dx, dy] of [[0,0,1,1],[EF.TILE,0,-1,1],[0,EF.TILE,1,-1],[EF.TILE,EF.TILE,-1,-1]]) {
        ctx.beginPath(); ctx.moveTo(cx + ox + dx * L, cy + oy);
        ctx.lineTo(cx + ox, cy + oy); ctx.lineTo(cx + ox, cy + oy + dy * L); ctx.stroke();
      }
    }
  }

  /* ---------- unit tokens ---------- */
  function unit(u) {
    const G = EF.G;
    let cx = EF.BX + u.x * EF.TILE + EF.TILE / 2 + (u.px || 0);
    let cy = EF.BY + u.y * EF.TILE + EF.TILE / 2 + (u.py || 0);
    if (u.lunge > 0 && u.lungeTx !== undefined) {
      const t = EF.tileCenter(u.lungeTx, u.lungeTy), k = Math.sin((0.3 - u.lunge) / 0.3 * Math.PI) * 0.32;
      cx += (t.x - cx) * k; cy += (t.y - cy) * k;
    }
    const bob = Math.sin(G.time * 3 + u.id * 1.7) * 1.6;
    const isCurrent = G.current === u, isInspect = G.inspect === u;
    /* ground shadow + side ring */
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 19, 17, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#5ec8ff' : u.side === 'npc' ? '#ffd98a' : '#ff6a5e';
    ctx.lineWidth = isCurrent ? 4 : 2.5;
    if (isCurrent) { ctx.shadowColor = '#ffe98a'; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.ellipse(cx, cy + 19, 18, 7, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    if (isInspect && !isCurrent) {
      ctx.strokeStyle = 'rgba(255,233,138,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(cx, cy + 19, 21, 8.5, 0, 0, 7); ctx.stroke();
    }
    /* cloak body */
    ctx.fillStyle = u.flash > 0 ? '#ffffff' : u.cloak;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16 + bob);
    ctx.quadraticCurveTo(cx + 15, cy - 6 + bob, cx + 13, cy + 18);
    ctx.quadraticCurveTo(cx, cy + 22, cx - 13, cy + 18);
    ctx.quadraticCurveTo(cx - 15, cy - 6 + bob, cx, cy - 16 + bob);
    ctx.fill();
    ctx.fillStyle = u.color;                              // chest sash / trim
    ctx.beginPath(); ctx.moveTo(cx - 9, cy + 2 + bob); ctx.lineTo(cx + 9, cy - 4 + bob);
    ctx.lineTo(cx + 9, cy + 2 + bob); ctx.lineTo(cx - 9, cy + 8 + bob); ctx.closePath(); ctx.fill();
    /* head + hood/horns/crown */
    ctx.fillStyle = u.skin;
    ctx.beginPath(); ctx.arc(cx, cy - 15 + bob, 8.5, 0, 7); ctx.fill();
    if (u.side === 'foe') {
      ctx.fillStyle = u.color;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(cx + s * 7, cy - 20 + bob);
        ctx.lineTo(cx + s * 14, cy - 30 + bob); ctx.lineTo(cx + s * 3, cy - 23 + bob);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(cx - 3, cy - 15 + bob, 1.7, 0, 7);
      ctx.arc(cx + 3, cy - 15 + bob, 1.7, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = u.color;
      ctx.beginPath(); ctx.arc(cx, cy - 17 + bob, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 9.5, cy - 18 + bob, 19, 3.5);
      ctx.fillStyle = '#2c1c14';
      ctx.beginPath(); ctx.arc(cx - 3, cy - 14 + bob, 1.4, 0, 7);
      ctx.arc(cx + 3, cy - 14 + bob, 1.4, 0, 7); ctx.fill();
    }
    if (u.boss) {                                          // crown
      ctx.fillStyle = '#ffd94c';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 24 + bob); ctx.lineTo(cx - 9, cy - 32 + bob);
      ctx.lineTo(cx - 4, cy - 26 + bob); ctx.lineTo(cx, cy - 34 + bob);
      ctx.lineTo(cx + 4, cy - 26 + bob); ctx.lineTo(cx + 9, cy - 32 + bob);
      ctx.lineTo(cx + 9, cy - 24 + bob); ctx.closePath(); ctx.fill();
    }
    /* weapon by class */
    ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const wx = cx + 13, wy = cy + 2 + bob;
    if (u.cls === 'longbow' || u.cls === 'spitter') {
      ctx.strokeStyle = '#9a7048'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy - 4, 13, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(wx + 4, wy - 16); ctx.lineTo(wx + 4, wy + 8); ctx.stroke();
    } else if (['embermage','tidecleric','runesmith','acolyte','vex'].includes(u.cls)) {
      ctx.strokeStyle = '#7a5836'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(wx, wy + 14); ctx.lineTo(wx + 3, wy - 16); ctx.stroke();
      ctx.fillStyle = u.color; ctx.shadowColor = u.color; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(wx + 3, wy - 19, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    } else if (u.cls === 'thornlancer' || u.cls === 'shade') {
      ctx.beginPath(); ctx.moveTo(wx - 4, wy + 16); ctx.lineTo(wx + 6, wy - 20); ctx.stroke();
      ctx.fillStyle = u.color;
      ctx.beginPath(); ctx.moveTo(wx + 6, wy - 26); ctx.lineTo(wx + 2, wy - 17);
      ctx.lineTo(wx + 10, wy - 17); ctx.closePath(); ctx.fill();
    } else if (u.side !== 'npc') {                         // sword / axe
      ctx.beginPath(); ctx.moveTo(wx - 3, wy + 8); ctx.lineTo(wx + 7, wy - 14); ctx.stroke();
      ctx.strokeStyle = '#c8a24c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx - 6, wy + 3); ctx.lineTo(wx + 2, wy + 9); ctx.stroke();
    }
    if (u.side === 'npc') {                                // Pell's lantern
      ctx.fillStyle = '#ffd98a'; ctx.shadowColor = '#ffcf5e'; ctx.shadowBlur = 16;
      rr(cx + 10, cy - 8 + bob, 11, 14, 3); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#6e5224'; ctx.lineWidth = 2; rr(cx + 10, cy - 8 + bob, 11, 14, 3); ctx.stroke();
    }
    /* class glyph badge */
    ctx.fillStyle = 'rgba(18,12,16,0.85)';
    ctx.beginPath(); ctx.arc(cx - 15, cy - 20 + bob, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = u.color; ctx.lineWidth = 1.8; ctx.stroke();
    text(u.glyph, cx - 15, cy - 19 + bob, 11, '#fff', 'center', true);
    /* HP bar + numbers */
    const bw = 44, bx = cx - bw / 2, by = cy + 24;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; rr(bx - 1, by - 1, bw + 2, 9, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxhp);
    ctx.fillStyle = frac > 0.5 ? '#5ed86a' : frac > 0.25 ? '#ffb45e' : '#ff5e4c';
    if (frac > 0) { rr(bx, by, bw * frac, 7, 3); ctx.fill(); }
    if (u.status.shield) { ctx.fillStyle = 'rgba(140,220,255,0.85)';
      rr(bx, by, bw * Math.min(1, u.status.shield / u.maxhp), 3, 2); ctx.fill(); }
    shadowText(u.hp + '', cx, by + 3.5, 10, '#fff', 'center', true);
    /* status icons */
    const sts = EF.statusList(u);
    sts.forEach((s, i) => text(EF.STATUS[s].icon, cx + 14 + i * 13, cy - 22 + bob, 12, '#fff', 'center'));
    if (isCurrent) text('▼', cx, cy - 38 + Math.sin(G.time * 5) * 3, 15, '#ffe98a', 'center', true);
  }

  function board() {
    const G = EF.G;
    ctx.save();
    if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake * 18,
                                   (Math.random() - 0.5) * G.shake * 14);
    panel(EF.BX - 8, EF.BY - 8, EF.COLS * EF.TILE + 16, EF.ROWS * EF.TILE + 16, '#241820');
    for (let y = 0; y < EF.ROWS; y++) for (let x = 0; x < EF.COLS; x++) tile(x, y);
    overlays();
    const sorted = G.units.filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
    for (const u of sorted) unit(u);
    for (const p of G.projectiles) {
      ctx.strokeStyle = p.color; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - (p.tx - p.x) * 0.08, p.y - (p.ty - p.y) * 0.08);
      ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill();
    }
    for (const p of G.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of G.floats) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
      shadowText(f.text, f.x, f.y - f.t * 34, f.big ? 21 : 15, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* Turn-order ribbon: current + upcoming activations, then next round. */
  function ribbon() {
    const G = EF.G, x0 = 24, y0 = 60;
    panel(x0, y0, 760, 44, 'rgba(24,16,22,0.94)');
    text('TURN ORDER', x0 + 12, y0 + 22, 13, '#c8a878', 'left', true);
    const order = [];
    if (G.current) order.push({ u: G.current, now: true });
    for (const u of G.queue) if (u.hp > 0) order.push({ u });
    const next = EF.buildQueue().filter(u => !order.some(o => o.u === u));
    let x = x0 + 104;
    const chip = (u, now, dim) => {
      if (x > x0 + 716) return false;
      ctx.globalAlpha = dim ? 0.45 : 1;
      ctx.fillStyle = now ? '#6e5224' : '#2c2028';
      rr(x, y0 + 9, 40, 29, 8); ctx.fill();
      ctx.strokeStyle = now ? '#ffe98a' : u.side === 'hero' ? '#5ec8ff' : '#ff6a5e';
      ctx.lineWidth = now ? 3 : 2; ctx.stroke();
      ctx.fillStyle = u.cloak; ctx.beginPath(); ctx.arc(x + 20, y0 + 19, 10, 0, 7); ctx.fill();
      text(u.glyph, x + 20, y0 + 19, 13, '#fff', 'center', true);
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x + 4, y0 + 32, 32, 4);
      ctx.fillStyle = '#5ed86a'; ctx.fillRect(x + 4, y0 + 32, 32 * Math.max(0, u.hp / u.maxhp), 4);
      if (now) text('▼ NOW', x + 20, y0 + 5, 9, '#ffe98a', 'center', true);
      ctx.globalAlpha = 1;
      x += 44; return true;
    };
    for (const o of order) if (!chip(o.u, o.now, false)) break;
    if (x <= x0 + 716 && next.length) {
      text('›', x + 2, y0 + 22, 18, '#c8a878', 'center', true); x += 14;
      for (const u of next) if (!chip(u, false, true)) break;
    }
  }

  function banner() {
    const G = EF.G; if (!G.banner) return;
    const t = G.banner.t, a = t < 0.15 ? t / 0.15 : t > 1.15 ? Math.max(0, 1 - (t - 1.15) / 0.3) : 1;
    ctx.globalAlpha = a;
    panel(240, 300, 400, 74, 'rgba(30,18,16,0.88)');
    shadowText(G.banner.text, 440, 337, 40, G.banner.color, 'center', true);
    ctx.globalAlpha = 1;
  }

  return { init, rr, panel, text, shadowText, board, ribbon, banner, tile, unit, F,
           get ctx() { return ctx; } };
})();
