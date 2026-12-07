// Wiesenschlange — meadow snake arena for GoodPlay (partner: Waldfreunde).
// Part 1 is the pure simulation (no DOM) so it can be unit-tested in Node:
//   const Sim = require('./snake.js').Sim   (module.exports is set when `module` exists)
(function () {
  'use strict';

  /* ======================================================================
     Pure simulation
     ====================================================================== */
  const R = 1200;                 // arena radius (world is 2400×2400)
  const STEP = 1 / 60;
  const MAX_FOOD = 250, FOOD_TARGET = 170, MAX_SNAKES = 12;
  const BASE_SPEED = 150, BOOST_MULT = 1.75, TURN = 3.4, BOT_TURN = 3.0;
  const WALL_MARGIN = 230;
  const PLAYER_SHIELD = 3, CALM_T = 15;   // spawn protection + calm bots right after the player (re)spawns        // bots steer home from here
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const radiusFor = len => 8 + Math.min(14, Math.sqrt(Math.max(1, len)) * 0.9);
  const spacingFor = len => radiusFor(len) * 0.86;

  // Spatial hash for circles. Buckets are reused between frames (no per-frame Map churn).
  function Hash(cell) {
    this.cell = cell; this.m = new Map(); this.used = [];
  }
  Hash.prototype.key = function (cx, cy) { return (cx + 4096) * 8192 + (cy + 4096); };
  Hash.prototype.clear = function () { for (let i = 0; i < this.used.length; i++) this.used[i].length = 0; this.used.length = 0; };
  Hash.prototype.insert = function (x, y, o) {
    const k = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell));
    let b = this.m.get(k); if (!b) { b = []; this.m.set(k, b); }
    if (!b.length) this.used.push(b);
    b.push(o);
  };
  // Calls fn(o) for every object in cells touching the circle (x,y,r). fn may return true to stop.
  Hash.prototype.query = function (x, y, r, fn) {
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const b = this.m.get(this.key(cx, cy)); if (!b) continue;
      for (let i = 0; i < b.length; i++) if (fn(b[i])) return true;
    }
    return false;
  };

  // Sample n points spaced `sp` apart along a polyline (px,py from index `start`, newest last = head).
  // Writes into out.x/out.y and returns the number of points placed (n+1 incl. head when path is long enough).
  function samplePath(px, py, start, sp, n, out) {
    let i = px.length - 1, ox = out.x, oy = out.y, cnt = 0;
    ox[0] = px[i]; oy[0] = py[i]; cnt = 1;
    let need = sp;                         // distance still to travel before next sample
    while (cnt <= n && i > start) {
      const ax = px[i], ay = py[i], bx = px[i - 1], by = py[i - 1];
      const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy);
      if (L >= need) {
        // place samples along this edge
        let t = need;
        while (t <= L && cnt <= n) { ox[cnt] = ax + dx * (t / L); oy[cnt] = ay + dy * (t / L); cnt++; t += sp; }
        need = t - L;
      } else need -= L;
      i--;
    }
    out.n = cnt; return cnt;
  }

  function Snake(id, o) {
    this.id = id; this.name = o.name || ''; this.bot = !!o.bot; this.skin = o.skin || 'meadow';
    this.alive = true; this.deathT = 0; this.respawnT = 0;
    this.kills = 0; this.maxLen = 0; this.score = 0;
    this.reset(o.x || 0, o.y || 0, o.ang || 0, o.len || 10, o.shield || 1.5);
  }
  Snake.prototype.reset = function (x, y, ang, len, shield) {
    this.x = x; this.y = y; this.ang = ang; this.target = ang; this.want = 0;
    this.len = len; this.maxLen = Math.max(this.maxLen, len);
    this.px = [x]; this.py = [y]; this.start = 0; this.pathLen = 0;
    this.segs = { x: new Array(64), y: new Array(64), n: 1 };
    this.boost = false; this.boostAcc = 0; this.shield = shield; this.alive = true;
    this.turnV = 0; this.lastAng = ang; this.aiT = 0; this.aiMode = 'wander'; this.aiTx = 0; this.aiTy = 0; this.aiBoost = 0;
    // pre-fill the path backwards so a fresh snake has a visible body
    const n = Math.ceil(len * spacingFor(len)) + 20;
    for (let i = 1; i <= n; i++) { this.px.unshift(x - Math.cos(ang) * i); this.py.unshift(y - Math.sin(ang) * i); }
    this.pathLen = n;
  };
  Snake.prototype.radius = function () { return radiusFor(this.len); };
  Snake.prototype.spacing = function () { return spacingFor(this.len); };
  Snake.prototype.segCount = function () { return Math.max(3, Math.floor(this.len)); };
  Snake.prototype.speed = function () { return BASE_SPEED * (this.boost ? BOOST_MULT : 1) * (this.bot ? 0.97 : 1); };

  function World(o) {
    o = o || {};
    this.rng = o.rng || Math.random;
    this.snakes = []; this.food = []; this.nextId = 1; this.time = 0;
    this.events = [];                                  // {type, ...} consumed by the renderer each frame
    this.hash = new Hash(64); this.fhash = new Hash(64);
    this.names = o.names || ['Bot'];
    this.skins = o.skins || ['meadow'];
    this.difficulty = 0;                                // 0..1, ramps with player length
    this.playerId = 0; this.foodValue = 0;
    this.decor = []; this.stonesInit();
  }
  World.prototype.stonesInit = function () {
    const r = this.rng;
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - 120); this.decor.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: 10 + r() * 16, k: i % 3 }); }
  };
  World.prototype.player = function () { return this.snakes[this.playerId] || null; };
  World.prototype.randomPoint = function (margin) {
    const a = this.rng() * TAU, d = Math.sqrt(this.rng()) * (R - (margin || 0));
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  World.prototype.farPoint = function (margin, fromX, fromY, minDist) {
    for (let k = 0; k < 20; k++) { const p = this.randomPoint(margin); const dx = p[0] - fromX, dy = p[1] - fromY; if (dx * dx + dy * dy > minDist * minDist) return p; }
    return this.randomPoint(margin);
  };
  // Point (inside margin) with the greatest distance to every living snake (head + body), excluding `skip`.
  World.prototype.safePoint = function (margin, skip, tries) {
    let best = null, bd = -1;
    for (let k = 0; k < (tries || 28); k++) {
      const p = k === 0 && !skip ? [0, 0] : this.randomPoint(margin);
      let md = 1e18;
      for (let i = 0; i < this.snakes.length; i++) {
        const o = this.snakes[i]; if (o === skip || !o.alive) continue;
        const g = o.segs, st = Math.max(1, Math.floor(g.n / 12));
        for (let j = 0; j < g.n; j += st) { const dx = g.x[j] - p[0], dy = g.y[j] - p[1], q = dx * dx + dy * dy; if (q < md) md = q; }
        const dx = o.x - p[0], dy = o.y - p[1]; const q = (dx * dx + dy * dy) * 0.6; if (q < md) md = q;   // heads count closer
      }
      if (md > bd) { bd = md; best = p; }
    }
    return best || this.randomPoint(margin);
  };
  World.prototype.addFood = function (x, y, v, kind, hue) {
    if (this.food.length >= MAX_FOOD) { // merge into the nearest existing food so value is never lost
      let best = null, bd = 1e18; for (let i = 0; i < this.food.length; i++) { const f = this.food[i], dx = f.x - x, dy = f.y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = f; } }
      if (best) { best.v += v; best.r = Math.min(14, best.r + 1); this.foodValue += v; }
      return null;
    }
    const d = Math.sqrt(x * x + y * y); if (d > R - 40) { x *= (R - 40) / d; y *= (R - 40) / d; }
    const f = { x, y, v, kind: kind || 'berry', r: kind === 'gold' ? 11 : kind === 'drop' ? 7 : v >= 3 ? 8 : 6, hue: hue == null ? Math.floor(this.rng() * 360) : hue, ph: this.rng() * TAU, vx: 0, vy: 0, t: 0 };
    this.food.push(f); this.foodValue += v; return f;
  };
  World.prototype.spawnFood = function (n) {
    for (let i = 0; i < n && this.food.length < MAX_FOOD; i++) {
      const p = this.randomPoint(60), r = this.rng();
      if (r < 0.015) this.addFood(p[0], p[1], 12, 'gold', 45);
      else if (r < 0.25) this.addFood(p[0], p[1], 3, 'seed', 30 + Math.floor(this.rng() * 30));
      else this.addFood(p[0], p[1], 1, 'berry', [345, 355, 10, 275, 205, 25][Math.floor(this.rng() * 6)]);
    }
  };
  World.prototype.addSnake = function (o) {
    const s = new Snake(this.nextId++, o); this.snakes.push(s); return s;
  };
  World.prototype.spawnBot = function (len) {
    const i = this.snakes.filter(s => s.bot).length;
    const p = this.randomPoint(300);
    const pl = this.player();
    const pt = pl && pl.alive ? this.farPoint(300, pl.x, pl.y, this.time - (pl.spawnT || 0) < 15 ? 650 : 350) : p;
    return this.addSnake({ bot: true, name: this.names[i % this.names.length], skin: this.skins[(i * 3 + 1) % this.skins.length], x: pt[0], y: pt[1], ang: this.rng() * TAU, len: len || 8 + Math.floor(this.rng() * 12), shield: 1.5 });
  };
  World.prototype.setup = function (o) {
    o = o || {};
    this.snakes.length = 0; this.food.length = 0; this.foodValue = 0; this.time = 0; this.events.length = 0;
    const pl = this.addSnake({ bot: false, name: o.playerName || 'Du', skin: o.skin || 'meadow', x: 0, y: 0, ang: -Math.PI / 2, len: 10, shield: PLAYER_SHIELD });
    this.playerId = this.snakes.indexOf(pl); pl.spawnT = 0;
    const nb = clamp(o.bots || 10, 1, MAX_SNAKES - 1);
    for (let i = 0; i < nb; i++) this.spawnBot();
    this.spawnFood(FOOD_TARGET);
    return pl;
  };

  // Respawn a dead snake (bots automatically, the player via explicit call).
  World.prototype.respawn = function (s, x, y, len, shield) {
    const isPl = s === this.player();
    const p = isPl && x != null && x !== 0 && y !== 0 ? this.safeNear(s, x, y) : (x == null) ? (isPl ? this.safePoint(320, s) : this.farPoint(300, this.player() ? this.player().x : 0, this.player() ? this.player().y : 0, 400)) : [x, y];
    if (isPl) s.spawnT = this.time;
    // keep inside the arena
    const d = Math.sqrt(p[0] * p[0] + p[1] * p[1]); if (d > R - 260) { p[0] *= (R - 260) / d; p[1] *= (R - 260) / d; }
    s.reset(p[0], p[1], Math.atan2(-p[1], -p[0]) + (this.rng() - 0.5), len || 8 + Math.floor(this.rng() * 12), shield == null ? 1.5 : shield);
  };

  // A respawn point near (x,y) that keeps clear of other snakes; falls back to the safest point in the arena.
  World.prototype.safeNear = function (s, x, y) {
    let best = [x, y], bd = -1;
    for (let k = 0; k < 24; k++) {
      const a = this.rng() * TAU, d = k === 0 ? 0 : 120 + this.rng() * 420; let px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const dd = Math.sqrt(px * px + py * py); if (dd > R - 300) { px *= (R - 300) / dd; py *= (R - 300) / dd; }
      let md = 1e18;
      for (let i = 0; i < this.snakes.length; i++) { const o = this.snakes[i]; if (o === s || !o.alive) continue; const g = o.segs, st = Math.max(1, Math.floor(g.n / 12)); for (let j = 0; j < g.n; j += st) { const qx = g.x[j] - px, qy = g.y[j] - py, q = qx * qx + qy * qy; if (q < md) md = q; } }
      if (md > bd) { bd = md; best = [px, py]; }
      if (md > 300 * 300) break;
    }
    return best;
  };

  // Kill a snake: its length is dropped as food along the body (value conserved: sum == floor(len)).
  World.prototype.kill = function (s, killer, cause) {
    if (!s.alive) return;
    s.alive = false; s.deathT = this.time; s.respawnT = 3; s.boost = false;
    const n = s.segs.n, total = Math.max(3, Math.floor(s.len));
    const pieces = Math.max(1, Math.min(Math.ceil(total / 2), MAX_FOOD - this.food.length + 8));
    const skinHue = { meadow: 110, stripes: 35, dots: 205, gradient: 300, autumn: 20, berry: 285, night: 240, gold: 48 }[s.skin] || 110;
    let left = total;
    for (let i = 0; i < pieces; i++) {
      const v = i === pieces - 1 ? left : Math.min(left, Math.ceil(total / pieces)); left -= v; if (v <= 0) break;
      const k = Math.floor(i * (n - 1) / Math.max(1, pieces - 1));
      const jx = (this.rng() - 0.5) * 10, jy = (this.rng() - 0.5) * 10;
      this.addFood(s.segs.x[k] + jx, s.segs.y[k] + jy, v, 'drop', skinHue);
    }
    if (left > 0) this.addFood(s.x, s.y, left, 'drop', skinHue);
    if (killer && killer !== s) { killer.kills++; }
    this.events.push({ type: 'death', id: s.id, x: s.x, y: s.y, r: s.radius(), killer: killer ? killer.id : 0, cause: cause || 'body', bot: s.bot, hue: skinHue, name: s.name, killerName: killer ? killer.name : '' });
  };

  // ---- bot steering -------------------------------------------------------
  World.prototype.steerBot = function (s, dt) {
    const d = Math.sqrt(s.x * s.x + s.y * s.y);
    s.aiT -= dt;
    const pl = this.player();
    const diff = this.difficulty;
    // 1) hedge avoidance has absolute priority
    if (d > R - WALL_MARGIN) {
      const home = Math.atan2(-s.y, -s.x);
      // bias the turn toward the direction we're already heading so we curve along the edge
      const dd = angDiff(s.ang, home);
      s.target = home + (dd > 0 ? -0.35 : 0.35) * Math.max(0, 1 - (d - (R - WALL_MARGIN)) / WALL_MARGIN);
      s.boost = false; s.aiMode = 'wall'; s.aiT = Math.min(s.aiT, 0.3);
      return;
    }
    // 2) look ahead for other snakes' bodies
    const look = 70 + s.speed() * 0.35, r = s.radius();
    const ax = s.x + Math.cos(s.ang) * look, ay = s.y + Math.sin(s.ang) * look;
    let danger = null, bd = 1e9;
    this.hash.query(ax, ay, r + 50, o => { if (o.s === s || !o.s.alive) return false; const dx = o.x - ax, dy = o.y - ay, q = dx * dx + dy * dy; if (q < bd) { bd = q; danger = o; } return false; });
    if (danger && bd < (r + danger.s.radius() + 40) * (r + danger.s.radius() + 40)) {
      const away = Math.atan2(ay - danger.y, ax - danger.x);
      const side = angDiff(s.ang, away) >= 0 ? 1 : -1;
      s.target = s.ang + side * 1.4; s.boost = false; s.aiMode = 'dodge'; s.aiT = Math.min(s.aiT, 0.25);
      return;
    }
    // 2b) calm phase after the player spawns: keep clear of the player's head and path
    const calm = pl && pl.alive && this.time - (pl.spawnT || 0) < CALM_T;
    if (calm) {
      const fx = pl.x + Math.cos(pl.ang) * 160, fy = pl.y + Math.sin(pl.ang) * 160;
      const dx = s.x - fx, dy = s.y - fy, q = dx * dx + dy * dy, hx = s.x - pl.x, hy = s.y - pl.y;
      if (q < 340 * 340 || hx * hx + hy * hy < 300 * 300) { s.target = Math.atan2(dy, dx); s.boost = false; s.aiMode = 'yield'; s.aiT = Math.min(s.aiT, 0.3); if (s.aiMode === 'cut') s.aiMode = 'wander'; return; }
      if (s.aiMode === 'cut') { s.aiMode = 'wander'; s.aiT = 0; }
    }
    // 3) pick a behaviour when the current one expires
    if (s.aiT <= 0) {
      const r0 = this.rng();
      if (pl && pl.alive && !pl.shield && !calm && r0 < 0.12 + diff * 0.35 && s.len > 15) {
        // cut in front of the player
        const lead = 90 + diff * 120;
        s.aiTx = pl.x + Math.cos(pl.ang) * lead; s.aiTy = pl.y + Math.sin(pl.ang) * lead;
        s.aiMode = 'cut'; s.aiT = 1.2 + this.rng() * 1.2; s.aiBoost = this.rng() < 0.4 + diff * 0.5 ? 0.8 : 0;
      } else if (r0 < 0.75) {
        // nearest food within reach
        let best = null, bq = 320 * 320;
        this.fhash.query(s.x, s.y, 320, f => { const dx = f.x - s.x, dy = f.y - s.y, q = dx * dx + dy * dy; const w = q / (f.v >= 3 ? 2.5 : 1); if (w < bq) { bq = w; best = f; } return false; });
        if (best) { s.aiTx = best.x; s.aiTy = best.y; s.aiMode = 'food'; s.aiT = 0.6 + this.rng() * 0.8; }
        else { const p = this.randomPoint(380); s.aiTx = p[0]; s.aiTy = p[1]; s.aiMode = 'wander'; s.aiT = 1.5 + this.rng() * 2; }
        s.aiBoost = 0;
      } else {
        const p = this.randomPoint(380); s.aiTx = p[0]; s.aiTy = p[1]; s.aiMode = 'wander'; s.aiT = 1.5 + this.rng() * 2; s.aiBoost = 0;
      }
    }
    if (s.aiMode === 'cut' && pl && pl.alive) { const lead = 90 + diff * 120; s.aiTx = pl.x + Math.cos(pl.ang) * lead; s.aiTy = pl.y + Math.sin(pl.ang) * lead; }
    s.target = Math.atan2(s.aiTy - s.y, s.aiTx - s.x);
    s.boost = s.aiBoost > 0 && s.len > 14; if (s.aiBoost > 0) s.aiBoost -= dt;
  };

  // ---- one fixed step -----------------------------------------------------
  World.prototype.step = function (dt) {
    dt = dt || STEP; this.time += dt;
    const pl = this.player();
    this.difficulty = pl ? clamp((pl.len - 20) / 220, 0, 1) : 0;

    // rebuild hashes
    this.hash.clear(); this.fhash.clear();
    for (let i = 0; i < this.snakes.length; i++) {
      const s = this.snakes[i]; if (!s.alive) continue;
      const g = s.segs; for (let k = 0; k < g.n; k++) this.hash.insert(g.x[k], g.y[k], { x: g.x[k], y: g.y[k], s, k });
    }
    for (let i = 0; i < this.food.length; i++) this.fhash.insert(this.food[i].x, this.food[i].y, this.food[i]);

    // steer + move
    for (let i = 0; i < this.snakes.length; i++) {
      const s = this.snakes[i];
      if (!s.alive) { if (s.bot) { s.respawnT -= dt; if (s.respawnT <= 0) this.respawn(s); } continue; }
      if (s.bot) this.steerBot(s, dt);
      if (s.shield > 0) s.shield = Math.max(0, s.shield - dt);
      const tr = (s.bot ? BOT_TURN : TURN) * (s.boost ? 0.9 : 1) * dt;
      const dd = angDiff(s.ang, s.target);
      s.ang += clamp(dd, -tr, tr);
      s.turnV = lerp(s.turnV, clamp(dd, -tr, tr) / dt, 0.25);
      if (s.boost && s.len > 10) {
        s.boostAcc += dt;
        if (s.boostAcc >= 0.45) { // boost burns length and leaves a crumb behind the tail
          s.boostAcc -= 0.45; s.len -= 1;
          const g = s.segs, k = g.n - 1; this.addFood(g.x[k], g.y[k], 1, 'drop', { meadow: 110, stripes: 35, dots: 205, gradient: 300, autumn: 20, berry: 285, night: 240, gold: 48 }[s.skin] || 110);
          this.events.push({ type: 'crumb', x: g.x[k], y: g.y[k] });
        }
      } else if (s.boost) s.boost = false;
      const sp = s.speed();
      s.x += Math.cos(s.ang) * sp * dt; s.y += Math.sin(s.ang) * sp * dt;
      // path buffer
      const lx = s.px[s.px.length - 1], ly = s.py[s.py.length - 1];
      const mdx = s.x - lx, mdy = s.y - ly, moved = Math.sqrt(mdx * mdx + mdy * mdy);
      s.px.push(s.x); s.py.push(s.y); s.pathLen += moved;
      const need = (s.segCount() + 2) * s.spacing();
      while (s.pathLen > need && s.px.length - s.start > 2) {
        const ax = s.px[s.start], ay = s.py[s.start], bx = s.px[s.start + 1], by = s.py[s.start + 1];
        const L = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
        if (s.pathLen - L < need) break;
        s.pathLen -= L; s.start++;
      }
      if (s.start > 400) { s.px.splice(0, s.start); s.py.splice(0, s.start); s.start = 0; }
      // body samples
      const n = s.segCount();
      if (s.segs.x.length < n + 2) { s.segs.x.length = n + 34; s.segs.y.length = n + 34; }
      samplePath(s.px, s.py, s.start, s.spacing(), n, s.segs);
      s.maxLen = Math.max(s.maxLen, s.len);
    }

    // food: drift toward nearby heads and get eaten
    for (let i = this.food.length - 1; i >= 0; i--) {
      const f = this.food[i]; f.t += dt;
      let eaten = null;
      for (let j = 0; j < this.snakes.length; j++) {
        const s = this.snakes[j]; if (!s.alive) continue;
        const r = s.radius(), dx = s.x - f.x, dy = s.y - f.y, q = dx * dx + dy * dy, pull = (r * 2.6) * (r * 2.6);
        if (q < (r + f.r) * (r + f.r)) { eaten = s; break; }
        if (q < pull) { const d = Math.sqrt(q) || 1, k = (1 - d / Math.sqrt(pull)) * 420 * dt; f.x += dx / d * k; f.y += dy / d * k; }
      }
      if (eaten) {
        eaten.len += eaten.bot ? f.v * 0.75 : f.v; this.foodValue -= f.v;   // bots digest a little less so the field stays beatable
        this.events.push({ type: 'eat', id: eaten.id, x: f.x, y: f.y, v: f.v, kind: f.kind, hue: f.hue, bot: eaten.bot });
        const last = this.food.pop(); if (i < this.food.length) this.food[i] = last;
      }
    }
    if (this.food.length < FOOD_TARGET) this.spawnFood(Math.min(4, FOOD_TARGET - this.food.length));

    // collisions: head vs other bodies, head vs hedge
    for (let i = 0; i < this.snakes.length; i++) {
      const s = this.snakes[i]; if (!s.alive) continue;
      const r = s.radius();
      if (s.x * s.x + s.y * s.y > (R - r) * (R - r)) { this.kill(s, null, 'hedge'); continue; }   // the hedge ignores shields
      if (s.shield > 0) continue;
      let killer = null;
      this.hash.query(s.x, s.y, r + 24, o => {
        if (o.s === s || !o.s.alive || o.s.shield > 0) return false;
        const rr = r * 0.8 + o.s.radius() * 0.9, dx = o.x - s.x, dy = o.y - s.y;
        if (dx * dx + dy * dy < rr * rr) { killer = o.s; return true; }
        return false;
      });
      if (killer) this.kill(s, killer, 'body');
    }
  };

  World.prototype.ranking = function () {
    return this.snakes.filter(s => s.alive || !s.bot).slice().sort((a, b) => b.len - a.len);
  };
  World.prototype.rankOf = function (s) { const r = this.ranking(); return r.indexOf(s) + 1; };
  World.prototype.totalFoodValue = function () { let v = 0; for (let i = 0; i < this.food.length; i++) v += this.food[i].v; return v; };

  const Sim = { PLAYER_SHIELD, CALM_T, R, STEP, MAX_FOOD, FOOD_TARGET, MAX_SNAKES, TURN, WALL_MARGIN, Hash, World, Snake, samplePath, radiusFor, spacingFor, angDiff, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = { Sim };
  if (typeof window !== 'undefined') window.SnakeSim = Sim;
  if (typeof Games === 'undefined') return;

  /* ======================================================================
     Game registration (browser only)
     ====================================================================== */
  const esc = s => UI.escapeHtml(s);
  const NAMES = {
    de: ['Fritzi', 'Lotta', 'Mo', 'Kiwi', 'Bruno', 'Pia', 'Hummel', 'Juri', 'Nele', 'Oskar', 'Tilda', 'Finn'],
    en: ['Fritzi', 'Lotta', 'Mo', 'Kiwi', 'Bruno', 'Pia', 'Bumble', 'Yuri', 'Nellie', 'Oscar', 'Tilda', 'Finn'],
    ru: ['Фрици', 'Лотта', 'Мо', 'Киви', 'Бруно', 'Пия', 'Шмель', 'Юра', 'Неля', 'Оскар', 'Тильда', 'Финн'],
    uk: ['Фріці', 'Лотта', 'Мо', 'Ківі', 'Бруно', 'Пія', 'Джміль', 'Юрко', 'Неля', 'Оскар', 'Тільда', 'Фінн']
  };
  const S = Kit.strings({
    de: {
      tagline: 'Wachse, weiche aus, schneide Rivalen den Weg ab – auf der großen Wiese.', kicker: 'Arena-Hit',
      play: 'Spielen', endless: 'Endlos', match: '3-Min-Match', daily: 'Tageslauf', dailyDone: 'Heute geschafft ✓', modes: 'Modus', skins: 'Haut',
      length: 'Länge', kills: 'Treffer', rank: 'Platz', time: 'Zeit', best: 'Rekord', you: 'Du', leader: 'Du bist Nr. 1!', boost: 'Turbo',
      died: 'Erwischt!', byHedge: 'Du bist in die Hecke gerauscht.', byBody: '{n} hat dich erwischt.', secondLife: 'Zweites Leben', secondLifeSub: 'Anzeige ansehen – halbe Länge zurück', giveUp: 'Lauf beenden',
      paused: 'Pause', resume: 'Weiter', newBest: 'Neuer Rekord!', matchOver: 'Match vorbei', place: 'Platz {n} von {m}', won: 'Match gewonnen!', maxLen: 'Max. Länge', runEnd: 'Lauf beendet',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ Hecke', skinNew: 'Neue Haut: {n}', locked: 'Gesperrt', unlockLen: 'Länge {n}', unlockKills: '{n} Treffer in einem Lauf', unlockKillsTotal: '{n} Treffer gesamt', unlockWin: 'Ein Match gewinnen',
      hint: 'Finger irgendwo auflegen und lenken · Turbo-Knopf rechts oder doppelt tippen · Tastatur: Pfeile/WASD, Leertaste',
      rulesT: 'Regeln', rulesHtml: '<ul><li>Lenke deine Schlange über die Wiese und sammle Beeren und Samen – jede macht dich länger.</li><li>Trifft dein Kopf den Körper einer anderen Schlange oder die Hecke, ist der Lauf vorbei. Trifft eine andere Schlange <b>dich</b>, zerfällt sie zu Futter.</li><li><b>Turbo</b> macht schnell, kostet aber Länge.</li><li>Nach dem Start (und nach einem zweiten Leben) bist du 3 s geschützt – leuchtender Schild. Die Gegner sind Computer-Bots.</li><li><b>Endlos:</b> so lang wie möglich werden. <b>3-Min-Match:</b> wer am Ende am längsten ist, gewinnt. <b>Tageslauf:</b> ein Match mit festem Startfeld, einmal am Tag.</li><li>Sterne: 1 pro 50 Länge (max. 20), +10 für ein gewonnenes Match. Häute werden durch Erfolge freigeschaltet, nie gekauft.</li></ul>',
      sk_meadow: 'Wiese', sk_stripes: 'Streifen', sk_dots: 'Tupfen', sk_gradient: 'Abendrot', sk_autumn: 'Herbstlaub', sk_berry: 'Beere', sk_night: 'Nacht', sk_gold: 'Gold',
      b100: 'Hundert lang', bfirst: 'Wiesenkönig'
    },
    en: {
      tagline: 'Grow, dodge and cut off rivals on the big meadow.', kicker: 'Arena hit',
      play: 'Play', endless: 'Endless', match: '3-min match', daily: 'Daily run', dailyDone: 'Done today ✓', modes: 'Mode', skins: 'Skin',
      length: 'Length', kills: 'Takedowns', rank: 'Rank', time: 'Time', best: 'Best', you: 'You', leader: "You're #1!", boost: 'Boost',
      died: 'Caught!', byHedge: 'You crashed into the hedge.', byBody: '{n} got you.', secondLife: 'Second life', secondLifeSub: 'Watch an ad – come back with half your length', giveUp: 'End run',
      paused: 'Paused', resume: 'Resume', newBest: 'New best!', matchOver: 'Match over', place: 'Rank {n} of {m}', won: 'Match won!', maxLen: 'Max length', runEnd: 'Run over',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ hedge', skinNew: 'New skin: {n}', locked: 'Locked', unlockLen: 'Length {n}', unlockKills: '{n} takedowns in one run', unlockKillsTotal: '{n} takedowns total', unlockWin: 'Win a match',
      hint: 'Touch anywhere and steer · boost button on the right or double tap · keyboard: arrows/WASD, Space',
      rulesT: 'Rules', rulesHtml: '<ul><li>Steer your snake across the meadow and collect berries and seeds – each one makes you longer.</li><li>If your head hits another snake’s body or the hedge, the run is over. If another snake hits <b>you</b>, it bursts into food.</li><li><b>Boost</b> is fast but costs length.</li><li>After spawning (and after a second life) you are shielded for 3 s – glowing shield. All opponents are computer bots.</li><li><b>Endless:</b> get as long as you can. <b>3-min match:</b> longest snake at the end wins. <b>Daily run:</b> a match with a fixed field, once per day.</li><li>Stars: 1 per 50 length (max 20), +10 for winning a match. Skins are unlocked by achievements, never bought.</li></ul>',
      sk_meadow: 'Meadow', sk_stripes: 'Stripes', sk_dots: 'Dots', sk_gradient: 'Sunset', sk_autumn: 'Autumn leaves', sk_berry: 'Berry', sk_night: 'Night', sk_gold: 'Gold',
      b100: 'Hundred long', bfirst: 'Meadow king'
    },
    ru: {
      tagline: 'Расти, уворачивайся и подрезай соперников на большом лугу.', kicker: 'Хит арены',
      play: 'Играть', endless: 'Бесконечный', match: 'Матч 3 мин', daily: 'Заезд дня', dailyDone: 'Сегодня пройден ✓', modes: 'Режим', skins: 'Окрас',
      length: 'Длина', kills: 'Сбито', rank: 'Место', time: 'Время', best: 'Рекорд', you: 'Ты', leader: 'Ты №1!', boost: 'Ускорение',
      died: 'Попался!', byHedge: 'Ты влетел в изгородь.', byBody: 'Тебя подрезали: {n}.', secondLife: 'Вторая жизнь', secondLifeSub: 'Посмотреть рекламу — вернуться с половиной длины', giveUp: 'Закончить',
      paused: 'Пауза', resume: 'Продолжить', newBest: 'Новый рекорд!', matchOver: 'Матч окончен', place: 'Место {n} из {m}', won: 'Матч выигран!', maxLen: 'Макс. длина', runEnd: 'Заезд окончен',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ изгородь', skinNew: 'Новый окрас: {n}', locked: 'Закрыто', unlockLen: 'Длина {n}', unlockKills: '{n} побед за заезд', unlockKillsTotal: '{n} побед всего', unlockWin: 'Выиграть матч',
      hint: 'Коснись экрана и веди · кнопка ускорения справа или двойное касание · клавиатура: стрелки/WASD, пробел',
      rulesT: 'Правила', rulesHtml: '<ul><li>Веди змейку по лугу и собирай ягоды и семена — каждое делает тебя длиннее.</li><li>Если голова врезается в тело другой змейки или в изгородь — заезд окончен. Если другая змейка врезается в <b>тебя</b>, она рассыпается в еду.</li><li><b>Ускорение</b> быстрое, но стоит длины.</li><li>После старта (и после второй жизни) ты защищён 3 с — светящийся щит. Все соперники — компьютерные боты.</li><li><b>Бесконечный:</b> стань как можно длиннее. <b>Матч 3 мин:</b> побеждает самая длинная змейка в конце. <b>Заезд дня:</b> матч с фиксированным полем, раз в день.</li><li>Звёзды: 1 за каждые 50 длины (макс. 20), +10 за выигранный матч. Окрасы открываются достижениями, никогда не покупаются.</li></ul>',
      sk_meadow: 'Луг', sk_stripes: 'Полоски', sk_dots: 'Горошек', sk_gradient: 'Закат', sk_autumn: 'Осень', sk_berry: 'Ягода', sk_night: 'Ночь', sk_gold: 'Золото',
      b100: 'Сотня в длину', bfirst: 'Король луга'
    },
    uk: {
      tagline: 'Рости, ухиляйся та підрізай суперників на великому лузі.', kicker: 'Хіт арени',
      play: 'Грати', endless: 'Безкінечний', match: 'Матч 3 хв', daily: 'Заїзд дня', dailyDone: 'Сьогодні пройдено ✓', modes: 'Режим', skins: 'Забарвлення',
      length: 'Довжина', kills: 'Збито', rank: 'Місце', time: 'Час', best: 'Рекорд', you: 'Ти', leader: 'Ти №1!', boost: 'Прискорення',
      died: 'Упіймали!', byHedge: 'Ти влетів у живопліт.', byBody: 'Тебе підрізали: {n}.', secondLife: 'Друге життя', secondLifeSub: 'Переглянути рекламу — повернутися з половиною довжини', giveUp: 'Завершити',
      paused: 'Пауза', resume: 'Продовжити', newBest: 'Новий рекорд!', matchOver: 'Матч завершено', place: 'Місце {n} з {m}', won: 'Матч виграно!', maxLen: 'Макс. довжина', runEnd: 'Заїзд завершено',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ живопліт', skinNew: 'Нове забарвлення: {n}', locked: 'Закрито', unlockLen: 'Довжина {n}', unlockKills: '{n} перемог за заїзд', unlockKillsTotal: '{n} перемог загалом', unlockWin: 'Виграти матч',
      hint: 'Торкнися екрана й керуй · кнопка прискорення праворуч або подвійний дотик · клавіатура: стрілки/WASD, пробіл',
      rulesT: 'Правила', rulesHtml: '<ul><li>Веди змійку лугом і збирай ягоди та насіння — кожне робить тебе довшим.</li><li>Якщо голова влучає в тіло іншої змійки або в живопліт — заїзд завершено. Якщо інша змійка влучає в <b>тебе</b>, вона розсипається на їжу.</li><li><b>Прискорення</b> швидке, але коштує довжини.</li><li>Після старту (і після другого життя) ти захищений 3 с — сяйливий щит. Усі суперники — комп’ютерні боти.</li><li><b>Безкінечний:</b> стань якнайдовшим. <b>Матч 3 хв:</b> перемагає найдовша змійка наприкінці. <b>Заїзд дня:</b> матч із фіксованим полем, раз на день.</li><li>Зірки: 1 за кожні 50 довжини (макс. 20), +10 за виграний матч. Забарвлення відкриваються досягненнями, їх ніколи не купують.</li></ul>',
      sk_meadow: 'Луг', sk_stripes: 'Смужки', sk_dots: 'Горошок', sk_gradient: 'Захід', sk_autumn: 'Осінь', sk_berry: 'Ягода', sk_night: 'Ніч', sk_gold: 'Золото',
      b100: 'Сотня завдовжки', bfirst: 'Король луки'
    }
  });

  function thumb() {
    return `<defs><linearGradient id="snT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe08a"/><stop offset="1" stop-color="#4caf50"/></linearGradient></defs>
      <rect width="160" height="80" fill="url(#snT)"/>
      <circle cx="22" cy="18" r="3" fill="#fff" opacity=".8"/><circle cx="140" cy="60" r="3" fill="#fff" opacity=".8"/><circle cx="120" cy="14" r="2.5" fill="#ff8fa3"/>
      <circle cx="40" cy="62" r="4" fill="#e11d48"/><circle cx="130" cy="30" r="4" fill="#7c3aed"/><circle cx="105" cy="66" r="5" fill="#f59e0b"/>
      <path d="M18 50 C 40 20, 70 20, 90 40 S 130 60, 148 36" fill="none" stroke="#1d6b2f" stroke-width="18" stroke-linecap="round" opacity=".35" transform="translate(0,4)"/>
      <path d="M18 50 C 40 20, 70 20, 90 40 S 130 60, 148 36" fill="none" stroke="#2f8f3f" stroke-width="18" stroke-linecap="round"/>
      <path d="M18 50 C 40 20, 70 20, 90 40 S 130 60, 148 36" fill="none" stroke="#5fbf5a" stroke-width="10" stroke-linecap="round"/>
      <circle cx="148" cy="36" r="11" fill="#5fbf5a" stroke="#2f8f3f" stroke-width="2"/>
      <circle cx="152" cy="31" r="3.4" fill="#fff"/><circle cx="153" cy="31" r="1.7" fill="#17202b"/><circle cx="152" cy="41" r="3.4" fill="#fff"/><circle cx="153" cy="41" r="1.7" fill="#17202b"/>`;
  }
  function art() {
    const body = 'M28 118 C 60 60, 110 50, 150 85 S 220 130, 262 92 S 300 60, 300 60';
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="snA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ef9c"/><stop offset=".55" stop-color="#6ccf63"/><stop offset="1" stop-color="#3c9a46"/></linearGradient>
        <radialGradient id="snG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7c2"/><stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
        <radialGradient id="snB" cx=".4" cy=".35" r=".6"><stop offset="0" stop-color="#ff8fa3"/><stop offset="1" stop-color="#c2104a"/></radialGradient>
        <linearGradient id="snS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6a742"/><stop offset="1" stop-color="#ff7eb3"/></linearGradient>
      </defs>
      <rect width="320" height="170" fill="url(#snA)"/>
      <g opacity=".22" fill="#fff"><circle cx="40" cy="30" r="2.5"/><circle cx="90" cy="18" r="2"/><circle cx="250" cy="22" r="2.5"/><circle cx="300" cy="140" r="2"/><circle cx="200" cy="150" r="2.4"/></g>
      <g fill="#2a6b33" opacity=".55"><ellipse cx="18" cy="160" rx="34" ry="14"/><ellipse cx="60" cy="166" rx="30" ry="12"/><ellipse cx="300" cy="10" rx="40" ry="16"/><ellipse cx="260" cy="4" rx="30" ry="14"/><ellipse cx="310" cy="164" rx="36" ry="14"/></g>
      <g fill="#1f5a2a" opacity=".5"><ellipse cx="34" cy="168" rx="26" ry="10"/><ellipse cx="282" cy="2" rx="26" ry="10"/></g>
      <ellipse cx="70" cy="40" rx="12" ry="8" fill="#8d9aa5"/><ellipse cx="66" cy="37" rx="7" ry="4" fill="#b8c2cb"/>
      <g><circle cx="230" cy="148" r="11" fill="url(#snG)"/><circle cx="230" cy="148" r="5" fill="#ffd166"/><circle cx="228" cy="146" r="1.8" fill="#fff"/></g>
      <g><circle cx="40" cy="80" r="9" fill="url(#snG)"/><circle cx="40" cy="80" r="4.5" fill="url(#snB)"/></g>
      <g><circle cx="300" cy="120" r="9" fill="url(#snG)"/><circle cx="300" cy="120" r="4.5" fill="#7c3aed"/></g>
      <g><circle cx="180" cy="30" r="9" fill="url(#snG)"/><circle cx="180" cy="30" r="4.5" fill="url(#snB)"/></g>
      <g fill="#ff8fa3"><circle cx="120" cy="150" r="3.5"/><circle cx="126" cy="146" r="3.5"/><circle cx="118" cy="144" r="3.5"/><circle cx="123" cy="141" r="3.5"/><circle cx="121.5" cy="145.5" r="2" fill="#ffd166"/></g>
      <g fill="#fff"><circle cx="270" cy="56" r="3"/><circle cx="275" cy="52" r="3"/><circle cx="268" cy="50" r="3"/><circle cx="273" cy="47" r="3"/><circle cx="271.5" cy="51.5" r="1.8" fill="#ffd166"/></g>
      <path d="M90 140 C 120 90, 160 100, 190 130" fill="none" stroke="#2366b8" stroke-width="14" stroke-linecap="round" opacity=".9"/>
      <path d="M90 140 C 120 90, 160 100, 190 130" fill="none" stroke="#4ea3e6" stroke-width="8" stroke-linecap="round"/>
      <circle cx="190" cy="130" r="9" fill="#4ea3e6" stroke="#2366b8" stroke-width="2"/><circle cx="194" cy="127" r="2.6" fill="#fff"/><circle cx="195" cy="127" r="1.3" fill="#17202b"/>
      <path d="${body}" fill="none" stroke="#000" stroke-width="30" stroke-linecap="round" opacity=".18" transform="translate(0,6)"/>
      <path d="${body}" fill="none" stroke="#d8651e" stroke-width="30" stroke-linecap="round"/>
      <path d="${body}" fill="none" stroke="url(#snS)" stroke-width="20" stroke-linecap="round"/>
      <path d="${body}" fill="none" stroke="#ffe8a3" stroke-width="20" stroke-linecap="round" stroke-dasharray="10 22" opacity=".85"/>
      <circle cx="300" cy="60" r="19" fill="#f6a742" stroke="#d8651e" stroke-width="3"/>
      <circle cx="307" cy="51" r="6" fill="#fff"/><circle cx="309" cy="51" r="3.2" fill="#17202b"/><circle cx="310.5" cy="49.5" r="1.1" fill="#fff"/>
      <circle cx="307" cy="69" r="6" fill="#fff"/><circle cx="309" cy="69" r="3.2" fill="#17202b"/><circle cx="310.5" cy="67.5" r="1.1" fill="#fff"/>
      <path d="M318 60 l 7 -4 l -2 4 l 2 4 z" fill="#e11d48"/>
      <text x="18" y="30" font-family="system-ui, sans-serif" font-weight="800" font-size="18" fill="#fff" opacity=".95" stroke="#2a6b33" stroke-width="3" paint-order="stroke">+12</text>
    </svg>`;
  }

  /* ======================================================================
     v0.9 pro view — PixiJS 8 + GSAP. The simulation above is unchanged.
     ====================================================================== */
  const S2 = Kit.strings({
    de: { loading: 'Die Wiese wird gemäht …', loadFail: 'Die Grafik konnte nicht geladen werden. Prüfe die Internetverbindung.', retry: 'Erneut versuchen', premium: 'Premium', choose: 'Wähle deine Schlange', modeEndless: 'So lang wie möglich werden', modeMatch: 'Am Ende die Längste sein', modeDaily: 'Gleiches Feld für alle, 1× am Tag',
      kill: '{n} erledigt!', botName: '{n} (Bot)', hintTouch: 'Finger irgendwo auflegen und lenken · Turbo-Knopf rechts oder doppelt tippen', hintKeys: 'Maus bewegen zum Lenken, Maustaste halten = Turbo · Tastatur: Pfeile/WASD, Leertaste', vsBots: '🤖 Du spielst gegen Computer-Gegner (Bots).', streak2: 'Doppelkill!', streak3: 'Dreifachkill!', streak4: 'Unaufhaltsam!', unlockRuns: '{n} Läufe spielen', unlockWins: '{n} Matches gewinnen', unlockDailies: '{n} Tagesläufe', rankL: 'Platz', timeL: 'Zeit', starsL: 'Sterne', top: 'Bestenliste', you: 'Du', shieldOn: 'Schutzschild',
      sk_rainbow: 'Regenbogen', sk_crystal: 'Kristall', sk_lava: 'Lava', sk_galaxy: 'Galaxie', sk_koi: 'Koi' },
    en: { loading: 'Mowing the meadow …', loadFail: 'The graphics could not be loaded. Please check your internet connection.', retry: 'Try again', premium: 'Premium', choose: 'Choose your snake', modeEndless: 'Grow as long as you can', modeMatch: 'Be the longest at the end', modeDaily: 'Same field for all, once a day',
      kill: '{n} taken down!', botName: '{n} (bot)', hintTouch: 'Touch anywhere and steer · boost button on the right or double tap', hintKeys: 'Move the mouse to steer, hold the button to boost · keyboard: arrows/WASD, Space', vsBots: '🤖 You play against computer opponents (bots).', streak2: 'Double kill!', streak3: 'Triple kill!', streak4: 'Unstoppable!', unlockRuns: 'Play {n} runs', unlockWins: 'Win {n} matches', unlockDailies: '{n} daily runs', rankL: 'Rank', timeL: 'Time', starsL: 'Stars', top: 'Leaderboard', you: 'You', shieldOn: 'Shield',
      sk_rainbow: 'Rainbow', sk_crystal: 'Crystal', sk_lava: 'Lava', sk_galaxy: 'Galaxy', sk_koi: 'Koi' },
    ru: { loading: 'Косим луг …', loadFail: 'Не удалось загрузить графику. Проверь подключение к интернету.', retry: 'Попробовать снова', premium: 'Премиум', choose: 'Выбери змейку', modeEndless: 'Стань как можно длиннее', modeMatch: 'Будь самой длинной в конце', modeDaily: 'Одно поле для всех, раз в день',
      kill: 'Сбит: {n}!', streak2: 'Двойной удар!', streak3: 'Тройной удар!', botName: '{n} (бот)', hintTouch: 'Коснись экрана и веди · кнопка ускорения справа или двойное касание', hintKeys: 'Веди мышью, удерживай кнопку — ускорение · клавиатура: стрелки/WASD, пробел', vsBots: '🤖 Ты играешь против компьютерных соперников (ботов).', streak4: 'Неудержимо!', unlockRuns: 'Сыграть {n} заездов', unlockWins: 'Выиграть {n} матча', unlockDailies: '{n} заездов дня', rankL: 'Место', timeL: 'Время', starsL: 'Звёзды', top: 'Лидеры', you: 'Ты', shieldOn: 'Щит',
      sk_rainbow: 'Радуга', sk_crystal: 'Кристалл', sk_lava: 'Лава', sk_galaxy: 'Галактика', sk_koi: 'Кои' },
    uk: { loading: 'Косимо луг …', loadFail: 'Не вдалося завантажити графіку. Перевір підключення до інтернету.', retry: 'Спробувати знову', premium: 'Преміум', choose: 'Обери змійку', modeEndless: 'Стань якнайдовшим', modeMatch: 'Будь найдовшою наприкінці', modeDaily: 'Одне поле для всіх, раз на день',
      kill: 'Збито: {n}!', streak2: 'Подвійний удар!', streak3: 'Потрійний удар!', botName: '{n} (бот)', hintTouch: 'Торкнися екрана й керуй · кнопка прискорення праворуч або подвійний дотик', hintKeys: 'Керуй мишею, утримуй кнопку — прискорення · клавіатура: стрілки/WASD, пробіл', vsBots: '🤖 Ти граєш проти комп’ютерних суперників (ботів).', streak4: 'Нестримно!', unlockRuns: 'Зіграти {n} заїздів', unlockWins: 'Виграти {n} матчі', unlockDailies: '{n} заїздів дня', rankL: 'Місце', timeL: 'Час', starsL: 'Зірки', top: 'Лідери', you: 'Ти', shieldOn: 'Щит',
      sk_rainbow: 'Веселка', sk_crystal: 'Кристал', sk_lava: 'Лава', sk_galaxy: 'Галактика', sk_koi: 'Кої' }
  });
  const PLF = {
    ru: { kills: ['{n} сбитый за заезд', '{n} сбитых за заезд', '{n} сбитых за заезд', '{n} сбитых за заезд'], killsTotal: ['{n} сбитый всего', '{n} сбитых всего', '{n} сбитых всего', '{n} сбитых всего'],
      runs: ['Сыграть {n} заезд', 'Сыграть {n} заезда', 'Сыграть {n} заездов', 'Сыграть {n} заезда'], wins: ['Выиграть {n} матч', 'Выиграть {n} матча', 'Выиграть {n} матчей', 'Выиграть {n} матча'], dailies: ['{n} заезд дня', '{n} заезда дня', '{n} заездов дня', '{n} заезда дня'] },
    uk: { kills: ['{n} збитий за заїзд', '{n} збиті за заїзд', '{n} збитих за заїзд', '{n} збитого за заїзд'], killsTotal: ['{n} збитий загалом', '{n} збиті загалом', '{n} збитих загалом', '{n} збитого загалом'],
      runs: ['Зіграти {n} заїзд', 'Зіграти {n} заїзди', 'Зіграти {n} заїздів', 'Зіграти {n} заїзду'], wins: ['Виграти {n} матч', 'Виграти {n} матчі', 'Виграти {n} матчів', 'Виграти {n} матчу'], dailies: ['{n} денний заїзд', '{n} денні заїзди', '{n} денних заїздів', '{n} денного заїзду'] }
  };
  const PLIDX = { one: 0, few: 1, many: 2, other: 3 };
  function plural(lang, key, n) {
    const t = PLF[lang] && PLF[lang][key]; if (!t) return null;
    let cat = 'other'; try { cat = new Intl.PluralRules(lang).select(n); } catch (e) { }
    return t[PLIDX[cat] == null ? 3 : PLIDX[cat]].replace('{n}', n);
  }
  const SK = id => S2('sk_' + id) !== 'sk_' + id ? S2('sk_' + id) : S('sk_' + id);

  // Skins: colours + pattern; unlock rule. The last five are new premium skins, earned by playing (never bought).
  const SKINS = [
    { id: 'meadow', a: '#5fbf5a', b: '#2a7d36', c: '#d9f7c2', pat: 'plain', unlock: null },
    { id: 'stripes', a: '#f6a742', b: '#c4561a', c: '#ffe8a3', pat: 'stripes', unlock: { len: 50 } },
    { id: 'dots', a: '#4ea3e6', b: '#1f5aa8', c: '#ffffff', pat: 'dots', unlock: { len: 100 } },
    { id: 'gradient', a: '#ff7eb3', b: '#7a4ae6', c: '#ffd6ea', pat: 'gradient', unlock: { len: 200 } },
    { id: 'autumn', a: '#e8803a', b: '#8b3216', c: '#ffd166', pat: 'leaves', unlock: { len: 300 } },
    { id: 'berry', a: '#9b5de5', b: '#4f2390', c: '#ff5d8f', pat: 'berry', unlock: { kills: 3 } },
    { id: 'night', a: '#34477d', b: '#121a35', c: '#ffe66d', pat: 'night', unlock: { killsTotal: 10 } },
    { id: 'gold', a: '#ffd166', b: '#b87a06', c: '#fff6cf', pat: 'gold', unlock: { win: true } },
    { id: 'koi', a: '#fff4ec', b: '#c9b8ad', c: '#ff6a2a', pat: 'koi', unlock: { runs: 10 }, premium: true },
    { id: 'crystal', a: '#8ff0ff', b: '#2a7fb8', c: '#ffffff', pat: 'crystal', unlock: { killsTotal: 25 }, premium: true, glow: 0x7fe8ff },
    { id: 'lava', a: '#3a1a14', b: '#160806', c: '#ff7a1a', pat: 'lava', unlock: { len: 400 }, premium: true, glow: 0xff6a1a },
    { id: 'rainbow', a: '#ff5d8f', b: '#7a4ae6', c: '#ffffff', pat: 'rainbow', unlock: { dailies: 3 }, premium: true, glow: 0xffffff },
    { id: 'galaxy', a: '#3b1f7a', b: '#0e0626', c: '#ffffff', pat: 'galaxy', unlock: { wins: 3 }, premium: true, glow: 0xb48cff }
  ];
  const SKIN = {}; SKINS.forEach(k => SKIN[k.id] = k);

  const LIB = ['https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js', 'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js', 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js'];
  function loadPro() {
    if (window.PIXI && window.gsap && PIXI.Application) return Promise.resolve();
    if (Kit.pro) return Promise.resolve(Kit.pro());
    if (Kit.loadScripts) return Kit.loadScripts(LIB);
    return LIB.reduce((p, u) => p.then(() => Kit.loadScript(u)), Promise.resolve());
  }
  const LEGACY = { eat: 'pop', boost: 'speed', hit: 'oof', combo_voice: 'rare', ui_tap: 'tap', ui_open: 'open', ui_close: 'close', ui_error: 'bad', ui_toggle: 'toggle', countdown_tick: 'tick', lose: 'gameover', win_big: 'fanfare', unlock: 'rare', coins: 'harvest', special_blast: 'shatter', gem: 'coin', star: 'star', warning: 'alarm' };
  function makeSnd(ctx) {
    return (name, opts) => {
      const Sn = window.Snd, legacy = Sn && Sn.bank && Sn.bank.click && Sn.bank.click.files;
      if (legacy) { if (!Sn.bank[name] && LEGACY[name]) name = LEGACY[name]; const a = opts && (opts.combo || opts.step || opts.i || opts.level); try { ctx.sound(name, a || undefined); } catch (e) { } return; }
      try { ctx.sound(name, opts); } catch (e) { }
    };
  }
  function probeImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  const hexN = s => parseInt(s.slice(1), 16);
  const SKIN_HUE = { meadow: 110, stripes: 35, dots: 205, gradient: 300, autumn: 20, berry: 285, night: 240, gold: 48 };

  /* ---------- baked art ---------- */
  // Body strip: U runs along the snake (one tile = ~2.2 radii), V across it. Shading, scales and a spine highlight.
  const STRIP_W = 256, STRIP_H = 64;
  function paintStrip(k, x) {
    const W = STRIP_W, H = STRIP_H;
    // base colour along U (patterns that change colour along the body)
    for (let u = 0; u < W; u += 2) {
      let col = k.a; const f = u / W;
      if (k.pat === 'stripes') col = (f < .5) ? k.a : k.c;
      else if (k.pat === 'gradient') col = mix(k.a, k.b, .5 + .5 * Math.sin(f * TAU));
      else if (k.pat === 'rainbow') col = `hsl(${Math.round(f * 360)},90%,62%)`;
      else if (k.pat === 'leaves') col = ['#e8803a', '#c9442c', '#f2b134', '#b5652b'][Math.floor(f * 4)];
      x.fillStyle = col; x.fillRect(u, 0, 2, H);
    }
    if (k.pat === 'koi') { x.fillStyle = k.c; [[40, 18, 34, 20], [150, 44, 40, 22], [210, 10, 26, 16]].forEach(([cx, cy, rx, ry]) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, .3, 0, TAU); x.fill(); }); x.fillStyle = '#222'; x.beginPath(); x.ellipse(110, 30, 12, 8, 0, 0, TAU); x.fill(); }
    if (k.pat === 'galaxy') { const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,80,200,.35)'); g.addColorStop(.5, 'rgba(80,160,255,.35)'); g.addColorStop(1, 'rgba(255,80,200,.35)'); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = Kit.rng(4); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; x.beginPath(); x.arc(r() * W, 8 + r() * (H - 16), .6 + r() * 1.6, 0, TAU); x.fill(); } }
    if (k.pat === 'lava') { x.strokeStyle = '#ff8a2a'; x.lineWidth = 3; x.shadowColor = '#ffb040'; x.shadowBlur = 8; const r = Kit.rng(9); for (let i = 0; i < 7; i++) { x.beginPath(); let px = r() * W, py = r() * H; x.moveTo(px, py); for (let s = 0; s < 4; s++) { px += (r() - .3) * 30; py += (r() - .5) * 20; x.lineTo(px, py); } x.stroke(); } x.shadowBlur = 0; }
    if (k.pat === 'crystal') { x.globalAlpha = .45; for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#5cc8f0'; x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 32, H / 2); x.lineTo(i * 32, H); x.closePath(); x.fill(); } x.globalAlpha = 1; }
    // scales: staggered rows of soft arcs
    x.save();
    for (let row = 0; row < 5; row++) {
      const vy = 6 + row * 13, off = (row % 2) * 16;
      for (let u = -16; u < W + 16; u += 32) {
        const cx = u + off;
        const g = x.createRadialGradient(cx - 4, vy - 4, 1, cx, vy, 16); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.7, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, vy, 15, 0, Math.PI, false); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 1.4; x.beginPath(); x.arc(cx, vy, 15, .15, Math.PI - .15, false); x.stroke();
      }
    }
    x.restore();
    if (k.pat === 'dots' || k.pat === 'berry') { x.fillStyle = k.c; [[48, 32, 9], [176, 32, 9], [112, 14, 5], [240, 50, 5]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, k.pat === 'berry' ? r * .8 : r, 0, TAU); x.fill(); }); }
    if (k.pat === 'night') { x.fillStyle = k.c; [[40, 20], [140, 44], [210, 18], [96, 50]].forEach(([cx, cy]) => star(x, cx, cy, 5)); }
    if (k.pat === 'gold') { x.fillStyle = 'rgba(255,255,255,.75)'; [[30, 20], [120, 40], [200, 22]].forEach(([cx, cy]) => star(x, cx, cy, 6)); }
    if (k.pat === 'leaves') { x.strokeStyle = 'rgba(110,40,10,.4)'; x.lineWidth = 2; for (let u = 0; u < W; u += 64) { x.beginPath(); x.moveTo(u + 8, 50); x.lineTo(u + 56, 14); x.stroke(); } }
    // cylindrical shading across V: dark edges, light upper band, specular line along the spine
    const sh = x.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(.12, 'rgba(0,0,0,.18)'); sh.addColorStop(.3, 'rgba(255,255,255,.18)'); sh.addColorStop(.42, 'rgba(255,255,255,.05)'); sh.addColorStop(.7, 'rgba(0,0,0,.08)'); sh.addColorStop(.9, 'rgba(0,0,0,.4)'); sh.addColorStop(1, 'rgba(0,0,0,.7)');
    x.fillStyle = sh; x.fillRect(0, 0, W, H);
    x.save(); x.filter = 'blur(1.5px)'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0, H * .29, W, H * .06); x.restore();
    // soft rim so the rope has a crisp outline
    x.fillStyle = mix(k.b, '#000000', .35); x.globalAlpha = .9; x.fillRect(0, 0, W, 2); x.fillRect(0, H - 2, W, 2); x.globalAlpha = 1;
  }
  function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); } x.closePath(); x.fill(); }
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t), g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t), bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }
  function stripCanvas(k) { const c = cv(STRIP_W, STRIP_H); paintStrip(k, c.getContext('2d')); return c; }
  function headCanvas(k, strip) {
    const s = 160, c = cv(s, s), x = c.getContext('2d'), m = s / 2, r = 60;
    // head facing +x: slightly elongated, a touch wider than the body
    x.save(); x.beginPath(); x.ellipse(m, m, r * 1.08, r, 0, 0, TAU); x.clip();
    x.drawImage(strip, 0, 0, STRIP_W * .5, STRIP_H, m - r * 1.1, m - r, r * 2.2, r * 2);
    const g = x.createRadialGradient(m + r * .2, m - r * .25, r * .1, m, m, r * 1.15); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
    x.fillStyle = g; x.fillRect(0, 0, s, s); x.restore();
    x.strokeStyle = mix(k.b, '#000000', .35); x.lineWidth = 3; x.beginPath(); x.ellipse(m, m, r * 1.08, r, 0, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(m + r * .9, m - r * .18, 3.5, 0, TAU); x.arc(m + r * .9, m + r * .18, 3.5, 0, TAU); x.fill();
    return c;
  }

  /* ---------- mount ---------- */
  function mount(root, ctx) {
    const d = ctx.data;
    d.best = d.best || { endless: 0, match: 0, daily: 0 };
    d.skins = d.skins || { meadow: true };
    d.skin = d.skin && d.skins[d.skin] && SKIN[d.skin] ? d.skin : 'meadow';
    d.mode = d.mode || 'endless';
    d.killsTotal = d.killsTotal || 0; d.runs = d.runs || 0; d.wins = d.wins || (d.wonMatch ? 1 : 0); d.dailies = d.dailies || (d.daily ? 1 : 0);
    const esc = s => UI.escapeHtml(s);
    const snd = makeSnd(ctx);
    const dayKey = () => { const t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); };
    const MATCH_T = 180;
    const timers = new Set(), live = new Set();
    const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms); timers.add(id); };
    let alive = true;

    root.innerHTML = `<div class="sn-app">
      <div class="sn-stage"></div>
      <div class="sn-hud" hidden>
        <div class="sn-stats"><span class="sn-stat sn-len"><i>🐍</i><b>10</b></span><span class="sn-stat sn-time" hidden><i>⏱</i><b>3:00</b></span><span class="sn-stat sn-kills"><i>⚔️</i><b>0</b></span></div>
        <div class="sn-lbwrap"><h4>${esc(S2('top'))}</h4><ol class="sn-lb"></ol></div>
        <canvas class="sn-mini" width="240" height="240"></canvas>
        <div class="sn-feed"></div>
        <button class="sn-boost" aria-label="${esc(S('boost'))}"><span>⚡</span></button>
        <button class="sn-pausebtn" aria-label="${esc(S('paused'))}"><i></i><i></i></button>
      </div>
      <div class="sn-fx"></div>
      <div class="sn-ov sn-start" hidden></div>
      <div class="sn-ov sn-pause" hidden><div class="sn-card"><h3>${esc(S('paused'))}</h3><button class="sn-btn sn-btn-green" data-a="resume">${esc(S('resume'))}</button><button class="sn-btn sn-btn-ghost" data-a="rules">${esc(S('rulesT'))}</button></div></div>
      <div class="sn-ov sn-dead" hidden></div>
      <div class="sn-ov sn-result" hidden></div>
      <div class="sn-load"><div class="sn-load-snake"><i></i><i></i><i></i><i></i><i></i></div><p>${esc(S2('loading'))}</p></div>
    </div>`;
    const $ = s => root.querySelector(s);
    const app$ = $('.sn-app'), stageEl = $('.sn-stage'), hud = $('.sn-hud'), lenEl = $('.sn-len b'), killsEl = $('.sn-kills b'), timeEl = $('.sn-time'), lbEl = $('.sn-lb'), feedEl = $('.sn-feed'), boostBtn = $('.sn-boost'), mini = $('.sn-mini'), fxEl = $('.sn-fx');
    const startOv = $('.sn-start'), pauseOv = $('.sn-pause'), deadOv = $('.sn-dead'), resultOv = $('.sn-result'), loadEl = $('.sn-load');
    const prevMin = root.style.minHeight;
    function fitRoot() { root.style.minHeight = prevMin; const top = root.getBoundingClientRect().top; if (root.clientHeight < 300) root.style.minHeight = Math.max(520, Math.round((window.innerHeight || 800) - Math.max(0, top) - 8)) + 'px'; }
    fitRoot();

    /* ---------- state ---------- */
    const lang = NAMES[LANG] ? LANG : 'de';
    const A11Y = (ctx && ctx.a11y) || {}, fsK = A11Y.big ? 1.25 : 1;
    app$.classList.toggle('sn-big', !!A11Y.big); app$.classList.toggle('sn-hc', !!A11Y.hc);
    let world = null, pl = null, screen = 'load', paused = false, acc = 0, run = null;
    const cam = { x: 0, y: 0, z: 1, shake: 0 };
    const input = { joy: null, ang: null, boostHeld: false, keyBoost: false, mouseBoost: false, lastTap: 0, dblBoostT: 0 };
    let bgImg = null;
    const artP = probeImg('assets/art/snake_bg_' + (window.innerHeight > window.innerWidth ? 'portrait' : 'wide') + '.jpg').then(a => a || probeImg('assets/art/snake_bg_wide.jpg')).then(a => { bgImg = a; });

    /* ---------- Pixi ---------- */
    let app, T = {}, scene, backdrop, worldC, ground, hedgeC, foodC, snakeC, partC, nameC, W = 360, H = 640, dpr = 1;
    function showRetry() {
      loadEl.innerHTML = `<div class="sn-card"><p>${esc(S2('loadFail'))}</p><button class="sn-btn sn-btn-green">${esc(S2('retry'))}</button></div>`;
      loadEl.querySelector('button').addEventListener('click', () => { snd('ui_tap'); loadEl.innerHTML = `<div class="sn-load-snake"><i></i><i></i><i></i><i></i><i></i></div><p>${esc(S2('loading'))}</p>`; boot(); });
    }
    async function boot() {
      try {
        await loadPro(); if (!alive) return; await artP; if (!alive) return;
        app = new PIXI.Application(); dpr = Math.min(window.devicePixelRatio || 1, 2);
        await app.init({ resizeTo: stageEl, background: 0x16391f, antialias: true, resolution: dpr, autoDensity: true, preference: 'webgl' });
        if (!alive) { app.destroy(true); return; }
        stageEl.appendChild(app.canvas); app.canvas.classList.add('sn-cv');
        bake(); buildScene(); bindInput();
        app.ticker.add(tick);
        const ro = new ResizeObserver(() => { if (alive) { app.resize(); layout(); } }); ro.observe(app$); cleanups.push(() => ro.disconnect());
        layout(); renderStart();
        loadEl.classList.add('out'); later(400, () => loadEl.remove());
      } catch (e) { console.error(e); if (alive) showRetry(); }
    }
    const cleanups = [];
    const tex = c => { const t = PIXI.Texture.from(c); return t; };
    function bake() {
      // grass tile: layered blades, clover, flowers, light patches (wraps seamlessly)
      const TS = 512, g = cv(TS, TS), x = g.getContext('2d'), r = Kit.rng(7);
      x.fillStyle = '#6cc35a'; x.fillRect(0, 0, TS, TS);
      const wrapDraw = (px, py, m, fn) => { for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const X = px + ox * TS, Y = py + oy * TS; if (X > -m && X < TS + m && Y > -m && Y < TS + m) fn(X, Y); } };
      for (let i = 0; i < 380; i++) { const px = r() * TS, py = r() * TS, s = 18 + r() * 40; const col = `hsla(${100 + r() * 30},${50 + r() * 25}%,${42 + r() * 22}%,.32)`; wrapDraw(px, py, s, (X, Y) => { x.fillStyle = col; x.beginPath(); x.ellipse(X, Y, s, s * .6, r() * 3, 0, TAU); x.fill(); }); }
      for (let i = 0; i < 1300; i++) { const px = r() * TS, py = r() * TS, a = (r() - .5) * 8, c2 = 8 + r() * 10; const col = `hsla(${95 + r() * 35},65%,${26 + r() * 34}%,.55)`; wrapDraw(px, py, 20, (X, Y) => { x.strokeStyle = col; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + a * .3, Y - c2 * .6, X + a, Y - c2); x.stroke(); }); }
      for (let i = 0; i < 26; i++) { const px = r() * TS, py = r() * TS; wrapDraw(px, py, 12, (X, Y) => { x.fillStyle = 'rgba(70,150,60,.8)'; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(X + Math.cos(k * 2.1) * 4, Y + Math.sin(k * 2.1) * 4, 4, 0, TAU); x.fill(); } }); }
      for (let i = 0; i < 22; i++) { const px = r() * TS, py = r() * TS, col = ['#ffffff', '#ffd6e7', '#fff3b0', '#e9d5ff', '#ffb3c1'][i % 5]; wrapDraw(px, py, 8, (X, Y) => { for (let k = 0; k < 5; k++) { x.fillStyle = col; x.beginPath(); x.arc(X + Math.cos(k / 5 * TAU) * 3.4, Y + Math.sin(k / 5 * TAU) * 3.4, 2.6, 0, TAU); x.fill(); } x.fillStyle = '#f59e0b'; x.beginPath(); x.arc(X, Y, 1.8, 0, TAU); x.fill(); }); }
      T.grass = tex(g);
      const L = cv(1024, 1024), lx = L.getContext('2d'), r2 = Kit.rng(19);
      for (let i = 0; i < 18; i++) { const px = r2() * 1024, py = r2() * 1024, s = 120 + r2() * 220, light = r2() < .5; for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const X = px + ox * 1024, Y = py + oy * 1024; const gg = lx.createRadialGradient(X, Y, 0, X, Y, s); gg.addColorStop(0, light ? 'rgba(255,250,200,.35)' : 'rgba(20,70,30,.35)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = gg; lx.fillRect(X - s, Y - s, s * 2, s * 2); } }
      T.light = tex(L);
      const P = (w, fn) => { const k = cv(w, w), c2 = k.getContext('2d'); fn(c2, w / 2); return tex(k); };
      T.glow = P(128, (c2, m) => { const gg = c2.createRadialGradient(m, m, 0, m, m, m); gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(.25, 'rgba(255,255,255,.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gg; c2.fillRect(0, 0, m * 2, m * 2); });
      T.orb = P(64, (c2, m) => { const gg = c2.createRadialGradient(m - 8, m - 9, 2, m, m, 26); gg.addColorStop(0, '#ffffff'); gg.addColorStop(.35, 'rgba(255,255,255,.95)'); gg.addColorStop(1, 'rgba(255,255,255,.75)'); c2.fillStyle = gg; c2.beginPath(); c2.arc(m, m, 26, 0, TAU); c2.fill(); c2.fillStyle = 'rgba(255,255,255,1)'; c2.beginPath(); c2.ellipse(m - 9, m - 10, 8, 5, -.6, 0, TAU); c2.fill(); });
      T.ring = P(128, (c2, m) => { c2.strokeStyle = '#fff'; c2.lineWidth = 6; c2.beginPath(); c2.arc(m, m, m - 6, 0, TAU); c2.stroke(); });
      T.spark = P(64, (c2, m) => { c2.fillStyle = '#fff'; c2.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, dd = i % 2 ? 5 : 30; c2.lineTo(m + Math.cos(a) * dd, m + Math.sin(a) * dd); } c2.closePath(); c2.fill(); });
      T.rimStrip = (() => { const k = cv(8, 64), c2 = k.getContext('2d'); const gg = c2.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.28, 'rgba(255,255,255,.9)'); gg.addColorStop(.72, 'rgba(255,255,255,.9)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gg; c2.fillRect(0, 0, 8, 64); return tex(k); })();
      T.shadowStrip = (() => { const k = cv(8, 64), c2 = k.getContext('2d'); const gg = c2.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(.3, 'rgba(0,0,0,.8)'); gg.addColorStop(.7, 'rgba(0,0,0,.8)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); c2.fillStyle = gg; c2.fillRect(0, 0, 8, 64); return tex(k); })();
      T.glowStrip = (() => { const k = cv(8, 64), c2 = k.getContext('2d'); const gg = c2.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.9)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gg; c2.fillRect(0, 0, 8, 64); return tex(k); })();
      T.eye = P(64, (c2, m) => { c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(m, m, 28, 0, TAU); c2.fill(); c2.strokeStyle = 'rgba(0,0,0,.35)'; c2.lineWidth = 3; c2.stroke(); });
      T.pupil = P(32, (c2, m) => { c2.fillStyle = '#121826'; c2.beginPath(); c2.arc(m, m, 14, 0, TAU); c2.fill(); c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(m - 5, m - 5, 4.5, 0, TAU); c2.fill(); });
      T.tongue = (() => { const k = cv(64, 24), c2 = k.getContext('2d'); c2.strokeStyle = '#e11d48'; c2.lineWidth = 5; c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(2, 12); c2.lineTo(44, 12); c2.lineTo(60, 4); c2.moveTo(44, 12); c2.lineTo(60, 20); c2.stroke(); return tex(k); })();
      T.bush = P(128, (c2, m) => { const rr = Kit.rng(3); for (let i = 0; i < 11; i++) { const px = m + (rr() - .5) * 56, py = m + (rr() - .5) * 56, s = 22 + rr() * 18; const gg = c2.createRadialGradient(px - s * .35, py - s * .35, 1, px, py, s); gg.addColorStop(0, '#5cb85c'); gg.addColorStop(.6, '#2f7d3a'); gg.addColorStop(1, '#173f1f'); c2.fillStyle = gg; c2.beginPath(); c2.arc(px, py, s, 0, TAU); c2.fill(); } for (let i = 0; i < 9; i++) { c2.fillStyle = i % 3 ? '#fff' : '#ff5d7a'; c2.beginPath(); c2.arc(30 + rr() * 68, 30 + rr() * 68, 2.4, 0, TAU); c2.fill(); } });
      T.stone = P(96, (c2, m) => { c2.fillStyle = 'rgba(0,0,0,.25)'; c2.beginPath(); c2.ellipse(m + 3, m + 12, 36, 18, 0, 0, TAU); c2.fill(); const gg = c2.createRadialGradient(m - 10, m - 12, 4, m, m, 38); gg.addColorStop(0, '#d8dee5'); gg.addColorStop(1, '#7b8794'); c2.fillStyle = gg; c2.beginPath(); c2.ellipse(m, m, 36, 26, 0, 0, TAU); c2.fill(); c2.fillStyle = 'rgba(90,150,70,.6)'; c2.beginPath(); c2.ellipse(m + 10, m + 14, 16, 7, .2, 0, TAU); c2.fill(); });
      T.crown = P(64, (c2, m) => { c2.fillStyle = '#ffc61a'; c2.strokeStyle = '#a35f00'; c2.lineWidth = 3; c2.beginPath(); c2.moveTo(10, 46); c2.lineTo(8, 18); c2.lineTo(22, 30); c2.lineTo(32, 12); c2.lineTo(42, 30); c2.lineTo(56, 18); c2.lineTo(54, 46); c2.closePath(); c2.fill(); c2.stroke(); });
      T.skin = {};
    }
    function skinTex(id) {
      if (T.skin[id]) return T.skin[id];
      const k = SKIN[id] || SKINS[0], strip = stripCanvas(k), t = PIXI.Texture.from(strip); t.source.addressMode = 'repeat'; t.source.style && (t.source.style.addressMode = 'repeat');
      const h = PIXI.Texture.from(headCanvas(k, strip));
      return (T.skin[id] = { body: t, head: h, strip });
    }
    function buildScene() {
      scene = new PIXI.Container(); app.stage.addChild(scene);
      backdrop = new PIXI.Container(); scene.addChild(backdrop);
      if (bgImg) { const s = new PIXI.Sprite(PIXI.Texture.from(bgImg)); s.anchor.set(.5); s.tint = 0x9aa89a; backdrop.addChild(s); }
      worldC = new PIXI.Container(); scene.addChild(worldC);
      ground = new PIXI.Container(); worldC.addChild(ground);
      const RR = Sim.R;
      const gs = new PIXI.TilingSprite({ texture: T.grass, width: RR * 2, height: RR * 2 }); gs.position.set(-RR, -RR); ground.addChild(gs);
      const ls = new PIXI.TilingSprite({ texture: T.light, width: RR * 2, height: RR * 2 }); ls.position.set(-RR, -RR); ground.addChild(ls);
      const vig = new PIXI.Graphics(); for (let i = 0; i < 10; i++) vig.circle(0, 0, RR - i * 14).stroke({ width: 16, color: 0x0e3018, alpha: .06 + i * 0 }); ground.addChild(vig);
      const mask = new PIXI.Graphics().circle(0, 0, RR).fill(0xffffff); worldC.addChild(mask); ground.mask = mask;
      decorC = new PIXI.Container(); worldC.addChild(decorC);
      foodC = new PIXI.Container(); worldC.addChild(foodC);
      shadowC = new PIXI.Container(); worldC.addChild(shadowC);
      snakeC = new PIXI.Container(); worldC.addChild(snakeC);
      hedgeC = new PIXI.Container(); worldC.addChild(hedgeC);
      for (let row = 0; row < 3; row++) { const rr = RR + 14 + row * 40, n = 150 + row * 20; for (let i = 0; i < n; i++) { const a = (i + row * .5) / n * TAU; const s = new PIXI.Sprite(T.bush); s.anchor.set(.5); s.position.set(Math.cos(a) * rr, Math.sin(a) * rr); s.scale.set((70 + row * 10 + ((i * 37) % 17)) / 128); s.rotation = a * 3; hedgeC.addChild(s); } }
      partC = new PIXI.Container(); worldC.addChild(partC);
      nameC = new PIXI.Container(); worldC.addChild(nameC);
    }
    let decorC, shadowC;
    let wide = false;
    function layout() {
      if (!app) return; fitRoot();
      W = app.screen.width; H = app.screen.height; wide = W >= 820 && W / H > 1.05;
      app$.classList.toggle('is-wide', wide); app$.classList.toggle('is-phone', !wide);
      const b = backdrop.children[0]; if (b) { const k = Math.max(W / b.texture.width, H / b.texture.height) * 1.12; b.scale.set(k); b.position.set(W / 2, H / 2); }
    }
    function syncDecor() {
      decorC.removeChildren().forEach(c => c.destroy());
      for (const st of world.decor) { const s = new PIXI.Sprite(T.stone); s.anchor.set(.5); s.position.set(st.x, st.y); s.scale.set(st.s / 36); decorC.addChild(s); }
    }

    /* ---------- snake views ---------- */
    const views = new Map(); // snake id → view
    function bucket(n) { return Math.max(8, Math.min(220, Math.ceil(n / 8) * 8)); }
    function makeGeom(N) {
      const vertices = new Float32Array(N * 4), uvs = new Float32Array(N * 4), indices = new Uint32Array((N - 1) * 6);
      for (let i = 0; i < N - 1; i++) { const a = i * 2; indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
      for (let i = 0; i < N; i++) { uvs[i * 4 + 1] = 0; uvs[i * 4 + 3] = 1; }
      return { vertices, uvs, indices };
    }
    function viewFor(s) {
      let v = views.get(s.id);
      if (v && v.skin === s.skin) return v;
      if (v) dropView(s.id);
      const st = skinTex(s.skin);
      v = { skin: s.skin, N: 0, body: null, shadow: null, glow: null, px: null, py: null };
      v.head = new PIXI.Container();
      v.headSpr = new PIXI.Sprite(st.head); v.headSpr.anchor.set(.5); v.head.addChild(v.headSpr);
      v.tongue = new PIXI.Sprite(T.tongue); v.tongue.anchor.set(0, .5); v.head.addChildAt(v.tongue, 0);
      v.eyes = [-1, 1].map(sg => { const e = new PIXI.Sprite(T.eye); e.anchor.set(.5); const p = new PIXI.Sprite(T.pupil); p.anchor.set(.5); e.addChild(p); e._sg = sg; e._p = p; v.head.addChild(e); return e; });
      v.blinkT = 1 + Math.random() * 3;
      v.shield = new PIXI.Sprite(T.ring); v.shield.anchor.set(.5); v.shield.tint = 0xbfefff; v.head.addChild(v.shield);
      snakeC.addChild(v.head);
      if (s.bot) { v.name = new PIXI.Text({ text: s.name, style: { fontFamily: 'system-ui, Segoe UI, sans-serif', fontWeight: '800', fontSize: 15 * fsK, fill: 0xffffff, stroke: { color: 0x0f2814, width: 4, join: 'round' } }, resolution: 2 }); v.name.anchor.set(.5, 1); nameC.addChild(v.name); }
      else { v.me = true; v.name = new PIXI.Text({ text: S2('you'), style: { fontFamily: 'system-ui, Segoe UI, sans-serif', fontWeight: '900', fontSize: 18 * fsK, fill: 0xffe14d, stroke: { color: 0x3a2200, width: 5, join: 'round' } }, resolution: 2 }); v.name.anchor.set(.5, 1); nameC.addChild(v.name); }
      v.crown = new PIXI.Sprite(T.crown); v.crown.anchor.set(.5, 1); v.crown.visible = false; nameC.addChild(v.crown);
      views.set(s.id, v); return v;
    }
    function rebuild(v, N, s) {
      [v.body, v.shadow, v.glow, v.outline].forEach(m => m && m.destroy());
      const st = skinTex(s.skin), gm = makeGeom(N);
      if (v.me) { const go = makeGeom(N); v.outline = new PIXI.MeshSimple({ texture: T.rimStrip, vertices: go.vertices, uvs: go.uvs, indices: go.indices }); v.outline.tint = 0xfff4a8; v.outline.blendMode = 'add'; }
      v.body = new PIXI.MeshSimple({ texture: st.body, vertices: gm.vertices, uvs: gm.uvs, indices: gm.indices });
      v.shadow = new PIXI.Mesh({ geometry: v.body.geometry, texture: T.shadowStrip }); v.shadow.tint = 0x0a2010; v.shadow.alpha = .3;
      v.glow = new PIXI.Mesh({ geometry: v.body.geometry, texture: T.glowStrip }); v.glow.blendMode = 'add'; v.glow.visible = false;
      const sk = SKIN[s.skin] || SKINS[0]; v.glow.tint = sk.glow || hexN(sk.c);
      shadowC.addChild(v.shadow); const hi = snakeC.getChildIndex(v.head); snakeC.addChildAt(v.body, hi); snakeC.addChildAt(v.glow, hi + 1); if (v.outline) snakeC.addChildAt(v.outline, snakeC.getChildIndex(v.body));
      v.N = N; v.px = new Float32Array(N); v.py = new Float32Array(N);
    }
    function dropView(id) { const v = views.get(id); if (!v) return; [v.body, v.shadow, v.glow, v.outline, v.head, v.name, v.crown].forEach(m => m && m.destroy({ children: true })); views.delete(id); }
    function updateSnakeView(s, t, lead) {
      const v = viewFor(s);
      const fade = s.alive ? 1 : Math.max(0, 1 - (world.time - s.deathT) / .35);
      const vis = fade > 0 && nearView(s) && !(s === pl && screen === 'start');
      [v.body, v.shadow, v.glow, v.outline, v.head].forEach(m => m && (m.visible = vis)); if (v.name) v.name.visible = vis && s.alive; v.crown.visible = vis && s.alive && lead;
      if (!vis) return;
      const n = s.segs.n, N = bucket(n); if (N !== v.N) rebuild(v, N, s);
      const sx = s.segs.x, sy = s.segs.y, r = s.radius() * (s.alive ? 1 : 1 + (1 - fade) * .6);
      // resample the evenly spaced body samples to N points
      for (let i = 0; i < N; i++) { const f = i * (n - 1) / (N - 1), k = Math.floor(f), w = f - k, k2 = Math.min(n - 1, k + 1); v.px[i] = sx[k] + (sx[k2] - sx[k]) * w; v.py[i] = sy[k] + (sy[k2] - sy[k]) * w; }
      const vert = v.body.vertices, uv = v.body.geometry.getBuffer('aUV').data;
      let dist = 0; const tile = r * 2.3;
      for (let i = 0; i < N; i++) {
        const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1); let dx = v.px[a] - v.px[b], dy = v.py[a] - v.py[b]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const f = i / (N - 1); const taper = f < .7 ? 1 : 1 - (f - .7) / .3 * .72; const ww = r * taper * (i === 0 ? .96 : 1);
        const nx = -dy * ww, ny = dx * ww;
        vert[i * 4] = v.px[i] + nx; vert[i * 4 + 1] = v.py[i] + ny; vert[i * 4 + 2] = v.px[i] - nx; vert[i * 4 + 3] = v.py[i] - ny;
        if (i > 0) dist += Math.hypot(v.px[i] - v.px[i - 1], v.py[i] - v.py[i - 1]);
        uv[i * 4] = uv[i * 4 + 2] = -dist / tile;
      }
      v.body.geometry.getBuffer('aUV').update();
      if (v.outline) {   // the player's own snake: a soft bright rim so it never melts into the meadow
        const ov = v.outline.vertices, k = 1.42 + (s.shield > 0 ? .25 + .15 * Math.sin(t * 14) : 0);
        for (let i = 0; i < N; i++) { const cx = (vert[i * 4] + vert[i * 4 + 2]) / 2, cy = (vert[i * 4 + 1] + vert[i * 4 + 3]) / 2; ov[i * 4] = cx + (vert[i * 4] - cx) * k; ov[i * 4 + 1] = cy + (vert[i * 4 + 1] - cy) * k; ov[i * 4 + 2] = cx + (vert[i * 4 + 2] - cx) * k; ov[i * 4 + 3] = cy + (vert[i * 4 + 3] - cy) * k; }
        v.outline.alpha = (s.shield > 0 ? .95 : .6) * fade; v.outline.tint = s.shield > 0 ? 0xbff4ff : 0xfff4a8;
      }
      v.body.alpha = fade; v.shadow.alpha = .3 * fade; v.shadow.position.set(r * .25, r * .55);
      v.glow.visible = s.boost && s.alive; if (v.glow.visible) v.glow.alpha = .55 + .3 * Math.sin(t * 20);
      const sk = SKIN[s.skin]; if (sk && sk.glow && s.alive && !s.boost && (sk.pat === 'lava' || sk.pat === 'crystal')) { v.glow.visible = true; v.glow.alpha = .22 + .1 * Math.sin(t * 3 + s.id); }
      // head
      const hr = r * 1.18; v.head.position.set(sx[0], sy[0]); v.head.rotation = s.ang; v.head.alpha = fade;
      const sq = Math.min(.18, Math.abs(s.turnV) * .05); v.headSpr.scale.set(hr / 60 * (1 - sq * .5), hr / 60 * (1 + sq * .5));
      const look = (s === pl && input.ang != null) ? input.ang : s.target; const la = Math.max(-.6, Math.min(.6, Sim.angDiff(s.ang, look)));
      v.blinkT -= 1 / 60; const blink = v.blinkT < .12; if (v.blinkT < 0) v.blinkT = 2 + Math.random() * 4;
      v.eyes.forEach(e => { e.position.set(hr * .32, e._sg * hr * .45); const es = hr * .42 / 28; e.scale.set(es, es * (blink ? .12 : 1)); e._p.position.set(10 + la * 6, la * 14 - 0); e._p.scale.set(1); });
      const tf = Math.sin(t * 6 + s.id * 1.7); v.tongue.visible = s.alive && tf > .55; if (v.tongue.visible) { v.tongue.position.set(hr * .9, 0); v.tongue.scale.set(hr / 60 * (tf - .55) * 2.4, hr / 60 * .9); }
      v.shield.visible = s.shield > 0 && s.alive; if (v.shield.visible) { v.shield.scale.set(hr * 1.9 / 61); v.shield.alpha = .4 + .3 * Math.sin(t * 12); v.shield.rotation = t * 2; }
      if (v.name) { v.name.position.set(sx[0], sy[0] - hr - 8); v.name.scale.set(1 / Math.max(.6, cam.z)); }
      if (lead) { v.crown.position.set(sx[0], sy[0] - hr - (v.name ? 26 / Math.max(.6, cam.z) : 6)); v.crown.scale.set(.5 / Math.max(.6, cam.z)); }
    }
    let vx0 = 0, vx1 = 0, vy0 = 0, vy1 = 0;
    function nearView(s) {
      if (s.x > vx0 && s.x < vx1 && s.y > vy0 && s.y < vy1) return true;
      for (let k = 0; k < s.segs.n; k += 6) { const x = s.segs.x[k], y = s.segs.y[k]; if (x > vx0 && x < vx1 && y > vy0 && y < vy1) return true; }
      return false;
    }

    /* ---------- food sprites ---------- */
    const foodPool = [], foodLive = new Set(); let frameNo = 0;
    function foodSprite(f) {
      if (f._s && !f._s.destroyed) return f._s;
      const c = foodPool.pop() || (() => { const c2 = new PIXI.Container(); const g = new PIXI.Sprite(T.glow); g.anchor.set(.5); g.blendMode = 'add'; const o = new PIXI.Sprite(T.orb); o.anchor.set(.5); c2.addChild(g, o); c2._g = g; c2._o = o; return c2; })();
      const col = hslHex(f.hue, f.kind === 'gold' ? 95 : 85, f.kind === 'gold' ? 60 : 62);
      c._o.tint = col; c._g.tint = col; c.visible = true; foodC.addChild(c); f._s = c; foodLive.add(c); c._f = f; return c;
    }
    function hslHex(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255); }
    function updateFood(t) {
      frameNo++;
      for (let i = 0; i < world.food.length; i++) {
        const f = world.food[i]; const vis = f.x > vx0 - 30 && f.x < vx1 + 30 && f.y > vy0 - 30 && f.y < vy1 + 30;
        if (!vis) { if (f._s) { f._s.visible = false; f._s._seen = frameNo; } continue; }
        const c = foodSprite(f); c._seen = frameNo; c.visible = true;
        const pop = f.t < .35 ? Math.sin(f.t / .35 * Math.PI * .75) * 1.25 : 1; const pulse = 1 + .1 * Math.sin(t * 4 + f.ph);
        const rr = f.r * pop; c.position.set(f.x, f.y - (f.kind === 'gold' ? 3 * Math.sin(t * 3 + f.ph) : 0));
        c._o.scale.set(rr / 26); c._g.scale.set(rr * 3.2 * pulse / 64); c._g.alpha = f.kind === 'gold' ? .95 : .7;
      }
      if (frameNo % 3 === 0) for (const c of foodLive) if (c._seen !== frameNo && c._seen !== frameNo - 1 && c._seen !== frameNo - 2) { foodLive.delete(c); if (c._f) c._f._s = null; c._f = null; c.visible = false; foodC.removeChild(c); foodPool.push(c); }
    }

    /* ---------- particles ---------- */
    const parts = [], ppool = [];
    function part(texr, x, y, o) {
      if (parts.length > 360) return;
      const s = ppool.pop() || new PIXI.Sprite(); s.texture = texr; s.anchor.set(.5); s.visible = true; s.tint = o.tint == null ? 0xffffff : o.tint; s.blendMode = o.add === false ? 'normal' : 'add'; s.position.set(x, y); s.rotation = o.rot || 0; partC.addChild(s);
      parts.push({ s, vx: o.vx || 0, vy: o.vy || 0, life: o.life || .5, max: o.life || .5, s0: o.s0 || .1, s1: o.s1 == null ? .02 : o.s1, drag: o.drag || .93, spin: o.spin || 0 });
    }
    function burst(x, y, n, tint, speed, size, life, texr) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.3 + Math.random()); part(texr || T.glow, x, y, { tint, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (.6 + Math.random() * .6), s0: size * (.6 + Math.random() * .8) / 64, s1: .01 }); } }
    function stepParts(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { p.s.visible = false; partC.removeChild(p.s); ppool.push(p.s); parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.s.x += p.vx * dt; p.s.y += p.vy * dt; p.vx *= p.drag; p.vy *= p.drag; p.s.rotation += p.spin * dt; const k = p.life / p.max; p.s.alpha = Math.min(1, k * 1.8); p.s.scale.set(p.s1 + (p.s0 - p.s1) * k); } }

    /* ---------- world ---------- */
    function newWorld(seed) {
      const rng = seed != null ? Kit.rng(seed) : Math.random;
      for (const id of [...views.keys()]) dropView(id);
      for (const c of foodLive) { c.visible = false; foodC.removeChild(c); foodPool.push(c); } foodLive.clear();
      world = new Sim.World({ rng, names: NAMES[lang].map(n => S2('botName', { n })), skins: SKINS.map(k => k.id) });
      pl = world.setup({ playerName: S('you'), skin: d.skin, bots: 11 });
      cam.x = pl.x; cam.y = pl.y; cam.z = 1; cam.shake = 0;
      feedEl.innerHTML = ''; leaderShown = false; syncDecor();
    }

    /* ---------- events → feel ---------- */
    let streak = { n: 0, t: -9 }, leaderShown = false, eatSndT = 0;
    function addFeed(text, cls) {
      const el = document.createElement('div'); el.className = 'sn-feeditem ' + (cls || ''); el.textContent = text; feedEl.appendChild(el);
      while (feedEl.children.length > 4) feedEl.firstChild.remove();
      later(3200, () => { el.classList.add('out'); later(400, () => el.remove()); });
    }
    function announce(text, cls) { const el = document.createElement('div'); el.className = 'sn-announce ' + (cls || ''); el.innerHTML = `<span>${esc(text)}</span>`; fxEl.appendChild(el); later(1500, () => el.remove()); }
    function banner(text, cls) { const el = document.createElement('div'); el.className = 'sn-banner ' + (cls || ''); el.textContent = text; fxEl.appendChild(el); later(2100, () => el.remove()); }
    function floatW(x, y, text, cls) {
      const [sx, sy] = w2s(x, y); const el = document.createElement('div'); el.className = 'sn-float ' + (cls || ''); el.textContent = text; el.style.left = sx + 'px'; el.style.top = sy + 'px'; fxEl.appendChild(el); later(900, () => el.remove());
    }
    function w2s(x, y) { return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; }
    function consumeEvents() {
      const ev = world.events;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        if (e.type === 'eat') {
          if (e.id === pl.id) {
            const now = world.time;
            if (e.kind === 'gold') { snd('gem'); cam.shake = Math.max(cam.shake, .4); floatW(e.x, e.y, '+' + e.v, 'gold'); }
            else if (e.v >= 3) { snd('coin'); floatW(e.x, e.y, '+' + e.v, ''); }
            else if (now - eatSndT > .07) { snd('eat', { pan: 0 }); eatSndT = now; }
            burst(e.x, e.y, e.kind === 'gold' ? 14 : 4, hslHex(e.hue, 90, 70), 90, e.kind === 'gold' ? 30 : 18, .35);
          }
        } else if (e.type === 'death') {
          const col = hslHex(e.hue, 85, 65), [sx, sy] = w2s(e.x, e.y), onScreen = sx > -80 && sx < W + 80 && sy > -80 && sy < H + 80;
          const sn = world.snakes.find(s => s.id === e.id);
          if (sn && onScreen) { for (let k = 0; k < sn.segs.n; k += Math.max(1, Math.floor(sn.segs.n / 26))) burst(sn.segs.x[k], sn.segs.y[k], 2, col, 160, 26, .6); }
          if (onScreen) { burst(e.x, e.y, 22, col, 260, 34, .7); burst(e.x, e.y, 12, 0xffffff, 200, 14, .5, T.spark); part(T.ring, e.x, e.y, { tint: col, life: .45, s0: .05, s1: e.r * 7 / 64, drag: 1 }); cam.shake = Math.max(cam.shake, e.id === pl.id ? 1 : e.killer === pl.id ? .7 : .35); snd('special_blast', { pan: Math.max(-1, Math.min(1, (sx - W / 2) / (W / 2))) }); }
          const nameOf = id => id === pl.id ? S('you') : (world.snakes.find(s => s.id === id) || {}).name || '';
          if (e.cause === 'hedge') addFeed(S('feedHedge', { a: nameOf(e.id) }), e.id === pl.id ? 'me' : '');
          else addFeed(S('feed', { a: nameOf(e.killer), b: nameOf(e.id) }), e.killer === pl.id ? 'good' : e.id === pl.id ? 'me' : '');
          if (e.killer === pl.id && run) {
            run.kills++; d.killsTotal++; snd('hit');
            if (world.time - streak.t < 5) streak.n++; else streak.n = 1; streak.t = world.time;
            banner(S2('kill', { n: e.name }), 'kill');
            if (streak.n >= 2) { announce(S2(streak.n >= 4 ? 'streak4' : streak.n === 3 ? 'streak3' : 'streak2'), 's' + Math.min(4, streak.n)); snd('combo_voice', { level: Math.min(4, streak.n) }); }
            checkSkins();
          }
          if (e.id === pl.id) { snd('lose'); onPlayerDeath(e); }
        }
      }
      ev.length = 0;
    }

    /* ---------- HUD ---------- */
    let lastLen = -1, lastKills = -1, lbTick = 0, miniTick = 0;
    function updateHud(dt) {
      const len = Math.floor(pl.len);
      if (len !== lastLen) { lenEl.textContent = len; if (len > lastLen && lastLen >= 0) Kit.bump(lenEl.parentElement); lastLen = len; }
      if (run.kills !== lastKills) { killsEl.textContent = run.kills; if (lastKills >= 0) Kit.bump(killsEl.parentElement); lastKills = run.kills; }
      if (run.mode !== 'endless') { const left = Math.max(0, Math.ceil(MATCH_T - run.t)); const txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; const b = timeEl.querySelector('b'); if (b.textContent !== txt) { b.textContent = txt; if (left <= 10) { timeEl.classList.add('hot'); if (left > 0) snd('countdown_tick'); } } }
      boostBtn.classList.toggle('on', !!pl.boost); boostBtn.classList.toggle('off', pl.len <= 10);
      lbTick -= dt;
      if (lbTick <= 0) {
        lbTick = .25;
        const rk = world.ranking(), top = rk.slice(0, 5), my = rk.indexOf(pl) + 1;
        let html = top.map((s, i) => `<li class="${s === pl ? 'me' : ''}"><em>${i + 1}</em><i style="background:linear-gradient(135deg,${(SKIN[s.skin] || SKINS[0]).a},${(SKIN[s.skin] || SKINS[0]).b})"></i><span>${esc(s === pl ? S('you') : s.name)}</span><b>${Math.floor(s.len)}</b></li>`).join('');
        if (my > 5) html += `<li class="me far"><em>${my}</em><i style="background:${SKIN[pl.skin].a}"></i><span>${esc(S('you'))}</span><b>${Math.floor(pl.len)}</b></li>`;
        lbEl.innerHTML = html;
        if (my === 1 && pl.alive && rk.length > 1 && !leaderShown) { leaderShown = true; banner(S('leader'), 'lead'); snd('levelup'); }
        if (my !== 1) leaderShown = false;
      }
      miniTick -= dt; if (miniTick <= 0) { miniTick = .1; drawMini(); }
    }
    function drawMini() {
      const x = mini.getContext('2d'), w = mini.width, m = w / 2, k = (m - 8) / Sim.R;
      x.clearRect(0, 0, w, w);
      x.fillStyle = 'rgba(20,60,30,.55)'; x.beginPath(); x.arc(m, m, m - 4, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.stroke();
      // view rectangle
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.strokeRect(m + vx0 * k, m + vy0 * k, (vx1 - vx0) * k, (vy1 - vy0) * k);
      for (const s of world.snakes) {
        if (!s.alive) continue; const me = s === pl; const sk = SKIN[s.skin] || SKINS[0];
        x.strokeStyle = me ? '#ffffff' : sk.a; x.lineWidth = me ? 6 : 4; x.lineCap = 'round'; x.beginPath();
        for (let i = 0; i < s.segs.n; i += 4) { const px = m + s.segs.x[i] * k, py = m + s.segs.y[i] * k; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
        if (me) { x.fillStyle = '#ffd166'; x.beginPath(); x.arc(m + s.x * k, m + s.y * k, 7, 0, TAU); x.fill(); }
      }
    }

    /* ---------- skins ---------- */
    function skinUnlocked(k) {
      if (!k.unlock || d.skins[k.id]) return true;
      const u = k.unlock;
      if (u.len) return (run && run.maxLen >= u.len) || Math.max(d.best.endless, d.best.match, d.best.daily) >= u.len;
      if (u.kills) return !!run && run.kills >= u.kills;
      if (u.killsTotal) return d.killsTotal >= u.killsTotal;
      if (u.win) return !!d.wonMatch;
      if (u.runs) return d.runs >= u.runs;
      if (u.wins) return d.wins >= u.wins;
      if (u.dailies) return d.dailies >= u.dailies;
      return false;
    }
    function unlockText(k) { const u = k.unlock; const pk = u && (u.kills ? 'kills' : u.killsTotal ? 'killsTotal' : u.runs ? 'runs' : u.wins ? 'wins' : u.dailies ? 'dailies' : null); if (pk && !u.len) { const t = plural(lang, pk, u[pk]); if (t) return t; } return u.len ? S('unlockLen', { n: u.len }) : u.kills ? S('unlockKills', { n: u.kills }) : u.killsTotal ? S('unlockKillsTotal', { n: u.killsTotal }) : u.runs ? S2('unlockRuns', { n: u.runs }) : u.wins ? S2('unlockWins', { n: u.wins }) : u.dailies ? S2('unlockDailies', { n: u.dailies }) : S('unlockWin'); }
    function progressOf(k) { const u = k.unlock; if (!u) return 1; if (u.len) return Math.max(d.best.endless, d.best.match, d.best.daily) / u.len; if (u.killsTotal) return d.killsTotal / u.killsTotal; if (u.runs) return d.runs / u.runs; if (u.wins) return d.wins / u.wins; if (u.dailies) return d.dailies / u.dailies; return 0; }
    function checkSkins() {
      let changed = false;
      for (const k of SKINS) if (!d.skins[k.id] && skinUnlocked(k)) { d.skins[k.id] = true; changed = true; ctx.toast(`✨ ${S('skinNew', { n: SK(k.id) })}`, 'good'); snd('unlock'); }
      if (changed) ctx.save();
    }
    function drawPreview(c, k) {
      // a curvy snake rendered from the real body strip and head textures
      const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
      const st = skinTex(k.id), strip = st.strip, head = st.head.source.resource;
      const pts = []; for (let i = 0; i <= 60; i++) { const f = i / 60; pts.push([w * .1 + f * w * .72, h * .55 + Math.sin(f * 7.2) * h * .2]); }
      const r = h * .14; let u = 0;
      x.save(); x.globalAlpha = .25; x.fillStyle = '#000'; for (const [px, py] of pts) { x.beginPath(); x.arc(px + 3, py + 6, r * .95, 0, TAU); x.fill(); } x.restore();
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
        const f = i / 60, ww = r * (f < .3 ? .3 + f / .3 * .7 : 1);
        x.save(); x.translate(ax, ay); x.rotate(a); const sx = (u / (r * 2.3) * STRIP_W) % STRIP_W; x.drawImage(strip, sx, 0, Math.max(1, L / (r * 2.3) * STRIP_W), STRIP_H, 0, -ww, L + 1, ww * 2); x.restore(); u += L;
      }
      const [hx, hy] = pts[pts.length - 1], [px2, py2] = pts[pts.length - 3], ha = Math.atan2(hy - py2, hx - px2);
      x.save(); x.translate(hx, hy); x.rotate(ha); const hr = r * 1.2; x.drawImage(head, -hr * 1.33, -hr * 1.33, hr * 2.66, hr * 2.66);
      for (const sg of [-1, 1]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(hr * .32, sg * hr * .45, hr * .42, 0, TAU); x.fill(); x.fillStyle = '#121826'; x.beginPath(); x.arc(hr * .45, sg * hr * .45, hr * .22, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(hr * .38, sg * hr * .45 - hr * .1, hr * .07, 0, TAU); x.fill(); }
      x.restore();
    }

    /* ---------- start screen ---------- */
    function isTouch() { try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); } catch (e) { return false; } }
    function renderStart() {
      screen = 'start'; hud.hidden = true; deadOv.hidden = true; pauseOv.hidden = true; resultOv.hidden = true; startOv.hidden = false;
      if (!world) newWorld(1);
      const dailyDone = d.daily === dayKey();
      const modes = [['endless', S('endless'), S2('modeEndless'), '∞'], ['match', S('match'), S2('modeMatch'), '⏱'], ['daily', dailyDone ? S('dailyDone') : S('daily'), S2('modeDaily'), '☀']];
      startOv.innerHTML = `<div class="sn-startwrap">
        <div class="sn-logo"><span class="sn-logo-ic"></span><h2>${esc(L(Games.snake.name))}</h2></div>
        <div class="sn-sect"><h4>${esc(S2('choose'))}</h4>
          <div class="sn-carousel">${SKINS.map(k => { const ok = skinUnlocked(k); const pr = Math.min(1, progressOf(k)); return `<button class="sn-skin ${d.skin === k.id ? 'on' : ''} ${ok ? '' : 'lock'} ${k.premium ? 'prem' : ''}" data-skin="${k.id}">
            ${k.premium ? `<em class="sn-prem">★ ${esc(S2('premium'))}</em>` : ''}<canvas width="240" height="120"></canvas><b>${esc(SK(k.id))}</b>
            ${ok ? '' : `<small>🔒 ${esc(unlockText(k))}</small><span class="sn-prog"><i style="width:${Math.round(pr * 100)}%"></i></span>`}</button>`; }).join('')}</div></div>
        <div class="sn-modes">${modes.map(m => `<button data-mode="${m[0]}" class="sn-mode ${d.mode === m[0] ? 'on' : ''} ${m[0] === 'daily' && dailyDone ? 'done' : ''}"><span class="sn-mi">${m[3]}</span><b>${esc(m[1])}</b><small>${esc(m[2])}</small><em>${esc(S('best'))}: ${d.best[m[0]] || 0}</em></button>`).join('')}</div>
        <button class="sn-btn sn-btn-green sn-play">▶ ${esc(S('play'))}</button>
        <div class="sn-row"><button class="sn-link" data-a="rules">${esc(S('rulesT'))}</button></div>
        <p class="sn-bots">${esc(S2('vsBots'))}</p>
        <p class="sn-hint">${esc(S2(isTouch() ? 'hintTouch' : 'hintKeys'))}</p>
      </div>`;
      startOv.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { snd('ui_toggle'); d.mode = b.dataset.mode; ctx.save(); startOv.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b)); }));
      startOv.querySelectorAll('[data-skin]').forEach(b => {
        drawPreview(b.querySelector('canvas'), SKIN[b.dataset.skin]);
        b.addEventListener('click', () => {
          const k = SKIN[b.dataset.skin];
          if (b.classList.contains('lock')) { snd('ui_error'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
          snd('ui_tap'); d.skin = k.id; ctx.save(); startOv.querySelectorAll('[data-skin]').forEach(x => x.classList.toggle('on', x === b));
          pl.skin = k.id; b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        });
      });
      const on = startOv.querySelector('.sn-skin.on'); if (on) requestAnimationFrame(() => { const car = on.parentElement; const a = on.getBoundingClientRect(), c = car.getBoundingClientRect(); car.scrollLeft += (a.left + a.width / 2) - (c.left + c.width / 2); });
      startOv.querySelector('.sn-play').addEventListener('click', () => startRun(d.mode));
      startOv.querySelector('[data-a="rules"]').addEventListener('click', () => { snd('ui_tap'); Kit.rules(S('rulesT'), S('rulesHtml')); });
      pl.skin = d.skin;
    }

    /* ---------- run flow ---------- */
    function startRun(mode) {
      snd('whoosh');
      run = { mode, t: 0, usedLife: false, over: false, maxLen: 10, kills: 0, seed: mode === 'daily' ? Kit.daySeed(3) : null, ended: false };
      newWorld(run.seed); streak = { n: 0, t: -9 };
      input.joy = null; input.ang = null; input.boostHeld = false; input.keyBoost = false; input.mouseBoost = false;
      lastLen = -1; lastKills = -1; lbTick = 0;
      timeEl.hidden = mode === 'endless'; timeEl.classList.remove('hot');
      startOv.hidden = true; deadOv.hidden = true; resultOv.hidden = true; hud.hidden = false; screen = 'play'; paused = false;
      cam.z = 1.6; // zoom-in intro
      d.runs++; ctx.save(); checkSkins();
    }
    function onPlayerDeath(e) { run.deathAt = { x: e.x, y: e.y, cause: e.cause, killer: e.killerName }; later(900, () => { if (screen !== 'play' || pl.alive) return; renderDead(); }); }
    // the second-life ad is only offered while it can still pay off (≥ 10 s of match time left)
    function lifeLeft() { return !run.usedLife && !run.ended && !run.over && !(run.mode !== 'endless' && run.t > MATCH_T - 10); }
    function renderDead() {
      screen = 'dead'; deadOv.hidden = false;
      const da = run.deathAt || {};
      const canLife = lifeLeft();
      deadOv.innerHTML = `<div class="sn-card sn-deadcard">
        <div class="sn-deadic"></div><h3>${esc(S('died'))}</h3>
        <p>${esc(da.cause === 'hedge' ? S('byHedge') : S('byBody', { n: da.killer || '?' }))}</p>
        <div class="sn-deadstats"><span><small>${esc(S('maxLen'))}</small><b>${Math.floor(run.maxLen)}</b></span><span><small>${esc(S('kills'))}</small><b>${run.kills}</b></span></div>
        ${canLife ? `<button class="sn-btn sn-btn-ad sn-life"><b>▶ ${esc(S('secondLife'))}</b><small>${esc(S('secondLifeSub'))}</small></button>` : ''}
        <button class="sn-btn ${canLife ? 'sn-btn-ghost' : 'sn-btn-green'} sn-end">${esc(S('giveUp'))}</button>
      </div>`;
      snd('ui_open');
      const lifeBtn = deadOv.querySelector('.sn-life');
      if (lifeBtn) lifeBtn.addEventListener('click', async () => {
        if (!lifeLeft()) { lifeBtn.remove(); return; }
        lifeBtn.disabled = true; run.adPending = true; let ok = false;
        try { ok = await ctx.ad(); } finally { run.adPending = false; }
        if (!alive || run.ended) return; if (!ok) { lifeBtn.disabled = false; return; }
        run.usedLife = true; secondLife();
      });
      deadOv.querySelector('.sn-end').addEventListener('click', () => { snd('ui_tap'); finishRun(); });
    }
    function secondLife() {
      const da = run.deathAt || { x: 0, y: 0 };
      world.respawn(pl, da.x, da.y, Math.max(10, Math.floor(run.maxLen / 2)), Sim.PLAYER_SHIELD);
      pl.target = pl.ang; input.joy = null; input.ang = null;
      deadOv.hidden = true; screen = 'play'; snd('unlock');
      burst(pl.x, pl.y, 24, 0xffffff, 160, 30, .6); part(T.ring, pl.x, pl.y, { life: .5, s0: .1, s1: 2.5, drag: 1 });
      lastLen = -1;
    }
    function finishRun() {
      if (run.ended) return; run.ended = true; screen = 'over'; deadOv.hidden = true; hud.hidden = true;
      const score = Math.floor(run.maxLen), isMatch = run.mode !== 'endless';
      const rk = world.ranking(), rank = rk.indexOf(pl) + 1, won = isMatch && rank === 1 && pl.alive;
      let stars = Math.min(20, Math.floor(score / 50)); if (won) stars += 10;
      const prevBest = d.best[run.mode] || 0, newBest = score > prevBest; if (newBest) d.best[run.mode] = score;
      if (run.mode === 'daily' && d.daily !== dayKey()) { d.daily = dayKey(); d.dailies++; }
      if (won) { d.wonMatch = true; d.wins++; }
      if (score >= 100) ctx.badge('snake_100');
      if (won) ctx.badge('snake_first');
      checkSkins(); ctx.save();
      const title = won ? S('won') : isMatch ? S('matchOver') : S('runEnd'), good = won || (!isMatch && score >= 50) || (isMatch && rank <= 3);
      const mm = Math.floor(run.t / 60), ss = String(Math.floor(run.t % 60)).padStart(2, '0');
      resultOv.hidden = false;
      resultOv.innerHTML = `<div class="sn-rays ${good ? '' : 'dim'}"></div><div class="sn-rescard">
        <h2>${esc(title)}</h2>${newBest ? `<div class="sn-newbest">🏅 ${esc(S('newBest'))}</div>` : ''}
        <div class="sn-resstats">
          <span><small>${esc(S('maxLen'))}</small><b data-n="${score}">0</b></span>
          <span><small>${esc(S('kills'))}</small><b data-n="${run.kills}">0</b></span>
          <span><small>${esc(S2('rankL'))}</small><b>${rank}<i>/${rk.length}</i></b></span>
          <span><small>${esc(S2('timeL'))}</small><b>${mm}:${ss}</b></span>
        </div>
        <div class="sn-resstars"><i>⭐</i><b data-n="${stars}">0</b><small>${esc(S2('starsL'))}</small></div></div>`;
      snd(good ? 'win_big' : 'lose');
      resultOv.querySelectorAll('[data-n]').forEach((b, i) => { const o = { v: 0 }, n = +b.dataset.n; const tw = gsap.to(o, { v: n, duration: .9, delay: .25 + i * .2, ease: 'power2.out', onUpdate() { b.textContent = Math.round(o.v); }, onComplete() { live.delete(tw); if (n) { Kit.bump(b); snd(i === 2 ? 'coins' : 'star', { i: i + 1 }); } } }); live.add(tw); });
      later(1700, () => {
        const lines = [`${S('maxLen')}: ${score}`, `${S('kills')}: ${run.kills}`];
        if (isMatch) lines.unshift(S('place', { n: rank, m: rk.length }));
        if (newBest) lines.push(`🏅 ${S('newBest')}`);
        Kit.result(ctx, { result: won ? 'win' : isMatch ? (rank <= 3 ? 'draw' : 'lose') : (score >= 50 ? 'win' : 'lose'), title, lines, stars, onAgain: () => { if (alive) renderStart(); } });
      });
    }
    function endMatch() { run.over = true; snd('win'); const rk = world.ranking(); banner(S('place', { n: rk.indexOf(pl) + 1, m: rk.length }), 'lead'); later(1400, () => finishRun()); }

    /* ---------- update ---------- */
    function update(dt) {
      if ((screen === 'play' || screen === 'dead') && run && run.over) { /* frozen while the placing shows */ }
      else if (screen === 'play' || screen === 'dead') {
        if (pl.alive) {
          if (input.ang != null) pl.target = input.ang;
          pl.boost = (input.boostHeld || input.keyBoost || input.mouseBoost || input.dblBoostT > 0) && pl.len > 10;
          if (input.dblBoostT > 0) input.dblBoostT -= dt;
        }
        world.step(dt);
        run.t += dt; run.maxLen = Math.max(run.maxLen, pl.len);
        consumeEvents();
        if (pl.alive && run.mode !== 'endless' && run.t >= MATCH_T && !run.over) endMatch();
        if (!pl.alive && run.mode !== 'endless' && run.t >= MATCH_T && !run.over && !run.adPending) { run.over = true; finishRun(); }
        if (screen === 'dead' && !run.adPending && !lifeLeft()) { const lb = deadOv.querySelector('.sn-life:not([disabled])'); if (lb) { lb.remove(); const e2 = deadOv.querySelector('.sn-end'); if (e2) e2.className = 'sn-btn sn-btn-green sn-end'; } }
        for (const s of world.snakes) if (s.boost && s.alive && Math.random() < .5) { const k = Math.min(s.segs.n - 1, 2 + Math.floor(Math.random() * s.segs.n * .5)); const sk = SKIN[s.skin] || SKINS[0]; part(T.glow, s.segs.x[k] + (Math.random() - .5) * 10, s.segs.y[k] + (Math.random() - .5) * 10, { tint: sk.glow || hexN(sk.c), life: .4, s0: s.radius() * 2.2 / 64, s1: .05, vx: -Math.cos(s.ang) * 30, vy: -Math.sin(s.ang) * 30 }); }
        if (screen === 'play' && pl.alive) updateHud(dt);
      } else if (world) {
        // start / result screens: the meadow lives on; the player's snake circles as a live skin preview
        if (pl.alive) { pl.shield = 9; pl.target = pl.ang + .9; const dd = Math.hypot(pl.x, pl.y); if (dd > 500) pl.target = Math.atan2(-pl.y, -pl.x); }
        world.step(dt); world.events.length = 0;
        if (!pl.alive) world.respawn(pl, 0, 0, 30, 9);
      }
      // camera: smooth follow + zoom by length, a little wider while boosting
      const menu = screen === 'start';
      let tz = Sim.clamp(1.0 - (Math.max(10, pl.len) - 10) * 0.0022, 0.52, 1.0) * (W < 600 ? .86 : 1.05);
      if (pl.boost) tz *= .93; if (menu) tz = W < 600 ? .9 : 1.15;
      cam.z += (tz - cam.z) * (1 - Math.pow(0.04, dt));
      const ahead = pl.alive ? 50 : 0, ox = 0;
      cam.x += (pl.x + Math.cos(pl.ang) * ahead + ox - cam.x) * (1 - Math.pow(0.002, dt));
      cam.y += (pl.y + Math.sin(pl.ang) * ahead - cam.y) * (1 - Math.pow(0.002, dt));
      cam.shake = Math.max(0, cam.shake - dt * 2.2);
    }
    const modalOpen = () => !!document.querySelector('#modal-root .modal-backdrop');
    let tSec = 0;
    function tick(tk) {
      if (!alive) return;
      const dt = Math.min(.1, tk.deltaMS / 1000); tSec += dt;
      if (!(paused || modalOpen() || screen === 'over' || screen === 'load')) { acc += dt; let n = 0; while (acc >= STEP && n < 6) { update(STEP); acc -= STEP; n++; } if (n === 6) acc = 0; }
      render(dt);
    }
    function render(dt) {
      if (!world) return;
      const shx = cam.shake > 0 ? (Math.random() - .5) * cam.shake * 14 : 0, shy = cam.shake > 0 ? (Math.random() - .5) * cam.shake * 14 : 0;
      worldC.scale.set(cam.z); worldC.position.set(W / 2 - cam.x * cam.z + shx, H / 2 - cam.y * cam.z + shy);
      const b = backdrop.children[0]; if (b) b.position.set(W / 2 - cam.x * .03, H / 2 - cam.y * .03);
      vx0 = cam.x - W / 2 / cam.z - 60; vx1 = cam.x + W / 2 / cam.z + 60; vy0 = cam.y - H / 2 / cam.z - 60; vy1 = cam.y + H / 2 / cam.z + 60;
      for (const s of hedgeC.children) s.visible = s.x > vx0 - 80 && s.x < vx1 + 80 && s.y > vy0 - 80 && s.y < vy1 + 80;
      updateFood(tSec);
      const rk = world.ranking(), lead = rk[0];
      const order = world.snakes.slice().sort((a, c) => a.len - c.len);
      for (let i = 0; i < order.length; i++) { const s = order[i]; updateSnakeView(s, tSec, s === lead && s.alive); const v = views.get(s.id); if (v && v.body) { /* draw order: small below big */ v.zOrder = i; } }
      // keep big snakes on top: re-sort occasionally
      if ((frameNo & 15) === 0) { let z = 0; for (const s of order) { const v = views.get(s.id); if (!v || !v.body) continue; v.body.zIndex = z; v.glow.zIndex = z + .1; v.head.zIndex = z + .2; z++; } snakeC.sortableChildren = true; }
      for (const id of [...views.keys()]) if (!world.snakes.some(s => s.id === id)) dropView(id);
      stepParts(dt);
    }

    /* ---------- input ---------- */
    function bindInput() {
      const cvs = app.canvas;
      const rect = () => cvs.getBoundingClientRect();
      cvs.addEventListener('pointerdown', e => {
        if (screen !== 'play') return;
        const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (e.pointerType === 'mouse') { if (e.button === 0 && pl.len > 10) { input.mouseBoost = true; snd('boost'); } return; }
        const now = performance.now();
        if (now - input.lastTap < 280 && pl.len > 10) { input.dblBoostT = .9; snd('boost'); }
        input.lastTap = now; input.joy = { id: e.pointerId, x, y, cx: x, cy: y };
        try { cvs.setPointerCapture(e.pointerId); } catch (er) { }
        e.preventDefault();
      });
      cvs.addEventListener('pointermove', e => {
        if (screen !== 'play') return;
        const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (input.joy && input.joy.id === e.pointerId) {
          const j = input.joy; j.cx = x; j.cy = y; const dx = x - j.x, dy = y - j.y;
          if (dx * dx + dy * dy > 64) input.ang = Math.atan2(dy, dx);
          const dd = Math.hypot(dx, dy); if (dd > 70) { j.x = x - dx / dd * 70; j.y = y - dy / dd * 70; }
          drawJoy();
        } else if (e.pointerType === 'mouse') { const [hx, hy] = w2s(pl.x, pl.y); const dx = x - hx, dy = y - hy; if (dx * dx + dy * dy > 400) input.ang = Math.atan2(dy, dx); }
      });
      const up = e => { if (input.joy && input.joy.id === e.pointerId) { input.joy = null; drawJoy(); } if (e.pointerType === 'mouse') input.mouseBoost = false; };
      cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); cvs.addEventListener('lostpointercapture', up);
      cvs.addEventListener('contextmenu', e => e.preventDefault());
    }
    let joyEl = null;
    function drawJoy() {
      if (!input.joy) { if (joyEl) joyEl.hidden = true; return; }
      if (!joyEl) { joyEl = document.createElement('div'); joyEl.className = 'sn-joy'; joyEl.innerHTML = '<i></i>'; fxEl.appendChild(joyEl); }
      const j = input.joy; joyEl.hidden = false; joyEl.style.left = j.x + 'px'; joyEl.style.top = j.y + 'px';
      const dx = j.cx - j.x, dy = j.cy - j.y, dd = Math.min(44, Math.hypot(dx, dy)) / (Math.hypot(dx, dy) || 1);
      joyEl.firstChild.style.transform = `translate(${dx * dd}px, ${dy * dd}px)`;
    }
    const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    const keyDown = {};
    function keyAngle() { let x = 0, y = 0; for (const k in keyDown) if (keyDown[k] && KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; } return (x || y) ? Math.atan2(y, x) : null; }
    function onKey(e) {
      if (!alive) return;
      const down = e.type === 'keydown'; const tag = (e.target && e.target.tagName) || ''; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (down && (e.code === 'KeyP' || e.code === 'Escape') && screen === 'play') { setPause(!paused); e.preventDefault(); return; }
      if (down && (e.code === 'Enter' || e.code === 'Space') && screen === 'start' && !modalOpen()) { startRun(d.mode); e.preventDefault(); return; }
      if (screen !== 'play' && screen !== 'dead') return;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.keyBoost = down; if (down && !e.repeat && screen === 'play') snd('boost'); e.preventDefault(); return; }
      if (KEYS[e.code]) { keyDown[e.code] = down; const a = keyAngle(); if (a != null) input.ang = a; e.preventDefault(); }
    }
    function setPause(on) { if (screen !== 'play') return; paused = on; pauseOv.hidden = !on; if (on) { input.boostHeld = false; input.keyBoost = false; input.mouseBoost = false; input.joy = null; drawJoy(); snd('ui_open'); } }
    const onVis = () => { if (document.hidden && screen === 'play') setPause(true); };
    const onBlur = () => { if (screen === 'play') setPause(true); };
    const onResize = () => fitRoot();
    boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (screen === 'play' && pl.len > 10) { input.boostHeld = true; snd('boost'); } });
    const boostOff = () => { input.boostHeld = false; };
    boostBtn.addEventListener('pointerup', boostOff); boostBtn.addEventListener('pointercancel', boostOff); boostBtn.addEventListener('pointerleave', boostOff); boostBtn.addEventListener('contextmenu', e => e.preventDefault());
    $('.sn-pausebtn').addEventListener('click', () => setPause(true));
    pauseOv.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; snd('ui_tap'); if (b.dataset.a === 'resume') setPause(false); else Kit.rules(S('rulesT'), S('rulesHtml')); });
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
    window.addEventListener('resize', onResize); window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    boot();

    /* ---------- debug hook ---------- */
    root.__game = {
      state() {
        if (!world) return { screen };
        return { screen, paused, mode: run ? run.mode : d.mode, t: run ? +run.t.toFixed(2) : 0, alive: pl.alive, len: +pl.len.toFixed(1), maxLen: run ? Math.floor(run.maxLen) : 0, kills: run ? run.kills : 0,
          rank: world.rankOf(pl), snakes: world.snakes.length, food: world.food.length, foodValue: world.totalFoodValue(), zoom: +cam.z.toFixed(3), x: +pl.x.toFixed(1), y: +pl.y.toFixed(1), usedLife: run ? run.usedLife : false, size: [W, H], skins: Object.keys(d.skins), best: d.best, fps: app ? Math.round(app.ticker.FPS) : 0 };
      },
      start(mode) { startRun(mode || d.mode); return this.state(); },
      grow(n) { pl.len += n || 10; run && (run.maxLen = Math.max(run.maxLen, pl.len)); return pl.len; },
      kill() { if (pl.alive) { world.kill(pl, null, 'hedge'); consumeEvents(); } return this.state(); },
      killBot() { const b = world.snakes.find(s => s.bot && s.alive); if (b) { world.kill(b, pl, 'body'); b.x = pl.x + 120; consumeEvents(); } return run && run.kills; },
      setMode(m) { d.mode = m; if (screen === 'start') renderStart(); return d.mode; },
      steer(a) { input.ang = a; }, boost(on) { input.keyBoost = !!on; },
      tick(sec) { const n = Math.round((sec || 1) / STEP); for (let i = 0; i < n; i++) update(STEP); render(STEP); return this.state(); },
      bots() { return world.snakes.filter(s => s.bot).map(s => ({ id: s.id, name: s.name, alive: s.alive, len: +s.len.toFixed(1), x: +s.x.toFixed(1), y: +s.y.toFixed(1), mode: s.aiMode, dist: +Math.hypot(s.x, s.y).toFixed(0) })); },
      bench(n) { n = n || 120; const t0 = performance.now(); for (let i = 0; i < n; i++) { update(STEP); render(STEP); } return +((performance.now() - t0) / n).toFixed(2); },
      fpsSample(ms = 2000) { return new Promise(res => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = now => { n++; worst = Math.max(worst, now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else res({ fps: +(n * 1000 / (now - t0)).toFixed(1), worstMs: +worst.toFixed(1) }); }; requestAnimationFrame(f); }); },
      finish() { finishRun(); }, secondLife() { if (run) { run.usedLife = true; secondLife(); } }, warpTime(sec) { if (run) run.t = sec; return run ? run.t : 0; },
      world: () => world, Sim
    };

    return {
      leaveGuard() { return screen === 'play' && !!run && pl && pl.alive && run.t > 3; },
      destroy() {
        alive = false; timers.forEach(clearTimeout); live.forEach(t => t.kill()); cleanups.forEach(f => f());
        window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
        window.removeEventListener('resize', onResize); window.removeEventListener('blur', onBlur);
        document.removeEventListener('visibilitychange', onVis);
        try { if (app) app.destroy(true, { children: true, texture: true }); } catch (e) { }
        root.style.minHeight = prevMin; delete root.__game; root.innerHTML = '';
      }
    };
  }

  Games.register({
    id: 'snake', icon: '🐍', partner: 'p1', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
    name: { de: 'Wiesenschlange', en: 'Meadow Snake', ru: 'Луговая змейка', uk: 'Лугова змійка' },
    tagline: { de: 'Wachse, weiche aus, schneide Rivalen den Weg ab – auf der großen Wiese.', en: 'Grow, dodge and cut off rivals on the big meadow.', ru: 'Расти, уворачивайся и подрезай соперников на большом лугу.', uk: 'Рости, ухиляйся та підрізай суперників на великому лузі.' },
    kicker: { de: 'Arena-Hit', en: 'Arena hit', ru: 'Хит арены', uk: 'Хіт арени' },
    badges: [
      { id: 'snake_100', icon: '🐍', name: { de: 'Hundert lang', en: 'Hundred long', ru: 'Сотня в длину', uk: 'Сотня завдовжки' } },
      { id: 'snake_first', icon: '👑', name: { de: 'Wiesenkönig', en: 'Meadow king', ru: 'Король луга', uk: 'Король луки' } }
    ],
    thumb, art,
    mount(root, ctx) { return mount(root, ctx); }
  });
})();
