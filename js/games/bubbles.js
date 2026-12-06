// Blasengarten — bubble shooter in a pollen garden. Pop pollen bubbles so the flowers can bloom.
// Logic (hex grid, groups, floating clusters, trajectory, bot) is DOM-free and Node-testable; the view is Canvas 2D.
(function () {
  'use strict';

  const Logic = (function () {
    const SQ3 = Math.sqrt(3);
    const COLS = 9, MAX_ROWS = 12;
    const CH = { R: 0, B: 1, G: 2, Y: 3, P: 4, O: 5 };
    // Level rows: 9 chars for straight rows, 8 for shifted rows (padded with '.'). Letters = colours,
    // 'S' stone (2 hits), 'L' ladybug, 'F' butterfly, 'W' rainbow (wild), '.' empty.
    // shots = ammo, goals: clear | free:n | score:n, dropEvery: ceiling adds a row every N shots, aimCut: aim line stops at first bounce.
    const LEVELS = [
      { colours: 3, shots: 22, goals: { clear: true }, stars: [2300, 3200], rows: ['RRRBBBGGG', 'RRBBBGGG', 'BBBGGGRRR', 'BBGGGRRR'] },
      { colours: 3, shots: 24, goals: { clear: true }, stars: [1400, 2000], rows: ['RRBBGGRRB', 'RBBGGRRB', 'GGRRBBGGR', 'GRRBBGGR', '.BBGGRRB.'] },
      { colours: 4, shots: 26, goals: { clear: true }, stars: [2200, 3100], rows: ['YYRRBBGGY', 'YRRBBGGY', 'RRBBGGYYR', 'RBBGGYYR', '..BBGG...'] },
      { colours: 4, shots: 24, goals: { free: 2 }, stars: [2000, 2800], rows: ['RRBBGGYYR', 'RLBBGGLY', 'RRBBGGYYR', 'BBGGYYRR'] },
      { colours: 4, shots: 26, goals: { clear: true }, stars: [1800, 2500], rows: ['GGGG.YYYY', 'GGG..YYY', 'BB.....RR', 'B.......', 'GGGG.YYYY', 'RRR..BBB'] },
      { colours: 4, shots: 28, goals: { clear: true }, stars: [1300, 1800], dropEvery: 10, rows: ['RBYGRBYGR', 'BYGRBYGR', 'YGRBYGRBY', 'GRBYGRBY'] },
      { colours: 4, shots: 26, goals: { free: 3 }, stars: [2400, 3300], rows: ['BBYYRRGGB', 'BYLRRGLB', 'YYRRGGBBY', 'YRLGGBBY', '..RRGG...'] },
      { colours: 5, shots: 28, goals: { clear: true }, stars: [1800, 2500], rows: ['PPRRBBGGY', 'PRRBBGGY', 'SSRRBBGSS', 'PPRBBGYY', 'YYPPRRBBG'] },
      { colours: 5, shots: 28, goals: { score: 900 }, stars: [1700, 2300], dropEvery: 9, rows: ['RGBYPRGBY', 'GBYPRGBY', 'BYPRGBYPR', 'YPRGBYPR', 'PRGBYPRGB', 'RGBYPRGB'] },
      { colours: 5, shots: 30, goals: { clear: true }, stars: [2700, 3700], dropEvery: 7, rows: ['..RRBBB..', '.RRBBBG.', 'RRBBBGGGY', 'RBBBGGGY', '..BGGGY..', '...GGY...'] },
      { colours: 5, shots: 28, goals: { free: 4 }, stars: [3000, 4200], rows: ['GGPPYYBBR', 'GLPYYBLR', 'GGPPYYBBR', 'PLYYBBRL', 'PPYYBBRRG'] },
      { colours: 5, shots: 30, goals: { clear: true }, stars: [1600, 2200], aimCut: true, rows: ['BRYGPBRYG', 'RYGPBRYG', 'SBRYGPBRS', 'YGPBRYGP', 'GPBRYGPBR', '.PBRYGPB.'] },
      { colours: 5, shots: 34, goals: { clear: true }, stars: [1300, 1800], dropEvery: 9, rows: ['YPGBRYPGB', 'PGBRYPGB', 'GBRYPGBRY', 'BRYPGBRY', 'RYPGBRYPG'] },
      { colours: 5, shots: 28, goals: { free: 3 }, stars: [2300, 3200], rows: ['RRSBBSGGP', 'RSBLSGSP', 'RRSBBSGGP', 'PPYYLRRB', 'PPYYRRBBG', '...LYR...'] },
      { colours: 6, shots: 32, goals: { clear: true }, stars: [1600, 2200], rows: ['ROYGBPROY', 'OYGBPROY', 'YGBPROYGB', 'GBPROYGB', 'BPROYGBPR', 'PROYGBPR'] },
      { colours: 5, shots: 30, goals: { score: 1600 }, stars: [2400, 3300], dropEvery: 7, rows: ['RRBBGGYYP', 'RBBGGYYP', 'BBGGYYPPR', 'BGGYYPPR', 'GGYYPPRRB'] },
      { colours: 6, shots: 30, goals: { clear: true }, stars: [1800, 2500], aimCut: true, rows: ['....R....', '...OO...', '...YYY...', '..GGGG..', '..BBBBB..', '.PPPPPP.', '.RRRRRRR.'] },
      { colours: 6, shots: 32, goals: { free: 5 }, stars: [3500, 4800], rows: ['OOYYGGBBP', 'OLYGLBLP', 'OOYYGGBBP', 'RLYGLBPL', 'RRYYGGBBP', '..YYGGB..'] },
      { colours: 6, shots: 34, goals: { clear: true }, stars: [1900, 2600], dropEvery: 6, rows: ['SSRRGGBSS', 'SRRGGBBS', 'PPYYOORRB', 'PYYOORRB', 'GGBBPPYYO', 'GBBPPYYO'] },
      { colours: 6, shots: 32, goals: { score: 1100 }, stars: [1600, 2200], aimCut: true, dropEvery: 8, rows: ['RGBYPORGB', 'GBYPORGB', 'BYPORGBYP', 'YPORGBYP', 'PORGBYPOR', 'ORGBYPOR', 'RGBYPORGB'] },
      { colours: 6, shots: 34, goals: { clear: true }, stars: [2000, 2800], rows: ['RR.....BB', 'RR.....B', 'GGY...OPP', 'GGY..OPP', 'YYYBBBOOO', 'YYBWBOO', '..RGGBP..', '...PPR...'] },
      { colours: 6, shots: 32, goals: { free: 4 }, stars: [2600, 3600], dropEvery: 7, rows: ['BBGGYYPPO', 'BLGYYPLO', 'BBGGYYPPO', 'RRBBGGYYP', 'RLBGGYLP'] },
      { colours: 6, shots: 34, goals: { clear: true }, stars: [2100, 2900], aimCut: true, rows: ['SRSGSBSYS', 'RRGGBBYY', 'PPOORRGGB', 'POORRGGB', 'YYPPOORRG', 'YPPOORRG', '..BBYYP..'] },
      { colours: 6, shots: 34, goals: { score: 1500 }, stars: [1700, 2300], dropEvery: 7, rows: ['ORBYGPORB', 'RBYGPORB', 'BYGPORBYG', 'YGPORBYG', 'GPORBYGPO', 'PORBYGPO'] },
      { colours: 6, shots: 36, goals: { free: 6 }, stars: [3200, 4400], rows: ['RRGGBBYYP', 'RLGLBLYP', 'OOPPRRGGB', 'OLPLRLGB', 'YYOOPPRRG', 'YYOOPPRR', '...WW....'] },
      { colours: 6, shots: 38, goals: { clear: true }, stars: [2500, 3400], dropEvery: 9, aimCut: true, rows: ['GGSBBSYYS', 'GSBBSYYS', 'RRPPOOGGB', 'RPPOOGGB', 'YYBBRRPPO', 'YBBRRPPO', 'GGYYBBRRP'] },
      { colours: 6, shots: 36, goals: { score: 1800 }, stars: [2000, 2800], dropEvery: 8, rows: ['BPYORGBPY', 'PYORGBPY', 'YORGBPYOR', 'ORGBPYOR', 'RGBPYORGB', 'GBPYORGB', 'BPYORGBPY', 'PYORGBPY'] },
      { colours: 6, shots: 36, goals: { free: 6 }, stars: [3300, 4500], dropEvery: 7, aimCut: true, rows: ['SSLSSLSSL', 'RRGGBBYY', 'PPOORRGGB', 'LOORRGGL', 'YYPPOORRG', 'YPPOLRRG', '..BBYYP..'] },
      { colours: 6, shots: 42, goals: { clear: true }, stars: [1500, 2100], rows: ['ROYGBPROY', 'SYGBPROS', 'YGBPROYGB', 'GBPROYGB', 'SPROYGBPS', '.ROYGBPR.'] },
      { colours: 6, shots: 40, goals: { free: 8 }, stars: [3800, 5300], dropEvery: 6, aimCut: true, rows: ['RLGGBLYYP', 'RGGBBYYP', 'OLPPRLGGB', 'OPPRRGGB', 'YLOOPLRRG', 'YOOPPRRG', 'BLYYOLPPR', '..YYOOP..'] }
    ];

    const levelTotal = L => L.rows.reduce((a, row, r) => a + row.slice(0, COLS - (r & 1)).replace(/[^RBGYPOW]/g, '').length, 0);
    class Game {
      constructor(level, rng, saved) {
        this.L = level; this.rng = rng || Math.random; this.cols = COLS; this.maxRows = MAX_ROWS; this.uid = 1;
        this.grid = []; this.parity = 0; this.shots = level.shots; this.score = 0; this.freed = 0; this.shotCount = 0; this.ammo = [];
        this.specialEvery = level.goals.clear || level.goals.free ? 6 : 5; this.specialIdx = 0;
        if (saved) { this.restore(saved); return; }
        level.rows.forEach((row, r) => {
          const n = this.rowCols(r), line = [];
          for (let c = 0; c < n; c++) line.push(this.fromChar(row[c] || '.'));
          this.grid.push(line);
        });
        this.ammo = [this.newAmmo(), this.newAmmo()];
      }
      fromChar(ch) {
        if (ch === 'S') return this.bubble(-1, 'stone', 2);
        if (ch === 'L') return this.bubble(-1, 'bug', 1, 'lady');
        if (ch === 'F') return this.bubble(-1, 'bug', 1, 'fly');
        if (ch === 'W') return this.bubble(-1, 'wild');
        if (CH[ch] != null) return this.bubble(CH[ch], 'n');
        return null;
      }
      bubble(t, kind = 'n', hp = 1, sub) { const b = { id: this.uid++, t, kind, hp }; if (sub) b.sub = sub; return b; }
      rnd(n) { return Math.floor(this.rng() * n); }
      off(r) { return (r + this.parity) & 1; }
      rowCols(r) { return this.cols - this.off(r); }
      at(r, c) { return (r >= 0 && r < this.grid.length && c >= 0 && c < this.rowCols(r)) ? (this.grid[r][c] || null) : null; }
      valid(r, c) { return r >= 0 && c >= 0 && c < this.rowCols(r); }
      ensureRow(r) { while (this.grid.length <= r) this.grid.push(new Array(this.rowCols(this.grid.length)).fill(null)); }
      neighbours(r, c) {
        const o = this.off(r), out = [[r, c - 1], [r, c + 1]];
        if (o) out.push([r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]); else out.push([r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]);
        return out.filter(([i, j]) => this.valid(i, j));
      }
      // Geometry in units of the bubble radius R: x = 1 + 2c + off, y = 1 + r*sqrt3.
      pos(r, c) { return [1 + 2 * c + this.off(r), 1 + r * SQ3]; }
      cellAt(x, y) { const r = Math.max(0, Math.round((y - 1) / SQ3)); const c = Math.round((x - 1 - this.off(r)) / 2); return [r, Math.max(0, Math.min(this.rowCols(r) - 1, c))]; }
      all() { const out = []; for (let r = 0; r < this.grid.length; r++) for (let c = 0; c < this.grid[r].length; c++) if (this.grid[r][c]) out.push([r, c, this.grid[r][c]]); return out; }
      coloured() { return this.all().filter(([, , b]) => b.kind === 'n' || b.kind === 'wild'); }
      coloursPresent() { const s = new Set(); for (const [, , b] of this.all()) if (b.kind === 'n') s.add(b.t); return [...s]; }
      newAmmo() {
        this.specialIdx++;
        if (this.specialIdx % this.specialEvery === 0 && this.L.colours >= 4) { const kinds = ['bomb', 'rainbow', 'lightning', 'fire']; return { t: -1, kind: kinds[(this.specialIdx / this.specialEvery - 1) % kinds.length] }; }
        const pres = this.coloursPresent(); const t = pres.length ? pres[this.rnd(pres.length)] : this.rnd(this.L.colours);
        return { t, kind: 'n' };
      }
      swapAmmo() { this.ammo.reverse(); }
      /* ---- trajectory: a polyline in radius units from the launcher at (lx, ly) with direction angle (radians, 0 = up, + = right) ---- */
      trace(lx, ly, ang, maxBounce = 3) {
        const W = this.cols * 2; let x = lx, y = ly, vx = Math.sin(ang), vy = -Math.cos(ang);
        const pts = [[x, y]], step = .2; let bounces = 0, hit = null;
        const occ = this.all();
        for (let i = 0; i < 4000; i++) {
          x += vx * step; y += vy * step;
          if (x < 1) { x = 2 - x; vx = -vx; bounces++; pts.push([1, y]); if (bounces > maxBounce) break; }
          else if (x > W - 1) { x = 2 * (W - 1) - x; vx = -vx; bounces++; pts.push([W - 1, y]); if (bounces > maxBounce) break; }
          if (y <= 1) { y = 1; hit = 'ceil'; break; }
          let best = null, bd = Infinity;
          for (const [r, c, b] of occ) { const [bx, by] = this.pos(r, c); const d = (bx - x) * (bx - x) + (by - y) * (by - y); if (d < 3.6 && d < bd) { bd = d; best = [r, c, b]; } }
          if (best) { hit = best; break; }
        }
        pts.push([x, y]);
        let land = null;
        if (hit) {
          const cand = [];
          if (hit === 'ceil') { for (let c = 0; c < this.rowCols(0); c++) if (!this.at(0, c)) cand.push([0, c]); }
          else { for (const [r, c] of this.neighbours(hit[0], hit[1])) if (!this.at(r, c)) cand.push([r, c]); }
          let bd = Infinity;
          for (const [r, c] of cand) { const [px, py] = this.pos(r, c); const d = (px - x) * (px - x) + (py - y) * (py - y); if (d < bd) { bd = d; land = [r, c]; } }
        }
        return { pts, land, hit: hit === 'ceil' ? null : hit, bounces };
      }
      /* ---- groups & floating ---- */
      group(r, c, t) {
        const start = this.at(r, c); if (!start) return [];
        const col = t != null ? t : start.t;
        const seen = new Set([r * 32 + c]), out = [[r, c]], q = [[r, c]];
        while (q.length) {
          const [i, j] = q.pop();
          for (const [a, b] of this.neighbours(i, j)) { const k = a * 32 + b; if (seen.has(k)) continue; const x = this.at(a, b); if (x && (x.kind === 'wild' || (x.kind === 'n' && x.t === col))) { seen.add(k); out.push([a, b]); q.push([a, b]); } }
        }
        return out;
      }
      floating() {
        const seen = new Set(); const q = [];
        for (let c = 0; c < this.rowCols(0); c++) if (this.at(0, c)) { seen.add(c); q.push([0, c]); }
        while (q.length) { const [i, j] = q.pop(); for (const [a, b] of this.neighbours(i, j)) { const k = a * 32 + b; if (!seen.has(k) && this.at(a, b)) { seen.add(k); q.push([a, b]); } } }
        return this.all().filter(([r, c]) => !seen.has(r * 32 + c)).map(([r, c]) => [r, c]);
      }
      /* ---- apply a shot that lands at (r,c). Returns events for the view. ---- */
      land(r, c, shot) {
        this.ensureRow(r);
        const ev = { landed: [r, c], popped: [], fell: [], freed: [], stones: [], kind: shot.kind, pts: 0, wild: false, fire: null };
        const hitSet = new Map(); const add = (i, j) => { const b = this.at(i, j); if (b) hitSet.set(i * 32 + j, [i, j, b]); };
        if (shot.kind === 'n' || shot.kind === 'rainbow') {
          let t = shot.t;
          if (shot.kind === 'rainbow') { // pick the neighbour colour with the biggest group
            let best = -1, bs = 0; const tried = new Set();
            this.grid[r][c] = this.bubble(-1, 'wild');
            for (const [a, b] of this.neighbours(r, c)) { const x = this.at(a, b); if (x && x.kind === 'n' && !tried.has(x.t)) { tried.add(x.t); const n = this.group(r, c, x.t).length; if (n > bs) { bs = n; best = x.t; } } }
            this.grid[r][c] = null; t = best;
            if (best < 0) { this.grid[r][c] = this.bubble(-1, 'wild'); ev.wild = true; }
          }
          if (!ev.wild) {
            this.grid[r][c] = this.bubble(t, shot.kind === 'rainbow' ? 'wild' : 'n');
            const g = this.group(r, c, t);
            if (g.length >= 3) g.forEach(([i, j]) => add(i, j)); else ev.small = true;
          }
        } else if (shot.kind === 'bomb') {
          const [cx, cy] = this.pos(r, c);
          for (const [i, j, b] of this.all()) { const [x, y] = this.pos(i, j); if ((x - cx) ** 2 + (y - cy) ** 2 <= 12.6) { hitSet.set(i * 32 + j, [i, j, b]); } }
          ev.blast = [r, c];
        } else if (shot.kind === 'lightning') {
          for (let j = 0; j < this.rowCols(r); j++) add(r, j);
          if (!hitSet.size && r > 0) for (let j = 0; j < this.rowCols(r - 1); j++) add(r - 1, j);
          ev.row = r;
        } else if (shot.kind === 'fire') {
          let src = null;
          for (const [a, b] of this.neighbours(r, c)) { const x = this.at(a, b); if (x && x.kind === 'n') { src = [a, b]; break; } }
          if (src) { this.group(src[0], src[1]).forEach(([i, j]) => add(i, j)); ev.fire = src; }
          else for (const [a, b] of this.neighbours(r, c)) add(a, b);
        }
        // Resolve hits: coloured pop, stones take damage, bugs are freed. Matches also damage adjacent stones / free adjacent bugs.
        const direct = [...hitSet.values()];
        const strong = shot.kind !== 'n' && shot.kind !== 'rainbow';
        const adj = new Map();
        for (const [i, j] of direct) for (const [a, b] of this.neighbours(i, j)) { const x = this.at(a, b); if (x && (x.kind === 'stone' || x.kind === 'bug') && !hitSet.has(a * 32 + b)) adj.set(a * 32 + b, [a, b, x]); }
        for (const [i, j, b] of direct) {
          if (b.kind === 'n' || b.kind === 'wild') { this.grid[i][j] = null; ev.popped.push({ r: i, c: j, t: b.t, id: b.id }); }
          else if (b.kind === 'bug') { this.grid[i][j] = null; ev.freed.push({ r: i, c: j, id: b.id, sub: b.sub }); }
          else if (b.kind === 'stone') { b.hp -= strong ? 2 : 1; if (b.hp <= 0) { this.grid[i][j] = null; ev.stones.push({ r: i, c: j, id: b.id, left: 0 }); } else ev.stones.push({ r: i, c: j, id: b.id, left: b.hp }); }
        }
        for (const [i, j, b] of adj.values()) {
          if (b.kind === 'bug') { this.grid[i][j] = null; ev.freed.push({ r: i, c: j, id: b.id, sub: b.sub }); }
          else { b.hp -= 1; if (b.hp <= 0) { this.grid[i][j] = null; ev.stones.push({ r: i, c: j, id: b.id, left: 0 }); } else ev.stones.push({ r: i, c: j, id: b.id, left: b.hp }); }
        }
        // Floating clusters fall.
        for (const [i, j] of this.floating()) { const b = this.grid[i][j]; this.grid[i][j] = null; if (b.kind === 'bug') ev.freed.push({ r: i, c: j, id: b.id, sub: b.sub, fell: true }); else ev.fell.push({ r: i, c: j, t: b.t, kind: b.kind, id: b.id }); }
        const n = ev.popped.length;
        ev.pts = n * 10 + (n > 3 ? (n - 3) * (n - 3) * 5 : 0) + ev.fell.length * 20 + ev.freed.length * 200 + ev.stones.filter(s => !s.left).length * 50;
        this.score += ev.pts; this.freed += ev.freed.length;
        this.trimRows();
        return ev;
      }
      trimRows() { while (this.grid.length && this.grid[this.grid.length - 1].every(x => !x)) this.grid.pop(); }
      // Fire one shot along a traced path. Returns {ev, drop, win, lose, dead}.
      shoot(ang) {
        const tr = this.trace(this.cols, this.maxRows * SQ3 + 1, ang);
        if (!tr.land) return null;
        const shot = this.ammo.shift(); this.ammo.push(this.newAmmo());
        this.shots--; this.shotCount++;
        const ev = this.land(tr.land[0], tr.land[1], shot);
        let drop = false;
        if (this.L.dropEvery && this.shotCount % this.L.dropEvery === 0 && !this.won()) { this.dropRow(); drop = true; }
        const dead = this.grid.length > this.maxRows;
        const win = !dead && this.won();
        const lose = !win && (dead || this.shots <= 0);
        return { ev, drop, win, lose, dead, trace: tr, shot };
      }
      dropRow() {
        this.parity ^= 1;
        const n = this.rowCols(0), row = [];
        for (let c = 0; c < n; c++) row.push(this.bubble(this.rnd(this.L.colours), 'n'));
        this.grid.unshift(row);
      }
      won() {
        const g = this.L.goals;
        if (this.coloured().length === 0) return true;
        if (g.clear) return false;
        if (g.free) return this.freed >= g.free;
        if (g.score) return this.score >= g.score;
        return false;
      }
      goal() { const g = this.L.goals; if (g.clear) { const total = levelTotal(this.L); return { kind: 'clear', need: total, have: Math.max(0, total - this.coloured().length), left: this.coloured().length }; } if (g.free) return { kind: 'free', need: g.free, have: Math.min(this.freed, g.free) }; return { kind: 'score', need: g.score, have: Math.min(this.score, g.score) }; }
      forceWin() { const g = this.L.goals; if (g.clear) for (const [r, c, b] of this.all()) if (b.kind === 'n' || b.kind === 'wild') this.grid[r][c] = null; if (g.free) this.freed = g.free; if (g.score) this.score = Math.max(this.score, g.score); this.trimRows(); }
      serialize() { return { grid: this.grid.map(row => row.map(b => b ? [b.t, b.kind, b.hp, b.sub || 0] : 0)), parity: this.parity, shots: this.shots, score: this.score, freed: this.freed, shotCount: this.shotCount, ammo: this.ammo, specialIdx: this.specialIdx }; }
      restore(s) { this.grid = s.grid.map(row => row.map(b => b ? { id: this.uid++, t: b[0], kind: b[1], hp: b[2], sub: b[3] || undefined } : null)); this.parity = s.parity; this.shots = s.shots; this.score = s.score; this.freed = s.freed; this.shotCount = s.shotCount; this.ammo = s.ammo.map(a => Object.assign({}, a)); this.specialIdx = s.specialIdx; }
      clone(rng) { return new Game(this.L, rng || this.rng, this.serialize()); }
    }

    /* ---- bot: scan angles, simulate the landing, keep the best ---- */
    function evalAngle(game, ang) {
      const g = game.clone(() => .5);
      const tr = g.trace(g.cols, g.maxRows * SQ3 + 1, ang); if (!tr.land) return -1e9;
      const before = g.goal().have;
      const ev = g.land(tr.land[0], tr.land[1], g.ammo[0]);
      const after = g.goal().have;
      let v = ev.pts + (after - before) * 120 + ev.freed.length * 100;
      if (ev.small) v -= 25 + tr.land[0] * 6; // parking a bubble low is bad
      if (g.grid.length > g.maxRows - 1) v -= 500;
      if (ev.wild) v -= 10;
      return v;
    }
    function botAngle(game) {
      let best = null, bs = -Infinity, swap = false;
      for (let s = 0; s < 2; s++) {
        if (s) game.swapAmmo();
        for (let d = -78; d <= 78; d += 1.5) { const a = d * Math.PI / 180; const v = evalAngle(game, a) + (s ? -5 : 0) - Math.abs(d) * .08; if (v > bs) { bs = v; best = a; swap = !!s; } }
        if (s) game.swapAmmo();
      }
      return { ang: best, swap, value: bs };
    }
    function playLevel(level, rng) {
      const g = new Game(level, rng);
      for (let i = 0; i < 200; i++) {
        const b = botAngle(g); if (b.ang == null) return { win: false, score: g.score };
        if (b.swap) g.swapAmmo();
        const r = g.shoot(b.ang); if (!r) return { win: false, score: g.score };
        if (r.win) return { win: true, score: g.score + g.shots * 50, shotsLeft: g.shots };
        if (r.lose) return { win: false, score: g.score, dead: r.dead };
      }
      return { win: false, score: g.score };
    }
    return { LEVELS, Game, COLS, MAX_ROWS, SQ3, CH, botAngle, evalAngle, playLevel, levelTotal };
  })();

  if (typeof window === 'undefined') { module.exports = Logic; return; }

  /* =====================================================================
     View — Canvas field, aiming, shot animation, level grid, lives, results
     ===================================================================== */
  const { LEVELS, Game, COLS, MAX_ROWS, SQ3 } = Logic;
  const LIFE_MAX = 5, LIFE_MS = 5 * 60 * 1000, TAU = Math.PI * 2;
  const COL = [
    { a: '#ff9db4', b: '#e2336a', n: 'rose' }, { a: '#9ccbff', b: '#2f6fd8', n: 'blue' }, { a: '#b7ea84', b: '#3f9a2f', n: 'green' },
    { a: '#fff0a0', b: '#e7b400', n: 'yellow' }, { a: '#d6b6ff', b: '#7b3fd6', n: 'violet' }, { a: '#ffc58a', b: '#e8631c', n: 'orange' }
  ];
  const RAINBOW = ['#ff5a5a', '#ffb13b', '#ffe85a', '#5fd16a', '#4aa8ff', '#b06bff'];
  const STR = Kit.strings({
    de: {
      map: 'Garten', play: 'Spielen', level: 'Level', lives: 'Leben', nextLife: 'Nächstes Leben in {t}', refill: 'Leben auffüllen (Anzeige)', noLivesSub: 'Warte kurz oder sieh eine Anzeige an – der Erlös geht an {p}.',
      shots: 'Schüsse', clear: 'Lass alle Blasen platzen', clearN: 'Noch {n} Blasen', free: 'Befreie {n} Käfer', score: 'Erreiche {n} Punkte', swap: 'Tauschen', aimHint: 'Ziehen zum Zielen, loslassen zum Schießen',
      outOfShots: 'Keine Schüsse mehr!', outSub: '+5 Schüsse für eine Anzeige?', adShots: '+5 Schüsse (Anzeige)', giveUp: 'Aufgeben', tooLow: 'Die Blasen haben den Boden erreicht',
      levelDone: 'Level {n} geschafft!', levelLost: 'Level {n} nicht geschafft', scoreLine: '{s} Punkte · {m} Schüsse übrig', starsLine: 'Sterne: {s}', lifeLost: 'Ein Leben verloren – {n} übrig.', bloom: 'Der Garten blüht!', danger: 'Achtung, die Decke sinkt!',
      resume: 'Level fortgesetzt', chapter: 'Blasengarten', combo: 'Schön!|Super!|Fantastisch!|Unglaublich!|Legendär!', bonusShots: 'Bonus: {n} Schüsse × 50',
      rules: `<p><b>Ziele</b> mit dem Finger (oder der Maus) und schieße die Blase nach oben. Drei oder mehr gleiche Blasen zusammen platzen. Blasen, die danach nicht mehr an der Decke hängen, fallen herunter und geben Extrapunkte.</p>
<ul><li><b>Bande:</b> Blasen prallen von den Seitenwänden ab – nutze das für schwierige Ecken.</li><li><b>Tauschen:</b> Tippe auf die nächste Blase links unten, um sie zu tauschen.</li>
<li><b>Spezialblasen</b> kommen alle paar Schüsse: Regenbogen (passt zu jeder Farbe), Bombe (platzt im Umkreis), Blitz (räumt eine Reihe), Feuer (brennt eine ganze Farbkette weg).</li>
<li><b>Steine</b> brauchen zwei Treffer daneben. <b>Käfer</b> werden frei, wenn Blasen neben ihnen platzen.</li><li>Auf manchen Levels sinkt die Decke alle paar Schüsse. Erreichen die Blasen die Linie unten, ist das Level verloren.</li></ul>
<p>Tastatur: Pfeile zielen, Leertaste schießt, S tauscht. Leben füllen sich alle 5 Minuten auf – oder sofort über eine Anzeige, deren Erlös gespendet wird.</p>`
    },
    en: {
      map: 'Garden', play: 'Play', level: 'Level', lives: 'Lives', nextLife: 'Next life in {t}', refill: 'Refill lives (ad)', noLivesSub: 'Wait a bit or watch an ad – the proceeds go to {p}.',
      shots: 'Shots', clear: 'Pop all the bubbles', clearN: '{n} bubbles left', free: 'Free {n} bugs', score: 'Reach {n} points', swap: 'Swap', aimHint: 'Drag to aim, release to shoot',
      outOfShots: 'Out of shots!', outSub: '+5 shots for an ad?', adShots: '+5 shots (ad)', giveUp: 'Give up', tooLow: 'The bubbles reached the ground',
      levelDone: 'Level {n} complete!', levelLost: 'Level {n} failed', scoreLine: '{s} points · {m} shots left', starsLine: 'Stars: {s}', lifeLost: 'One life lost – {n} left.', bloom: 'The garden blooms!', danger: 'Careful, the ceiling is dropping!',
      resume: 'Level resumed', chapter: 'Bubble Garden', combo: 'Nice!|Super!|Fantastic!|Incredible!|Legendary!', bonusShots: 'Bonus: {n} shots × 50',
      rules: `<p><b>Aim</b> with your finger (or the mouse) and shoot the bubble upwards. Three or more matching bubbles together pop. Bubbles that no longer hang from the ceiling fall and give extra points.</p>
<ul><li><b>Bounces:</b> bubbles rebound off the side walls – use that for tricky corners.</li><li><b>Swap:</b> tap the next bubble at the bottom left to swap it in.</li>
<li><b>Special bubbles</b> arrive every few shots: Rainbow (matches any colour), Bomb (pops everything nearby), Lightning (clears a row), Fire (burns a whole colour chain).</li>
<li><b>Stones</b> need two hits next to them. <b>Bugs</b> are freed when bubbles pop beside them.</li><li>On some levels the ceiling drops every few shots. If the bubbles reach the line at the bottom, the level is lost.</li></ul>
<p>Keyboard: arrows aim, Space shoots, S swaps. Lives refill every 5 minutes – or instantly via an ad whose proceeds are donated.</p>`
    },
    ru: {
      map: 'Сад', play: 'Играть', level: 'Уровень', lives: 'Жизни', nextLife: 'Жизнь через {t}', refill: 'Восполнить жизни (реклама)', noLivesSub: 'Подожди немного или посмотри рекламу — доход пойдёт на {p}.',
      shots: 'Выстрелы', clear: 'Лопни все пузыри', clearN: 'Осталось пузырей: {n}', free: 'Освободи жуков: {n}', score: 'Набери {n} очков', swap: 'Поменять', aimHint: 'Тяни, чтобы прицелиться, отпусти — выстрел',
      outOfShots: 'Выстрелы закончились!', outSub: '+5 выстрелов за рекламу?', adShots: '+5 выстрелов (реклама)', giveUp: 'Сдаться', tooLow: 'Пузыри достигли земли',
      levelDone: 'Уровень {n} пройден!', levelLost: 'Уровень {n} не пройден', scoreLine: '{s} очков · {m} выстрелов осталось', starsLine: 'Звёзды: {s}', lifeLost: 'Потеряна жизнь — осталось {n}.', bloom: 'Сад расцветает!', danger: 'Осторожно, потолок опускается!',
      resume: 'Уровень продолжен', chapter: 'Пузырьковый сад', combo: 'Отлично!|Супер!|Фантастика!|Невероятно!|Легендарно!', bonusShots: 'Бонус: {n} выстрелов × 50',
      rules: `<p><b>Целься</b> пальцем (или мышью) и стреляй пузырём вверх. Три и больше одинаковых пузыря вместе лопаются. Пузыри, которые после этого не держатся за потолок, падают и дают дополнительные очки.</p>
<ul><li><b>Рикошет:</b> пузыри отскакивают от боковых стенок — используй это для сложных углов.</li><li><b>Обмен:</b> нажми на следующий пузырь слева внизу, чтобы поменять его.</li>
<li><b>Особые пузыри</b> появляются каждые несколько выстрелов: радуга (подходит к любому цвету), бомба (лопает всё вокруг), молния (очищает ряд), огонь (сжигает целую цепочку цвета).</li>
<li><b>Камни</b> нужно задеть дважды. <b>Жуки</b> освобождаются, когда рядом лопаются пузыри.</li><li>На некоторых уровнях потолок опускается каждые несколько выстрелов. Если пузыри дойдут до линии внизу, уровень проигран.</li></ul>
<p>Клавиатура: стрелки — прицел, пробел — выстрел, S — обмен. Жизни восстанавливаются каждые 5 минут — или сразу за рекламу, доход от которой идёт на благотворительность.</p>`
    },
    uk: {
      map: 'Сад', play: 'Грати', level: 'Рівень', lives: 'Життя', nextLife: 'Життя через {t}', refill: 'Поповнити життя (реклама)', noLivesSub: 'Зачекай трохи або переглянь рекламу — дохід піде на {p}.',
      shots: 'Постріли', clear: 'Лусни всі бульбашки', clearN: 'Залишилось бульбашок: {n}', free: 'Звільни жуків: {n}', score: 'Набери {n} очок', swap: 'Поміняти', aimHint: 'Тягни, щоб прицілитися, відпусти — постріл',
      outOfShots: 'Постріли закінчилися!', outSub: '+5 пострілів за рекламу?', adShots: '+5 пострілів (реклама)', giveUp: 'Здатися', tooLow: 'Бульбашки досягли землі',
      levelDone: 'Рівень {n} пройдено!', levelLost: 'Рівень {n} не пройдено', scoreLine: '{s} очок · {m} пострілів залишилось', starsLine: 'Зірки: {s}', lifeLost: 'Втрачено життя — залишилось {n}.', bloom: 'Сад розквітає!', danger: 'Обережно, стеля опускається!',
      resume: 'Рівень продовжено', chapter: 'Бульбашковий сад', combo: 'Чудово!|Супер!|Фантастично!|Неймовірно!|Легендарно!', bonusShots: 'Бонус: {n} пострілів × 50',
      rules: `<p><b>Цілься</b> пальцем (або мишею) і стріляй бульбашкою вгору. Три й більше однакових бульбашок разом лускають. Бульбашки, що після цього не тримаються за стелю, падають і дають додаткові очки.</p>
<ul><li><b>Рикошет:</b> бульбашки відбиваються від бічних стінок — використовуй це для складних кутів.</li><li><b>Обмін:</b> натисни на наступну бульбашку ліворуч унизу, щоб її поміняти.</li>
<li><b>Особливі бульбашки</b> з’являються кожні кілька пострілів: веселка (пасує до будь-якого кольору), бомба (лускає все навколо), блискавка (очищає ряд), вогонь (спалює цілий ланцюжок кольору).</li>
<li><b>Каміння</b> треба зачепити двічі. <b>Жуки</b> звільняються, коли поруч лускають бульбашки.</li><li>На деяких рівнях стеля опускається кожні кілька пострілів. Якщо бульбашки дійдуть до лінії внизу, рівень програно.</li></ul>
<p>Клавіатура: стрілки — приціл, пробіл — постріл, S — обмін. Життя відновлюються кожні 5 хвилин — або одразу за рекламу, дохід від якої іде на благодійність.</p>`
    }
  });

  /* ---------- painting ---------- */
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function gloss(g, x, y, R) { g.fillStyle = 'rgba(255,255,255,.55)'; ell(g, x - R * .36, y - R * .4, R * .3, R * .18, -.7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; circ(g, x + R * .38, y + R * .4, R * .1); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.max(1, R * .08); circ(g, x, y, R * .9); g.stroke(); }
  function paintBubble(g, x, y, R, b) {
    if (b.kind === 'stone') {
      const gr = g.createRadialGradient(x - R * .3, y - R * .3, R * .1, x, y, R); gr.addColorStop(0, '#d7dbe2'); gr.addColorStop(1, '#6f7786');
      g.fillStyle = gr; circ(g, x, y, R * .93); g.fill();
      g.fillStyle = 'rgba(0,0,0,.15)'; circ(g, x + R * .25, y + R * .3, R * .12); g.fill(); circ(g, x - R * .35, y + R * .15, R * .08); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; ell(g, x - R * .3, y - R * .35, R * .25, R * .13, -.6); g.fill();
      if (b.hp === 1) { g.strokeStyle = 'rgba(30,35,45,.6)'; g.lineWidth = Math.max(1.2, R * .07); g.beginPath(); g.moveTo(x - R * .5, y - R * .3); g.lineTo(x - R * .1, y + R * .05); g.lineTo(x - R * .25, y + R * .5); g.moveTo(x - R * .1, y + R * .05); g.lineTo(x + R * .45, y + R * .2); g.stroke(); }
      return;
    }
    if (b.kind === 'wild' || b.kind === 'rainbow') {
      for (let i = 0; i < 6; i++) { g.fillStyle = RAINBOW[i]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R * .93, i * TAU / 6 - Math.PI / 2, (i + 1) * TAU / 6 - Math.PI / 2); g.closePath(); g.fill(); }
      const gr = g.createRadialGradient(x - R * .3, y - R * .3, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(.6, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.15)');
      g.fillStyle = gr; circ(g, x, y, R * .93); g.fill(); gloss(g, x, y, R); return;
    }
    if (b.kind === 'bug') {
      g.fillStyle = 'rgba(255,255,255,.3)'; circ(g, x, y, R * .93); g.fill();
      if (b.sub === 'fly') {
        g.fillStyle = '#f59e0b'; ell(g, x - R * .3, y - R * .15, R * .32, R * .24, -.5); g.fill(); ell(g, x + R * .3, y - R * .15, R * .32, R * .24, .5); g.fill();
        g.fillStyle = '#7b3fd6'; ell(g, x - R * .25, y + R * .22, R * .22, R * .17, .4); g.fill(); ell(g, x + R * .25, y + R * .22, R * .22, R * .17, -.4); g.fill();
        g.fillStyle = '#fff'; circ(g, x - R * .3, y - R * .18, R * .08); g.fill(); circ(g, x + R * .3, y - R * .18, R * .08); g.fill();
        g.fillStyle = '#2b2b2b'; ell(g, x, y, R * .07, R * .36); g.fill();
      } else {
        g.fillStyle = '#e2342f'; ell(g, x, y + R * .05, R * .42, R * .38); g.fill();
        g.fillStyle = '#1e1e1e'; ell(g, x, y - R * .3, R * .22, R * .16); g.fill(); g.fillRect(x - R * .02, y - R * .2, R * .04, R * .6);
        [[-.18, -.05], [.2, 0], [-.1, .25], [.15, .28]].forEach(([dx, dy]) => { circ(g, x + dx * R, y + dy * R, R * .07); g.fill(); });
        g.fillStyle = '#fff'; circ(g, x - R * .09, y - R * .34, R * .04); g.fill(); circ(g, x + R * .09, y - R * .34, R * .04); g.fill();
      }
      gloss(g, x, y, R); return;
    }
    const SPECIAL = { bomb: ['#4b5563', '#111827'], lightning: ['#fff3b0', '#f59e0b'], fire: ['#ffb36b', '#d93a1a'] };
    const c = SPECIAL[b.kind] || [COL[b.t].a, COL[b.t].b];
    const gr = g.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]);
    g.fillStyle = gr; circ(g, x, y, R * .93); g.fill();
    if (b.kind === 'bomb') { g.strokeStyle = '#ffd54f'; g.lineWidth = R * .12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + R * .1, y - R * .5); g.quadraticCurveTo(x + R * .35, y - R * .8, x + R * .5, y - R * .6); g.stroke(); starShape(g, x + R * .55, y - R * .65, R * .2, '#fff'); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = R * .07; circ(g, x, y, R * .6); g.stroke(); }
    else if (b.kind === 'lightning') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + R * .12, y - R * .6); g.lineTo(x - R * .3, y + R * .08); g.lineTo(x - R * .02, y + R * .08); g.lineTo(x - R * .12, y + R * .6); g.lineTo(x + R * .3, y - R * .1); g.lineTo(x + R * .02, y - R * .1); g.closePath(); g.fill(); }
    else if (b.kind === 'fire') { g.fillStyle = '#fff1a8'; g.beginPath(); g.moveTo(x, y - R * .6); g.bezierCurveTo(x + R * .5, y - R * .1, x + R * .35, y + R * .5, x, y + R * .5); g.bezierCurveTo(x - R * .35, y + R * .5, x - R * .5, y - R * .1, x, y - R * .6); g.fill(); g.fillStyle = '#ff7a2a'; g.beginPath(); g.moveTo(x, y - R * .2); g.bezierCurveTo(x + R * .25, y + R * .05, x + R * .18, y + R * .45, x, y + R * .45); g.bezierCurveTo(x - R * .18, y + R * .45, x - R * .25, y + R * .05, x, y - R * .2); g.fill(); }
    gloss(g, x, y, R);
  }
  function starShape(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .35 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); }
  function paintFlower(g, x, y, s, col, open = 1) {
    g.save(); g.translate(x, y);
    g.strokeStyle = '#3f9a2f'; g.lineWidth = s * .14; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .2, s * .9, 0, s * 1.8); g.stroke();
    g.fillStyle = '#6cc14a'; ell(g, -s * .35, s * 1.1, s * .35, s * .14, -.5); g.fill();
    g.scale(open, open);
    for (let i = 0; i < 6; i++) { g.fillStyle = col; ell(g, Math.cos(i * TAU / 6) * s * .45, Math.sin(i * TAU / 6) * s * .45, s * .42, s * .26, i * TAU / 6); g.fill(); }
    g.fillStyle = '#ffd54f'; circ(g, 0, 0, s * .28); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; circ(g, -s * .08, -s * .08, s * .1); g.fill();
    g.restore();
  }

  /* ---------- SVG art for the hub ---------- */
  function svgBubble(x, y, r, i, id) {
    const c = COL[i];
    return { grad: `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></radialGradient>`,
      body: `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/><circle cx="${x}" cy="${y}" r="${r * .88}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="${r * .08}"/><ellipse cx="${x - r * .36}" cy="${y - r * .4}" rx="${r * .3}" ry="${r * .17}" fill="#fff" opacity=".6" transform="rotate(-35 ${x - r * .36} ${y - r * .4})"/>` };
  }
  function thumb() {
    let defs = '', body = '';
    const rows = [[0, 1, 2, 3, 4, 5, 0], [1, 2, 3, 4, 5, 0], [2, 3, 4, 5, 0, 1, 2]];
    rows.forEach((row, r) => row.forEach((t, c) => { const b = svgBubble(20 + c * 20 + (r % 2) * 10, 12 + r * 17, 9.5, t, `but${r}${c}`); defs += b.grad; body += b.body; }));
    return `<defs><linearGradient id="butbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dff3ff"/><stop offset="1" stop-color="#bfe9c8"/></linearGradient>${defs}</defs>
      <rect width="160" height="80" fill="url(#butbg)"/>
      <ellipse cx="80" cy="84" rx="100" ry="16" fill="#5cb85c" opacity=".7"/>
      ${body}
      <circle cx="80" cy="66" r="8" fill="#ffb6c9"/><circle cx="80" cy="66" r="3" fill="#ffd54f"/>
      <line x1="80" y1="58" x2="96" y2="36" stroke="#fff" stroke-width="2" stroke-dasharray="2 3" opacity=".9"/>
      <g fill="#fff"><path d="M138 50 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" opacity=".9"/></g>`;
  }
  function art() {
    let defs = '', body = '';
    const rows = [[0, 1, 2, 3, 4, 5, 0, 1, 2], [1, 2, 3, 4, 5, 0, 1, 2], [2, 3, 4, 5, 0, 1, 2, 3, 4], [3, 4, 5, 0, 1, 2, 3, 4]];
    rows.forEach((row, r) => row.forEach((t, c) => { if (r === 3 && (c < 2 || c > 5)) return; const b = svgBubble(40 + c * 30 + (r % 2) * 15, 24 + r * 26, 14, t, `bua${r}${c}`); defs += b.grad; body += b.body; }));
    const flower = (x, y, s, col) => `<g transform="translate(${x} ${y})"><path d="M0 0 Q${s * .3} ${s * 1.2} 0 ${s * 2.2}" stroke="#3f9a2f" stroke-width="${s * .18}" fill="none" stroke-linecap="round"/>${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="${Math.cos(i * Math.PI / 3) * s * .5}" cy="${Math.sin(i * Math.PI / 3) * s * .5}" rx="${s * .5}" ry="${s * .3}" fill="${col}" transform="rotate(${i * 60})"/>`).join('')}<circle r="${s * .32}" fill="#ffd54f"/></g>`;
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="display:block">
      <defs><linearGradient id="buabg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7ff"/><stop offset=".6" stop-color="#cfe9ff"/><stop offset="1" stop-color="#b5e3c0"/></linearGradient>
      <radialGradient id="buasun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff9d0" stop-opacity=".95"/><stop offset="1" stop-color="#fff9d0" stop-opacity="0"/></radialGradient>${defs}</defs>
      <rect width="320" height="170" fill="url(#buabg)"/>
      <circle cx="40" cy="30" r="55" fill="url(#buasun)"/>
      <ellipse cx="160" cy="178" rx="200" ry="30" fill="#5cb85c"/><ellipse cx="60" cy="182" rx="120" ry="26" fill="#4ca84c" opacity=".8"/>
      ${body}
      ${flower(40, 150, 11, '#ff8fb1')}${flower(292, 148, 10, '#b07cff')}${flower(118, 158, 8, '#ffd54f')}${flower(205, 160, 8, '#ff9a62')}
      <g transform="translate(160 150)"><ellipse cx="0" cy="10" rx="22" ry="8" fill="#000" opacity=".12"/><circle r="20" fill="#ffd6e3"/><circle r="13" fill="#ffb6c9"/><circle r="6" fill="#ffd54f"/></g>
      <circle cx="160" cy="120" r="14" fill="url(#bua00)"/><circle cx="160" cy="120" r="12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>
      <line x1="160" y1="104" x2="205" y2="30" stroke="#fff" stroke-width="3" stroke-dasharray="3 6" stroke-linecap="round" opacity=".95"/>
      <g fill="#fff"><path d="M252 50 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" opacity=".95"/><path d="M90 92 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" opacity=".85"/></g>
      <g transform="translate(275 110)"><ellipse rx="9" ry="8" fill="#e2342f"/><ellipse cx="0" cy="-6" rx="4.5" ry="3.2" fill="#1e1e1e"/><circle cx="-3.5" cy="-1" r="1.5" fill="#1e1e1e"/><circle cx="4" cy="0" r="1.5" fill="#1e1e1e"/><circle cx="-2" cy="4" r="1.5" fill="#1e1e1e"/></g>
    </svg>`;
  }

  /* ---------- mount ---------- */
  function mount(root, ctx) {
    const D = ctx.data;
    D.stars = D.stars || []; D.unlocked = D.unlocked || 0; D.lives = D.lives || { n: LIFE_MAX, t: Date.now() };
    const esc = s => UI.escapeHtml(s);
    const COMBO = STR('combo').split('|');
    let dead = false, mode = 'map', sh = null, game = null, lvl = 0, raf = 0, wd = 0, lifeIv = 0;
    const timers = new Set();
    const wait = ms => new Promise(res => { const id = setTimeout(() => { timers.delete(id); res(); }, ms); timers.add(id); });
    const now = () => performance.now();

    function lives() { const d = D.lives, t = Date.now(); if (d.n >= LIFE_MAX) { d.t = t; return d.n; } while (d.n < LIFE_MAX && t - d.t >= LIFE_MS) { d.n++; d.t += LIFE_MS; } if (d.n >= LIFE_MAX) d.t = t; return d.n; }
    function lifeCountdown() { if (lives() >= LIFE_MAX) return ''; const left = Math.max(0, LIFE_MS - (Date.now() - D.lives.t)); const s = Math.ceil(left / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function loseLife() { lives(); if (D.lives.n >= LIFE_MAX) D.lives.t = Date.now(); D.lives.n = Math.max(0, D.lives.n - 1); ctx.save(); }
    async function refillLives() { const ok = await ctx.ad(); if (ok && !dead) { D.lives.n = LIFE_MAX; D.lives.t = Date.now(); ctx.save(); ctx.sound('rare'); } return ok; }
    const starsOf = (L, score) => score >= L.stars[1] ? 3 : score >= L.stars[0] ? 2 : 1;
    const goalText = g => g.kind === 'clear' ? STR('clear') : g.kind === 'free' ? STR('free', { n: g.need }) : STR('score', { n: g.need.toLocaleString(LOCALE()) });

    /* ---------- level grid ("garden beds") ---------- */
    function showMap(focus) {
      mode = 'map'; stopLoop(); clearInterval(lifeIv);
      sh = Kit.shell(root, { stats: [{ id: 'lives', icon: '❤️', value: lives() }, { id: 'stars', icon: '⭐', value: D.stars.reduce((a, b) => a + (b || 0), 0) + ' / 90' }], cls: 'bu-mapwrap flush' });
      sh.el.classList.add('bu');
      const cols = ['#ff8fb1', '#9ccbff', '#b7ea84', '#fff0a0', '#d6b6ff', '#ffc58a'];
      sh.board.innerHTML = `<div class="bu-map"><div class="bu-mapgrid">${LEVELS.map((Lv, i) => {
        const st = D.stars[i] || 0, cur = i === D.unlocked, lock = i > D.unlocked;
        return `<button class="bu-tile ${cur ? 'cur' : lock ? 'lock' : 'done'}" data-i="${i}" ${lock ? 'disabled' : ''} style="--c:${cols[i % 6]}">
          <span class="bu-tile-flower"><i></i></span><b>${i + 1}</b><span class="bu-tile-stars">${[0, 1, 2].map(k => `<em class="${k < st ? 'on' : ''}">★</em>`).join('')}</span>${lock ? '<span class="bu-lock">🔒</span>' : ''}</button>`;
      }).join('')}</div></div>`;
      sh.board.querySelectorAll('.bu-tile:not(.lock)').forEach(b => b.addEventListener('click', () => { ctx.sound('tap'); openSheet(+b.dataset.i); }));
      const cur = sh.board.querySelector('.bu-tile.cur') || sh.board.querySelector(`.bu-tile[data-i="${focus != null ? focus : 0}"]`);
      if (cur) requestAnimationFrame(() => cur.scrollIntoView({ block: 'center' }));
      sh.msg(STR('chapter'));
      sh.tool(`<span class="ico">▶</span>${STR('play')}`, () => openSheet(Math.min(LEVELS.length - 1, D.unlocked)), 'primary');
      if (lives() < LIFE_MAX) sh.tool(`<span class="ico">❤️</span>${STR('refill')}`, async () => { if (await refillLives()) showMap(); }, 'ad');
      sh.tool(`<span class="ico">📖</span>${Kit.t('rules')}`, () => Kit.rules(L(Games.bubbles.name), STR('rules')));
      lifeIv = setInterval(() => { if (dead || mode !== 'map') return; sh.stat('lives', lives()); const cd = lifeCountdown(); sh.msg(cd ? STR('nextLife', { t: cd }) : STR('chapter')); }, 1000);
    }
    function openSheet(i) {
      const Lv = LEVELS[i]; const tmp = new Game(Lv, () => .5); const g = tmp.goal(); const n = lives();
      const icon = g.kind === 'clear' ? '🫧' : g.kind === 'free' ? '🐞' : '🏁';
      const m = UI.modal({
        title: `${STR('level')} ${i + 1}`,
        html: `<div class="bu-sheet"><div class="bu-goal"><span>${icon}</span>${esc(goalText(g))}</div>
          <div class="bu-sheet-row"><span>🎯 ${esc(STR('shots'))}: <b>${Lv.shots}</b></span><span>❤️ ${esc(STR('lives'))}: <b>${n}</b></span></div>
          ${Lv.dropEvery ? `<p class="small muted">⬇️ ${esc(STR('danger'))}</p>` : ''}
          ${D.stars[i] ? `<div class="bu-sheet-stars">${'★'.repeat(D.stars[i])}${'☆'.repeat(3 - D.stars[i])}</div>` : ''}
          ${n <= 0 ? `<p class="small muted">${esc(STR('noLivesSub', { p: ctx.partner.name.replace(' (Beispiel)', '') }))}</p>` : ''}</div>`,
        actions: n > 0 ? [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `▶ ${STR('play')}`, cls: 'btn-primary', onClick: () => startLevel(i) }]
          : [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `▶ ${STR('refill')}`, cls: 'btn-ad', async onClick() { if (await refillLives()) openSheet(i); } }]
      });
      return m;
    }

    /* ---------- in-level ---------- */
    let cv, g2, stage, comboEl, R = 19, dpr = 1, W = 0, H = 0, LX = 0, LY = 0;
    let busy = false, aiming = false, ang = 0, adUsed = false, shot = null, dropAnim = null, bloom = null, hoverAim = false;
    let ghosts = [], parts = [], fallers = [], flyers = [], flashes = [], tweens = [];
    const squash = new Map(); // id -> t0 of landing squash
    const px = v => v * R; // radius units → pixels
    const EASE = { io: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, in: p => p * p, out: p => 1 - (1 - p) * (1 - p) };
    function tween(obj, to, dur, ease = 'io') { return new Promise(res => { const from = {}; for (const k in to) from[k] = obj[k]; tweens.push({ obj, from, to, t0: now(), dur, ease, res }); }); }
    function burst(x, y, col, n = 10, spread = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (40 + Math.random() * 130) * spread; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: 1, decay: 1.5 + Math.random(), r: 2 + Math.random() * 3, col, star: Math.random() < .25 }); } }

    function startLevel(i, saved) {
      lvl = i; mode = 'level'; game = new Game(LEVELS[i], Math.random, saved && saved.s); adUsed = !!(saved && saved.adUsed);
      ghosts = []; parts = []; fallers = []; flyers = []; flashes = []; tweens = []; squash.clear(); busy = false; aiming = false; ang = 0; shot = null; dropAnim = null; bloom = null;
      clearInterval(lifeIv);
      sh = Kit.shell(root, { stats: [{ id: 'shots', icon: '🎯', value: game.shots }, { id: 'score', icon: '🏆', value: 0 }, { id: 'lives', icon: '❤️', value: lives() }], cls: 'bu-wrap flush' });
      sh.el.classList.add('bu');
      sh.board.innerHTML = `<div class="bu-stage"><div class="bu-goalbar"></div><div class="bu-canvaswrap"><canvas class="bu-canvas"></canvas><div class="bu-combo"></div></div></div>`;
      stage = sh.board.querySelector('.bu-stage'); comboEl = stage.querySelector('.bu-combo'); cv = stage.querySelector('.bu-canvas'); g2 = cv.getContext('2d');
      cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onCancel); cv.addEventListener('pointerleave', () => { if (!aiming) hoverAim = false; });
      sh.tool(`<span class="ico">🔄</span>${STR('swap')}`, () => doSwap());
      sh.tool(`<span class="ico">📖</span>${Kit.t('rules')}`, () => Kit.rules(L(Games.bubbles.name), STR('rules')));
      sh.tool(`<span class="ico">🌼</span>${STR('map')}`, () => { if (busy) return; Kit.confirm(Kit.t('confirmNew'), () => { D.cur = null; ctx.save(); showMap(lvl); }); });
      resize(); updateHud(); sh.msg(STR('aimHint'));
      if (saved) ctx.toast(STR('resume'));
      startLoop(); saveCur();
    }
    function saveCur() { if (mode !== 'level' || !game) return; D.cur = { i: lvl, adUsed, s: game.serialize() }; ctx.save(); }
    function resize() {
      if (!cv || !stage) return;
      const w = stage.clientWidth - 16; if (w <= 0) return;
      const maxH = Math.max(300, Math.min(520, (root.closest('.screen') || document.body).clientHeight - 250));
      const unitsH = MAX_ROWS * SQ3 + 1 + 2.4;
      R = Math.min(w / (COLS * 2), maxH / unitsH);
      W = Math.round(R * COLS * 2); H = Math.round(R * unitsH); dpr = Math.min(2, window.devicePixelRatio || 1);
      LX = px(COLS); LY = px(MAX_ROWS * SQ3 + 1);
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      stage.querySelector('.bu-canvaswrap').style.width = W + 'px';
    }
    function updateHud() {
      sh.stat('shots', game.shots); sh.stat('score', game.score.toLocaleString(LOCALE())); sh.stat('lives', lives());
      const g = game.goal(); const bar = stage.querySelector('.bu-goalbar');
      const label = g.kind === 'clear' ? STR('clearN', { n: g.left }) : g.kind === 'free' ? `🐞 ${g.have} / ${g.need}` : `🏁 ${g.have.toLocaleString(LOCALE())} / ${g.need.toLocaleString(LOCALE())}`;
      bar.innerHTML = `<div class="bu-g ${g.have >= g.need ? 'done' : ''}"><span>${esc(label)}</span><i style="width:${Math.round(100 * g.have / g.need)}%"></i></div>`;
    }

    /* ---- loop ---- */
    let lastFrame = 0, lastT = 0;
    function startLoop() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); if (!wd) wd = setInterval(() => { if (!dead && mode === 'level' && !document.hidden && now() - lastFrame > 220) frame(now()); }, 120); }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; clearInterval(wd); wd = 0; }
    function frame(t) {
      if (raf) cancelAnimationFrame(raf); raf = 0; if (dead || mode !== 'level') return; lastFrame = t;
      const dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
      for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; const p = Math.min(1, (t - tw.t0) / tw.dur), e = EASE[tw.ease](p); for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e; if (p >= 1) { tweens.splice(i, 1); tw.res(); } }
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; p.life -= p.decay * dt; if (p.life <= 0) parts.splice(i, 1); }
      for (let i = fallers.length - 1; i >= 0; i--) { const f = fallers[i]; f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; if (f.y > H + R * 2) fallers.splice(i, 1); }
      for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; f.x += Math.sin(f.t * 9) * 60 * dt + f.vx * dt; f.y -= (120 + f.t * 160) * dt; if (f.y < -R * 2) flyers.splice(i, 1); }
      ghosts = ghosts.filter(g => t - g.t0 < g.dur); flashes = flashes.filter(f => t - f.t0 < f.dur);
      if (shot) stepShot(dt);
      draw(t);
      raf = requestAnimationFrame(frame);
    }
    function bubblePos(r, c) { const [x, y] = game.pos(r, c); let dy = 0; if (dropAnim) { const p = Math.min(1, (now() - dropAnim.t0) / dropAnim.dur); dy = -(1 - EASE.out(p)) * SQ3; if (p >= 1) dropAnim = null; } return [px(x), px(y + dy)]; }
    function draw(t) {
      const g = g2; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      // sky, meadow
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#e9f6ff'); bg.addColorStop(.7, '#d4ecf7'); bg.addColorStop(1, '#bfe6c6'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, W * .2, H * .12, R * 2.4, R * .9); g.fill(); ell(g, W * .75, H * .22, R * 3, R * 1); g.fill();
      g.fillStyle = '#7ccf7c'; ell(g, W / 2, H + R * .4, W * .7, R * 1.6); g.fill(); g.fillStyle = '#5cb85c'; ell(g, W * .15, H + R * .6, W * .5, R * 1.3); g.fill();
      // deadline
      const dlY = px(1 + (MAX_ROWS - .5) * SQ3); const danger = game.grid.length >= MAX_ROWS - 2;
      g.setLineDash([R * .35, R * .35]); g.strokeStyle = danger ? `rgba(225,29,72,${.5 + .4 * Math.sin(t / 150)})` : 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(R * .4, dlY); g.lineTo(W - R * .4, dlY); g.stroke(); g.setLineDash([]);
      // ceiling
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, W, R * .25);
      // aim line
      if (!busy && !shot && (aiming || hoverAim || keyAim) && mode === 'level') drawAim(g);
      // bubbles
      for (const [r, c, b] of game.all()) {
        const [x, y] = bubblePos(r, c);
        let sx = 1, sy = 1; const s0 = squash.get(b.id);
        if (s0 != null) { const p = (t - s0) / 260; if (p >= 1) squash.delete(b.id); else { const k = Math.sin(p * Math.PI) * (1 - p); sx = 1 + .22 * k; sy = 1 - .22 * k; } }
        if (sx !== 1) { g.save(); g.translate(x, y); g.scale(sx, sy); paintBubble(g, 0, 0, R, b); g.restore(); } else paintBubble(g, x, y, R, b);
      }
      for (const gh of ghosts) { const p = (t - gh.t0) / gh.dur; g.globalAlpha = 1 - p; g.save(); g.translate(gh.x, gh.y); g.scale(1 + p * .6, 1 + p * .6); paintBubble(g, 0, 0, R, gh.b); g.restore(); g.globalAlpha = 1; }
      for (const f of fallers) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); paintBubble(g, 0, 0, R, f.b); g.restore(); }
      for (const f of flyers) { g.save(); g.translate(f.x, f.y); g.rotate(Math.sin(f.t * 9) * .3); paintBubble(g, 0, 0, R * .9, f.b); g.restore(); }
      for (const f of flashes) { const p = (t - f.t0) / f.dur; if (f.kind === 'row') { g.fillStyle = `rgba(255,245,160,${(1 - p) * .85})`; g.fillRect(0, f.y - R, W, R * 2); } else if (f.kind === 'ring') { g.strokeStyle = `rgba(255,200,60,${1 - p})`; g.lineWidth = R * .4 * (1 - p) + 1; circ(g, f.x, f.y, R * (1 + 3 * p)); g.stroke(); } else if (f.kind === 'fire') { g.strokeStyle = `rgba(255,120,30,${(1 - p) * .9})`; g.lineWidth = R * .3; g.lineCap = 'round'; g.beginPath(); f.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } }
      // launcher
      drawLauncher(g, t);
      if (shot) { g.save(); g.translate(shot.x, shot.y); paintBubble(g, 0, 0, R, shot.b); g.restore(); }
      for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life)); if (p.star) starShape(g, p.x, p.y, p.r * 1.5, p.col); else { g.fillStyle = p.col; circ(g, p.x, p.y, p.r); g.fill(); } }
      g.globalAlpha = 1;
      if (bloom) drawBloom(g, t);
    }
    function drawAim(g) {
      const tr = game.trace(COLS, MAX_ROWS * SQ3 + 1, ang, LEVELS[lvl].aimCut ? 0 : 2);
      const pts = tr.pts.map(([x, y]) => [px(x), px(y)]);
      g.save(); g.setLineDash([R * .25, R * .35]); g.lineDashOffset = -(now() / 40) % (R * .6); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = R * .16; g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 4;
      g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
      if (tr.land && !LEVELS[lvl].aimCut) { const [x, y] = game.pos(tr.land[0], tr.land[1]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.setLineDash([3, 4]); circ(g, px(x), px(y), R * .85); g.stroke(); g.setLineDash([]); }
    }
    function drawLauncher(g, t) {
      // pollen pod: a round flower that holds the current bubble, next bubble on a leaf at the left
      g.fillStyle = 'rgba(0,0,0,.1)'; ell(g, LX, LY + R * 1.3, R * 1.5, R * .35); g.fill();
      g.save(); g.translate(LX, LY); g.rotate(ang);
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffb6c9' : '#ffd0dc'; ell(g, Math.cos(i * TAU / 8) * R * 1.05, Math.sin(i * TAU / 8) * R * 1.05, R * .55, R * .32, i * TAU / 8); g.fill(); }
      g.fillStyle = '#fff'; circ(g, 0, 0, R * 1.08); g.fill();
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.moveTo(-R * .35, -R * .5); g.lineTo(0, -R * 1.35); g.lineTo(R * .35, -R * .5); g.closePath(); g.fill();
      g.restore();
      if (!shot && game.ammo[0]) paintBubble(g, LX, LY, R, game.ammo[0]);
      // next slot
      const nx = R * 1.6, ny = LY + R * .5;
      g.fillStyle = '#6cc14a'; ell(g, nx, ny + R * .3, R * 1.3, R * .55, -.25); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)'; circ(g, nx, ny, R * .95); g.fill();
      if (game.ammo[1]) paintBubble(g, nx, ny, R * .78, game.ammo[1]);
      g.fillStyle = 'rgba(23,32,43,.55)'; g.font = `700 ${Math.round(R * .55)}px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center'; g.fillText('⇄', nx, ny - R * 1.1);
      // shots left dots on the right
      const n = Math.min(10, game.shots); for (let i = 0; i < n; i++) { g.fillStyle = i < 3 && game.shots <= 3 ? '#e11d48' : 'rgba(255,255,255,.85)'; circ(g, W - R * .7 - (i % 5) * R * .45, LY - R * .2 + Math.floor(i / 5) * R * .45, R * .14); g.fill(); }
    }
    function drawBloom(g, t) {
      const p = Math.min(1, (t - bloom.t0) / 1400);
      bloom.flowers.forEach((f, i) => { const q = Math.max(0, Math.min(1, (p * 1.6 - i * .08))); const o = q < .6 ? q / .6 : 1 + Math.sin((q - .6) / .4 * Math.PI) * .12; paintFlower(g, f.x, f.y, f.s, f.col, Math.min(1.15, o)); });
    }
    function comboText(i) { const txt = COMBO[Math.min(COMBO.length - 1, i)]; const el = document.createElement('span'); el.textContent = txt; el.className = 'bu-combo-txt c' + Math.min(4, i); comboEl.appendChild(el); setTimeout(() => el.remove(), 1000); }
    function floatAt(x, y, text, cls) { const rect = cv.getBoundingClientRect(); FX.float(rect.left + x, rect.top + y, text, cls || ''); }
    function shake(big) { stage.classList.remove('bu-shake', 'bu-shake-big'); void stage.offsetWidth; stage.classList.add(big ? 'bu-shake-big' : 'bu-shake'); }

    /* ---- input ---- */
    let keyAim = false, downAt = null;
    function angleTo(e) { const rect = cv.getBoundingClientRect(); const x = e.clientX - rect.left, y = e.clientY - rect.top; const a = Math.atan2(x - LX, LY - y); return Math.max(-1.4, Math.min(1.4, a)); }
    function inNextSlot(e) { const rect = cv.getBoundingClientRect(); const x = e.clientX - rect.left, y = e.clientY - rect.top; return Math.hypot(x - R * 1.6, y - (LY + R * .5)) < R * 1.4; }
    function onDown(e) {
      if (mode !== 'level') return;
      if (inNextSlot(e)) { doSwap(); return; }
      if (busy || shot) return;
      const rect = cv.getBoundingClientRect(); if (e.clientY - rect.top > LY - R * .2) return;
      aiming = true; keyAim = false; ang = angleTo(e); downAt = { x: e.clientX, y: e.clientY, t: now() }; cv.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (mode !== 'level') return;
      if (aiming) { ang = angleTo(e); return; }
      if (e.pointerType === 'mouse' && !busy && !shot) { const rect = cv.getBoundingClientRect(); if (e.clientY - rect.top < LY - R * .2) { hoverAim = true; keyAim = false; ang = angleTo(e); } else hoverAim = false; }
    }
    function onUp(e) { if (!aiming) return; aiming = false; ang = angleTo(e); fire(); }
    function onCancel() { aiming = false; }
    function onKey(e) {
      if (mode !== 'level' || !game) return;
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); keyAim = true; ang = Math.max(-1.4, Math.min(1.4, ang + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .008 : .035))); }
      else if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { e.preventDefault(); keyAim = true; fire(); }
      else if (k.toLowerCase() === 's' || k === 'Tab') { e.preventDefault(); doSwap(); }
    }
    function doSwap() { if (busy || shot || mode !== 'level') return; game.swapAmmo(); ctx.sound('toggle'); saveCur(); }

    /* ---- shooting ---- */
    function fire() {
      if (busy || shot || mode !== 'level' || dead) return;
      const res = game.shoot(ang); if (!res) { ctx.sound('bad'); return; }
      busy = true; ctx.sound('whoosh');
      const pts = res.trace.pts.map(([x, y]) => [px(x), px(y)]);
      const [lx, ly] = game.pos(res.trace.land[0], res.trace.land[1]); pts.push([px(lx), px(ly)]);
      shot = { b: res.shot.kind === 'n' ? { kind: 'n', t: res.shot.t } : { kind: res.shot.kind, t: -1 }, pts, i: 0, x: pts[0][0], y: pts[0][1], speed: R * 62, res, landedId: null };
      // The landed bubble is already in the grid: hide it until the shot arrives.
      const lb = game.at(res.trace.land[0], res.trace.land[1]); if (lb) { shot.hideId = lb.id; }
      updateHud();
    }
    function stepShot(dt) {
      let left = shot.speed * dt;
      while (left > 0 && shot.i < shot.pts.length - 1) {
        const [tx, ty] = shot.pts[shot.i + 1]; const d = Math.hypot(tx - shot.x, ty - shot.y);
        if (d <= left) { shot.x = tx; shot.y = ty; shot.i++; left -= d; if (shot.i < shot.pts.length - 1 && shot.i > 0 && shot.i < shot.pts.length - 2) ctx.sound('tap'); }
        else { shot.x += (tx - shot.x) / d * left; shot.y += (ty - shot.y) / d * left; left = 0; }
      }
      if (shot.i >= shot.pts.length - 1) { const r = shot.res; shot = null; afterShot(r); }
    }
    async function afterShot(res) {
      const ev = res.ev, t0 = now();
      const [lr, lc] = ev.landed; const lb = game.at(lr, lc); if (lb) squash.set(lb.id, t0);
      ctx.sound('place');
      if (ev.row != null) { const [, y] = game.pos(ev.row, 0); flashes.push({ kind: 'row', y: px(y), t0, dur: 400 }); ctx.sound('zap'); shake(false); }
      if (ev.blast) { const [x, y] = game.pos(ev.blast[0], ev.blast[1]); flashes.push({ kind: 'ring', x: px(x), y: px(y), t0, dur: 450 }); ctx.sound('shatter'); shake(true); }
      if (ev.fire) { flashes.push({ kind: 'fire', pts: ev.popped.map(p => { const [x, y] = game.pos(p.r, p.c); return [px(x), px(y)]; }), t0, dur: 500 }); ctx.sound('zap'); }
      // pops ripple out from the landing point
      const [lx, ly] = game.pos(lr, lc);
      const ordered = ev.popped.slice().sort((a, b) => { const da = Math.hypot(a.c - lc, a.r - lr), db = Math.hypot(b.c - lc, b.r - lr); return da - db; });
      ordered.forEach((p, i) => { const id = setTimeout(() => { timers.delete(id); if (dead) return; const [x, y] = game.pos(p.r, p.c); ghosts.push({ x: px(x), y: px(y), b: { kind: 'n', t: p.t }, t0: now(), dur: 240 }); burst(px(x), px(y), p.t >= 0 ? COL[p.t].a : '#fff', 7); ctx.sound('pop', Math.min(10, i + 1)); }, i * 45); timers.add(id); });
      for (const s of ev.stones) { const [x, y] = game.pos(s.r, s.c); burst(px(x), px(y), '#9aa3af', s.left ? 6 : 14); ctx.sound(s.left ? 'crack' : 'brick'); }
      for (const f of ev.freed) { const [x, y] = game.pos(f.r, f.c); flyers.push({ x: px(x), y: px(y), t: 0, vx: (Math.random() - .5) * 60, b: { kind: 'bug', sub: f.sub, t: -1 } }); burst(px(x), px(y), '#ffe08a', 12); ctx.sound('hatch'); floatAt(px(x), px(y), '+200', 'gold big'); }
      for (const f of ev.fell) { const [x, y] = game.pos(f.r, f.c); fallers.push({ x: px(x), y: px(y), vx: (Math.random() - .5) * 120, vy: -60 - Math.random() * 80, rot: 0, vr: (Math.random() - .5) * 6, b: { kind: f.kind, t: f.t, hp: 1 } }); }
      if (ev.fell.length) { setTimeout(() => { if (!dead) ctx.sound('cascade', Math.min(10, ev.fell.length)); }, 220); }
      if (ev.pts) floatAt(px(lx), px(ly) - R, '+' + ev.pts, ev.pts >= 100 ? 'gold big' : '');
      const big = ev.popped.length >= 5 || ev.fell.length >= 4 || ev.freed.length >= 2;
      if (big) comboText(ev.fell.length >= 8 || ev.popped.length >= 9 ? 3 : ev.fell.length >= 5 || ev.popped.length >= 7 ? 2 : ev.fell.length >= 4 || ev.popped.length >= 5 ? 1 : 0);
      if (ev.small && !ev.wild && ev.kind === 'n') ctx.sound('bounce');
      updateHud();
      await wait(ordered.length * 45 + 180); if (dead) return;
      if (res.drop) { dropAnim = { t0: now(), dur: 320 }; ctx.sound('drop'); shake(false); await wait(340); if (dead) return; if (game.grid.length >= MAX_ROWS - 2) sh.msg(STR('danger'), 'bad'); }
      saveCur();
      if (res.win) { await winFlow(); return; }
      if (res.lose) { await loseFlow(res.dead); return; }
      busy = false;
    }
    async function winFlow() {
      busy = true; ctx.sound('ok'); sh.msg(STR('bloom'), 'good');
      const preBonus = game.score, bonus = game.shots * 50; game.score += bonus;
      const cols = ['#ff8fb1', '#b07cff', '#ffd54f', '#ff9a62', '#9ccbff', '#ff6f91', '#c7f06b'];
      bloom = { t0: now(), flowers: Array.from({ length: 7 }, (_, i) => ({ x: W * (.08 + i * .14) + (i % 2) * R * .3, y: H - R * (1.6 + (i % 3) * .5), s: R * (.7 + (i % 2) * .25), col: cols[i % cols.length] })) };
      for (let i = 0; i < 7; i++) { const id = setTimeout(() => { timers.delete(id); if (dead) return; const f = bloom.flowers[i]; burst(f.x, f.y, f.col, 10, .8); ctx.sound('plant'); }, 150 + i * 110); timers.add(id); }
      if (bonus) setTimeout(() => { if (!dead) floatAt(W / 2, H * .5, STR('bonusShots', { n: game.shots }), 'gold big'); }, 500);
      const Lv = LEVELS[lvl], st = starsOf(Lv, preBonus), first = !D.stars[lvl]; const reward = first ? [0, 5, 8, 12][st] : 2;
      D.stars[lvl] = Math.max(D.stars[lvl] || 0, st); D.unlocked = Math.max(D.unlocked, lvl + 1); D.cur = null; ctx.save();
      if (D.unlocked >= 10) ctx.badge('bubbles_10'); if (D.unlocked >= 30) ctx.badge('bubbles_30');
      updateHud();
      await wait(1500); if (dead) return;
      Kit.result(ctx, {
        result: 'win', title: STR('levelDone', { n: lvl + 1 }), stars: reward,
        lines: [STR('scoreLine', { s: game.score.toLocaleString(LOCALE()), m: game.shots }), STR('starsLine', { s: '★'.repeat(st) + '☆'.repeat(3 - st) })],
        onNext: lvl + 1 < LEVELS.length ? () => { showMap(lvl + 1); openSheet(lvl + 1); } : null, nextLabel: Kit.t('next'),
        onAgain: () => { showMap(lvl); openSheet(lvl); }
      });
      mode = 'done';
    }
    async function loseFlow(deadByCeiling) {
      busy = true;
      if (!deadByCeiling && !adUsed) {
        const more = await new Promise(res => UI.modal({ dismissible: false, title: STR('outOfShots'), html: `<p style="font-size:15px;margin:4px 0">${esc(STR('outSub'))}</p>`, actions: [{ label: STR('giveUp'), cls: 'btn-ghost', onClick: () => res(false) }, { label: `▶ ${STR('adShots')}`, cls: 'btn-ad', onClick: () => res(true) }] }));
        if (dead) return;
        if (more) { adUsed = true; const ok = await ctx.ad(); if (dead) return; if (ok) { game.shots += 5; updateHud(); saveCur(); busy = false; ctx.sound('ok'); return; } }
      }
      if (deadByCeiling) { ctx.sound('gameover'); sh.msg(STR('tooLow'), 'bad'); await wait(500); }
      loseLife(); D.cur = null; ctx.save(); updateHud();
      Kit.result(ctx, { result: 'lose', title: STR('levelLost', { n: lvl + 1 }), lines: [STR('scoreLine', { s: game.score.toLocaleString(LOCALE()), m: 0 }), STR('lifeLost', { n: lives() })], onAgain: () => { showMap(lvl); openSheet(lvl); } });
      mode = 'done';
    }

    /* ---- lifecycle ---- */
    let pausedAt = 0;
    const onVis = () => { if (document.hidden) { stopLoop(); pausedAt = now(); aiming = false; } else if (mode === 'level') { const d = now() - pausedAt; tweens.forEach(t => t.t0 += d); ghosts.forEach(t => t.t0 += d); flashes.forEach(t => t.t0 += d); if (dropAnim) dropAnim.t0 += d; if (bloom) bloom.t0 += d; lastT = 0; startLoop(); } };
    const onResize = () => { if (mode === 'level') resize(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('resize', onResize); window.addEventListener('keydown', onKey);

    if (D.cur && LEVELS[D.cur.i]) startLevel(D.cur.i, D.cur); else showMap();

    root.__game = {
      state: () => ({ mode, level: lvl + 1, shots: game && game.shots, score: game && game.score, goal: game && game.goal(), rows: game && game.grid.length, lives: lives(), unlocked: D.unlocked, stars: D.stars.slice(), busy: busy || !!shot, ammo: game && game.ammo }),
      win() { if (mode !== 'level' || busy || shot) return false; game.forceWin(); winFlow(); return true; },
      levelSelect(i) { document.querySelectorAll('.modal-backdrop').forEach(m => m.remove()); startLevel(Math.max(0, Math.min(LEVELS.length - 1, i - 1))); },
      bot() { if (mode !== 'level' || busy || shot) return null; const b = Logic.botAngle(game); if (b.ang == null) return null; if (b.swap) game.swapAmmo(); ang = b.ang; fire(); return b; },
      aim(a) { ang = a; keyAim = true; }, fire, game: () => game, logic: Logic, map: () => showMap()
    };
    return {
      leaveGuard: () => mode === 'level' && game && game.shotCount > 0,
      destroy() { dead = true; stopLoop(); clearInterval(lifeIv); timers.forEach(clearTimeout); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey); root.innerHTML = ''; }
    };
  }

  Games.register({
    id: 'bubbles', icon: '🫧', partner: 'p3', tier: 'top', cat: 'casual', isNew: true,
    name: { de: 'Blasengarten', en: 'Bubble Garden', ru: 'Пузырьковый сад', uk: 'Бульбашковий сад' },
    tagline: {
      de: 'Schieße Pollenblasen weg, befreie die Käfer und lass den Garten blühen.',
      en: 'Shoot the pollen bubbles, free the bugs and let the garden bloom.',
      ru: 'Сбивай пузыри пыльцы, освобождай жуков и дай саду расцвести.',
      uk: 'Збивай бульбашки пилку, звільняй жуків і дай саду розквітнути.'
    },
    kicker: { de: 'Bubble Shooter', en: 'Bubble shooter', ru: 'Пузыри', uk: 'Бульбашки' },
    badges: [
      { id: 'bubbles_10', icon: '🌷', name: { de: '10 Beete zum Blühen gebracht', en: '10 flower beds in bloom', ru: '10 клумб расцвело', uk: '10 клумб розквітло' } },
      { id: 'bubbles_30', icon: '🦋', name: { de: 'Der ganze Garten blüht', en: 'The whole garden blooms', ru: 'Весь сад цветёт', uk: 'Увесь сад квітне' } }
    ],
    thumb, art, logic: Logic, mount
  });
})();
