/* Emberfall Tactics — grid.js
   Movement (Dijkstra over terrain costs, zone-of-control, unit blocking),
   attack-range bands, line-of-sight, flanking and path reconstruction. */
'use strict';
EF.passable = function (x, y, unit) {
  if (!EF.inGrid(x, y)) return false;
  if (EF.terrainAt(x, y).cost >= 99) return false;
  const occ = EF.unitAt(x, y);
  return !occ || occ === unit;
};
/* Zone of control: tiles beside a living foe of `unit`. Entering one ends
   the move there (classic tactics rule) unless it is the starting tile. */
EF.inZoC = function (x, y, unit) {
  return EF.G.units.some(u => u.hp > 0 && u.side !== unit.side && u.side !== 'npc' &&
    EF.manhattan(u.x, u.y, x, y) === 1);
};
/* Dijkstra flood: returns Map key -> {x,y,cost,prev} for every reachable tile. */
EF.reachable = function (unit) {
  const out = new Map(), start = EF.key(unit.x, unit.y);
  out.set(start, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift(), curKey = EF.key(cur.x, cur.y);
    if (out.get(curKey).cost < cur.cost) continue;
    const stopped = curKey !== start && EF.inZoC(cur.x, cur.y, unit);
    if (stopped) continue;                       // ZoC: may enter, not pass
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!EF.passable(nx, ny, unit)) continue;
      const occ = EF.unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + EF.terrainAt(nx, ny).cost;
      if (cost > unit.mov) continue;
      const k = EF.key(nx, ny);
      if (!out.has(k) || out.get(k).cost > cost) {
        out.set(k, { x: nx, y: ny, cost, prev: curKey });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  /* Allies may be passed through but not stopped upon. */
  for (const [k, node] of [...out]) {
    const occ = EF.unitAt(node.x, node.y);
    if (occ && occ !== unit) out.delete(k);
  }
  return out;
};
EF.pathTo = function (reach, x, y) {
  const path = []; let k = EF.key(x, y);
  while (k && reach.has(k)) { const n = reach.get(k); path.unshift({ x: n.x, y: n.y }); k = n.prev; }
  return path;
};
/* Range band tiles from a position (Manhattan ring between min and max).
   Hills extend max range by 1 for ranged units. */
EF.rangeBand = function (unit, x, y, minR, maxR) {
  const hillBonus = (maxR > 1 && EF.terrainChar(x, y) === 'H') ? 1 : 0;
  const out = new Set();
  for (let tx = 0; tx < EF.COLS; tx++) for (let ty = 0; ty < EF.ROWS; ty++) {
    const d = EF.manhattan(x, y, tx, ty);
    if (d >= minR && d <= maxR + hillBonus) out.add(EF.key(tx, ty));
  }
  return out;
};
EF.inRange = function (unit, tx, ty, minR, maxR) {
  const hillBonus = (maxR > 1 && EF.terrainChar(unit.x, unit.y) === 'H') ? 1 : 0;
  const d = EF.manhattan(unit.x, unit.y, tx, ty);
  return d >= minR && d <= maxR + hillBonus;
};
/* Attack tiles shown to the player: union of the weapon band from every
   reachable tile (so the red zone reads as "danger after moving"), while a
   direct attack still needs the target in band from the current tile. */
EF.threatTiles = function (unit, reach) {
  const out = new Set();
  const origins = reach && reach.size ? [...reach.values()] : [{ x: unit.x, y: unit.y }];
  for (const o of origins)
    for (const k of EF.rangeBand(unit, o.x, o.y, unit.rng[0], unit.rng[1])) out.add(k);
  for (const k of [...out]) { const [x, y] = k.split(',').map(Number);
    if (reach && reach.has(k)) out.delete(k); }
  return out;
};
/* Simple Bresenham line-of-sight: walls and forest block ranged shots
   beyond distance 2 (adjacent and short shots always land). */
EF.hasLoS = function (x1, y1, x2, y2) {
  if (EF.manhattan(x1, y1, x2, y2) <= 2) return true;
  let x = x1, y = y1; const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1; let err = dx - dy, guard = 40;
  while ((x !== x2 || y !== y2) && guard-- > 0) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === x2 && y === y2) break;
    const c = EF.terrainChar(x, y);
    if (c === '#' || c === 'F' || c === 'U') return false;
  }
  return true;
};
/* Flanking: allies of the attacker adjacent to the defender add hit/damage;
   a true pincer (ally on the opposite side) adds more. */
EF.flankBonus = function (attacker, defender) {
  let allies = 0, pincer = false;
  for (const u of EF.G.units) {
    if (u.hp <= 0 || u === attacker || u.side !== attacker.side) continue;
    if (EF.manhattan(u.x, u.y, defender.x, defender.y) === 1) {
      allies++;
      if (u.x - defender.x === -(attacker.x - defender.x) &&
          u.y - defender.y === -(attacker.y - defender.y)) pincer = true;
    }
  }
  return { allies, pincer, hit: allies * 6 + (pincer ? 8 : 0), dmg: allies + (pincer ? 2 : 0) };
};
EF.diamond = function (cx, cy, radius) {
  const out = [];
  for (let x = cx - radius; x <= cx + radius; x++)
    for (let y = cy - radius; y <= cy + radius; y++)
      if (EF.inGrid(x, y) && EF.manhattan(cx, cy, x, y) <= radius) out.push({ x, y });
  return out;
};
