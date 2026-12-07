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
      { colours: 3, shots: 24, goals: { free: 3 }, stars: [1100, 1600], shape: 'heart', rows: ['.RBG.GBB.', 'BRGBBGRG', 'GGBRLRBGB', 'BRGGRBRB', '.RBLBLGR.', '.BRGRGB.', '..GBRBR..', '...GG...', '....B....'] },
      { colours: 3, shots: 24, goals: { free: 3 }, stars: [1100, 1600], shape: 'flower', rows: ['...RGG...', '..BRBR..', '.BGBGGBB.', 'GRGLLRGG', 'BBRBLGRBR', 'RGGRRBGB', '.BBGBGRG.', '..RB.RB.'] },
      { colours: 4, shots: 26, goals: { free: 4 }, stars: [1300, 1900], shape: 'butterfly', rows: ['RB.YYB.GG', 'RYGBGYYB', 'GYGFBFRGY', '.BBYYBR.', '.GGLRLGY.', '.YRBBYR.', '..GYYGB..', '...RB...'] },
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
      map: 'Garten', play: 'Spielen', level: 'Level', lives: 'Leben', nextLife: 'Nächstes Leben in {t}', refill: 'Leben auffüllen (Anzeige)', noLivesSub: 'Warte kurz oder sieh eine Anzeige an, um sofort alle Leben zu bekommen.',
      shots: 'Schüsse', clear: 'Lass alle Blasen platzen', clearN: 'Noch {n} Blasen', free: 'Befreie {n} Käfer', score: 'Erreiche {n} Punkte', swap: 'Tauschen', aimHint: 'Ziehen zum Zielen, loslassen zum Schießen',
      outOfShots: 'Keine Schüsse mehr!', outSub: '+5 Schüsse für eine Anzeige?', adShots: '+5 Schüsse (Anzeige)', giveUp: 'Aufgeben', tooLow: 'Die Blasen haben den Boden erreicht',
      levelDone: 'Level {n} geschafft!', levelLost: 'Level {n} nicht geschafft', scoreLine: '{s} Punkte · {m} Schüsse übrig', starsLine: 'Sterne: {s}', lifeLost: 'Ein Leben verloren – {n} übrig.', bloom: 'Der Garten blüht!', danger: 'Achtung, die Decke sinkt!',
      resume: 'Level fortgesetzt', chapter: 'Blasengarten', combo: 'Schön!|Super!|Fantastisch!|Unglaublich!|Legendär!', bonusShots: 'Bonus: {n} Schüsse × 50',
      rules: `<p><b>Ziele</b> mit dem Finger (oder der Maus) und schieße die Blase nach oben. Drei oder mehr gleiche Blasen zusammen platzen. Blasen, die danach nicht mehr an der Decke hängen, fallen herunter und geben Extrapunkte.</p>
<ul><li><b>Bande:</b> Blasen prallen von den Seitenwänden ab – nutze das für schwierige Ecken.</li><li><b>Tauschen:</b> Tippe auf die nächste Blase links unten, um sie zu tauschen.</li>
<li><b>Spezialblasen</b> kommen alle paar Schüsse: Regenbogen (passt zu jeder Farbe), Bombe (platzt im Umkreis), Blitz (räumt eine Reihe), Feuer (brennt eine ganze Farbkette weg).</li>
<li><b>Steine</b> brauchen zwei Treffer daneben. <b>Käfer</b> werden frei, wenn Blasen neben ihnen platzen.</li><li>Auf manchen Levels sinkt die Decke alle paar Schüsse. Erreichen die Blasen die Linie unten, ist das Level verloren.</li><li><b>Sterne:</b> Je mehr Schüsse übrig bleiben, desto mehr Sterne – ab etwa einem Drittel übrig gibt es 3 ★.</li></ul>
<p>Tastatur: Pfeile zielen, Leertaste schießt, S tauscht. Leben füllen sich alle 5 Minuten auf – oder sofort über eine Anzeige.</p>`
    },
    en: {
      map: 'Garden', play: 'Play', level: 'Level', lives: 'Lives', nextLife: 'Next life in {t}', refill: 'Refill lives (ad)', noLivesSub: 'Wait a bit or watch an ad to refill all lives right away.',
      shots: 'Shots', clear: 'Pop all the bubbles', clearN: '{n} bubbles left', free: 'Free {n} bugs', score: 'Reach {n} points', swap: 'Swap', aimHint: 'Drag to aim, release to shoot',
      outOfShots: 'Out of shots!', outSub: '+5 shots for an ad?', adShots: '+5 shots (ad)', giveUp: 'Give up', tooLow: 'The bubbles reached the ground',
      levelDone: 'Level {n} complete!', levelLost: 'Level {n} failed', scoreLine: '{s} points · {m} shots left', starsLine: 'Stars: {s}', lifeLost: 'One life lost – {n} left.', bloom: 'The garden blooms!', danger: 'Careful, the ceiling is dropping!',
      resume: 'Level resumed', chapter: 'Bubble Garden', combo: 'Nice!|Super!|Fantastic!|Incredible!|Legendary!', bonusShots: 'Bonus: {n} shots × 50',
      rules: `<p><b>Aim</b> with your finger (or the mouse) and shoot the bubble upwards. Three or more matching bubbles together pop. Bubbles that no longer hang from the ceiling fall and give extra points.</p>
<ul><li><b>Bounces:</b> bubbles rebound off the side walls – use that for tricky corners.</li><li><b>Swap:</b> tap the next bubble at the bottom left to swap it in.</li>
<li><b>Special bubbles</b> arrive every few shots: Rainbow (matches any colour), Bomb (pops everything nearby), Lightning (clears a row), Fire (burns a whole colour chain).</li>
<li><b>Stones</b> need two hits next to them. <b>Bugs</b> are freed when bubbles pop beside them.</li><li>On some levels the ceiling drops every few shots. If the bubbles reach the line at the bottom, the level is lost.</li><li><b>Stars:</b> the more shots you have left, the more stars – about a third left earns 3 ★.</li></ul>
<p>Keyboard: arrows aim, Space shoots, S swaps. Lives refill every 5 minutes – or instantly via an ad.</p>`
    },
    ru: {
      map: 'Сад', play: 'Играть', level: 'Уровень', lives: 'Жизни', nextLife: 'Жизнь через {t}', refill: 'Восполнить жизни (реклама)', noLivesSub: 'Подожди немного или посмотри рекламу, чтобы сразу восполнить все жизни.',
      shots: 'Выстрелы', clear: 'Лопни все пузыри', clearN: 'Осталось пузырей: {n}', free: 'Освободи жуков: {n}', score: 'Набери {n} очков', swap: 'Поменять', aimHint: 'Тяни, чтобы прицелиться, отпусти — выстрел',
      outOfShots: 'Выстрелы закончились!', outSub: '+5 выстрелов за рекламу?', adShots: '+5 выстрелов (реклама)', giveUp: 'Сдаться', tooLow: 'Пузыри достигли земли',
      levelDone: 'Уровень {n} пройден!', levelLost: 'Уровень {n} не пройден', scoreLine: '{s} очков · {m} выстрелов осталось', starsLine: 'Звёзды: {s}', lifeLost: 'Потеряна жизнь — осталось {n}.', bloom: 'Сад расцветает!', danger: 'Осторожно, потолок опускается!',
      resume: 'Уровень продолжен', chapter: 'Пузырьковый сад', combo: 'Отлично!|Супер!|Фантастика!|Невероятно!|Легендарно!', bonusShots: 'Бонус: {n} выстрелов × 50',
      rules: `<p><b>Целься</b> пальцем (или мышью) и стреляй пузырём вверх. Три и больше одинаковых пузыря вместе лопаются. Пузыри, которые после этого не держатся за потолок, падают и дают дополнительные очки.</p>
<ul><li><b>Рикошет:</b> пузыри отскакивают от боковых стенок — используй это для сложных углов.</li><li><b>Обмен:</b> нажми на следующий пузырь слева внизу, чтобы поменять его.</li>
<li><b>Особые пузыри</b> появляются каждые несколько выстрелов: радуга (подходит к любому цвету), бомба (лопает всё вокруг), молния (очищает ряд), огонь (сжигает целую цепочку цвета).</li>
<li><b>Камни</b> нужно задеть дважды. <b>Жуки</b> освобождаются, когда рядом лопаются пузыри.</li><li>На некоторых уровнях потолок опускается каждые несколько выстрелов. Если пузыри дойдут до линии внизу, уровень проигран.</li><li><b>Звёзды:</b> чем больше выстрелов осталось, тем больше звёзд — примерно треть оставшихся даёт 3 ★.</li></ul>
<p>Клавиатура: стрелки — прицел, пробел — выстрел, S — обмен. Жизни восстанавливаются каждые 5 минут — или сразу за рекламу.</p>`
    },
    uk: {
      map: 'Сад', play: 'Грати', level: 'Рівень', lives: 'Життя', nextLife: 'Життя через {t}', refill: 'Поповнити життя (реклама)', noLivesSub: 'Зачекай трохи або переглянь рекламу, щоб одразу поповнити всі життя.',
      shots: 'Постріли', clear: 'Лусни всі бульбашки', clearN: 'Залишилось бульбашок: {n}', free: 'Звільни жуків: {n}', score: 'Набери {n} очок', swap: 'Поміняти', aimHint: 'Тягни, щоб прицілитися, відпусти — постріл',
      outOfShots: 'Постріли закінчилися!', outSub: '+5 пострілів за рекламу?', adShots: '+5 пострілів (реклама)', giveUp: 'Здатися', tooLow: 'Бульбашки досягли землі',
      levelDone: 'Рівень {n} пройдено!', levelLost: 'Рівень {n} не пройдено', scoreLine: '{s} очок · {m} пострілів залишилось', starsLine: 'Зірки: {s}', lifeLost: 'Втрачено життя — залишилось {n}.', bloom: 'Сад розквітає!', danger: 'Обережно, стеля опускається!',
      resume: 'Рівень продовжено', chapter: 'Бульбашковий сад', combo: 'Чудово!|Супер!|Фантастично!|Неймовірно!|Легендарно!', bonusShots: 'Бонус: {n} пострілів × 50',
      rules: `<p><b>Цілься</b> пальцем (або мишею) і стріляй бульбашкою вгору. Три й більше однакових бульбашок разом лускають. Бульбашки, що після цього не тримаються за стелю, падають і дають додаткові очки.</p>
<ul><li><b>Рикошет:</b> бульбашки відбиваються від бічних стінок — використовуй це для складних кутів.</li><li><b>Обмін:</b> натисни на наступну бульбашку ліворуч унизу, щоб її поміняти.</li>
<li><b>Особливі бульбашки</b> з’являються кожні кілька пострілів: веселка (пасує до будь-якого кольору), бомба (лускає все навколо), блискавка (очищає ряд), вогонь (спалює цілий ланцюжок кольору).</li>
<li><b>Каміння</b> треба зачепити двічі. <b>Жуки</b> звільняються, коли поруч лускають бульбашки.</li><li>На деяких рівнях стеля опускається кожні кілька пострілів. Якщо бульбашки дійдуть до лінії внизу, рівень програно.</li><li><b>Зірки:</b> що більше пострілів залишилось, то більше зірок — приблизно третина залишку дає 3 ★.</li></ul>
<p>Клавіатура: стрілки — приціл, пробіл — постріл, S — обмін. Життя відновлюються кожні 5 хвилин — або одразу за рекламу.</p>`
    }
  });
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

  /* =====================================================================
     v0.9 pro view — PixiJS 8 + GSAP. Logic above is unchanged from v0.8.
     ===================================================================== */
  const STR2 = Kit.strings({
    de: { loading: 'Der Garten erwacht …', loadFail: 'Die Grafik konnte nicht geladen werden. Prüfe die Internetverbindung.', retry: 'Erneut versuchen', goal: 'Ziel', goalClear: 'Blasen übrig', goalFree: 'Käfer befreit', goalScore: 'Punkte bis Ziel', scoreL: 'Punkte', menu: 'Menü', resumeB: 'Weiterspielen', toMap: 'Zur Gartenkarte', swapHint: 'Tippe auf die Knospe zum Tauschen', ceiling: 'Die Decke sinkt!', lastShots: 'Nur noch {n} Schüsse!', start: 'Los geht’s', bestL: 'Bestwert', bugs: 'Käfer', rain: 'Regenbogen', bomb: 'Bombe', bolt: 'Blitz', fire: 'Feuer', specialTip: 'Spezialblase!', freed: 'Befreit!', allClear: 'Alles abgeräumt!', youHave: 'Du hast {n} Leben' },
    en: { loading: 'The garden is waking up …', loadFail: 'The graphics could not be loaded. Please check your internet connection.', retry: 'Try again', goal: 'Goal', goalClear: 'Bubbles left', goalFree: 'Bugs freed', goalScore: 'Points to goal', scoreL: 'Score', menu: 'Menu', resumeB: 'Keep playing', toMap: 'Garden map', swapHint: 'Tap the bud to swap', ceiling: 'The ceiling drops!', lastShots: 'Only {n} shots left!', start: 'Let’s go', bestL: 'Best', bugs: 'Bugs', rain: 'Rainbow', bomb: 'Bomb', bolt: 'Lightning', fire: 'Fire', specialTip: 'Special bubble!', freed: 'Freed!', allClear: 'All clear!', youHave: 'You have {n} lives' },
    ru: { loading: 'Сад просыпается …', loadFail: 'Не удалось загрузить графику. Проверь подключение к интернету.', retry: 'Попробовать снова', goal: 'Цель', goalClear: 'Осталось шариков', goalFree: 'Жуков спасено', goalScore: 'Очки до цели', scoreL: 'Очки', menu: 'Меню', resumeB: 'Продолжить', toMap: 'К карте сада', swapHint: 'Нажми на бутон, чтобы поменять', ceiling: 'Потолок опускается!', lastShots: 'Осталось всего {n} выстрела!', start: 'Поехали', bestL: 'Лучший', bugs: 'Жуки', rain: 'Радуга', bomb: 'Бомба', bolt: 'Молния', fire: 'Огонь', specialTip: 'Особый пузырь!', freed: 'Свободен!', allClear: 'Всё чисто!', youHave: 'У тебя {n} жизней' },
    uk: { loading: 'Сад прокидається …', loadFail: 'Не вдалося завантажити графіку. Перевір підключення до інтернету.', retry: 'Спробувати знову', goal: 'Мета', goalClear: 'Залишилось кульок', goalFree: 'Жуків врятовано', goalScore: 'Очки до мети', scoreL: 'Очки', menu: 'Меню', resumeB: 'Грати далі', toMap: 'До мапи саду', swapHint: 'Натисни на бутон, щоб поміняти', ceiling: 'Стеля опускається!', lastShots: 'Лишилося лише {n} пострілів!', start: 'Уперед', bestL: 'Найкраще', bugs: 'Жуки', rain: 'Веселка', bomb: 'Бомба', bolt: 'Блискавка', fire: 'Вогонь', specialTip: 'Особлива бульбашка!', freed: 'Вільний!', allClear: 'Усе чисто!', youHave: 'У тебе {n} життів' }
  });

  const LIB = ['https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js', 'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js', 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js'];
  function loadPro() {
    if (window.PIXI && window.gsap && PIXI.Application) return Promise.resolve();
    if (Kit.pro) return Promise.resolve(Kit.pro());
    if (Kit.loadScripts) return Kit.loadScripts(LIB);
    return LIB.reduce((p, u) => p.then(() => Kit.loadScript(u)), Promise.resolve());
  }
  // Sound: PRO_BRIEF event names; on the legacy sample bank, map unknown names and flatten opts.
  const LEGACY = { bubble_pop: 'pop', combo_voice: 'rare', ui_tap: 'tap', ui_open: 'open', ui_close: 'close', ui_error: 'bad', ui_toggle: 'toggle', special_create: 'rare', special_blast: 'shatter', bomb: 'shatter', rainbow: 'rare', lightning: 'zap', shock: 'zap', coins: 'harvest', win_big: 'fanfare', lose: 'gameover', warning: 'alarm', countdown_tick: 'tick', select: 'tap', swap: 'toggle', land: 'place', hit: 'oof', eat: 'pop', boost: 'speed', star: 'star', unlock: 'rare', gem: 'coin', pickup: 'tap', clear_line: 'zap' };
  function makeSnd(ctx) {
    return (name, opts) => {
      const S = window.Snd, legacy = S && S.bank && S.bank.click && S.bank.click.files;
      if (legacy) { if (!S.bank[name] && LEGACY[name]) name = LEGACY[name]; const a = opts && (opts.combo || opts.step || opts.i || opts.level); try { ctx.sound(name, a || undefined); } catch (e) { } return; }
      try { ctx.sound(name, opts); } catch (e) { }
    };
  }
  function probeImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  const PORTRAIT = () => window.innerHeight > window.innerWidth;

  // Bubble palette: light, base, deep.
  const PAL = [
    ['#ffd0de', '#ff3d7f', '#9e0f45'], ['#cfe9ff', '#2f8cff', '#153c99'], ['#dcffbf', '#3fc93a', '#17681c'],
    ['#fff8c4', '#ffc21a', '#a06400'], ['#efdcff', '#9b4dff', '#46168f'], ['#ffe0bf', '#ff7a1f', '#a03700']
  ];
  const HEX = s => parseInt(s.slice(1), 16);
  const TEXU = 96; // texture pixels per board unit (bubble radius = 1 unit)

  function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  function ellipse(x, cx, cy, rx, ry, rot) { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot || 0, 0, TAU); }

  /* ---------- baked art (Canvas 2D → textures) ---------- */
  function paintGlass(x, c, r, col, opts = {}) {
    // soft drop shadow
    x.save(); x.filter = 'blur(' + (r * .09) + 'px)'; x.fillStyle = opts.shadow || 'rgba(16,42,70,.38)'; ellipse(x, c + r * .05, c + r * .2, r * .92, r * .86); x.fill(); x.restore();
    // translucent body
    const g = x.createRadialGradient(c - r * .28, c - r * .34, r * .05, c, c, r);
    g.addColorStop(0, col[0]); g.addColorStop(.5, col[1]); g.addColorStop(.92, col[2]); g.addColorStop(1, col[2]);
    x.globalAlpha = opts.alpha || .93; x.fillStyle = g; x.beginPath(); x.arc(c, c, r * .97, 0, TAU); x.fill(); x.globalAlpha = 1;
    // coloured core glow
    const core = x.createRadialGradient(c, c + r * .1, 0, c, c + r * .1, r * .62); core.addColorStop(0, col[1]); core.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalAlpha = .55; x.fillStyle = core; x.beginPath(); x.arc(c, c, r * .9, 0, TAU); x.fill(); x.globalAlpha = 1;
    // bounce light at the bottom
    const bl = x.createRadialGradient(c, c + r * .78, 0, c, c + r * .78, r * .62); bl.addColorStop(0, 'rgba(255,255,255,.55)'); bl.addColorStop(1, 'rgba(255,255,255,0)');
    x.save(); x.beginPath(); x.arc(c, c, r * .95, 0, TAU); x.clip(); x.fillStyle = bl; x.fillRect(0, 0, c * 2, c * 2); x.restore();
    paintRim(x, c, r);
    paintGloss(x, c, r);
  }
  function paintRim(x, c, r) {
    // iridescent soap-film rim
    if (x.createConicGradient) {
      const cg = x.createConicGradient(-.6, c, c);
      ['#ff9ad5', '#ffe38a', '#9dffb0', '#8fd8ff', '#c9a2ff', '#ff9ad5'].forEach((s, i, a) => cg.addColorStop(i / (a.length - 1), s));
      x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = .55; x.strokeStyle = cg; x.lineWidth = r * .1; x.beginPath(); x.arc(c, c, r * .9, 0, TAU); x.stroke(); x.restore();
    }
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = r * .035; x.beginPath(); x.arc(c, c, r * .955, 0, TAU); x.stroke();
    x.strokeStyle = 'rgba(0,20,50,.22)'; x.lineWidth = r * .03; x.beginPath(); x.arc(c, c, r * .985, 0, TAU); x.stroke();
  }
  function paintGloss(x, c, r) {
    x.save(); x.filter = 'blur(' + (r * .03) + 'px)';
    const hg = x.createLinearGradient(c - r * .6, c - r * .7, c - r * .1, c - r * .1); hg.addColorStop(0, 'rgba(255,255,255,.95)'); hg.addColorStop(1, 'rgba(255,255,255,.25)');
    x.fillStyle = hg; ellipse(x, c - r * .3, c - r * .43, r * .4, r * .22, -.62); x.fill();
    x.restore();
    x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(c + r * .44, c + r * .38, r * .09, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(c - r * .58, c - r * .12, r * .05, 0, TAU); x.fill();
  }
  function bakeTextures() {
    const T = {}, r = TEXU, c = r * 1.25, S = c * 2;
    const tex = can => { const t = PIXI.Texture.from(can); t.source.scaleMode = 'linear'; return t; };
    PAL.forEach((col, i) => { const k = cv(S, S), x = k.getContext('2d'); paintGlass(x, c, r, col); T['n' + i] = tex(k); });
    // specials
    { const k = cv(S, S), x = k.getContext('2d'); paintGlass(x, c, r, ['#7c8aa0', '#2c3446', '#0b0f19']);
      x.strokeStyle = '#d9b26a'; x.lineWidth = r * .13; x.lineCap = 'round'; x.beginPath(); x.moveTo(c + r * .2, c - r * .62); x.quadraticCurveTo(c + r * .5, c - r * 1.05, c + r * .78, c - r * .86); x.stroke();
      x.fillStyle = '#8a95a8'; x.fillRect(c + r * .05, c - r * .8, r * .32, r * .24);
      x.fillStyle = 'rgba(255,90,60,.9)'; x.font = `900 ${r * .62}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✱', c, c + r * .08);
      T.bomb = tex(k); }
    { const k = cv(S, S), x = k.getContext('2d'); paintGlass(x, c, r, ['#fffbd6', '#ffd23a', '#c47a00']);
      x.fillStyle = '#fff'; x.shadowColor = '#fff3a0'; x.shadowBlur = r * .25; x.beginPath(); x.moveTo(c + r * .16, c - r * .66); x.lineTo(c - r * .36, c + r * .1); x.lineTo(c - r * .02, c + r * .1); x.lineTo(c - r * .16, c + r * .66); x.lineTo(c + r * .38, c - r * .12); x.lineTo(c + r * .04, c - r * .12); x.closePath(); x.fill(); x.shadowBlur = 0;
      T.lightning = tex(k); }
    { const k = cv(S, S), x = k.getContext('2d'); paintGlass(x, c, r, ['#ffe1a0', '#ff6a1f', '#a51a00']); T.fire = tex(k); }
    { const k = cv(S, S), x = k.getContext('2d'); x.save(); x.filter = 'blur(' + r * .09 + 'px)'; x.fillStyle = 'rgba(16,42,70,.38)'; ellipse(x, c + r * .05, c + r * .2, r * .92, r * .86); x.fill(); x.restore();
      x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(c, c, r * .97, 0, TAU); x.fill(); paintRim(x, c, r); paintGloss(x, c, r); T.shell = tex(k); }
    { const k = cv(S, S), x = k.getContext('2d'); paintGloss(x, c, r); paintRim(x, c, r); T.gloss = tex(k); }
    { // rainbow swirl disc (rotates under the gloss)
      const k = cv(S, S), x = k.getContext('2d');
      for (let i = 0; i < 6; i++) { const col = ['#ff4d6d', '#ffa23a', '#ffe14d', '#4cd964', '#3fa9ff', '#a35bff'][i]; x.fillStyle = col; x.beginPath(); x.moveTo(c, c); for (let a = 0; a <= 1.0001; a += .05) { const ang = (i + a) * TAU / 6, rr = r * .95 * Math.min(1, .25 + a * 1.2); x.lineTo(c + Math.cos(ang + a * 1.4) * rr, c + Math.sin(ang + a * 1.4) * rr); } x.arc(c, c, r * .95, (i + 1) * TAU / 6 + 1.4, (i + 1) * TAU / 6 + 1.4, false); x.closePath(); x.fill(); }
      const w = x.createRadialGradient(c, c, 0, c, c, r); w.addColorStop(0, 'rgba(255,255,255,.95)'); w.addColorStop(.25, 'rgba(255,255,255,.2)'); w.addColorStop(1, 'rgba(0,0,0,.18)');
      x.fillStyle = w; x.beginPath(); x.arc(c, c, r * .95, 0, TAU); x.fill(); T.swirl = tex(k); }
    for (const hp of [1, 2]) { const k = cv(S, S), x = k.getContext('2d'); paintGlass(x, c, r, ['#e7ecf3', '#9aa6b8', '#4b5568']);
      x.fillStyle = 'rgba(40,50,66,.25)'; [[.3, .32, .14], [-.38, .2, .1], [.1, -.15, .07]].forEach(([dx, dy, rr]) => { x.beginPath(); x.arc(c + dx * r, c + dy * r, rr * r, 0, TAU); x.fill(); });
      if (hp === 1) { x.strokeStyle = 'rgba(25,30,40,.75)'; x.lineWidth = r * .07; x.lineJoin = 'round'; x.beginPath(); x.moveTo(c - r * .55, c - r * .35); x.lineTo(c - r * .1, c + r * .02); x.lineTo(c - r * .28, c + r * .55); x.moveTo(c - r * .1, c + r * .02); x.lineTo(c + r * .5, c + r * .18); x.lineTo(c + r * .6, c - r * .2); x.stroke(); }
      T['stone' + hp] = tex(k); }
    // bugs (drawn alone; inside a bubble they sit on the shell texture)
    const bug = (sub) => { const k = cv(S, S), x = k.getContext('2d'); x.translate(c, c); const s = r;
      if (sub === 'fly') {
        [[-1, -.5], [1, .5]].forEach(([sx, rot]) => { const g = x.createRadialGradient(sx * s * .32, -s * .15, 0, sx * s * .32, -s * .15, s * .4); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#f08a0b'); x.fillStyle = g; ellipse(x, sx * s * .32, -s * .16, s * .36, s * .27, rot); x.fill(); x.fillStyle = '#7b3fd6'; ellipse(x, sx * s * .26, s * .24, s * .24, s * .18, -rot * .8); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(sx * s * .34, -s * .2, s * .08, 0, TAU); x.fill(); });
        x.fillStyle = '#2b2b2b'; ellipse(x, 0, 0, s * .08, s * .4); x.fill(); x.strokeStyle = '#2b2b2b'; x.lineWidth = s * .04; x.beginPath(); x.moveTo(0, -s * .36); x.quadraticCurveTo(-s * .1, -s * .55, -s * .2, -s * .6); x.moveTo(0, -s * .36); x.quadraticCurveTo(s * .1, -s * .55, s * .2, -s * .6); x.stroke();
      } else {
        x.fillStyle = '#1e1e1e'; ellipse(x, 0, -s * .36, s * .25, s * .19); x.fill();
        const g = x.createRadialGradient(-s * .15, -s * .1, 0, 0, s * .05, s * .48); g.addColorStop(0, '#ff6b5e'); g.addColorStop(1, '#c4161b'); x.fillStyle = g; ellipse(x, 0, s * .06, s * .45, s * .42); x.fill();
        x.fillStyle = '#1e1e1e'; x.fillRect(-s * .02, -s * .3, s * .04, s * .78);[[-.2, -.04], [.22, 0], [-.14, .28], [.17, .3]].forEach(([dx, dy]) => { x.beginPath(); x.arc(dx * s, dy * s, s * .08, 0, TAU); x.fill(); });
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-s * .1, -s * .4, s * .05, 0, TAU); x.arc(s * .1, -s * .4, s * .05, 0, TAU); x.fill();
        x.fillStyle = 'rgba(255,255,255,.5)'; ellipse(x, -s * .18, -s * .08, s * .12, s * .07, -.6); x.fill();
      }
      return tex(k); };
    T.bug_lady = bug('lady'); T.bug_fly = bug('fly');
    // particles
    const P = (w, fn) => { const k = cv(w, w), x = k.getContext('2d'); fn(x, w / 2); return tex(k); };
    T.dot = P(64, (x, c) => { const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, c * 2, c * 2); });
    T.drop = P(64, (x, c) => { x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.moveTo(c, c - 26); x.bezierCurveTo(c + 20, c - 2, c + 18, c + 24, c, c + 24); x.bezierCurveTo(c - 18, c + 24, c - 20, c - 2, c, c - 26); x.fill(); x.fillStyle = 'rgba(255,255,255,1)'; x.beginPath(); x.arc(c - 6, c + 6, 5, 0, TAU); x.fill(); });
    T.spark = P(64, (x, c) => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? 6 : 30; x.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); } x.closePath(); x.fill(); });
    T.ring = P(128, (x, c) => { x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(c, c, c - 8, 0, TAU); x.stroke(); });
    T.coin = P(64, (x, c) => { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#fff3a8'); g.addColorStop(.5, '#ffc61a'); g.addColorStop(1, '#c47a00'); x.fillStyle = '#a35f00'; x.beginPath(); x.arc(c, c + 2, 27, 0, TAU); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(c, c, 27, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3; x.beginPath(); x.arc(c, c, 20, 0, TAU); x.stroke(); x.fillStyle = 'rgba(160,90,0,.85)'; x.font = '900 26px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✿', c, c + 1); });
    T.petal = P(64, (x, c) => { x.fillStyle = '#fff'; ellipse(x, c, c, 28, 14, .4); x.fill(); });
    T.flame = P(128, (x, c) => { const g = x.createRadialGradient(c, c + 20, 4, c, c + 10, 60); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(.35, 'rgba(255,170,40,.9)'); g.addColorStop(1, 'rgba(255,60,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(c, 8); x.bezierCurveTo(c + 46, c - 10, c + 40, c + 52, c, c + 52); x.bezierCurveTo(c - 40, c + 52, c - 46, c - 10, c, 8); x.fill(); });
    T.rays = P(512, (x, c) => { for (let i = 0; i < 16; i++) { const a = i * TAU / 16; const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(255,250,210,.9)'); g.addColorStop(1, 'rgba(255,250,210,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(c, c); x.arc(c, c, c, a - .09, a + .09); x.closePath(); x.fill(); } });
    T.flowers = ['#ff6f9f', '#b07cff', '#ffd54f', '#ff9a52', '#6cc6ff', '#ff5d7a', '#c7f06b'].map(col => P(160, (x, c) => {
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const g = x.createRadialGradient(c + Math.cos(a) * 30, c + Math.sin(a) * 30, 2, c + Math.cos(a) * 30, c + Math.sin(a) * 30, 34); g.addColorStop(0, '#fff'); g.addColorStop(.35, col); g.addColorStop(1, col); x.fillStyle = g; ellipse(x, c + Math.cos(a) * 36, c + Math.sin(a) * 36, 34, 21, a); x.fill(); }
      const cg = x.createRadialGradient(c - 5, c - 5, 2, c, c, 24); cg.addColorStop(0, '#fff6b0'); cg.addColorStop(1, '#f2a100'); x.fillStyle = cg; x.beginPath(); x.arc(c, c, 22, 0, TAU); x.fill();
      x.fillStyle = 'rgba(160,80,0,.35)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(c + Math.cos(i * 2.4) * 12 * Math.sqrt(i / 9), c + Math.sin(i * 2.4) * 12 * Math.sqrt(i / 9), 2.2, 0, TAU); x.fill(); }
    }));
    T.leaf = P(96, (x, c) => { const g = x.createLinearGradient(0, 0, 96, 96); g.addColorStop(0, '#9be86a'); g.addColorStop(1, '#2f8f3a'); x.fillStyle = g; x.beginPath(); x.moveTo(8, c); x.quadraticCurveTo(c, 4, 88, c); x.quadraticCurveTo(c, 92, 8, c); x.fill(); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(12, c); x.lineTo(84, c); x.stroke(); });
    T.creature = bakeCreature();
    return T;
  }
  // "Pummel", the garden bumble launcher: body, wings, eye whites and pupils as separate textures.
  function bakeCreature() {
    const out = {}, s = 128;
    { const k = cv(s * 3, s * 3), x = k.getContext('2d'), c = s * 1.5;
      x.save(); x.filter = 'blur(10px)'; x.fillStyle = 'rgba(20,50,30,.35)'; ellipse(x, c, c + s * .95, s * 1.05, s * .28); x.fill(); x.restore();
      x.save(); x.beginPath(); x.ellipse(c, c, s * 1.05, s * .95, 0, 0, TAU); x.clip();
      const g = x.createRadialGradient(c - s * .35, c - s * .4, s * .1, c, c, s * 1.1); g.addColorStop(0, '#fff3a0'); g.addColorStop(.55, '#ffc928'); g.addColorStop(1, '#e08a00'); x.fillStyle = g; x.fillRect(0, 0, s * 3, s * 3);
      x.fillStyle = '#4a2a12'; [.2, .55].forEach(f => { x.beginPath(); x.ellipse(c, c + s * f, s * 1.3, s * .17, 0, 0, TAU); x.fill(); });
      const sh = x.createRadialGradient(c, c - s * .1, s * .6, c, c, s * 1.1); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(90,40,0,.35)'); x.fillStyle = sh; x.fillRect(0, 0, s * 3, s * 3);
      x.restore();
      x.fillStyle = 'rgba(255,255,255,.55)'; ellipse(x, c - s * .45, c - s * .5, s * .32, s * .16, -.5); x.fill();
      x.fillStyle = 'rgba(255,120,140,.55)'; ellipse(x, c - s * .62, c + s * .02, s * .17, s * .1); x.fill(); ellipse(x, c + s * .62, c + s * .02, s * .17, s * .1); x.fill();
      x.strokeStyle = '#4a2a12'; x.lineWidth = s * .07; x.lineCap = 'round'; x.beginPath(); x.arc(c, c - s * .02, s * .2, .35, Math.PI - .35); x.stroke();
      // antennae
      x.lineWidth = s * .06; x.beginPath(); x.moveTo(c - s * .3, c - s * .85); x.quadraticCurveTo(c - s * .45, c - s * 1.25, c - s * .62, c - s * 1.3); x.moveTo(c + s * .3, c - s * .85); x.quadraticCurveTo(c + s * .45, c - s * 1.25, c + s * .62, c - s * 1.3); x.stroke();
      x.fillStyle = '#ff6f9f'; x.beginPath(); x.arc(c - s * .64, c - s * 1.3, s * .12, 0, TAU); x.arc(c + s * .64, c - s * 1.3, s * .12, 0, TAU); x.fill();
      out.body = PIXI.Texture.from(k); }
    { const k = cv(s * 1.4, s * .9), x = k.getContext('2d'); const g = x.createLinearGradient(0, 0, s * 1.4, 0); g.addColorStop(0, 'rgba(220,245,255,.95)'); g.addColorStop(1, 'rgba(200,235,255,.55)'); x.fillStyle = g; ellipse(x, s * .7, s * .45, s * .66, s * .4); x.fill(); x.strokeStyle = 'rgba(120,170,210,.7)'; x.lineWidth = 4; x.stroke(); x.strokeStyle = 'rgba(120,170,210,.4)'; x.beginPath(); x.moveTo(s * .15, s * .45); x.lineTo(s * 1.25, s * .4); x.stroke(); out.wing = PIXI.Texture.from(k); }
    { const k = cv(s * .7, s * .7), x = k.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * .35, s * .35, s * .32, 0, TAU); x.fill(); x.strokeStyle = 'rgba(74,42,18,.6)'; x.lineWidth = 4; x.stroke(); out.eye = PIXI.Texture.from(k); }
    { const k = cv(s * .4, s * .4), x = k.getContext('2d'); x.fillStyle = '#1f1530'; x.beginPath(); x.arc(s * .2, s * .2, s * .18, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * .14, s * .13, s * .06, 0, TAU); x.fill(); out.pupil = PIXI.Texture.from(k); }
    { // flower cup that holds the bubble
      const k = cv(s * 3, s * 3), x = k.getContext('2d'), c = s * 1.5;
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; const g = x.createRadialGradient(c + Math.cos(a) * s * .9, c + Math.sin(a) * s * .9, 4, c + Math.cos(a) * s * .9, c + Math.sin(a) * s * .9, s * .5); g.addColorStop(0, '#fff'); g.addColorStop(1, i % 2 ? '#ff9cbc' : '#ffc0d4'); x.fillStyle = g; ellipse(x, c + Math.cos(a) * s * .95, c + Math.sin(a) * s * .95, s * .5, s * .28, a); x.fill(); }
      x.fillStyle = '#ffe9a8'; x.beginPath(); x.moveTo(c - s * .3, c - s * .9); x.lineTo(c, c - s * 1.42); x.lineTo(c + s * .3, c - s * .9); x.closePath(); x.fill();
      out.cup = PIXI.Texture.from(k); }
    return out;
  }
  function bakeBackground(w, h) {
    // Procedural garden (fallback when the AI art is missing).
    const k = cv(w, h), x = k.getContext('2d'); const r = Kit.rng(11);
    const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7cc8ff'); sky.addColorStop(.45, '#bfe6ff'); sky.addColorStop(.7, '#e7f7d8'); sky.addColorStop(1, '#7fcf6a'); x.fillStyle = sky; x.fillRect(0, 0, w, h);
    const sun = x.createRadialGradient(w * .18, h * .12, 0, w * .18, h * .12, Math.max(w, h) * .45); sun.addColorStop(0, 'rgba(255,250,215,.95)'); sun.addColorStop(.3, 'rgba(255,240,180,.35)'); sun.addColorStop(1, 'rgba(255,240,180,0)'); x.fillStyle = sun; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { const cx = r() * w, cy = h * (.05 + r() * .3), s = 40 + r() * 70; x.fillStyle = 'rgba(255,255,255,.65)'; for (let j = 0; j < 5; j++) { x.beginPath(); x.arc(cx + (j - 2) * s * .55, cy + Math.sin(j) * s * .15, s * (.5 + (j % 2) * .25), 0, TAU); x.fill(); } }
    const hill = (y0, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let X = 0; X <= w; X += 8) x.lineTo(X, y0 + Math.sin(X / w * 5 + seed) * amp + Math.sin(X / w * 13 + seed * 2) * amp * .3); x.lineTo(w, h); x.fill(); };
    hill(h * .6, h * .04, '#a6dd8a', 1); hill(h * .7, h * .05, '#86cf6c', 3); hill(h * .82, h * .04, '#62b552', 5);
    for (let i = 0; i < 90; i++) { const X = r() * w, Y = h * (.66 + r() * .34), s = 3 + r() * 6; const col = ['#ff8fb1', '#fff', '#ffd54f', '#c49bff', '#ff9a62'][i % 5]; x.fillStyle = col; for (let k2 = 0; k2 < 5; k2++) { x.beginPath(); x.arc(X + Math.cos(k2 * TAU / 5) * s * .6, Y + Math.sin(k2 * TAU / 5) * s * .6, s * .5, 0, TAU); x.fill(); } x.fillStyle = '#f5b400'; x.beginPath(); x.arc(X, Y, s * .35, 0, TAU); x.fill(); }
    const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,40,30,.35)'); x.fillStyle = vg; x.fillRect(0, 0, w, h);
    return k;
  }
  function bakeFrame(pw, ph, R, dpr) {
    // Garden frame: a glassy play field inside a wooden, vine-wrapped border.
    const k = cv(pw * dpr, ph * dpr), x = k.getContext('2d'); x.scale(dpr, dpr);
    const b = R * .55, rad = R * 1.1;
    const rr = (X, Y, W, H, r) => { x.beginPath(); x.roundRect(X, Y, W, H, r); };
    x.save(); x.shadowColor = 'rgba(20,40,20,.45)'; x.shadowBlur = R * .9; x.shadowOffsetY = R * .3;
    const wood = x.createLinearGradient(0, 0, pw, ph); wood.addColorStop(0, '#c98a4b'); wood.addColorStop(.5, '#9a5a2a'); wood.addColorStop(1, '#7a4220');
    x.fillStyle = wood; rr(0, 0, pw, ph, rad); x.fill(); x.restore();
    x.strokeStyle = 'rgba(255,220,170,.55)'; x.lineWidth = 2; rr(1.5, 1.5, pw - 3, ph - 3, rad); x.stroke();
    for (let i = 0; i < 18; i++) { x.strokeStyle = `rgba(80,40,10,${.1 + (i % 3) * .05})`; x.lineWidth = 1; x.beginPath(); const yy = (i + .5) / 18 * ph; x.moveTo(3, yy); x.bezierCurveTo(pw * .3, yy + 6, pw * .7, yy - 6, pw - 3, yy); x.stroke(); }
    // inner glass field
    x.save(); rr(b, b, pw - 2 * b, ph - 2 * b, rad * .7); x.clip();
    const gl = x.createLinearGradient(0, b, 0, ph - b); gl.addColorStop(0, 'rgba(18,62,104,.86)'); gl.addColorStop(.6, 'rgba(24,88,116,.82)'); gl.addColorStop(1, 'rgba(28,104,70,.88)'); x.fillStyle = gl; x.fillRect(0, 0, pw, ph);
    x.globalAlpha = .05; for (let yy = 0; yy < ph; yy += R * 1.732) for (let xx = ((yy / (R * 1.732)) & 1) * R; xx < pw; xx += R * 2) { x.fillStyle = '#fff'; x.beginPath(); x.arc(xx + b, yy + b, R * .9, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = R * .6; x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = R * .3; rr(b - R * .15, b - R * .15, pw - 2 * b + R * .3, ph - 2 * b + R * .3, rad * .7); x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.5; rr(b, b, pw - 2 * b, ph - 2 * b, rad * .7); x.stroke();
    // vines with leaves and blossoms
    const r = Kit.rng(5);
    const vine = pts => { x.strokeStyle = '#2f7d2f'; x.lineWidth = R * .14; x.lineCap = 'round'; x.beginPath(); pts.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.stroke(); };
    const leaf = (X, Y, a, s) => { x.save(); x.translate(X, Y); x.rotate(a); const g = x.createLinearGradient(0, -s, 0, s); g.addColorStop(0, '#a6ec6e'); g.addColorStop(1, '#2f8f3a'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * .6, -s * .5, s * 1.3, 0); x.quadraticCurveTo(s * .6, s * .5, 0, 0); x.fill(); x.restore(); };
    const bloom = (X, Y, s, col) => { for (let i = 0; i < 5; i++) { x.fillStyle = col; x.beginPath(); x.arc(X + Math.cos(i * TAU / 5) * s * .55, Y + Math.sin(i * TAU / 5) * s * .55, s * .5, 0, TAU); x.fill(); } x.fillStyle = '#ffd54f'; x.beginPath(); x.arc(X, Y, s * .35, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(X - s * .1, Y - s * .1, s * .12, 0, TAU); x.fill(); };
    const top = []; for (let X = -R; X <= pw + R; X += R * .5) top.push([X, b * .5 + Math.sin(X / R * .8) * b * .35]);
    vine(top);
    for (let X = R * .4; X < pw; X += R * (.8 + r() * .5)) { leaf(X, b * .5 + Math.sin(X / R * .8) * b * .35, (r() - .5) * 2.4 + (r() < .5 ? Math.PI : 0), R * (.35 + r() * .2)); }
    [.12, .38, .62, .88].forEach((f, i) => bloom(pw * f, b * .45, R * .32, ['#ff8fb1', '#fff', '#ffd54f', '#c49bff'][i]));
    const side = (X0) => { const pts = []; for (let Y = 0; Y <= ph * .55; Y += R * .5) pts.push([X0 + Math.sin(Y / R * .9) * b * .3, Y]); vine(pts); for (let Y = R; Y < ph * .55; Y += R * 1.1) leaf(X0 + Math.sin(Y / R * .9) * b * .3, Y, (X0 < pw / 2 ? 0 : Math.PI) + (r() - .5), R * .32); };
    side(b * .5); side(pw - b * .5);
    // grass tufts at the bottom
    for (let X = 0; X < pw; X += R * .22) { const hh = R * (.35 + r() * .55); x.strokeStyle = r() < .5 ? '#4caf50' : '#6cc04a'; x.lineWidth = R * .09; x.beginPath(); x.moveTo(X, ph); x.quadraticCurveTo(X + (r() - .5) * R * .3, ph - hh * .6, X + (r() - .5) * R * .4, ph - hh); x.stroke(); }
    return k;
  }

  // Inline icons (crisp at any DPR).
  const ICO = {
    bubble: '<svg viewBox="0 0 24 24"><defs><radialGradient id="bbi1" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d9f1ff"/><stop offset="1" stop-color="#2f8cff"/></radialGradient></defs><circle cx="12" cy="12" r="10" fill="url(#bbi1)"/><ellipse cx="8.5" cy="7.5" rx="3.6" ry="2" fill="#fff" opacity=".85" transform="rotate(-35 8.5 7.5)"/></svg>',
    bug: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5.5" rx="3.6" ry="2.6" fill="#222"/><ellipse cx="12" cy="13.5" rx="8" ry="7.5" fill="#e2342f"/><rect x="11.4" y="7" width="1.2" height="14" fill="#222"/><g fill="#222"><circle cx="8.3" cy="11.5" r="1.5"/><circle cx="15.7" cy="12" r="1.5"/><circle cx="9" cy="16.5" r="1.4"/><circle cx="15" cy="16.8" r="1.4"/></g></svg>',
    flag: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="2" height="19" rx="1" fill="#7a4a24"/><path d="M7 4h12l-3 4 3 4H7z" fill="#ffb020"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill="#ff4d6d"/><ellipse cx="8.5" cy="8.5" rx="2" ry="1.2" fill="#fff" opacity=".6"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffc61a" stroke="#c47a00" stroke-width="1"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 5c3-1.5 5.5-1 8 1 2.5-2 5-2.5 8-1v14c-3-1.5-5.5-1-8 1-2.5-2-5-2.5-8-1z"/><path d="M12 6v14"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
    shot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#fff" opacity=".25"/><circle cx="12" cy="12" r="6" fill="#ff3d7f"/><ellipse cx="10" cy="9.5" rx="2.4" ry="1.4" fill="#fff" opacity=".8" transform="rotate(-35 10 9.5)"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3" fill="#8b95a5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#8b95a5" stroke-width="2.6"/></svg>'
  };
  const goalIco = k => k === 'clear' ? ICO.bubble : k === 'free' ? ICO.bug : ICO.flag;

  /* ---------- mount ---------- */
  function mount(root, ctx) {
    const D = ctx.data;
    D.stars = Array.isArray(D.stars) ? D.stars : []; D.unlocked = D.unlocked || 0; D.lives = D.lives || { n: LIFE_MAX, t: Date.now() }; D.best = D.best || []; D.v = 9;
    const esc = s => UI.escapeHtml(s);
    const snd = makeSnd(ctx);
    const COMBO = STR('combo').split('|');
    let dead = false, mode = 'load', game = null, lvl = 0, lifeIv = 0;
    const timers = new Set(), live = new Set();
    const wait = ms => new Promise(res => { const id = setTimeout(() => { timers.delete(id); res(); }, ms); timers.add(id); });
    const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms); timers.add(id); };
    const TW = (t, v) => { const oc = v.onComplete; const x = gsap.to(t, Object.assign({}, v, { onComplete() { live.delete(x); oc && oc(); } })); live.add(x); return x; };
    const FROM = (t, f, v) => { const oc = v.onComplete; const x = gsap.fromTo(t, f, Object.assign({}, v, { onComplete() { live.delete(x); oc && oc(); } })); live.add(x); return x; };

    root.innerHTML = `<div class="bb-app">
      <div class="bb-bg"></div>
      <div class="bb-stage"></div>
      <div class="bb-hud" hidden></div>
      <div class="bb-fx"></div>
      <div class="bb-map" hidden></div>
      <div class="bb-sheet" hidden></div>
      <div class="bb-load"><div class="bb-load-orb"><i></i><i></i><i></i></div><p>${esc(STR2('loading'))}</p></div>
    </div>`;
    const A11Y = (ctx && ctx.a11y) || {};
    const app$ = root.querySelector('.bb-app'), stageEl = root.querySelector('.bb-stage'), hudEl = root.querySelector('.bb-hud'), fxEl = root.querySelector('.bb-fx'), mapEl = root.querySelector('.bb-map'), sheetEl = root.querySelector('.bb-sheet'), loadEl = root.querySelector('.bb-load'), bgEl = root.querySelector('.bb-bg');
    app$.classList.toggle('bb-big', !!A11Y.big); app$.classList.toggle('bb-hc', !!A11Y.hc);
    const prevMin = root.style.minHeight;
    function fitRoot() {
      // Fill the hub-given area; if the hub gives no height, fill the window below our top edge.
      root.style.minHeight = prevMin;
      const top = root.getBoundingClientRect().top;
      if (root.clientHeight < 300) root.style.minHeight = Math.max(520, Math.round((window.innerHeight || 800) - Math.max(0, top) - 8)) + 'px';
    }
    fitRoot();

    /* ---- lives / stars (unchanged rules) ---- */
    function lives() { const d = D.lives, t = Date.now(); if (d.n >= LIFE_MAX) { d.t = t; return d.n; } while (d.n < LIFE_MAX && t - d.t >= LIFE_MS) { d.n++; d.t += LIFE_MS; } if (d.n >= LIFE_MAX) d.t = t; return d.n; }
    function lifeCountdown() { if (lives() >= LIFE_MAX) return ''; const left = Math.max(0, LIFE_MS - (Date.now() - D.lives.t)); const s = Math.ceil(left / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function loseLife() { lives(); if (D.lives.n >= LIFE_MAX) D.lives.t = Date.now(); D.lives.n = Math.max(0, D.lives.n - 1); ctx.save(); }
    async function refillLives() { const ok = await ctx.ad(); if (ok && !dead) { D.lives.n = LIFE_MAX; D.lives.t = Date.now(); ctx.save(); snd('unlock'); } return ok; }
    const starsOf = (Lv, score, shotsLeft) => { const byScore = score >= Lv.stars[1] ? 3 : score >= Lv.stars[0] ? 2 : 1; const f = (shotsLeft || 0) / Lv.shots; const byShots = f >= .35 ? 3 : f >= .18 ? 2 : 1; return Math.max(byScore, byShots); };
    const goalText = g => g.kind === 'clear' ? STR('clear') : g.kind === 'free' ? STR('free', { n: g.need }) : STR('score', { n: g.need.toLocaleString(LOCALE()) });
    const totalStars = () => D.stars.reduce((a, b) => a + (b || 0), 0);

    /* ---- art ---- */
    let bgImg = null, mapImg = null;
    const artP = Promise.all([probeImg('assets/art/bubbles_bg_' + (PORTRAIT() ? 'portrait' : 'wide') + '.jpg'), probeImg('assets/art/bubbles_map_portrait.jpg'), probeImg('assets/art/bubbles_bg_wide.jpg')])
      .then(([a, m, w]) => { bgImg = a || w; mapImg = m; });

    /* ---- Pixi ---- */
    let app = null, T = null, world, bgLayer, motes, frameSpr, unit, bubbleLayer, aimLayer, fxLayer, shotLayer, launcher, uiLayer, raysSpr;
    let W = 0, H = 0, R = 30, bx = 0, by = 0, wide = false, dpr = 1;
    const UW = COLS * 2, LAUNCH_Y = MAX_ROWS * SQ3 + 1, UH = LAUNCH_Y + 3.7, FP = .62;
    const LX = COLS, LY = LAUNCH_Y;

    function showRetry() {
      loadEl.innerHTML = `<div class="bb-card"><div class="bb-card-ico">${ICO.bubble}</div><p>${esc(STR2('loadFail'))}</p><button class="bb-btn bb-btn-green">${esc(STR2('retry'))}</button></div>`;
      loadEl.querySelector('button').addEventListener('click', () => { snd('ui_tap'); loadEl.innerHTML = `<div class="bb-load-orb"><i></i><i></i><i></i></div><p>${esc(STR2('loading'))}</p>`; boot(); });
    }
    async function boot() {
      try {
        await loadPro(); if (dead) return;
        await artP; if (dead) return;
        app = new PIXI.Application();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        await app.init({ resizeTo: stageEl, backgroundAlpha: 0, antialias: true, resolution: dpr, autoDensity: true, preference: 'webgl' });
        if (dead) { app.destroy(true); return; }
        stageEl.appendChild(app.canvas); app.canvas.classList.add('bb-canvas');
        T = bakeTextures();
        buildScene();
        app.ticker.add(tick);
        loadEl.classList.add('out'); later(400, () => loadEl.remove());
        const ro = new ResizeObserver(() => { if (!dead) { app.resize(); relayout(); } }); ro.observe(app$); cleanups.push(() => ro.disconnect());
        if (D.cur && LEVELS[D.cur.i]) startLevel(D.cur.i, D.cur); else showMap();
      } catch (e) { console.error(e); if (!dead) showRetry(); }
    }
    const cleanups = [];

    function buildScene() {
      world = new PIXI.Container(); app.stage.addChild(world);
      bgLayer = new PIXI.Container(); world.addChild(bgLayer);
      motes = new PIXI.Container(); world.addChild(motes);
      for (let i = 0; i < 26; i++) { const m = new PIXI.Sprite(T.dot); m.anchor.set(.5); m.blendMode = 'add'; m.tint = i % 3 ? 0xfff6c8 : 0xffffff; m.alpha = .5; m._v = { x: Math.random(), y: Math.random(), s: .15 + Math.random() * .35, sp: .01 + Math.random() * .03, ph: Math.random() * TAU }; motes.addChild(m); }
      frameSpr = new PIXI.Sprite(); world.addChild(frameSpr);
      unit = new PIXI.Container(); world.addChild(unit);
      raysSpr = new PIXI.Sprite(T.rays); raysSpr.anchor.set(.5); raysSpr.blendMode = 'add'; raysSpr.alpha = 0; raysSpr.position.set(UW / 2, UH * .42); raysSpr.scale.set(UW * 1.4 / 512); unit.addChild(raysSpr);
      const dl = new PIXI.Graphics(); dl.label = 'deadline'; unit.addChild(dl);
      aimLayer = new PIXI.Container(); unit.addChild(aimLayer);
      bubbleLayer = new PIXI.Container(); unit.addChild(bubbleLayer);
      launcher = buildLauncher(); unit.addChild(launcher.root);
      shotLayer = new PIXI.Container(); unit.addChild(shotLayer);
      fxLayer = new PIXI.Container(); unit.addChild(fxLayer);
      uiLayer = new PIXI.Container(); app.stage.addChild(uiLayer);
      for (let i = 0; i < 70; i++) { const s = new PIXI.Sprite(T.dot); s.anchor.set(.5); s.blendMode = 'add'; s.visible = false; aimLayer.addChild(s); }
      ghost = new PIXI.Sprite(T.n0); ghost.anchor.set(.5); ghost.scale.set(1 / TEXU); ghost.alpha = 0; aimLayer.addChild(ghost);
      relayout();
    }
    let ghost = null, bgTexKey = '';
    function relayout() {
      if (!app) return;
      fitRoot();
      W = app.screen.width; H = app.screen.height; if (W < 10 || H < 10) return;
      wide = W >= 820 && W / H >= 1.05;
      app$.classList.toggle('is-wide', wide); app$.classList.toggle('is-phone', !wide);
      // background (cover)
      const key = (bgImg ? 'img' : 'proc') + (bgImg ? '' : Math.round(W / 64) + 'x' + Math.round(H / 64));
      if (key !== bgTexKey) {
        bgTexKey = key; bgLayer.removeChildren().forEach(c => c.destroy());
        const tex = bgImg ? PIXI.Texture.from(bgImg) : PIXI.Texture.from(bakeBackground(Math.min(1600, W), Math.min(1600, H)));
        const s = new PIXI.Sprite(tex); s.anchor.set(.5); bgLayer.addChild(s);
      }
      const bs = bgLayer.children[0]; if (bs) { const k = Math.max(W / bs.texture.width, H / bs.texture.height) * 1.04; bs.scale.set(k); bs.position.set(W / 2, H / 2); }
      // board
      let availW, availH, top;
      if (wide) { const side = Math.min(320, W * .23); availW = W - side * 2 - 24; top = 14; availH = H - 28; }
      else { const pl = hudEl.querySelector('.bb-pl'); top = (hudEl.hidden || !pl ? 8 : pl.offsetTop + pl.offsetHeight + 8); availW = W - 8; availH = H - top - 6; }
      R = Math.max(8, Math.min(availW / (UW + FP * 2), availH / (UH + FP * 2)));
      const bw = UW * R, bh = UH * R; bx = Math.round((W - bw) / 2); by = Math.round(top + FP * R + Math.max(0, (availH - bh - FP * 2 * R) / 2));
      unit.position.set(bx, by); unit.scale.set(R);
      const pw = bw + FP * 2 * R, ph = bh + FP * 2 * R;
      if (frameSpr.texture && frameSpr.texture !== PIXI.Texture.EMPTY) frameSpr.texture.destroy(true);
      frameSpr.texture = PIXI.Texture.from(bakeFrame(pw, ph, R, dpr)); frameSpr.scale.set(1 / dpr); frameSpr.position.set(bx - FP * R, by - FP * R);
      const dl = unit.getChildByLabel('deadline'); dl.clear();
      const dly = 1 + (MAX_ROWS - .5) * SQ3; for (let xx = .4; xx < UW - .4; xx += .7) dl.circle(xx, dly, .07).fill({ color: 0xffffff, alpha: .8 });
      document.documentElement.style.setProperty('--bb-r', R + 'px');
      positionHud();
    }

    /* ---- launcher creature ---- */
    function buildLauncher() {
      const L = { root: new PIXI.Container() };
      const C = T.creature;
      L.body = new PIXI.Container(); L.body.position.set(LX, LY + 2.1); L.root.addChild(L.body);
      const mk = (tex, sc) => { const s = new PIXI.Sprite(tex); s.anchor.set(.5); s.scale.set(sc); return s; };
      L.wingL = mk(C.wing, 1 / 120); L.wingL.anchor.set(1, .7); L.wingL.position.set(-.7, -.55); L.wingL.rotation = .35;
      L.wingR = mk(C.wing, 1 / 120); L.wingR.anchor.set(1, .7); L.wingR.scale.x = -1 / 120; L.wingR.position.set(.7, -.55); L.wingR.rotation = -.35;
      L.body.addChild(L.wingL, L.wingR);
      L.torso = mk(C.body, 1.3 / 128); L.body.addChild(L.torso);
      L.eyes = [-1, 1].map(sx => { const e = mk(C.eye, 1 / 128 * 1.15); e.position.set(sx * .36, -.34); const p = mk(C.pupil, 1 / 128 * 1.1); e.addChild(p); p.scale.set(1); e._p = p; L.body.addChild(e); return e; });
      L.cup = mk(C.cup, 1.05 / 128); L.cup.position.set(LX, LY); L.root.addChild(L.cup);
      // halo marking the loaded bubble: soft colour glow + a dashed ring that turns slowly
      L.glow = new PIXI.Sprite(T.dot); L.glow.anchor.set(.5); L.glow.position.set(LX, LY); L.glow.blendMode = 'add'; L.root.addChild(L.glow);
      L.halo = new PIXI.Graphics(); for (let k = 0; k < 12; k++) { const a0 = k * TAU / 12, a1 = a0 + TAU / 24; L.halo.moveTo(Math.cos(a0) * 1.32, Math.sin(a0) * 1.32).arc(0, 0, 1.32, a0, a1).stroke({ width: .14, color: 0xffffff, alpha: .95 }); }
      L.halo.position.set(LX, LY); L.root.addChild(L.halo);
      L.cur = new PIXI.Container(); L.cur.position.set(LX, LY); L.root.addChild(L.cur);
      // next-bubble pod (a leaf bud) to the left
      L.pod = new PIXI.Container(); L.pod.position.set(LX - 4.3, LY + 1.55); L.root.addChild(L.pod);
      const lf = mk(T.leaf, 2.6 / 96); lf.rotation = -.35; lf.position.set(.2, .35); L.pod.addChild(lf);
      const ring = new PIXI.Graphics().circle(0, 0, .9).fill({ color: 0xffffff, alpha: .35 }).stroke({ width: .08, color: 0xffffff, alpha: .8 }); L.pod.addChild(ring);
      L.next = new PIXI.Container(); L.pod.addChild(L.next);
      const sw = new PIXI.Graphics(); sw.moveTo(-.45, -1.25).lineTo(.35, -1.25).stroke({ width: .1, color: 0xffffff }).moveTo(.15, -1.42).lineTo(.38, -1.25).lineTo(.15, -1.08).stroke({ width: .1, color: 0xffffff }); L.pod.addChild(sw);
      return L;
    }
    function ammoView(a, scale) {
      // a: {kind, t} → animated container
      const c = new PIXI.Container(); c._kind = a.kind;
      const tex = a.kind === 'n' ? T['n' + a.t] : a.kind === 'rainbow' || a.kind === 'wild' ? null : T[a.kind];
      if (a.kind !== 'n') { const gl = new PIXI.Sprite(T.dot); gl.anchor.set(.5); gl.blendMode = 'add'; gl.scale.set(3.4 / 64 * 1.3); gl.tint = { bomb: 0xff8040, lightning: 0xfff060, fire: 0xff7020, rainbow: 0xffffff, wild: 0xffffff }[a.kind] || 0xffffff; gl.alpha = .8; c.addChild(gl); c._glow = gl; }
      if (tex) { const s = new PIXI.Sprite(tex); s.anchor.set(.5); s.scale.set(1 / TEXU); c.addChild(s); }
      else { const sw = new PIXI.Sprite(T.swirl); sw.anchor.set(.5); sw.scale.set(1 / TEXU); c.addChild(sw); c._swirl = sw; const gl = new PIXI.Sprite(T.gloss); gl.anchor.set(.5); gl.scale.set(1 / TEXU); c.addChild(gl); }
      if (a.kind === 'fire') { const f = new PIXI.Sprite(T.flame); f.anchor.set(.5, .7); f.scale.set(1.1 / 64); f.blendMode = 'add'; f.y = .25; c.addChild(f); c._flame = f; }
      if (a.kind === 'lightning') { const g = new PIXI.Graphics(); g.blendMode = 'add'; c.addChild(g); c._bolt = g; }
      c.scale.set(scale || 1);
      return c;
    }
    function setAmmo() {
      launcher.cur.removeChildren().forEach(c => c.destroy({ children: true }));
      launcher.next.removeChildren().forEach(c => c.destroy({ children: true }));
      if (!game) return;
      if (game.ammo[0] && !shot) launcher.cur.addChild(ammoView(game.ammo[0]));
      if (game.ammo[1]) launcher.next.addChild(ammoView(game.ammo[1], .78));
      const a0 = game.ammo[0];
      if (a0 && a0.kind !== 'n' && !shot && !announced.has(a0)) { announced.add(a0); snd('special_create'); banner(STR2('specialTip') + ' ' + STR2({ bomb: 'bomb', lightning: 'bolt', fire: 'fire', rainbow: 'rain' }[a0.kind]), 'special'); }
      ghost.texture = a0 && a0.kind === 'n' ? T['n' + a0.t] : T.shell;
      const hc = a0 ? (a0.kind === 'n' ? HEX(PAL[a0.t][1]) : 0xffffff) : 0xffffff; launcher.glow.tint = hc; launcher.halo.tint = a0 && a0.kind === 'n' ? HEX(PAL[a0.t][0]) : 0xfff2a0;
      launcher.glow.visible = launcher.halo.visible = !!(a0 && !shot);
    }

    /* ---- bubble sprites ---- */
    const announced = new WeakSet();
    const spr = new Map(); // id → {c, ox, oy, vx, vy, ph}
    function bubbleTexture(b) { if (b.kind === 'n') return T['n' + b.t]; if (b.kind === 'stone') return T['stone' + Math.max(1, b.hp)]; return T.shell; }
    function makeBubble(b) {
      const c = new PIXI.Container();
      if (b.kind === 'wild') { const sw = new PIXI.Sprite(T.swirl); sw.anchor.set(.5); sw.scale.set(1 / TEXU); c.addChild(sw); c._swirl = sw; const gl = new PIXI.Sprite(T.gloss); gl.anchor.set(.5); gl.scale.set(1 / TEXU); c.addChild(gl); }
      else {
        const s = new PIXI.Sprite(bubbleTexture(b)); s.anchor.set(.5); s.scale.set(1 / TEXU); c.addChild(s); c._body = s;
        if (b.kind === 'bug') { const bug = new PIXI.Sprite(T['bug_' + (b.sub || 'lady')]); bug.anchor.set(.5); bug.scale.set(.82 / TEXU); c.addChildAt(bug, 0); c._bug = bug; const sh = new PIXI.Sprite(T.shell); sh.anchor.set(.5); sh.scale.set(1 / TEXU); c.removeChild(s); c.addChild(sh); }
      }
      return { c, ox: 0, oy: 0, vx: 0, vy: 0, ph: Math.random() * TAU, b, hp: b.hp };
    }
    function syncBubbles(hideId) {
      const seen = new Set();
      for (const [r, c, b] of game.all()) {
        seen.add(b.id); let o = spr.get(b.id);
        if (!o) { o = makeBubble(b); spr.set(b.id, o); bubbleLayer.addChild(o.c); }
        if (b.kind === 'stone' && o.hp !== b.hp) { o.c._body.texture = bubbleTexture(b); o.hp = b.hp; }
        o.r = r; o.cc = c; const [x, y] = game.pos(r, c); o.x = x; o.y = y; o.c.visible = b.id !== hideId;
      }
      for (const [id, o] of spr) if (!seen.has(id)) { o.c.destroy({ children: true }); spr.delete(id); }
      // rows top → bottom so shadows fall correctly
      bubbleLayer.children.sort((a, b) => a.y - b.y);
    }
    function detach(id) { const o = spr.get(id); if (!o) return null; spr.delete(id); const p = o.c.getGlobalPosition(); const lp = fxLayer.toLocal(p); fxLayer.addChild(o.c); o.c.position.copyFrom(lp); return o; }

    /* ---- particles (pooled) ---- */
    const parts = [], pool = [];
    function part(tex, x, y, o) {
      if (parts.length > 420) return null;
      const s = pool.pop() || new PIXI.Sprite(); s.texture = tex; s.anchor.set(.5); s.visible = true; s.alpha = 1; s.tint = o.tint == null ? 0xffffff : o.tint; s.blendMode = o.add === false ? 'normal' : 'add'; s.rotation = o.rot || 0;
      s.position.set(x, y); (o.layer || fxLayer).addChild(s);
      const p = { s, vx: o.vx || 0, vy: o.vy || 0, g: o.g == null ? 9 : o.g, life: o.life || .6, max: o.life || .6, s0: o.s0 || .02, s1: o.s1 == null ? (o.s0 || .02) * .2 : o.s1, spin: o.spin || 0, drag: o.drag || .985, stretch: o.stretch };
      parts.push(p); return p;
    }
    function burst(x, y, tint, n, sp, opts = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (sp || 5) * (.4 + Math.random() * .8); part(opts.tex || T.drop, x, y, { tint, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: .45 + Math.random() * .35, s0: (opts.size || .012) * (.6 + Math.random() * .8), s1: .002, rot: a + Math.PI / 2, g: opts.g == null ? 14 : opts.g, add: opts.add }); } }
    function ringFx(x, y, tint, size, dur) { const p = part(T.ring, x, y, { tint, life: dur || .4, s0: .004, s1: (size || 2.5) / 60, g: 0 }); return p; }
    function stepParts(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; p.s.parent && p.s.parent.removeChild(p.s); pool.push(p.s); parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
        p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag; p.s.x += p.vx * dt; p.s.y += p.vy * dt; p.s.rotation += p.spin * dt;
        const k = p.life / p.max; p.s.alpha = Math.min(1, k * 1.6); const sc = p.s1 + (p.s0 - p.s1) * k; p.s.scale.set(sc);
      }
    }

    /* ---- HUD (DOM) ---- */
    function buildHud() {
      hudEl.hidden = false;
      hudEl.innerHTML = `
        <div class="bb-panel bb-pl">
          <div class="bb-lvl"><small>${esc(STR('level'))}</small><b>${lvl + 1}</b></div>
          <div class="bb-goal"><svg class="bb-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" class="bg"/><circle cx="22" cy="22" r="18" class="fg"/></svg><span class="bb-gi">${goalIco(game.goal().kind)}</span><div class="bb-gt"><small>${esc(STR2({ clear: 'goalClear', free: 'goalFree', score: 'goalScore' }[game.goal().kind]))}</small><b class="bb-gv">0</b></div></div>
          <div class="bb-score"><small>${esc(STR2('scoreL'))}</small><b class="bb-sv">0</b><div class="bb-sbar"><i></i><em style="left:${pctStar(0)}%">${ICO.star}</em><em style="left:${pctStar(1)}%">${ICO.star}</em><em style="left:97%">${ICO.star}</em></div></div>
        </div>
        <div class="bb-panel bb-pr">
          <div class="bb-shots"><span class="bb-shi">${ICO.shot}</span><b class="bb-shv">0</b><small>${esc(STR('shots'))}</small></div>
          <div class="bb-lives">${ICO.heart}<b>${lives()}</b></div>
          <div class="bb-tools">
            <button class="bb-ib" data-a="swap" title="${esc(STR('swap'))}">${ICO.swap}<span>${esc(STR('swap'))}</span></button>
            <button class="bb-ib" data-a="rules" title="${esc(Kit.t('rules'))}"><b class="bb-q">?</b><span>${esc(Kit.t('rules'))}</span></button>
            <button class="bb-ib" data-a="map" title="${esc(STR('map'))}">${ICO.map}<span>${esc(STR('map'))}</span></button>
          </div>
        </div>`;
      hudEl.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => {
        e.stopPropagation(); snd('ui_tap'); const a = b.dataset.a;
        if (a === 'swap') doSwap();
        else if (a === 'rules') Kit.rules(L(Games.bubbles.name), STR('rules'));
        else if (a === 'map') { if (busy) return; if (!game.shotCount) { D.cur = null; ctx.save(); showMap(lvl); return; } Kit.confirm(Kit.t('confirmNew'), () => { D.cur = null; ctx.save(); showMap(lvl); }); }
      }));
      shownScore = game.score;
      updateHud(true);
    }
    function pctStar(i) { const Lv = LEVELS[lvl]; return Math.round(Lv.stars[i] / (Lv.stars[1] * 1.12) * 100); }
    let shownScore = 0, lastShots = -1, lastGoal = -1;
    function updateHud(force) {
      if (!game || hudEl.hidden) return;
      const g = game.goal(); const $ = s => hudEl.querySelector(s);
      const gv = g.kind === 'clear' ? g.left : g.kind === 'free' ? `${g.have}/${g.need}` : `${g.have.toLocaleString(LOCALE())}`;
      const gvEl = $('.bb-gv'); if (gvEl.textContent !== String(gv)) { gvEl.textContent = gv; if (!force) Kit.bump(gvEl.closest('.bb-goal')); }
      const fg = $('.bb-ring .fg'); const C = 2 * Math.PI * 18; fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C * (1 - Math.min(1, g.have / g.need));
      $('.bb-goal').classList.toggle('done', g.have >= g.need);
      if (lowBanner && game.shots !== 5) { lowBanner.remove(); lowBanner = null; }
      const sh = $('.bb-shv'); if (game.shots !== lastShots) { sh.textContent = game.shots; if (!force) Kit.bump(sh.parentElement); lastShots = game.shots; }
      $('.bb-shots').classList.toggle('low', game.shots <= 5);
      $('.bb-lives b').textContent = lives();
    }
    function hudScoreTick(dt) {
      if (!game || hudEl.hidden) return;
      if (shownScore !== game.score) { shownScore += Math.sign(game.score - shownScore) * Math.max(1, Math.ceil(Math.abs(game.score - shownScore) * Math.min(1, dt * 6))); if (Math.abs(game.score - shownScore) < 1) shownScore = game.score; }
      const sv = hudEl.querySelector('.bb-sv'); const t = Math.round(shownScore).toLocaleString(LOCALE()); if (sv.textContent !== t) sv.textContent = t;
      const Lv = LEVELS[lvl]; const p = Math.min(100, shownScore / (Lv.stars[1] * 1.12) * 100); hudEl.querySelector('.bb-sbar i').style.width = p + '%';
      hudEl.querySelectorAll('.bb-sbar em').forEach((em, i) => em.classList.toggle('on', shownScore >= (i < 2 ? Lv.stars[i] : Lv.stars[1] * 1.08) || (i === 0 && shownScore > 0)));
    }
    function positionHud() { /* CSS handles both layouts; board R is exported as --bb-r */ }
    function hudPoint(sel) { // screen point of a HUD element in canvas coordinates
      const el = hudEl.querySelector(sel); if (!el) return { x: W / 2, y: 20 };
      const a = el.getBoundingClientRect(), b = app.canvas.getBoundingClientRect(); return { x: a.left + a.width / 2 - b.left, y: a.top + a.height / 2 - b.top };
    }
    function floatText(ux, uy, text, cls) {
      const b = app.canvas.getBoundingClientRect(), a = app$.getBoundingClientRect();
      const el = document.createElement('div'); el.className = 'bb-float ' + (cls || ''); el.textContent = text;
      el.style.left = (bx + ux * R + b.left - a.left) + 'px'; el.style.top = (by + uy * R + b.top - a.top) + 'px'; fxEl.appendChild(el);
      later(1100, () => el.remove());
    }
    function comboText(i) { const txt = COMBO[Math.min(COMBO.length - 1, i)]; const el = document.createElement('div'); el.className = 'bb-combo c' + Math.min(4, i); el.innerHTML = `<span>${esc(txt)}</span>`; fxEl.appendChild(el); later(1300, () => el.remove()); snd('combo_voice', { level: Math.min(4, i + 1) }); }
    function banner(text, cls) { const el = document.createElement('div'); el.className = 'bb-banner ' + (cls || ''); el.textContent = text; fxEl.appendChild(el); later(1700, () => el.remove()); return el; }
    let lowBanner = null;
    let shakeAmt = 0; const shake = a => { shakeAmt = Math.max(shakeAmt, a); };

    /* ---------- map ---------- */
    let walkFrom = null;
    // Centre line of the painted stair in bubbles_map_portrait.jpg (360×640 reference, bottom → top).
    const MAP_PATH = [[95, 630], [110, 590], [150, 540], [210, 488], [228, 452], [192, 405], [160, 375], [128, 335], [110, 295], [125, 262], [175, 238], [222, 216], [200, 195], [158, 180], [178, 163], [203, 148]];
    const PER_TILE = 7, MAP_Y0 = 532, MAP_Y1 = 165;
    function pathX(yy) { for (let k = 1; k < MAP_PATH.length; k++) { const [x0, y0] = MAP_PATH[k - 1], [x1, y1] = MAP_PATH[k]; if (yy <= y0 && yy >= y1) return x0 + (x1 - x0) * (y0 - yy) / (y0 - y1); } return MAP_PATH[MAP_PATH.length - 1][0]; }
    function nodePosImg(i, w, tileH) { const tile = Math.floor(i / PER_TILE), j = i % PER_TILE; const yy = MAP_Y0 - j * (MAP_Y0 - MAP_Y1) / (PER_TILE - 1); return [pathX(yy) * w / 360, tile * tileH + (640 - yy) / 640 * tileH]; }
    function nodePos(i, w) { const y = 150 + i * 118; const x = w / 2 + Math.sin(i * .95) * Math.min(w * .3, 170); return [x, y]; }
    function showMap(focus) {
      mode = 'map'; game = null; clearInterval(lifeIv); hideSheet(); hudEl.hidden = true; mapEl.hidden = false; stageEl.classList.add('dim');
      if (app) app.ticker.stop();
      const w = Math.min(app$.clientWidth, 560), N = LEVELS.length, tileH = w * 1920 / 1080, tiles = Math.ceil(N / PER_TILE);
      const Hh = mapImg ? Math.round(tiles * tileH) : 150 + N * 118 + 60;
      const pts = Array.from({ length: N }, (_, i) => mapImg ? nodePosImg(i, w, tileH) : nodePos(i, w));
      // path in "bottom up" coordinates: level 1 at the bottom
      const Y = y => Hh - y;
      let d = `M ${pts[0][0]} ${Y(pts[0][1])}`; for (let i = 1; i < N; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += ` C ${x0} ${Y(y0 + 60)}, ${x1} ${Y(y1 - 60)}, ${x1} ${Y(y1)}`; }
      const r = Kit.rng(17); let decor = '';
      for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * Hh, s = 6 + r() * 10, col = ['#ff8fb1', '#fff', '#ffd54f', '#c49bff', '#ff9a62'][i % 5]; if (pts.some(([px, py]) => Math.hypot(px - x, Y(py) - y) < 60)) continue; decor += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})" opacity=".9">${[0, 1, 2, 3, 4].map(k => `<circle cx="${(Math.cos(k * 1.257) * s * .6).toFixed(1)}" cy="${(Math.sin(k * 1.257) * s * .6).toFixed(1)}" r="${(s * .5).toFixed(1)}" fill="${col}"/>`).join('')}<circle r="${(s * .35).toFixed(1)}" fill="#f5b400"/></g>`; }
      for (let i = 0; i < 16; i++) { const x = (i % 2 ? w - 30 - r() * 40 : 30 + r() * 40), y = 80 + i * (Hh / 16); decor += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><ellipse cx="0" cy="20" rx="36" ry="9" fill="#1f5a2a" opacity=".25"/><circle cx="-14" cy="0" r="20" fill="#3f9a48"/><circle cx="12" cy="-6" r="24" fill="#4caf50"/><circle cx="2" cy="10" r="18" fill="#2f8a3a"/><circle cx="8" cy="-14" r="6" fill="#fff" opacity=".25"/><circle cx="-6" cy="-4" r="3" fill="#ff5d7a"/><circle cx="16" cy="4" r="3" fill="#fff"/></g>`; }
      const cur = Math.min(N - 1, D.unlocked);
      mapEl.innerHTML = `
        <div class="bb-maptop"><div class="bb-pill">${ICO.heart}<b class="bb-ml">${lives()}</b><small class="bb-mlt"></small></div><div class="bb-pill bb-maptitle"><b>${esc(L(Games.bubbles.name))}</b></div><div class="bb-pill bb-mstars">${ICO.star}<b>${totalStars()}/${N * 3}</b></div><button class="bb-ib small bb-help" data-a="rules" aria-label="${esc(Kit.t('rules'))}">?</button></div>
        <div class="bb-mapscroll"><div class="bb-mapcol ${mapImg ? 'img' : ''}" style="width:${w}px;height:${Hh}px">
          <svg class="bb-mapsvg" width="${w}" height="${Hh}" viewBox="0 0 ${w} ${Hh}">${mapImg ? '' : decor}
            ${mapImg ? '' : `<path d="${d}" fill="none" stroke="rgba(90,60,30,.35)" stroke-width="30" stroke-linecap="round" transform="translate(0 5)"/>
            <path d="${d}" fill="none" stroke="#f3dfb2" stroke-width="26" stroke-linecap="round"/>
            <path d="${d}" fill="none" stroke="#fff6dc" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round"/>`}</svg>
          ${mapImg ? Array.from({ length: tiles - 1 }, (_, k) => `<div class="bb-mapseam" style="top:${(Hh - (k + 1) * tileH).toFixed(0)}px"></div>`).join('') : ''}
          ${pts.map(([x, y], i) => { const st = D.stars[i] || 0, lock = i > D.unlocked, isCur = i === cur; return `<button class="bb-node ${isCur ? 'cur' : lock ? 'lock' : 'done'}" data-i="${i}" style="left:${x}px;top:${Y(y)}px;--c:${['#ff6f9f', '#4aa8ff', '#5fd16a', '#ffc21a', '#a35bff', '#ff8a3a'][i % 6]}" ${lock ? 'disabled' : ''}><span class="bb-ns">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">${ICO.star}</i>`).join('')}</span><b>${lock ? ICO.lock : i + 1}</b>${LEVELS[i].goals.free ? `<em class="bb-nb">${ICO.bug}</em>` : ''}</button>`; }).join('')}
          <div class="bb-marker"><div class="bb-mk"><i class="w1"></i><i class="w2"></i><span></span></div></div>
        </div></div>
        <div class="bb-mapbottom"><button class="bb-btn bb-btn-green bb-play">▶ ${esc(STR('play'))} · ${esc(STR('level'))} ${cur + 1}</button></div>`;
      if (mapImg) { const col = mapEl.querySelector('.bb-mapcol'); col.style.backgroundImage = `url(${mapImg.src})`; col.style.backgroundSize = `${w}px ${tileH}px`; mapEl.querySelector('.bb-mapscroll').style.backgroundImage = `linear-gradient(rgba(16,48,30,.55),rgba(16,48,30,.55)), url(${mapImg.src})`; }
      mapEl.querySelectorAll('.bb-node:not(.lock)').forEach(b => b.addEventListener('click', () => { snd('ui_tap'); openSheet(+b.dataset.i); }));
      mapEl.querySelector('.bb-play').addEventListener('click', () => { snd('ui_tap'); openSheet(cur); });
      mapEl.querySelector('[data-a="rules"]').addEventListener('click', () => { snd('ui_tap'); Kit.rules(L(Games.bubbles.name), STR('rules')); });
      const mk = mapEl.querySelector('.bb-marker'), sc = mapEl.querySelector('.bb-mapscroll');
      const place = i => { const [x, y] = pts[i]; mk.style.left = x + 'px'; mk.style.top = Y(y) + 'px'; };
      const target = focus != null && focus <= D.unlocked ? Math.min(cur, Math.max(focus, cur)) : cur;
      if (walkFrom != null && walkFrom < cur) { place(walkFrom); requestAnimationFrame(() => requestAnimationFrame(() => { mk.classList.add('walk'); place(cur); snd('step'); later(350, () => snd('step')); later(700, () => { mk.classList.remove('walk'); snd('unlock'); const n = mapEl.querySelector(`.bb-node[data-i="${cur}"]`); if (n) n.classList.add('pop'); }); })); }
      else place(target);
      walkFrom = null;
      requestAnimationFrame(() => { const [, y] = pts[target]; sc.scrollTop = Y(y) - sc.clientHeight * .6; });
      const tickL = () => { if (dead || mode !== 'map') return; const ml = mapEl.querySelector('.bb-ml'); if (ml) ml.textContent = lives(); const t = mapEl.querySelector('.bb-mlt'); if (t) t.textContent = lifeCountdown(); };
      tickL(); lifeIv = setInterval(tickL, 1000);
    }
    function hideSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; }
    function sheet(html, onBind, cls) {
      sheetEl.hidden = false; sheetEl.className = 'bb-sheet ' + (cls || '');
      sheetEl.innerHTML = `<div class="bb-sheet-bd"></div><div class="bb-sheet-card">${html}</div>`;
      onBind && onBind(sheetEl.querySelector('.bb-sheet-card'));
      snd('ui_open');
    }
    function openSheet(i) {
      const Lv = LEVELS[i], g = new Game(Lv, () => .5).goal(), n = lives(), st = D.stars[i] || 0;
      sheet(`<div class="bb-sh-top"><span class="bb-sh-lv">${esc(STR('level'))} ${i + 1}</span><div class="bb-sh-stars">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">${ICO.star}</i>`).join('')}</div></div>
        <div class="bb-sh-goal"><span class="bb-sh-gi">${goalIco(g.kind)}</span><div><small>${esc(STR2('goal'))}</small><b>${esc(goalText(g))}</b></div></div>
        <div class="bb-sh-row"><span>${ICO.shot}<b>${Lv.shots}</b><small>${esc(STR('shots'))}</small></span><span>${ICO.heart}<b>${n}</b><small>${esc(STR('lives'))}</small></span>${D.best[i] ? `<span>${ICO.flag}<b>${D.best[i].toLocaleString(LOCALE())}</b><small>${esc(STR2('bestL'))}</small></span>` : ''}</div>
        ${Lv.dropEvery ? `<p class="bb-sh-warn">⬇ ${esc(STR('danger'))}</p>` : ''}
        ${n <= 0 ? `<p class="bb-sh-note">${esc(STR('noLivesSub'))}</p><button class="bb-btn bb-btn-ad" data-a="refill">▶ ${esc(STR('refill'))}</button>` : `<button class="bb-btn bb-btn-green bb-big" data-a="go">${esc(STR2('start'))}</button>`}
        <button class="bb-btn bb-btn-ghost" data-a="close">${esc(Kit.t('close'))}</button>`, card => {
        card.querySelector('[data-a="close"]').addEventListener('click', () => { snd('ui_close'); hideSheet(); });
        const go = card.querySelector('[data-a="go"]'); if (go) go.addEventListener('click', () => { snd('ui_tap'); hideSheet(); startLevel(i); });
        const rf = card.querySelector('[data-a="refill"]'); if (rf) rf.addEventListener('click', async () => { if (await refillLives()) openSheet(i); });
        sheetEl.querySelector('.bb-sheet-bd').addEventListener('click', () => hideSheet());
      });
    }

    /* ---------- level ---------- */
    let busy = false, aiming = false, ang = 0, adUsed = false, shot = null, hoverAim = false, keyAim = false, aimCache = null, celebrating = null;
    function clearBoard() {
      for (const o of spr.values()) o.c.destroy({ children: true }); spr.clear();
      fxLayer.removeChildren(); parts.forEach(p => pool.push(p.s)); parts.length = 0; fallers.length = 0;
      shotLayer.removeChildren().forEach(c => c.destroy({ children: true })); shot = null;
      bubbleLayer.y = 0; raysSpr.alpha = 0; celebrating = null; fxEl.innerHTML = '';
      uiLayer.removeChildren().forEach(c => c.destroy());
    }
    function startLevel(i, saved) {
      lvl = i; mode = 'level'; game = new Game(LEVELS[i], Math.random, saved && saved.s); adUsed = !!(saved && saved.adUsed);
      busy = false; aiming = false; ang = 0; aimCache = null; lastShots = -1;
      clearInterval(lifeIv); hideSheet(); mapEl.hidden = true; stageEl.classList.remove('dim');
      clearBoard(); buildHud(); relayout(); syncBubbles(); setAmmo();
      app.ticker.start();
      // entrance: bubbles drop in row by row, creature hops
      for (const o of spr.values()) { o.c.alpha = 0; o.oy = -3 - o.r * .4; later(o.r * 55 + o.cc * 12, () => { o.c.alpha = 1; o.vy = 6; }); }
      FROM(launcher.body.scale, { x: .6, y: 1.4 }, { x: 1, y: 1, duration: .7, ease: 'elastic.out(1,0.45)', delay: .3 });
      snd('whoosh');
      if (saved) ctx.toast(STR('resume')); else banner(goalText(game.goal()), 'goal');
      saveCur();
    }
    function saveCur() { if (mode !== 'level' || !game) return; D.cur = { i: lvl, adUsed, s: game.serialize() }; ctx.save(); }

    /* ---- per-frame ---- */
    let tAcc = 0;
    const fallers = [];
    function tick(tk) {
      if (dead) return;
      const dt = Math.min(.05, tk.deltaMS / 1000); tAcc += dt; const t = tAcc;
      // ambient motes
      for (const m of motes.children) { const v = m._v; v.y -= v.sp * dt; v.x += Math.sin(t * .5 + v.ph) * .004 * dt * 10; if (v.y < -.05) { v.y = 1.05; v.x = Math.random(); } m.position.set(v.x * W, v.y * H); m.scale.set(v.s * (.8 + .2 * Math.sin(t * 2 + v.ph))); m.alpha = .35 + .25 * Math.sin(t * 1.3 + v.ph); }
      if (bgLayer.children[0]) { const bs = bgLayer.children[0]; bs.x = W / 2 + Math.sin(t * .07) * 8 + (ang || 0) * -6; }
      if (mode === 'level' || mode === 'done') {
        // bubbles: springs + idle breathing
        for (const o of spr.values()) {
          o.vx += (-o.ox * 170 - o.vx * 11) * dt; o.vy += (-o.oy * 170 - o.vy * 11) * dt; o.ox += o.vx * dt; o.oy += o.vy * dt;
          o.c.position.set(o.x + o.ox, o.y + o.oy);
          const br = 1 + .018 * Math.sin(t * 2.2 + o.ph); if (!o.sq) o.c.scale.set(br, 2 - br);
          if (o.c._swirl) o.c._swirl.rotation = t * 1.6;
          if (o.c._bug) o.c._bug.rotation = Math.sin(t * 3 + o.ph) * .18;
        }
        if (launcher.halo.visible) { launcher.halo.rotation = t * .9; const pz = 1 + .06 * Math.sin(t * 5); launcher.halo.scale.set(pz); launcher.glow.scale.set(3.8 / T.dot.width * pz); launcher.glow.alpha = .55 + .25 * Math.sin(t * 5); }
        animAmmo(launcher.cur, t, dt); animAmmo(launcher.next, t, dt);
        // creature: wings, eyes follow the aim, idle bob
        const L = launcher; L.wingL.scale.y = (1 / 120) * (.75 + .25 * Math.sin(t * 28)); L.wingR.scale.y = L.wingL.scale.y;
        L.torso.y = Math.sin(t * 2.4) * .05;
        const la = (aiming || hoverAim || keyAim) ? ang : Math.sin(t * .7) * .3;
        L.eyes.forEach(e => { e._p.position.set(Math.sin(la) * 14, -Math.cos(la) * 10 + 4); });
        const blink = (t % 3.7) < .12; L.eyes.forEach(e => { e.scale.y = (1.15 / 128) * (blink ? .15 : 1); });
        L.cup.rotation += (ang - L.cup.rotation) * Math.min(1, dt * 18); L.cur.rotation = 0;
        L.body.rotation += (ang * .25 - L.body.rotation) * Math.min(1, dt * 8);
        drawAim(t);
        if (shot) stepShot(dt);
        stepFallers(dt);
        hudScoreTick(dt);
        if (celebrating) raysSpr.rotation += dt * .25;
      }
      stepParts(dt);
      // screen shake
      if (shakeAmt > 0) { world.position.set((Math.random() - .5) * shakeAmt, (Math.random() - .5) * shakeAmt); shakeAmt = Math.max(0, shakeAmt - dt * 40); if (shakeAmt <= 0) world.position.set(0, 0); }
    }
    function animAmmo(cont, t, dt) {
      const c = cont.children[0]; if (!c) return;
      if (c._glow) { c._glow.alpha = .55 + .35 * Math.sin(t * 6); c._glow.scale.set((3.4 / 64 * 1.3) * (1 + .08 * Math.sin(t * 6))); }
      if (c._swirl) c._swirl.rotation = t * 2.4;
      if (c._flame) { c._flame.scale.set(1.1 / 64 * (1 + .12 * Math.sin(t * 19)), 1.1 / 64 * (1 + .2 * Math.sin(t * 13 + 1))); c._flame.alpha = .75 + .25 * Math.sin(t * 23); if (Math.random() < .35) { const gp = c.getGlobalPosition(), lp = fxLayer.toLocal(gp); part(T.dot, lp.x + (Math.random() - .5) * .5, lp.y - .4, { tint: 0xff8a20, vy: -2.5, vx: (Math.random() - .5), g: -2, life: .5, s0: .012, s1: .002 }); } }
      if (c._kind === 'bomb' && Math.random() < .5) { const gp = c.toGlobal({ x: .78 * c.scale.x, y: -.9 * c.scale.y }), lp = fxLayer.toLocal(gp); part(T.spark, lp.x, lp.y, { tint: Math.random() < .5 ? 0xffd040 : 0xff7020, vx: (Math.random() - .5) * 3, vy: -1 - Math.random() * 2, g: 6, life: .35, s0: .008, s1: .001, spin: 8 }); }
      if (c._bolt && Math.random() < .3) { const g = c._bolt; g.clear(); for (let k = 0; k < 2; k++) { let a = Math.random() * TAU, rr = 1.05; g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); for (let s = 0; s < 4; s++) { a += (Math.random() - .5) * .5; rr += .12 + Math.random() * .1; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } } g.stroke({ width: .06, color: 0xfff5a0, alpha: .9 }); }
    }

    /* ---- aiming ---- */
    function drawAim(t) {
      const dots = aimLayer.children; const show = !busy && !shot && (aiming || hoverAim || keyAim) && mode === 'level';
      if (!show) { for (let i = 0; i < 70; i++) dots[i].visible = false; ghost.alpha = 0; return; }
      const cut = LEVELS[lvl].aimCut;
      if (!aimCache || aimCache.ang !== ang || aimCache.n !== game.shotCount) aimCache = { ang, n: game.shotCount, tr: game.trace(COLS, LAUNCH_Y, ang, cut ? 0 : 2) };
      const tr = aimCache.tr, pts = tr.pts;
      const a0 = game.ammo[0]; const tint = a0 && a0.kind === 'n' ? HEX(PAL[a0.t][0]) : 0xfff6c0;
      // walk the polyline
      const gap = .95, off = (t * 2.2) % gap; let di = 0, carry = gap - off, total = 0;
      for (let k = 0; k < pts.length - 1 && di < 70; k++) {
        const [x0, y0] = pts[k], [x1, y1] = pts[k + 1]; const L2 = Math.hypot(x1 - x0, y1 - y0); let s = carry;
        while (s <= L2 && di < 70) { const f = s / L2; const d = dots[di++]; d.visible = true; d.position.set(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); const fade = Math.max(.25, 1 - (total + s) / 34); d.scale.set((.42 / 64 * 2) * (.55 + .45 * fade)); d.alpha = .95 * fade; d.tint = tint; s += gap; }
        total += L2; carry = s - L2;
      }
      for (; di < 70; di++) dots[di].visible = false;
      if (tr.land && !cut) { const [x, y] = game.pos(tr.land[0], tr.land[1]); ghost.position.set(x, y); ghost.alpha = .3 + .15 * Math.sin(t * 8); ghost.scale.set(1 / TEXU * (1 + .04 * Math.sin(t * 8))); } else ghost.alpha = 0;
    }
    function toUnit(e) { const b = app.canvas.getBoundingClientRect(); return [(e.clientX - b.left - bx) / R, (e.clientY - b.top - by) / R]; }
    function angleTo(e) { const [x, y] = toUnit(e); return Math.max(-1.4, Math.min(1.4, Math.atan2(x - LX, LY - y))); }
    function inPod(e) { const [x, y] = toUnit(e); return Math.hypot(x - launcher.pod.x, y - launcher.pod.y) < 1.5; }
    function onDown(e) {
      if (mode !== 'level') return;
      if (inPod(e)) { doSwap(); return; }
      if (busy || shot) return;
      const [, y] = toUnit(e); if (y > LY - .2 && e.pointerType === 'mouse') return;
      aiming = true; keyAim = false; ang = angleTo(e); try { app.canvas.setPointerCapture(e.pointerId); } catch (er) { }
    }
    function onMove(e) {
      if (mode !== 'level') return;
      if (aiming) { ang = angleTo(e); return; }
      if (e.pointerType === 'mouse' && !busy && !shot) { const [, y] = toUnit(e); if (y < LY - .2) { hoverAim = true; keyAim = false; ang = angleTo(e); } else hoverAim = false; app.canvas.style.cursor = inPod(e) ? 'pointer' : 'crosshair'; }
    }
    function onUp(e) { if (!aiming) return; aiming = false; ang = angleTo(e); const [, y] = toUnit(e); if (y > LY + .3) return; fire(); }
    function onKey(e) {
      if (mode !== 'level' || !game || dead) return;
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); keyAim = true; ang = Math.max(-1.4, Math.min(1.4, ang + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .008 : .035))); }
      else if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { e.preventDefault(); keyAim = true; fire(); }
      else if (k.toLowerCase() === 's' || k === 'Tab') { e.preventDefault(); doSwap(); }
    }
    function doSwap() {
      if (busy || shot || mode !== 'level') return;
      game.swapAmmo(); snd('swap'); saveCur();
      const a = launcher.cur.children[0], b = launcher.next.children[0];
      setAmmo();
      const na = launcher.cur.children[0], nb = launcher.next.children[0];
      if (na) FROM(na, { x: launcher.pod.x - LX, y: launcher.pod.y - LY }, { x: 0, y: 0, duration: .28, ease: 'back.out(2)' });
      if (nb) FROM(nb.scale, { x: .3, y: .3 }, { x: .78, y: .78, duration: .3, ease: 'back.out(2.5)' });
      FROM(launcher.pod.scale, { x: 1.2, y: .8 }, { x: 1, y: 1, duration: .5, ease: 'elastic.out(1,0.4)' });
      void a; void b;
    }

    /* ---- shooting ---- */
    function fire() {
      if (busy || shot || mode !== 'level' || dead) return;
      const res = game.shoot(ang); if (!res) { snd('ui_error'); return; }
      busy = true; snd('whoosh', { pan: Math.sin(ang) }); launcher.halo.visible = launcher.glow.visible = false;
      const pts = res.trace.pts.map(p => p.slice()); const [lx, ly] = game.pos(res.trace.land[0], res.trace.land[1]); pts.push([lx, ly]);
      const v = ammoView(res.shot.kind === 'n' ? { kind: 'n', t: res.shot.t } : { kind: res.shot.kind }); shotLayer.addChild(v); v.position.set(pts[0][0], pts[0][1]);
      shot = { v, pts, i: 0, x: pts[0][0], y: pts[0][1], speed: 58, res, tint: res.shot.kind === 'n' ? HEX(PAL[res.shot.t][1]) : 0xffe070 };
      const lb = game.at(res.trace.land[0], res.trace.land[1]); syncBubbles(lb ? lb.id : null); shot.hideId = lb && lb.id;
      // recoil
      const L = launcher; FROM(L.body.scale, { x: 1.25, y: .75 }, { x: 1, y: 1, duration: .55, ease: 'elastic.out(1,0.35)' });
      FROM(L.cup, { x: LX - Math.sin(ang) * .4, y: LY + Math.cos(ang) * .4 }, { x: LX, y: LY, duration: .35, ease: 'back.out(3)' });
      setAmmo(); if (launcher.cur.children[0]) FROM(launcher.cur.children[0].scale, { x: 0, y: 0 }, { x: 1, y: 1, duration: .35, ease: 'back.out(2)', delay: .1 });
      updateHud();
    }
    function stepShot(dt) {
      let left = shot.speed * dt;
      while (left > 0 && shot.i < shot.pts.length - 1) {
        const [tx, ty] = shot.pts[shot.i + 1]; const d = Math.hypot(tx - shot.x, ty - shot.y);
        if (d <= left) { shot.x = tx; shot.y = ty; shot.i++; left -= d; if (shot.i > 0 && shot.i < shot.pts.length - 2) { snd('tile_click', { pan: tx < COLS ? -1 : 1 }); burst(tx, ty, 0xffffff, 6, 5, { tex: T.spark, size: .008 }); } }
        else { shot.x += (tx - shot.x) / d * left; shot.y += (ty - shot.y) / d * left; left = 0; }
      }
      shot.v.position.set(shot.x, shot.y);
      for (let k = 0; k < 2; k++) part(T.dot, shot.x + (Math.random() - .5) * .3, shot.y + (Math.random() - .5) * .3, { tint: shot.tint, life: .3, s0: .02, s1: .003, g: 0 });
      if (shot.i >= shot.pts.length - 1) { const r = shot.res; shot.v.destroy({ children: true }); const hid = shot.hideId; shot = null; syncBubbles(); if (hid && spr.get(hid)) spr.get(hid).c.visible = true; afterShot(r); }
    }
    function ripple(lx, ly, power) {
      for (const o of spr.values()) { const dx = o.x - lx, dy = o.y - ly, d = Math.hypot(dx, dy); if (d < .1 || d > 7) continue; const k = power * (1 - d / 7); later(d * 22, () => { o.vx += dx / d * k * 9; o.vy += dy / d * k * 9; }); }
    }
    function squash(o, amt) { if (!o) return; o.sq = true; FROM(o.c.scale, { x: 1 + amt, y: 1 - amt }, { x: 1, y: 1, duration: .5, ease: 'elastic.out(1,0.35)', onComplete() { o.sq = false; } }); }
    async function afterShot(res) {
      const ev = res.ev; const [lr, lc] = ev.landed; const [lx, ly] = game.pos(lr, lc);
      const lb = game.at(lr, lc); if (lb) squash(spr.get(lb.id), .28);
      snd('land', { pan: (lx - COLS) / COLS }); ripple(lx, ly, .5); burst(lx, ly, 0xffffff, 5, 3, { tex: T.spark, size: .008, g: 0 });
      const pan = x => (x - COLS) / COLS;
      if (ev.row != null) { const [, y] = game.pos(ev.row, 0); for (let xx = 1; xx < UW; xx += .5) part(T.dot, xx, y + (Math.random() - .5) * .4, { tint: 0xfff3a0, vy: (Math.random() - .5) * 3, life: .5, s0: .06, s1: .01, g: 0 }); boltFx(y); snd('lightning'); shake(10); }
      if (ev.blast) { const [x, y] = game.pos(ev.blast[0], ev.blast[1]); ringFx(x, y, 0xffb040, 7, .5); ringFx(x, y, 0xffffff, 4.5, .35); burst(x, y, 0xffa030, 26, 12, { tex: T.dot, size: .03 }); snd('bomb'); shake(18); shockwave(x, y); }
      if (ev.fire) { ev.popped.forEach(p => { const [x, y] = game.pos(p.r, p.c); for (let k = 0; k < 3; k++) part(T.flame, x + (Math.random() - .5) * .6, y, { tint: 0xffffff, vy: -3 - Math.random() * 2, g: -3, life: .6, s0: .012, s1: .003 }); }); snd('special_blast'); shake(8); }
      if (ev.kind === 'rainbow') { snd('rainbow'); ringFx(lx, ly, 0xffffff, 5, .5); }
      // pops: chained droplets with rising pitch, ordered outward from the landing point
      const ordered = ev.popped.slice().sort((a, b) => Math.hypot(a.c - lc, a.r - lr) - Math.hypot(b.c - lc, b.r - lr));
      const stepMs = ordered.length > 12 ? 32 : 48;
      ordered.forEach((p, i) => later(i * stepMs, () => {
        const o = detach(p.id); const [x, y] = game.pos(p.r, p.c); const col = p.t >= 0 ? PAL[p.t] : PAL[(i % 6)];
        if (o) TW(o.c.scale, { x: 1.45, y: 1.45, duration: .14, ease: 'power2.out' }), TW(o.c, { alpha: 0, duration: .15, onComplete: () => o.c.destroy({ children: true }) });
        burst(x, y, HEX(col[1]), 8, 7, { size: .009 }); burst(x, y, HEX(col[0]), 3, 3, { tex: T.dot, size: .012, g: 0 }); ringFx(x, y, HEX(col[1]), 1.9, .28);
        snd('bubble_pop', { combo: Math.min(10, i + 1), pan: pan(x) }); ripple(x, y, .18);
      }));
      for (const s of ev.stones) { const [x, y] = game.pos(s.r, s.c); burst(x, y, 0xa7b0bf, s.left ? 6 : 14, s.left ? 4 : 8, { tex: T.spark, size: .012, add: false }); snd(s.left ? 'crack' : 'brick'); if (!s.left) { const o = detach(s.id); if (o) TW(o.c, { alpha: 0, duration: .2, onComplete: () => o.c.destroy({ children: true }) }); } else { const o = spr.get(s.id); squash(o, .2); } }
      for (const f of ev.freed) later(120, () => freeBug(f));
      const popT = ordered.length * stepMs;
      // falling clusters
      ev.fell.forEach((f, i) => { const o = detach(f.id); if (!o) return; fallers.push({ o, vx: (Math.random() - .5) * 4, vy: -2 - Math.random() * 3, vr: (Math.random() - .5) * 6, delay: popT / 1000 + .05 + i * .015, t: f.t }); });
      if (ev.fell.length) later(popT + 150, () => snd('cascade', { step: Math.min(10, ev.fell.length) }));
      if (ev.pts) later(Math.min(popT, 400), () => floatText(lx, ly - 1, '+' + ev.pts, ev.pts >= 150 ? 'big' : ''));
      const lvlC = ev.fell.length >= 8 || ev.popped.length >= 9 ? 3 : ev.fell.length >= 5 || ev.popped.length >= 7 ? 2 : ev.fell.length >= 4 || ev.popped.length >= 5 ? 1 : ev.freed.length >= 2 ? 0 : -1;
      if (lvlC >= 0) later(popT * .6, () => { comboText(lvlC); shake(4 + lvlC * 3); });
      if (ev.small && !ev.wild && ev.kind === 'n') { /* parked bubble: the landing jiggle is the feedback */ }
      updateHud();
      await wait(popT + 200 + (ev.fell.length ? 350 : 0)); if (dead) return;
      if (res.drop) await ceilingDrop();
      if (dead) return;
      saveCur();
      if (game.shots === 5 && !res.win && !res.lose) { lowBanner = banner(STR2('lastShots', { n: 5 }), 'warn'); snd('warning'); }
      if (res.win) { await winFlow(); return; }
      if (res.lose) { await loseFlow(res.dead); return; }
      busy = false;
    }
    function boltFx(y) {
      const g = new PIXI.Graphics(); g.blendMode = 'add'; fxLayer.addChild(g);
      let n = 0; const draw = () => { g.clear(); for (let k = 0; k < 2; k++) { let yy = y; g.moveTo(.5, yy); for (let xx = .5; xx <= UW - .5; xx += .7) { yy = y + (Math.random() - .5) * .9; g.lineTo(xx, yy); } } g.stroke({ width: .14, color: 0xfffbd0 }); g.stroke({ width: .4, color: 0xffe060, alpha: .35 }); };
      draw(); const iv = setInterval(() => { if (dead || ++n > 6) { clearInterval(iv); g.destroy(); return; } draw(); g.alpha = 1 - n / 7; }, 50);
    }
    function shockwave(x, y) {
      const F = PIXI.filters && PIXI.filters.ShockwaveFilter; if (!F) return;
      try {
        const f = new F({ center: { x: bx + x * R, y: by + y * R }, amplitude: 22, wavelength: 140, brightness: 1.15, radius: -1, speed: 900 }); f.time = 0;
        world.filters = [f]; TW(f, { time: .7, duration: .7, ease: 'none', onComplete() { if (world.filters && world.filters[0] === f) world.filters = null; } });
      } catch (e) { }
    }
    function freeBug(f) {
      const [x, y] = game.pos(f.r, f.c); const o = detach(f.id);
      if (o) { if (o.c._bug) { const bug = o.c._bug; const gp = bug.getGlobalPosition(); const fly = new PIXI.Sprite(bug.texture); fly.anchor.set(.5); fly.scale.set(.82 / TEXU); fly.position.copyFrom(fxLayer.toLocal(gp)); fxLayer.addChild(fly); flyBug(fly); } o.c.destroy({ children: true }); }
      burst(x, y, 0xcfeaff, 10, 6, { tex: T.spark, size: .01 }); ringFx(x, y, 0xffffff, 2.6, .35); snd('unlock'); floatText(x, y - .8, '+200', 'gold');
    }
    function flyBug(s) {
      const dir = s.x < COLS ? -1 : 1; const st = { t: 0 }; const x0 = s.x, y0 = s.y;
      TW(st, { t: 1, duration: 1.6, ease: 'power1.in', onUpdate() { const t = st.t; s.x = x0 + dir * t * 8 + Math.sin(t * 18) * .5; s.y = y0 - t * 16 - Math.sin(t * 9) * .4; s.rotation = Math.sin(t * 22) * .35 + dir * .4; s.scale.x = (.82 / TEXU) * (.6 + .4 * Math.abs(Math.sin(t * 40))); if (Math.random() < .5) part(T.spark, s.x, s.y + .3, { tint: 0xfff3a0, life: .4, s0: .006, s1: .001, g: 2 }); }, onComplete() { s.destroy(); } });
      later(200, () => banner(STR2('freed'), 'small'));
    }
    let coinT = 0;
    function stepFallers(dt) {
      for (let i = fallers.length - 1; i >= 0; i--) {
        const f = fallers[i]; if (f.delay > 0) { f.delay -= dt; continue; }
        f.vy += 40 * dt; f.o.c.x += f.vx * dt; f.o.c.y += f.vy * dt; f.o.c.rotation += f.vr * dt;
        if (f.o.c.y > UH - .6) {
          const x = f.o.c.x, y = UH - .6; const col = f.t >= 0 ? PAL[f.t] : PAL[0];
          burst(x, y, HEX(col[1]), 7, 6, { size: .009 }); burst(x, y, HEX(col[0]), 3, 3, { tex: T.dot, size: .012 });
          f.o.c.destroy({ children: true }); fallers[i] = fallers[fallers.length - 1]; fallers.pop();
          coinFly(x, y);
          if (tAcc - coinT > .06) { snd('splash', { pan: (x - COLS) / COLS }); coinT = tAcc; }
        }
      }
    }
    let coinsLive = 0, coinSndT = 0;
    function coinFly(ux, uy) {
      if (coinsLive > 14) return; coinsLive++;
      const s = new PIXI.Sprite(T.coin); s.anchor.set(.5); const sz = Math.max(16, R * .7) / 64; s.scale.set(sz); s.position.set(bx + ux * R, by + uy * R); uiLayer.addChild(s);
      const tg = hudPoint('.bb-sv');
      const a = -Math.PI / 2 + (Math.random() - .5) * 1.6, d = R * (1.5 + Math.random() * 1.5);
      const tl = gsap.timeline({ onComplete() { live.delete(tl); coinsLive--; s.destroy(); if (dead) return; if (tAcc - coinSndT > .05) { snd('coin'); coinSndT = tAcc; } const el = hudEl.querySelector('.bb-score'); if (el) Kit.bump(el); } }); live.add(tl);
      tl.to(s, { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, duration: .3, ease: 'power2.out' })
        .to(s, { x: tg.x, y: tg.y, duration: .55, ease: 'power2.in' })
        .to(s.scale, { x: sz * .5, y: sz * .5, duration: .55, ease: 'power2.in' }, '<')
        .to(s, { rotation: 6, duration: .85, ease: 'none' }, 0);
    }
    async function ceilingDrop() {
      bubbleLayer.y = -SQ3; snd('rumble'); shake(12); banner(STR2('ceiling'), 'warn');
      for (let xx = 1; xx < UW; xx += .8) part(T.dot, xx, .3, { tint: 0xffffff, vy: 1 + Math.random() * 2, vx: (Math.random() - .5) * 2, life: .6, s0: .03, s1: .005, g: 2, add: false });
      syncBubbles();
      TW(bubbleLayer, { y: 0, duration: .6, ease: 'bounce.out' });
      await wait(650);
      if (game && game.grid.length >= MAX_ROWS - 2) { banner(STR('danger'), 'warn'); snd('warning'); }
    }

    /* ---- win / lose ---- */
    async function winFlow() {
      busy = true; mode = 'done'; celebrating = { t0: tAcc };
      const preBonus = game.score, bonus = game.shots * 50;
      const Lv = LEVELS[lvl], st = starsOf(Lv, preBonus + bonus, game.shots), first = !D.stars[lvl]; const reward = first ? [0, 5, 8, 12][st] : 2;
      D.stars[lvl] = Math.max(D.stars[lvl] || 0, st); D.unlocked = Math.max(D.unlocked, lvl + 1); D.cur = null;
      game.score += bonus; D.best[lvl] = Math.max(D.best[lvl] || 0, game.score); ctx.save();
      if (D.unlocked >= 10) ctx.badge('bubbles_10'); if (D.unlocked >= 30) ctx.badge('bubbles_30');
      walkFrom = lvl;
      snd('win_big'); banner(game.coloured().length ? STR('bloom') : STR2('allClear'), 'win');
      // remaining coloured bubbles pop in a happy wave
      const rest = game.all().filter(([, , b]) => b.kind === 'n' || b.kind === 'wild').sort((a, b) => b[0] - a[0]);
      rest.forEach(([r, c, b], i) => later(i * 30, () => { const o = detach(b.id); const [x, y] = game.pos(r, c); if (o) TW(o.c, { alpha: 0, duration: .15, onComplete: () => o.c.destroy({ children: true }) }); burst(x, y, HEX(PAL[Math.max(0, b.t)][1]), 6, 6); }));
      // rays + blooming flowers along the meadow
      TW(raysSpr, { alpha: .55, duration: .8 });
      const n = 9; for (let i = 0; i < n; i++) later(200 + i * 110, () => {
        const f = new PIXI.Sprite(T.flowers[i % T.flowers.length]); f.anchor.set(.5); f.position.set(1 + i * (UW - 2) / (n - 1), UH - .8 - (i % 2) * .6); f.scale.set(0); fxLayer.addChild(f);
        const stem = new PIXI.Graphics().moveTo(0, 0).quadraticCurveTo(.2, .6, 0, 1.4).stroke({ width: .14, color: 0x3f9a2f }); stem.position.copyFrom(f.position); stem.scale.set(0); fxLayer.addChildAt(stem, 0);
        TW(stem.scale, { x: 1, y: 1, duration: .4, ease: 'back.out(2)' });
        TW(f.scale, { x: 1.5 / 160 * 2, y: 1.5 / 160 * 2, duration: .9, ease: 'elastic.out(1,0.4)' }); TW(f, { rotation: TAU * .15, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        burst(f.x, f.y, HEX(['#ff6f9f', '#b07cff', '#ffd54f', '#ff9a52', '#6cc6ff'][i % 5]), 10, 7, { tex: T.petal, size: .012, add: false, g: 8 });
        snd('pop', { pan: (f.x - COLS) / COLS });
      });
      for (let i = 0; i < 40; i++) later(i * 25, () => part(T.petal, Math.random() * UW, -1, { tint: HEX(['#ff8fb1', '#ffd54f', '#b07cff', '#ffffff', '#7fe08a'][i % 5]), vx: (Math.random() - .5) * 3, vy: 3 + Math.random() * 3, g: 2, life: 3, s0: .012, s1: .01, spin: 4, add: false, drag: .995 }));
      if (bonus) later(600, () => { floatText(COLS, UH * .55, STR('bonusShots', { n: game.shots }), 'big gold'); for (let i = 0; i < Math.min(12, game.shots); i++) later(i * 70, () => coinFly(LX + (Math.random() - .5) * 2, LY)); });
      updateHud();
      await wait(1500); if (dead) return;
      Kit.result(ctx, {
        result: 'win', title: STR('levelDone', { n: lvl + 1 }), stars: reward, levelStars: st,
        lines: [STR('scoreLine', { s: game.score.toLocaleString(LOCALE()), m: game.shots })],
        onNext: lvl + 1 < LEVELS.length ? () => { showMap(lvl + 1); later(900, () => { if (mode === 'map') openSheet(lvl + 1); }); } : null, nextLabel: Kit.t('next'),
        onAgain: () => { showMap(lvl); openSheet(lvl); }
      });
    }
    function showWinCard(st, reward) {
      const el = document.createElement('div'); el.className = 'bb-win';
      el.innerHTML = `<div class="bb-win-rays"></div><div class="bb-win-card"><h2>${esc(STR('levelDone', { n: lvl + 1 }))}</h2>
        <div class="bb-win-stars">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">${ICO.star}</i>`).join('')}</div>
        <div class="bb-win-score"><small>${esc(STR2('scoreL'))}</small><b>0</b></div></div>`;
      fxEl.appendChild(el);
      const b = el.querySelector('.bb-win-score b'); const target = game.score; const o = { v: 0 };
      TW(o, { v: target, duration: 1.1, ease: 'power2.out', onUpdate() { b.textContent = Math.round(o.v).toLocaleString(LOCALE()); } });
      el.querySelectorAll('.bb-win-stars i.on').forEach((s, i) => later(450 + i * 380, () => { s.classList.add('stamp'); snd('star', { i: i + 1 }); shake(6); }));
      later(700 + st * 380 + 500, () => {
        Kit.result(ctx, {
          result: 'win', title: STR('levelDone', { n: lvl + 1 }), stars: reward,
          lines: [STR('scoreLine', { s: game.score.toLocaleString(LOCALE()), m: game.shots })],
          onNext: lvl + 1 < LEVELS.length ? () => { showMap(lvl + 1); later(900, () => { if (mode === 'map') openSheet(lvl + 1); }); } : null, nextLabel: Kit.t('next'),
          onAgain: () => { showMap(lvl); openSheet(lvl); }
        });
      });
    }
    async function loseFlow(deadByCeiling) {
      busy = true;
      if (!deadByCeiling && !adUsed) {
        snd('warning');
        const more = await new Promise(res => sheet(`<div class="bb-sh-top"><span class="bb-sh-lv">${esc(STR('outOfShots'))}</span></div>
          <div class="bb-fail-ico">${ICO.shot}<b>+5</b></div>
          <p class="bb-sh-note">${esc(STR('outSub'))}</p>
          <button class="bb-btn bb-btn-ad bb-big" data-a="ad">▶ ${esc(STR('adShots'))}</button>
          <button class="bb-btn bb-btn-ghost" data-a="no">${esc(STR('giveUp'))}</button>`, card => {
          card.querySelector('[data-a="ad"]').addEventListener('click', () => { hideSheet(); res(true); });
          card.querySelector('[data-a="no"]').addEventListener('click', () => { hideSheet(); res(false); });
        }, 'fail'));
        if (dead) return;
        if (more) { adUsed = true; const ok = await ctx.ad(); if (dead) return; if (ok) { game.shots += 5; lastShots = -1; updateHud(); saveCur(); busy = false; snd('unlock'); banner('+5 ' + STR('shots'), 'goal'); setAmmo(); return; } }
      }
      mode = 'done';
      if (deadByCeiling) { snd('lose'); banner(STR('tooLow'), 'warn'); shake(14); for (const o of spr.values()) { o.vy += 4; } await wait(700); }
      else snd('lose');
      loseLife(); D.cur = null; ctx.save(); updateHud();
      Kit.result(ctx, { result: 'lose', title: STR('levelLost', { n: lvl + 1 }), lines: [STR('scoreLine', { s: game.score.toLocaleString(LOCALE()), m: 0 }), STR('lifeLost', { n: lives() })], onAgain: () => { showMap(lvl); openSheet(lvl); } });
    }

    /* ---- lifecycle ---- */
    const onVis = () => { if (!app) return; if (document.hidden) { app.ticker.stop(); aiming = false; } else if (mode === 'level' || mode === 'done') app.ticker.start(); };
    const onResize = () => { fitRoot(); };
    document.addEventListener('visibilitychange', onVis); window.addEventListener('resize', onResize); window.addEventListener('keydown', onKey);
    stageEl.addEventListener('pointerdown', onDown); stageEl.addEventListener('pointermove', onMove); stageEl.addEventListener('pointerup', onUp);
    stageEl.addEventListener('pointercancel', () => { aiming = false; }); stageEl.addEventListener('pointerleave', () => { if (!aiming) hoverAim = false; });
    boot();

    root.__game = {
      state: () => ({ mode, level: lvl + 1, shots: game && game.shots, score: game && game.score, goal: game && game.goal(), rows: game && game.grid.length, lives: lives(), unlocked: D.unlocked, stars: D.stars.slice(), busy: busy || !!shot, ammo: game && game.ammo, R, wide, fps: app ? Math.round(app.ticker.FPS) : 0, sprites: spr.size, particles: parts.length }),
      win() { if (mode !== 'level' || busy || shot) return false; game.forceWin(); winFlow(); return true; },
      levelSelect(i) { document.querySelectorAll('.modal-backdrop').forEach(m => m.remove()); startLevel(Math.max(0, Math.min(LEVELS.length - 1, i - 1))); },
      bot() { if (mode !== 'level' || busy || shot) return null; const b = Logic.botAngle(game); if (b.ang == null) return null; if (b.swap) { game.swapAmmo(); setAmmo(); } ang = b.ang; fire(); return b; },
      aim(a) { ang = a; keyAim = true; }, fire, game: () => game, logic: Logic, map: () => showMap(), openSheet: i => openSheet(i - 1),
      fpsSample(ms = 2000) { return new Promise(res => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = now => { n++; worst = Math.max(worst, now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else res({ fps: +(n * 1000 / (now - t0)).toFixed(1), worstMs: +worst.toFixed(1) }); }; requestAnimationFrame(f); }); }
    };
    return {
      leaveGuard: () => mode === 'level' && game && game.shotCount > 0,
      destroy() {
        dead = true; clearInterval(lifeIv); timers.forEach(clearTimeout); live.forEach(t => t.kill()); live.clear(); cleanups.forEach(f => f());
        document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey);
        try { if (app) app.destroy(true, { children: true, texture: true }); } catch (e) { }
        root.style.minHeight = prevMin; delete root.__game; root.innerHTML = '';
      }
    };
  }

  Games.register({
    id: 'bubbles', icon: '🫧', partner: 'p3', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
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
