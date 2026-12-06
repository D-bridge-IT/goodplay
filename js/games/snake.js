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
  const WALL_MARGIN = 230;        // bots steer home from here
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
    const pt = pl && pl.alive ? this.farPoint(300, pl.x, pl.y, 350) : p;
    return this.addSnake({ bot: true, name: this.names[i % this.names.length], skin: this.skins[(i * 3 + 1) % this.skins.length], x: pt[0], y: pt[1], ang: this.rng() * TAU, len: len || 8 + Math.floor(this.rng() * 12), shield: 1.5 });
  };
  World.prototype.setup = function (o) {
    o = o || {};
    this.snakes.length = 0; this.food.length = 0; this.foodValue = 0; this.time = 0; this.events.length = 0;
    const pl = this.addSnake({ bot: false, name: o.playerName || 'Du', skin: o.skin || 'meadow', x: 0, y: 0, ang: -Math.PI / 2, len: 10, shield: 1.5 });
    this.playerId = this.snakes.indexOf(pl);
    const nb = clamp(o.bots || 10, 1, MAX_SNAKES - 1);
    for (let i = 0; i < nb; i++) this.spawnBot();
    this.spawnFood(FOOD_TARGET);
    return pl;
  };

  // Respawn a dead snake (bots automatically, the player via explicit call).
  World.prototype.respawn = function (s, x, y, len, shield) {
    const p = (x == null) ? this.farPoint(300, this.player() ? this.player().x : 0, this.player() ? this.player().y : 0, 400) : [x, y];
    // keep inside the arena
    const d = Math.sqrt(p[0] * p[0] + p[1] * p[1]); if (d > R - 260) { p[0] *= (R - 260) / d; p[1] *= (R - 260) / d; }
    s.reset(p[0], p[1], Math.atan2(-p[1], -p[0]) + (this.rng() - 0.5), len || 8 + Math.floor(this.rng() * 12), shield == null ? 1.5 : shield);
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
    // 3) pick a behaviour when the current one expires
    if (s.aiT <= 0) {
      const r0 = this.rng();
      if (pl && pl.alive && !pl.shield && r0 < 0.12 + diff * 0.35 && s.len > 15) {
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

  const Sim = { R, STEP, MAX_FOOD, FOOD_TARGET, MAX_SNAKES, TURN, WALL_MARGIN, Hash, World, Snake, samplePath, radiusFor, spacingFor, angDiff, clamp };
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
      rulesT: 'Regeln', rulesHtml: '<ul><li>Lenke deine Schlange über die Wiese und sammle Beeren und Samen – jede macht dich länger.</li><li>Trifft dein Kopf den Körper einer anderen Schlange oder die Hecke, ist der Lauf vorbei. Trifft eine andere Schlange <b>dich</b>, zerfällt sie zu Futter.</li><li><b>Turbo</b> macht schnell, kostet aber Länge.</li><li>Nach dem Start bist du 1,5 s geschützt.</li><li><b>Endlos:</b> so lang wie möglich werden. <b>3-Min-Match:</b> wer am Ende am längsten ist, gewinnt. <b>Tageslauf:</b> ein Match mit festem Startfeld, einmal am Tag.</li><li>Sterne: 1 pro 50 Länge (max. 20), +10 für ein gewonnenes Match. Häute werden durch Erfolge freigeschaltet, nie gekauft.</li></ul>',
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
      rulesT: 'Rules', rulesHtml: '<ul><li>Steer your snake across the meadow and collect berries and seeds – each one makes you longer.</li><li>If your head hits another snake’s body or the hedge, the run is over. If another snake hits <b>you</b>, it bursts into food.</li><li><b>Boost</b> is fast but costs length.</li><li>You are shielded for 1.5 s after spawning.</li><li><b>Endless:</b> get as long as you can. <b>3-min match:</b> longest snake at the end wins. <b>Daily run:</b> a match with a fixed field, once per day.</li><li>Stars: 1 per 50 length (max 20), +10 for winning a match. Skins are unlocked by achievements, never bought.</li></ul>',
      sk_meadow: 'Meadow', sk_stripes: 'Stripes', sk_dots: 'Dots', sk_gradient: 'Sunset', sk_autumn: 'Autumn leaves', sk_berry: 'Berry', sk_night: 'Night', sk_gold: 'Gold',
      b100: 'Hundred long', bfirst: 'Meadow king'
    },
    ru: {
      tagline: 'Расти, уворачивайся и подрезай соперников на большом лугу.', kicker: 'Хит арены',
      play: 'Играть', endless: 'Бесконечный', match: 'Матч 3 мин', daily: 'Заезд дня', dailyDone: 'Сегодня пройден ✓', modes: 'Режим', skins: 'Окрас',
      length: 'Длина', kills: 'Победы', rank: 'Место', time: 'Время', best: 'Рекорд', you: 'Ты', leader: 'Ты №1!', boost: 'Ускорение',
      died: 'Попался!', byHedge: 'Ты влетел в изгородь.', byBody: '{n} тебя подрезал(а).', secondLife: 'Вторая жизнь', secondLifeSub: 'Посмотреть рекламу — вернуться с половиной длины', giveUp: 'Закончить',
      paused: 'Пауза', resume: 'Продолжить', newBest: 'Новый рекорд!', matchOver: 'Матч окончен', place: 'Место {n} из {m}', won: 'Матч выигран!', maxLen: 'Макс. длина', runEnd: 'Заезд окончен',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ изгородь', skinNew: 'Новый окрас: {n}', locked: 'Закрыто', unlockLen: 'Длина {n}', unlockKills: '{n} побед за заезд', unlockKillsTotal: '{n} побед всего', unlockWin: 'Выиграть матч',
      hint: 'Коснись экрана и веди · кнопка ускорения справа или двойное касание · клавиатура: стрелки/WASD, пробел',
      rulesT: 'Правила', rulesHtml: '<ul><li>Веди змейку по лугу и собирай ягоды и семена — каждое делает тебя длиннее.</li><li>Если голова врезается в тело другой змейки или в изгородь — заезд окончен. Если другая змейка врезается в <b>тебя</b>, она рассыпается в еду.</li><li><b>Ускорение</b> быстрое, но стоит длины.</li><li>После старта ты защищён 1,5 с.</li><li><b>Бесконечный:</b> стань как можно длиннее. <b>Матч 3 мин:</b> побеждает самая длинная змейка в конце. <b>Заезд дня:</b> матч с фиксированным полем, раз в день.</li><li>Звёзды: 1 за каждые 50 длины (макс. 20), +10 за выигранный матч. Окрасы открываются достижениями, никогда не покупаются.</li></ul>',
      sk_meadow: 'Луг', sk_stripes: 'Полоски', sk_dots: 'Горошек', sk_gradient: 'Закат', sk_autumn: 'Осень', sk_berry: 'Ягода', sk_night: 'Ночь', sk_gold: 'Золото',
      b100: 'Сотня в длину', bfirst: 'Король луга'
    },
    uk: {
      tagline: 'Рости, ухиляйся та підрізай суперників на великому лузі.', kicker: 'Хіт арени',
      play: 'Грати', endless: 'Безкінечний', match: 'Матч 3 хв', daily: 'Заїзд дня', dailyDone: 'Сьогодні пройдено ✓', modes: 'Режим', skins: 'Забарвлення',
      length: 'Довжина', kills: 'Перемоги', rank: 'Місце', time: 'Час', best: 'Рекорд', you: 'Ти', leader: 'Ти №1!', boost: 'Прискорення',
      died: 'Упіймали!', byHedge: 'Ти влетів у живопліт.', byBody: '{n} тебе підрізав(ла).', secondLife: 'Друге життя', secondLifeSub: 'Переглянути рекламу — повернутися з половиною довжини', giveUp: 'Завершити',
      paused: 'Пауза', resume: 'Продовжити', newBest: 'Новий рекорд!', matchOver: 'Матч завершено', place: 'Місце {n} з {m}', won: 'Матч виграно!', maxLen: 'Макс. довжина', runEnd: 'Заїзд завершено',
      feed: '{a} ✕ {b}', feedHedge: '{a} ✕ живопліт', skinNew: 'Нове забарвлення: {n}', locked: 'Закрито', unlockLen: 'Довжина {n}', unlockKills: '{n} перемог за заїзд', unlockKillsTotal: '{n} перемог загалом', unlockWin: 'Виграти матч',
      hint: 'Торкнися екрана й керуй · кнопка прискорення праворуч або подвійний дотик · клавіатура: стрілки/WASD, пробіл',
      rulesT: 'Правила', rulesHtml: '<ul><li>Веди змійку лугом і збирай ягоди та насіння — кожне робить тебе довшим.</li><li>Якщо голова влучає в тіло іншої змійки або в живопліт — заїзд завершено. Якщо інша змійка влучає в <b>тебе</b>, вона розсипається на їжу.</li><li><b>Прискорення</b> швидке, але коштує довжини.</li><li>Після старту ти захищений 1,5 с.</li><li><b>Безкінечний:</b> стань якнайдовшим. <b>Матч 3 хв:</b> перемагає найдовша змійка наприкінці. <b>Заїзд дня:</b> матч із фіксованим полем, раз на день.</li><li>Зірки: 1 за кожні 50 довжини (макс. 20), +10 за виграний матч. Забарвлення відкриваються досягненнями, їх ніколи не купують.</li></ul>',
      sk_meadow: 'Луг', sk_stripes: 'Смужки', sk_dots: 'Горошок', sk_gradient: 'Захід', sk_autumn: 'Осінь', sk_berry: 'Ягода', sk_night: 'Ніч', sk_gold: 'Золото',
      b100: 'Сотня завдовжки', bfirst: 'Король луки'
    }
  });

  // Skins: colours + pattern; unlock rule {len|kills|killsTotal|win}
  const SKINS = [
    { id: 'meadow', a: '#5fbf5a', b: '#2f8f3f', c: '#d9f7c2', pat: 'plain', unlock: null },
    { id: 'stripes', a: '#f6a742', b: '#d8651e', c: '#ffe8a3', pat: 'stripes', unlock: { len: 50 } },
    { id: 'dots', a: '#4ea3e6', b: '#2366b8', c: '#ffffff', pat: 'dots', unlock: { len: 100 } },
    { id: 'gradient', a: '#ff7eb3', b: '#7a4ae6', c: '#ffd6ea', pat: 'gradient', unlock: { len: 200 } },
    { id: 'autumn', a: '#e8803a', b: '#9b3a1a', c: '#ffd166', pat: 'leaves', unlock: { len: 300 } },
    { id: 'berry', a: '#9b5de5', b: '#5a2d9c', c: '#ff5d8f', pat: 'berry', unlock: { kills: 3 } },
    { id: 'night', a: '#2b3a67', b: '#131a33', c: '#ffe66d', pat: 'night', unlock: { killsTotal: 10 } },
    { id: 'gold', a: '#ffd166', b: '#c98a0b', c: '#fff6cf', pat: 'gold', unlock: { win: true } }
  ];
  const SKIN = {}; SKINS.forEach(k => SKIN[k.id] = k);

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

  Games.register({
    id: 'snake', icon: '🐍', partner: 'p1', tier: 'top', cat: 'casual', isNew: true,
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

  /* ======================================================================
     Mount: canvas renderer, input, HUD and game flow
     ====================================================================== */
  function mount(root, ctx) {
    const d = ctx.data;
    d.best = d.best || { endless: 0, match: 0, daily: 0 };
    d.skins = d.skins || { meadow: true };
    d.skin = d.skin && d.skins[d.skin] ? d.skin : 'meadow';
    d.mode = d.mode || 'endless';
    d.killsTotal = d.killsTotal || 0; d.runs = d.runs || 0;
    const dayKey = () => { const t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); };
    const MATCH_T = 180;

    root.innerHTML = `<div class="sn-root">
      <canvas class="sn-cv" aria-label="${esc(L({ de: 'Wiesenschlange', en: 'Meadow Snake', ru: 'Луговая змейка', uk: 'Лугова змійка' }))}"></canvas>
      <div class="sn-hud" hidden>
        <div class="sn-stats"><span class="sn-stat"><i>🐍</i><b class="sn-len">10</b></span><span class="sn-stat sn-time" hidden><i>⏱</i><b>3:00</b></span><span class="sn-stat"><i>⚔️</i><b class="sn-kills">0</b></span></div>
        <ol class="sn-lb"></ol>
        <div class="sn-feed"></div>
        <div class="sn-banner" hidden></div>
        <button class="sn-boost" aria-label="${esc(S('boost'))}"><span></span></button>
        <button class="sn-pausebtn" aria-label="${esc(S('paused'))}">II</button>
      </div>
      <div class="sn-ov sn-start"></div>
      <div class="sn-ov sn-pause" hidden><div class="sn-card"><h3>${esc(S('paused'))}</h3><button class="btn btn-primary" data-a="resume">${esc(S('resume'))}</button><button class="btn btn-ghost" data-a="rules">${esc(S('rulesT'))}</button></div></div>
      <div class="sn-ov sn-dead" hidden></div>
    </div>`;
    const wrap = root.querySelector('.sn-root'), cv = root.querySelector('.sn-cv'), g = cv.getContext('2d');
    const hud = root.querySelector('.sn-hud'), lenEl = root.querySelector('.sn-len'), killsEl = root.querySelector('.sn-kills'), timeEl = root.querySelector('.sn-time'), lbEl = root.querySelector('.sn-lb'), feedEl = root.querySelector('.sn-feed'), bannerEl = root.querySelector('.sn-banner'), boostBtn = root.querySelector('.sn-boost');
    const startOv = root.querySelector('.sn-start'), pauseOv = root.querySelector('.sn-pause'), deadOv = root.querySelector('.sn-dead');

    /* ---------- sizing ---------- */
    let W = 360, H = 560, DPR = 1;
    function resize() {
      const rw = Math.round(wrap.clientWidth) || 360;
      const top = wrap.getBoundingClientRect().top;
      const avail = (window.innerHeight || 700) - Math.max(0, top) - 14;
      W = Math.max(280, Math.min(460, rw)); H = Math.round(Math.max(440, Math.min(600, avail)));
      DPR = Math.max(1, Math.min(2, Math.round((window.devicePixelRatio || 1) * 4) / 4));
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.height = H + 'px';
    }

    /* ---------- art caches ---------- */
    function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
    // grass tile (world units 1:1) with blades, clover, small flowers
    const TILE = 384;
    const grass = mk(TILE, TILE, (x, w, h) => {
      const r = Kit.rng(7); x.fillStyle = '#7fd36a'; x.fillRect(0, 0, w, h);
      // every mark is drawn wrapped (±w/±h) so the tile repeats without seams
      const wrap = (px, py, m, fn) => { for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const X = px + ox * w, Y = py + oy * h; if (X > -m && X < w + m && Y > -m && Y < h + m) fn(X, Y); } };
      for (let i = 0; i < 420; i++) { const px = r() * w, py = r() * h, s = 14 + r() * 26, rot = r() * 3; x.fillStyle = `hsla(${105 + r() * 20},${55 + r() * 20}%,${48 + r() * 18}%,.35)`; wrap(px, py, s, (X, Y) => { x.beginPath(); x.ellipse(X, Y, s, s * .6, rot, 0, TAU); x.fill(); }); }
      for (let i = 0; i < 260; i++) { const px = r() * w, py = r() * h, a = (r() - .5) * 6, b = (r() - .5) * 10, c = 10 + r() * 6; x.strokeStyle = `hsla(${110 + r() * 20},60%,${30 + r() * 20}%,.45)`; x.lineWidth = 1.5; wrap(px, py, 20, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + a, Y - 6, X + b, Y - c); x.stroke(); }); }
      for (let i = 0; i < 14; i++) { // flowers
        const px = r() * w, py = r() * h, col = ['#fff', '#ffd6e7', '#fff3b0', '#e9d5ff'][i % 4];
        wrap(px, py, 8, (X, Y) => { for (let k = 0; k < 5; k++) { x.fillStyle = col; x.beginPath(); x.arc(X + Math.cos(k / 5 * TAU) * 3.2, Y + Math.sin(k / 5 * TAU) * 3.2, 2.4, 0, TAU); x.fill(); } x.fillStyle = '#f59e0b'; x.beginPath(); x.arc(X, Y, 1.6, 0, TAU); x.fill(); });
      }
      for (let i = 0; i < 10; i++) { const px = r() * w, py = r() * h; x.fillStyle = 'rgba(255,255,255,.25)'; wrap(px, py, 4, (X, Y) => { x.beginPath(); x.arc(X, Y, 1.3, 0, TAU); x.fill(); }); }
    });
    let grassPat = null;
    // food sprites, keyed by kind+hue
    const foodCache = new Map();
    function foodSprite(kind, hue) {
      const key = kind + ':' + hue; let c = foodCache.get(key); if (c) return c;
      const sz = 48; c = mk(sz, sz, (x, w) => {
        const cx = w / 2;
        const glow = x.createRadialGradient(cx, cx, 2, cx, cx, cx); glow.addColorStop(0, `hsla(${hue},95%,75%,.75)`); glow.addColorStop(.6, `hsla(${hue},95%,65%,.18)`); glow.addColorStop(1, `hsla(${hue},95%,65%,0)`);
        x.fillStyle = glow; x.fillRect(0, 0, w, w);
        const rr = kind === 'gold' ? 11 : kind === 'seed' ? 8 : kind === 'drop' ? 8 : 7;
        const body = x.createRadialGradient(cx - rr * .35, cx - rr * .4, 1, cx, cx, rr); body.addColorStop(0, `hsl(${hue},95%,82%)`); body.addColorStop(.55, `hsl(${hue},80%,58%)`); body.addColorStop(1, `hsl(${hue},70%,38%)`);
        x.fillStyle = body; x.beginPath();
        if (kind === 'seed') x.ellipse(cx, cx, rr * .7, rr, 0.6, 0, TAU); else x.arc(cx, cx, rr, 0, TAU);
        x.fill();
        x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(cx - rr * .35, cx - rr * .4, rr * .3, rr * .18, -0.6, 0, TAU); x.fill();
        if (kind === 'gold') { x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1.5; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 14, cx + Math.sin(a) * 14); x.lineTo(cx + Math.cos(a) * 19, cx + Math.sin(a) * 19); x.stroke(); } }
        if (kind === 'berry') { x.fillStyle = '#3f8f3a'; x.beginPath(); x.ellipse(cx + 1, cx - rr - 1, 3, 1.6, -0.5, 0, TAU); x.fill(); }
      });
      foodCache.set(key, c); return c;
    }
    // hedge bush sprite
    const bush = mk(96, 96, (x, w) => {
      const r = Kit.rng(3);
      for (let i = 0; i < 9; i++) { const px = 48 + (r() - .5) * 40, py = 48 + (r() - .5) * 40, s = 18 + r() * 14; const gr = x.createRadialGradient(px - s * .3, py - s * .3, 1, px, py, s); gr.addColorStop(0, '#3f9a48'); gr.addColorStop(1, '#1d5a2a'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, s, 0, TAU); x.fill(); }
      for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#e11d48' : '#fff'; x.beginPath(); x.arc(30 + r() * 36, 30 + r() * 36, 1.8, 0, TAU); x.fill(); }
    });

    /* ---------- world + run state ---------- */
    const lang = NAMES[LANG] ? LANG : 'de';
    let world = null, pl = null;
    let screen = 'start', paused = false, alive = true, raf = 0, last = 0, acc = 0, clock = 0;
    let run = null;  // {mode, t, usedLife, over, maxLen, kills, startedAt, seed}
    const cam = { x: 0, y: 0, z: 1, shake: 0 };
    const parts = [];   // particles {x,y,vx,vy,life,max,col,sz}
    const floats = [];  // "+N" {x,y,t,text,col}
    const feed = [];
    let leaderShown = false, lbTick = 0;
    const input = { joy: null, ang: null, boostHeld: false, keyBoost: false, mouse: null, lastTap: 0, dblBoostT: 0 };

    function newWorld(seed) {
      const rng = seed != null ? Kit.rng(seed) : Math.random;
      world = new Sim.World({ rng, names: NAMES[lang], skins: SKINS.map(k => k.id) });
      pl = world.setup({ playerName: S('you'), skin: d.skin, bots: 10 });
      cam.x = pl.x; cam.y = pl.y; cam.z = 1; cam.shake = 0;
      parts.length = 0; floats.length = 0; feed.length = 0; feedEl.innerHTML = ''; leaderShown = false;
    }

    /* ---------- rendering ---------- */
    function w2s(x, y) { return [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2]; }
    function drawSnake(s) {
      const sk = SKIN[s.skin] || SKINS[0], r = s.radius(), n = s.segs.n, sx = s.segs.x, sy = s.segs.y;
      const dead = !s.alive, fade = dead ? Math.max(0, 1 - (world.time - s.deathT) / 0.5) : 1;
      if (fade <= 0) return;
      g.globalAlpha = fade;
      // shadow
      g.fillStyle = 'rgba(20,50,25,.22)';
      for (let i = n - 1; i >= 0; i -= 1) { g.beginPath(); g.arc(sx[i] + 3, sy[i] + r * 0.45, r * 0.95, 0, TAU); g.fill(); }
      // outline pass
      g.fillStyle = sk.b;
      for (let i = n - 1; i >= 0; i--) { g.beginPath(); g.arc(sx[i], sy[i], r + 1.6, 0, TAU); g.fill(); }
      // body pass (tail → head so the head sits on top)
      for (let i = n - 1; i >= 0; i--) {
        let col = sk.a;
        const t = i / Math.max(1, n - 1);
        if (sk.pat === 'gradient') col = i % 2 ? sk.a : mixHex(sk.a, sk.b, 0.5 + 0.5 * Math.sin(t * 9));
        else if (sk.pat === 'stripes') col = (i % 4 < 2) ? sk.a : sk.c;
        else if (sk.pat === 'leaves') col = ['#e8803a', '#c9442c', '#f2b134', '#9b5a2b'][i % 4];
        else if (sk.pat === 'night') col = i % 5 === 0 ? '#3b4f8f' : sk.a;
        else if (sk.pat === 'gold') col = i % 3 === 0 ? sk.c : sk.a;
        g.fillStyle = col;
        // squash: the first segments flatten against the turn
        const sq = i < 4 && !dead ? Math.min(0.22, Math.abs(s.turnV) * 0.09) * (1 - i / 4) : 0;
        if (sq > 0.02) { g.save(); g.translate(sx[i], sy[i]); g.rotate(s.ang); g.scale(1 - sq, 1 + sq); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); }
        else { g.beginPath(); g.arc(sx[i], sy[i], r, 0, TAU); g.fill(); }
        // highlight
        g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(sx[i] - r * .25, sy[i] - r * .3, r * .45, 0, TAU); g.fill();
        if (sk.pat === 'dots' && i % 2 === 1) { g.fillStyle = sk.c; g.beginPath(); g.arc(sx[i], sy[i], r * .32, 0, TAU); g.fill(); }
        else if (sk.pat === 'berry' && i % 3 === 1) { g.fillStyle = sk.c; g.beginPath(); g.arc(sx[i] + r * .2, sy[i] + r * .1, r * .3, 0, TAU); g.fill(); }
        else if (sk.pat === 'night' && i % 5 === 2) { g.fillStyle = sk.c; g.beginPath(); g.arc(sx[i], sy[i], r * .18, 0, TAU); g.fill(); }
        else if (sk.pat === 'leaves') { g.strokeStyle = 'rgba(120,40,10,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx[i] - r * .5, sy[i] + r * .3); g.lineTo(sx[i] + r * .5, sy[i] - r * .3); g.stroke(); }
      }
      // head details: eyes look toward the steering direction
      const hx = sx[0], hy = sy[0], look = (s === pl && input.ang != null) ? input.ang : s.target;
      const la = Sim.angDiff(s.ang, look), lx = Math.cos(s.ang + la * .5), ly = Math.sin(s.ang + la * .5);
      const ex = Math.cos(s.ang) * r * .45, ey = Math.sin(s.ang) * r * .45, px = -Math.sin(s.ang) * r * .5, py = Math.cos(s.ang) * r * .5, er = r * .34;
      for (const sgn of [-1, 1]) {
        const cx = hx + ex + px * sgn, cy = hy + ey + py * sgn;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, er, 0, TAU); g.fill();
        g.fillStyle = '#17202b'; g.beginPath(); g.arc(cx + lx * er * .45, cy + ly * er * .45, er * .55, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + lx * er * .45 + er * .2, cy + ly * er * .45 - er * .25, er * .18, 0, TAU); g.fill();
      }
      // tongue flick
      if (!dead && Math.sin(world.time * 7 + s.id) > 0.8) { g.strokeStyle = '#e11d48'; g.lineWidth = Math.max(1.2, r * .12); g.lineCap = 'round'; g.beginPath(); g.moveTo(hx + Math.cos(s.ang) * r, hy + Math.sin(s.ang) * r); g.lineTo(hx + Math.cos(s.ang) * r * 1.6, hy + Math.sin(s.ang) * r * 1.6); g.stroke(); }
      // shield ring
      if (s.shield > 0 && s.alive) { g.strokeStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(world.time * 12)})`; g.lineWidth = 2.5; g.setLineDash([6, 6]); g.beginPath(); g.arc(hx, hy, r * 1.9, world.time * 2, world.time * 2 + TAU); g.stroke(); g.setLineDash([]); }
      g.globalAlpha = 1;
      // name tag (bots) / crown (leader)
      if (s.alive) {
        const fs = 11 / cam.z, isLead = world.ranking()[0] === s;
        if (s.bot || isLead) {
          g.font = `700 ${fs}px system-ui, -apple-system, Segoe UI, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
          const label = (isLead ? '👑 ' : '') + (s.bot ? s.name : '');
          g.lineWidth = 3 / cam.z; g.strokeStyle = 'rgba(15,40,20,.55)'; g.strokeText(label, hx, hy - r - 6 / cam.z); g.fillStyle = '#fff'; g.fillText(label, hx, hy - r - 6 / cam.z);
        }
      }
    }
    function mixHex(a, b, t) {
      const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
      const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t), gg = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t), bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
      return `rgb(${r},${gg},${bl})`;
    }

    function render() {
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      // outside the meadow: deep hedge green
      g.fillStyle = '#1b4d27'; g.fillRect(0, 0, W, H);
      const shx = cam.shake > 0 ? (Math.random() - .5) * cam.shake * 10 : 0, shy = cam.shake > 0 ? (Math.random() - .5) * cam.shake * 10 : 0;
      g.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, DPR * (W / 2 - cam.x * cam.z + shx), DPR * (H / 2 - cam.y * cam.z + shy));
      // visible world rect
      const vx0 = cam.x - W / 2 / cam.z - 60, vx1 = cam.x + W / 2 / cam.z + 60, vy0 = cam.y - H / 2 / cam.z - 60, vy1 = cam.y + H / 2 / cam.z + 60;
      const vis = (x, y, m) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;
      // meadow disc with grass pattern
      if (!grassPat) grassPat = g.createPattern(grass, 'repeat');
      g.save(); g.beginPath(); g.arc(0, 0, Sim.R, 0, TAU); g.clip();
      g.fillStyle = grassPat; g.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      // soft vignette toward the hedge
      const vg = g.createRadialGradient(0, 0, Sim.R * 0.75, 0, 0, Sim.R); vg.addColorStop(0, 'rgba(20,60,30,0)'); vg.addColorStop(1, 'rgba(20,60,30,.45)');
      g.fillStyle = vg; g.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      // stones
      for (const st of world.decor) {
        if (!vis(st.x, st.y, 40)) continue;
        g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(st.x + 2, st.y + st.s * .35, st.s, st.s * .55, 0, 0, TAU); g.fill();
        g.fillStyle = st.k === 0 ? '#9aa6b1' : st.k === 1 ? '#aeb8c1' : '#8c98a4'; g.beginPath(); g.ellipse(st.x, st.y, st.s, st.s * .7, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(st.x - st.s * .3, st.y - st.s * .3, st.s * .45, st.s * .25, -0.4, 0, TAU); g.fill();
      }
      g.restore();
      // hedge ring (two rows of bushes, only the visible ones)
      const nB = 170;
      for (let row = 0; row < 2; row++) {
        const rr = Sim.R + 10 + row * 34, sz = row ? 76 : 64;
        for (let i = 0; i < nB; i++) {
          const a = (i + row * .5) / nB * TAU, bx = Math.cos(a) * rr, by = Math.sin(a) * rr;
          if (!vis(bx, by, 60)) continue;
          g.drawImage(bush, bx - sz / 2, by - sz / 2, sz, sz);
        }
      }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, Sim.R - 2, 0, TAU); g.stroke();
      // food
      for (let i = 0; i < world.food.length; i++) {
        const f = world.food[i]; if (!vis(f.x, f.y, 20)) continue;
        const pulse = 1 + 0.12 * Math.sin(world.time * 4 + f.ph), sz = (f.r * 2 + 18) * pulse * (f.t < 0.3 ? f.t / 0.3 : 1);
        g.drawImage(foodSprite(f.kind, f.hue), f.x - sz / 2, f.y - sz / 2 - (f.kind === 'gold' ? 3 * Math.sin(world.time * 3 + f.ph) : 0), sz, sz);
      }
      // snakes, small first so the big ones draw on top
      const order = world.snakes.slice().sort((a, b) => a.len - b.len);
      for (const s of order) { if (!s.alive && world.time - s.deathT > 0.5) continue; if (!vis(s.x, s.y, 400)) { let any = false; for (let k = 0; k < s.segs.n; k += 6) if (vis(s.segs.x[k], s.segs.y[k], 40)) { any = true; break; } if (!any) continue; } drawSnake(s); }
      // particles
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i], a = p.life / p.max; g.globalAlpha = a; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.sz * (0.4 + 0.6 * a), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      // floaters
      for (const f of floats) {
        const a = Math.min(1, (1 - f.t) * 2), fs = (f.big ? 20 : 15) / cam.z;
        g.globalAlpha = a; g.font = `800 ${fs}px system-ui, -apple-system, Segoe UI, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 4 / cam.z; g.strokeStyle = 'rgba(15,40,20,.6)'; g.strokeText(f.text, f.x, f.y - f.t * 40 / cam.z); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y - f.t * 40 / cam.z);
      }
      g.globalAlpha = 1;
      // joystick (screen space)
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (input.joy && screen === 'play') {
        const j = input.joy; g.globalAlpha = .55; g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(j.x, j.y, 44, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
        const dx = j.cx - j.x, dy = j.cy - j.y, dd = Math.min(44, Math.hypot(dx, dy)) / (Math.hypot(dx, dy) || 1);
        g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(j.x + dx * dd, j.y + dy * dd, 18, 0, TAU); g.fill(); g.globalAlpha = 1;
      }
      // boost vignette
      if (pl && pl.boost && pl.alive) { const bv = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .75); bv.addColorStop(0, 'rgba(255,220,120,0)'); bv.addColorStop(1, 'rgba(255,200,80,.28)'); g.fillStyle = bv; g.fillRect(0, 0, W, H); }
    }

    /* ---------- feel: events → particles, floaters, feed, sounds ---------- */
    function spawnParts(x, y, n, col, speed, sz, life) {
      for (let i = 0; i < n && parts.length < 220; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, col, sz: sz * (0.6 + Math.random() * .8) }); }
    }
    function addFeed(text, cls) {
      const el = document.createElement('div'); el.className = 'sn-feeditem ' + (cls || ''); el.textContent = text; feedEl.appendChild(el);
      while (feedEl.children.length > 4) feedEl.firstChild.remove();
      setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3200);
    }
    function consumeEvents() {
      const ev = world.events;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        if (e.type === 'eat') {
          if (e.id === pl.id) {
            ctx.sound(e.kind === 'gold' ? 'rare' : e.v >= 3 ? 'coin' : 'pop');
            floats.push({ x: e.x, y: e.y, t: 0, text: '+' + e.v, col: e.kind === 'gold' ? '#ffd166' : '#fff', big: e.v >= 3 });
            spawnParts(e.x, e.y, e.kind === 'gold' ? 14 : 5, `hsl(${e.hue},90%,70%)`, 90, 3, 0.4);
            if (e.kind === 'gold') cam.shake = Math.max(cam.shake, .35);
          }
        } else if (e.type === 'death') {
          spawnParts(e.x, e.y, e.bot ? 22 : 36, `hsl(${e.hue},80%,65%)`, 220, 5, 0.7);
          spawnParts(e.x, e.y, 10, '#fff', 160, 3, 0.5);
          const nameOf = id => id === pl.id ? S('you') : (world.snakes.find(s => s.id === id) || {}).name || '';
          if (e.cause === 'hedge') addFeed(S('feedHedge', { a: nameOf(e.id) }), e.id === pl.id ? 'me' : '');
          else addFeed(S('feed', { a: nameOf(e.killer), b: nameOf(e.id) }), e.killer === pl.id ? 'good' : e.id === pl.id ? 'me' : '');
          if (e.killer === pl.id) { ctx.sound('match'); run.kills++; d.killsTotal++; floats.push({ x: pl.x, y: pl.y - 30, t: 0, text: '⚔️ +1', col: '#ffd166', big: true }); cam.shake = Math.max(cam.shake, .5); checkSkins(); }
          else if (e.id !== pl.id) ctx.sound('drop');
          if (e.id === pl.id) { cam.shake = 1; ctx.sound('shatter'); onPlayerDeath(e); }
        } else if (e.type === 'crumb') {
          // nothing extra; the sim already dropped a food crumb
        }
      }
      ev.length = 0;
    }

    /* ---------- HUD ---------- */
    let lastLen = -1, lastKills = -1, lastRank = 0;
    function updateHud(dt) {
      const len = Math.floor(pl.len);
      if (len !== lastLen) { lenEl.textContent = len; if (len > lastLen && lastLen >= 0) Kit.bump(lenEl.parentElement); lastLen = len; }
      if (run.kills !== lastKills) { killsEl.textContent = run.kills; Kit.bump(killsEl.parentElement); lastKills = run.kills; }
      if (run.mode !== 'endless') { const left = Math.max(0, Math.ceil(MATCH_T - run.t)); const txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; const b = timeEl.querySelector('b'); if (b.textContent !== txt) { b.textContent = txt; if (left <= 10) { timeEl.classList.add('hot'); if (left > 0) ctx.sound('tick'); } } }
      lbTick -= dt;
      if (lbTick <= 0) {
        lbTick = 0.25;
        const rk = world.ranking(), top = rk.slice(0, 5), myRank = rk.indexOf(pl) + 1;
        let html = '';
        top.forEach((s, i) => { html += `<li class="${s === pl ? 'me' : ''}"><i style="background:${(SKIN[s.skin] || SKINS[0]).a}"></i><span>${esc(s === pl ? S('you') : s.name)}</span><b>${Math.floor(s.len)}</b></li>`; });
        if (myRank > 5) html += `<li class="me far"><i style="background:${SKIN[pl.skin].a}"></i><span>${myRank}. ${esc(S('you'))}</span><b>${Math.floor(pl.len)}</b></li>`;
        lbEl.innerHTML = html;
        if (myRank === 1 && pl.alive && rk.length > 1 && !leaderShown) { leaderShown = true; showBanner(S('leader')); ctx.sound('fanfare'); }
        if (myRank !== 1) leaderShown = false;
        lastRank = myRank;
      }
    }
    let bannerT = null;
    function showBanner(text) {
      bannerEl.textContent = text; bannerEl.hidden = false; bannerEl.classList.remove('show'); void bannerEl.offsetWidth; bannerEl.classList.add('show');
      clearTimeout(bannerT); bannerT = setTimeout(() => { bannerEl.hidden = true; }, 2200);
    }

    /* ---------- skins / unlocks ---------- */
    function skinUnlocked(k) {
      if (!k.unlock) return true; if (d.skins[k.id]) return true;
      const u = k.unlock;
      if (u.len) return (run && run.maxLen >= u.len) || Math.max(d.best.endless, d.best.match, d.best.daily) >= u.len;
      if (u.kills) return run && run.kills >= u.kills;
      if (u.killsTotal) return d.killsTotal >= u.killsTotal;
      if (u.win) return !!d.wonMatch;
      return false;
    }
    function unlockText(k) { const u = k.unlock; return u.len ? S('unlockLen', { n: u.len }) : u.kills ? S('unlockKills', { n: u.kills }) : u.killsTotal ? S('unlockKillsTotal', { n: u.killsTotal }) : S('unlockWin'); }
    function checkSkins() {
      let changed = false;
      for (const k of SKINS) if (!d.skins[k.id] && skinUnlocked(k)) { d.skins[k.id] = true; changed = true; ctx.toast(`✨ ${S('skinNew', { n: S('sk_' + k.id) })}`, 'good'); ctx.sound('bell'); }
      if (changed) ctx.save();
    }
    function skinPreview(c, k) {
      const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
      const pts = []; for (let i = 0; i < 7; i++) pts.push([w * .18 + i * w * .105, h / 2 + Math.sin(i * .9) * h * .16]);
      x.fillStyle = k.b; for (let i = 6; i >= 0; i--) { x.beginPath(); x.arc(pts[i][0], pts[i][1], 9.5, 0, TAU); x.fill(); }
      for (let i = 6; i >= 0; i--) {
        let col = k.a; if (k.pat === 'stripes') col = (i % 4 < 2) ? k.a : k.c; else if (k.pat === 'leaves') col = ['#e8803a', '#c9442c', '#f2b134', '#9b5a2b'][i % 4]; else if (k.pat === 'gradient') col = i % 2 ? k.a : k.b; else if (k.pat === 'gold') col = i % 3 === 0 ? k.c : k.a;
        x.fillStyle = col; x.beginPath(); x.arc(pts[i][0], pts[i][1], 8, 0, TAU); x.fill();
        if ((k.pat === 'dots' && i % 2) || (k.pat === 'berry' && i % 3 === 1) || (k.pat === 'night' && i % 5 === 2)) { x.fillStyle = k.c; x.beginPath(); x.arc(pts[i][0], pts[i][1], k.pat === 'night' ? 1.6 : 2.6, 0, TAU); x.fill(); }
        x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(pts[i][0] - 2, pts[i][1] - 2.5, 3.5, 0, TAU); x.fill();
      }
      const [hx, hy] = pts[0]; x.fillStyle = '#fff'; x.beginPath(); x.arc(hx - 2, hy - 3.5, 2.6, 0, TAU); x.arc(hx - 2, hy + 3.5, 2.6, 0, TAU); x.fill(); x.fillStyle = '#17202b'; x.beginPath(); x.arc(hx - 3, hy - 3.5, 1.4, 0, TAU); x.arc(hx - 3, hy + 3.5, 1.4, 0, TAU); x.fill();
    }

    /* ---------- start screen ---------- */
    function renderStart() {
      screen = 'start'; hud.hidden = true; deadOv.hidden = true; pauseOv.hidden = true; startOv.hidden = false;
      const dailyDone = d.daily === dayKey();
      const modes = [['endless', S('endless')], ['match', S('match')], ['daily', dailyDone ? S('dailyDone') : S('daily')]];
      startOv.innerHTML = `<div class="sn-card sn-startcard">
        <div class="sn-title"><span class="sn-logo"></span><h3>${esc(L({ de: 'Wiesenschlange', en: 'Meadow Snake', ru: 'Луговая змейка', uk: 'Лугова змійка' }))}</h3></div>
        <div class="sn-modes">${modes.map(m => `<button data-mode="${m[0]}" class="${d.mode === m[0] ? 'on' : ''} ${m[0] === 'daily' && dailyDone ? 'done' : ''}">${esc(m[1])}<small>${S('best')}: ${d.best[m[0]] || 0}</small></button>`).join('')}</div>
        <div class="sn-skins">${SKINS.map(k => { const ok = skinUnlocked(k); return `<button data-skin="${k.id}" class="${d.skin === k.id ? 'on' : ''} ${ok ? '' : 'lock'}" title="${esc(ok ? S('sk_' + k.id) : unlockText(k))}"><canvas width="84" height="40"></canvas>${ok ? '' : `<span>🔒 ${esc(unlockText(k))}</span>`}</button>`; }).join('')}</div>
        <button class="btn btn-primary sn-play">▶ ${esc(S('play'))}</button>
        <div class="sn-row"><button class="gk-link" data-a="rules">${esc(S('rulesT'))}</button></div>
        <p class="sn-hint">${esc(S('hint'))}</p>
      </div>`;
      startOv.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { ctx.sound('tap'); d.mode = b.dataset.mode; ctx.save(); renderStart(); }));
      startOv.querySelectorAll('[data-skin]').forEach(b => {
        skinPreview(b.querySelector('canvas'), SKIN[b.dataset.skin]);
        b.addEventListener('click', () => { if (b.classList.contains('lock')) { ctx.sound('bad'); ctx.toast(`🔒 ${unlockText(SKIN[b.dataset.skin])}`); return; } ctx.sound('tap'); d.skin = b.dataset.skin; ctx.save(); renderStart(); });
      });
      startOv.querySelector('.sn-play').addEventListener('click', () => startRun(d.mode));
      startOv.querySelector('[data-a="rules"]').addEventListener('click', () => { ctx.sound('click'); Kit.rules(S('rulesT'), S('rulesHtml')); });
      if (world) { world.step(0); } else newWorld(1);
    }

    /* ---------- run flow ---------- */
    function startRun(mode) {
      ctx.sound('whoosh');
      run = { mode, t: 0, usedLife: false, over: false, maxLen: 10, kills: 0, seed: mode === 'daily' ? Kit.daySeed(3) : null, ended: false };
      newWorld(run.seed);
      input.joy = null; input.ang = null; input.boostHeld = false; input.keyBoost = false;
      lastLen = -1; lastKills = -1; lbTick = 0;
      timeEl.hidden = mode === 'endless'; timeEl.classList.remove('hot');
      startOv.hidden = true; deadOv.hidden = true; hud.hidden = false; screen = 'play'; paused = false; clock = 0;
      d.runs++; ctx.save();
    }
    function onPlayerDeath(e) {
      run.deathAt = { x: e.x, y: e.y, cause: e.cause, killer: e.killerName };
      // show the death sheet after the burst has played
      setTimeout(() => { if (!alive || screen !== 'play' || pl.alive) return; renderDead(); }, 700);
    }
    function renderDead() {
      screen = 'dead'; deadOv.hidden = false;
      const da = run.deathAt || {};
      const canLife = !run.usedLife && !(run.mode !== 'endless' && run.t > MATCH_T - 10);
      deadOv.innerHTML = `<div class="sn-card sn-deadcard">
        <div class="sn-deadic">💥</div><h3>${esc(S('died'))}</h3>
        <p>${esc(da.cause === 'hedge' ? S('byHedge') : S('byBody', { n: da.killer || '?' }))}</p>
        <div class="sn-deadstats"><span>${esc(S('maxLen'))}<b>${Math.floor(run.maxLen)}</b></span><span>${esc(S('kills'))}<b>${run.kills}</b></span></div>
        ${canLife ? `<button class="btn btn-ad sn-life"><b>▶ ${esc(S('secondLife'))}</b><small>${esc(S('secondLifeSub'))}</small></button>` : ''}
        <button class="btn ${canLife ? 'btn-outline' : 'btn-primary'} sn-end">${esc(S('giveUp'))}</button>
      </div>`;
      const lifeBtn = deadOv.querySelector('.sn-life');
      if (lifeBtn) lifeBtn.addEventListener('click', async () => {
        lifeBtn.disabled = true; const ok = await ctx.ad(); if (!alive) return;
        if (!ok) { lifeBtn.disabled = false; return; }
        run.usedLife = true; secondLife();
      });
      deadOv.querySelector('.sn-end').addEventListener('click', () => { ctx.sound('click'); finishRun(); });
    }
    function secondLife() {
      const da = run.deathAt || { x: 0, y: 0 };
      world.respawn(pl, da.x, da.y, Math.max(10, Math.floor(run.maxLen / 2)), 3);
      pl.target = pl.ang; input.joy = null; input.ang = null;
      deadOv.hidden = true; screen = 'play'; ctx.sound('checkpoint');
      spawnParts(pl.x, pl.y, 20, '#fff', 120, 4, 0.6);
      lastLen = -1;
    }
    function finishRun() {
      if (run.ended) return; run.ended = true; screen = 'over'; deadOv.hidden = true; hud.hidden = true;
      const score = Math.floor(run.maxLen), isMatch = run.mode !== 'endless';
      const rk = world.ranking(), rank = rk.indexOf(pl) + 1, won = isMatch && rank === 1 && pl.alive;
      let stars = Math.min(20, Math.floor(score / 50)); if (won) stars += 10;
      const prevBest = d.best[run.mode] || 0, newBest = score > prevBest; if (newBest) d.best[run.mode] = score;
      if (run.mode === 'daily') d.daily = dayKey();
      if (won) d.wonMatch = true;
      if (score >= 100) ctx.badge('snake_100');
      if (won) ctx.badge('snake_first');
      checkSkins(); ctx.save();
      const lines = [`${S('maxLen')}: ${score}`, `${S('kills')}: ${run.kills}`];
      if (isMatch) lines.unshift(S('place', { n: rank, m: rk.length }));
      if (newBest) lines.push(`🏅 ${S('newBest')}`);
      Kit.result(ctx, { result: won ? 'win' : isMatch ? (rank <= 3 ? 'draw' : 'lose') : (score >= 50 ? 'win' : 'lose'), title: won ? S('won') : isMatch ? S('matchOver') : S('runEnd'), lines, stars, onAgain: () => { if (alive) renderStart(); } });
    }
    function endMatch() {
      // time is up: freeze and show the table
      run.over = true; ctx.sound('bell');
      const rk = world.ranking(); const rank = rk.indexOf(pl) + 1;
      showBanner(S('place', { n: rank, m: rk.length }));
      setTimeout(() => { if (alive) finishRun(); }, 1400);
    }

    /* ---------- update ---------- */
    function update(dt) {
      if ((screen === 'play' || screen === 'dead') && run.over) {
        // time is up: the field is frozen while the placing banner shows
      } else if (screen === 'play' || screen === 'dead') {
        // player steering
        if (pl.alive) {
          if (input.ang != null) pl.target = input.ang;
          pl.boost = (input.boostHeld || input.keyBoost || input.dblBoostT > 0) && pl.len > 10;
          if (input.dblBoostT > 0) input.dblBoostT -= dt;
        }
        world.step(dt);
        run.t += dt; run.maxLen = Math.max(run.maxLen, pl.len);
        consumeEvents();
        if (pl.alive && run.mode !== 'endless' && run.t >= MATCH_T && !run.over) endMatch();
        if (!pl.alive && run.mode !== 'endless' && run.t >= MATCH_T && !run.over) { run.over = true; finishRun(); }
        if (pl.boost && pl.alive && Math.random() < 0.6) { const k = Math.min(pl.segs.n - 1, 3); parts.push({ x: pl.segs.x[k] + (Math.random() - .5) * 8, y: pl.segs.y[k] + (Math.random() - .5) * 8, vx: -Math.cos(pl.ang) * 40, vy: -Math.sin(pl.ang) * 40, life: .35, max: .35, col: 'rgba(255,240,180,.9)', sz: 3 }); }
        if (screen === 'play' && pl.alive) updateHud(dt);
      } else if (world) world.step(dt); // start screen: the meadow lives in the background
      // camera
      const target = pl && (pl.alive || screen !== 'play') ? pl : pl;
      const tz = Sim.clamp(1.0 - (Math.max(10, target.len) - 10) * 0.0022, 0.52, 1.0);
      cam.z = lerp(cam.z, tz, 1 - Math.pow(0.02, dt));
      const ahead = pl.alive ? 40 : 0;
      cam.x = lerp(cam.x, target.x + Math.cos(target.ang) * ahead, 1 - Math.pow(0.002, dt));
      cam.y = lerp(cam.y, target.y + Math.sin(target.ang) * ahead, 1 - Math.pow(0.002, dt));
      cam.shake = Math.max(0, cam.shake - dt * 2.5);
      // particles & floaters
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt * 1.1; if (floats[i].t >= 1) floats.splice(i, 1); }
    }
    const modalOpen = () => !!document.querySelector('#modal-root .modal-backdrop');
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      let dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (paused || modalOpen() || screen === 'over') { render(); return; }
      acc += dt;
      let n = 0; while (acc >= STEP && n < 6) { update(STEP); acc -= STEP; n++; }
      if (n === 6) acc = 0;
      render();
    }

    /* ---------- input ---------- */
    const rect = () => cv.getBoundingClientRect();
    function onPDown(e) {
      if (screen !== 'play') return;
      const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const now = performance.now();
      if (now - input.lastTap < 280 && pl.len > 10) { input.dblBoostT = 0.9; ctx.sound('speed'); }
      input.lastTap = now;
      input.joy = { id: e.pointerId, x, y, cx: x, cy: y }; input.mouse = null;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { }
      e.preventDefault();
    }
    function onPMove(e) {
      if (screen !== 'play') return;
      const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (input.joy && input.joy.id === e.pointerId) {
        const j = input.joy; j.cx = x; j.cy = y; const dx = x - j.x, dy = y - j.y;
        if (dx * dx + dy * dy > 64) input.ang = Math.atan2(dy, dx);
        // drag the base along when the finger goes far (floating joystick)
        const dd = Math.hypot(dx, dy); if (dd > 70) { j.x = x - dx / dd * 70; j.y = y - dy / dd * 70; }
      } else if (e.pointerType === 'mouse' && !input.joy) {
        // mouse hover steering toward the cursor
        const [hx, hy] = w2s(pl.x, pl.y); const dx = x - hx, dy = y - hy;
        if (dx * dx + dy * dy > 400) input.ang = Math.atan2(dy, dx);
      }
    }
    function onPUp(e) { if (input.joy && input.joy.id === e.pointerId) { input.joy = null; } }
    const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    const keyDown = {};
    function keyAngle() { let x = 0, y = 0; for (const k in keyDown) if (keyDown[k] && KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; } return (x || y) ? Math.atan2(y, x) : null; }
    function onKey(e) {
      if (!alive) return;
      const down = e.type === 'keydown';
      const tag = (e.target && e.target.tagName) || ''; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (down && (e.code === 'KeyP' || e.code === 'Escape') && (screen === 'play')) { setPause(!paused); e.preventDefault(); return; }
      if (down && (e.code === 'Enter' || e.code === 'Space') && screen === 'start' && !modalOpen()) { startRun(d.mode); e.preventDefault(); return; }
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.keyBoost = down; if (down && !e.repeat && screen === 'play') ctx.sound('speed'); e.preventDefault(); return; }
      if (KEYS[e.code]) { keyDown[e.code] = down; const a = keyAngle(); if (a != null) input.ang = a; e.preventDefault(); }
    }
    function setPause(on) {
      if (screen !== 'play') return;
      paused = on; pauseOv.hidden = !on; if (on) { input.boostHeld = false; input.keyBoost = false; input.joy = null; ctx.sound('click'); } else last = performance.now();
    }
    const onVis = () => { if (document.hidden && screen === 'play') setPause(true); };
    const onBlur = () => { if (screen === 'play') setPause(true); };
    const onResize = () => resize();
    boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (screen === 'play' && pl.len > 10) { input.boostHeld = true; ctx.sound('speed'); } });
    const boostOff = () => { input.boostHeld = false; };
    boostBtn.addEventListener('pointerup', boostOff); boostBtn.addEventListener('pointercancel', boostOff); boostBtn.addEventListener('pointerleave', boostOff);
    boostBtn.addEventListener('contextmenu', e => e.preventDefault());
    root.querySelector('.sn-pausebtn').addEventListener('click', () => setPause(true));
    pauseOv.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; ctx.sound('click'); if (b.dataset.a === 'resume') setPause(false); else Kit.rules(S('rulesT'), S('rulesHtml')); });
    cv.addEventListener('pointerdown', onPDown); cv.addEventListener('pointermove', onPMove);
    cv.addEventListener('pointerup', onPUp); cv.addEventListener('pointercancel', onPUp); cv.addEventListener('lostpointercapture', onPUp);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
    window.addEventListener('resize', onResize); window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    resize(); renderStart();
    last = performance.now(); raf = requestAnimationFrame(frame);

    /* ---------- debug hook ---------- */
    root.__game = {
      state() {
        return { screen, paused, mode: run ? run.mode : d.mode, t: run ? +run.t.toFixed(2) : 0, alive: pl.alive, len: +pl.len.toFixed(1), maxLen: run ? Math.floor(run.maxLen) : 0, kills: run ? run.kills : 0,
          rank: world.rankOf(pl), snakes: world.snakes.length, food: world.food.length, foodValue: world.totalFoodValue(), zoom: +cam.z.toFixed(3), x: +pl.x.toFixed(1), y: +pl.y.toFixed(1), usedLife: run ? run.usedLife : false, size: [W, H], skins: Object.keys(d.skins), best: d.best };
      },
      start(mode) { startRun(mode || d.mode); return this.state(); },
      grow(n) { pl.len += n || 10; run && (run.maxLen = Math.max(run.maxLen, pl.len)); return pl.len; },
      kill() { if (pl.alive) { world.kill(pl, null, 'hedge'); consumeEvents(); } return this.state(); },
      setMode(m) { d.mode = m; if (screen === 'start') renderStart(); return d.mode; },
      steer(a) { input.ang = a; }, boost(on) { input.keyBoost = !!on; },
      tick(sec) { const n = Math.round((sec || 1) / STEP); for (let i = 0; i < n; i++) update(STEP); render(); return this.state(); },
      bots() { return world.snakes.filter(s => s.bot).map(s => ({ id: s.id, name: s.name, alive: s.alive, len: +s.len.toFixed(1), x: +s.x.toFixed(1), y: +s.y.toFixed(1), mode: s.aiMode, dist: +Math.hypot(s.x, s.y).toFixed(0) })); },
      bench(n) { n = n || 120; const t0 = performance.now(); for (let i = 0; i < n; i++) { update(STEP); render(); } return +((performance.now() - t0) / n).toFixed(2); },
      finish() { finishRun(); }, secondLife() { if (run) { run.usedLife = true; secondLife(); } }, warpTime(sec) { if (run) run.t = sec; return run ? run.t : 0; },
      world: () => world, Sim
    };

    return {
      leaveGuard() { return screen === 'play' && !!run && pl.alive && run.t > 3; },
      destroy() {
        alive = false; cancelAnimationFrame(raf); clearTimeout(bannerT);
        window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
        window.removeEventListener('resize', onResize); window.removeEventListener('blur', onBlur);
        document.removeEventListener('visibilitychange', onVis);
        delete root.__game;
      }
    };
  }
})();
