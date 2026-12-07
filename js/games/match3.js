// Beerenwald — match-3 in the forest. Swap berries and nuts, clear the smog, bring down the seeds.
// v0.9 "pro remake": the pure logic (Logic) is DOM-free and Node-testable; the view renders with
// PixiJS 8 (WebGL) + GSAP + pixi-filters, with baked glossy textures, particles and a saga map.
(function () {
  'use strict';

  /* =====================================================================
     Pure logic — board, matches, specials, obstacles, gravity, goals, bot
     ===================================================================== */
  const Logic = (function () {
    const SEED = -1;
    const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const key = (r, c) => r * 16 + c;
    const unkey = k => [k >> 4, k & 15];

    // Level map chars: '.' piece, '#' hole, 'i'/'I' ice 1/2, 's'/'S' stone 1/2, 'v' vine, 'o' seed.
    // fog chars: '1'/'2' smog layers. Goals: collect {type:n}, smog:true, seeds:n, score:n.
    const LEVELS = [
      { colours: 4, moves: 20, goals: { collect: { 0: 12 } }, stars: [2600, 4400], setup: 'striped',
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 4, moves: 14, goals: { collect: { 1: 22, 2: 22 } }, stars: [2500, 4100], setup: 'bomb',
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 5, moves: 14, goals: { score: 3000 }, stars: [1800, 3000], setup: 'combo',
        map: ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'] },
      { colours: 5, moves: 14, goals: { smog: true }, stars: [4300, 5100],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '.111111.', '.111111.', '.111111.', '.111111.', '.111111.', '.111111.', '........'] },
      { colours: 5, moves: 18, goals: { seeds: 2 }, stars: [5800, 6800],
        map: ['..o...o..', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 14, goals: { collect: { 3: 18 } }, stars: [2400, 3100],
        map: ['........', '........', '........', '.iiiiii.', '........', '........', '........', '........'] },
      { colours: 5, moves: 23, goals: { smog: true }, stars: [5400, 6600],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['.111111.', '1......1', '1......1', '1......1', '1......1', '1......1', '1......1', '.111111.'] },
      { colours: 5, moves: 14, goals: { collect: { 0: 16, 4: 16 } }, stars: [2200, 2700],
        map: ['###...###', '###...###', '###...###', '.........', '.........', '.........', '###...###', '###...###', '###...###'] },
      { colours: 5, moves: 12, goals: { collect: { 2: 22 } }, stars: [2900, 3600],
        map: ['........', '........', '........', 'ssssssss', '........', '........', '........', '........'] },
      { colours: 5, moves: 19, goals: { seeds: 3 }, stars: [7100, 8400],
        map: ['..o...o..', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 15, goals: { collect: { 1: 24 } }, stars: [3400, 4200],
        map: ['v......v', '........', '........', '........', '........', '........', '........', 'v......v'] },
      { colours: 5, moves: 15, goals: { smog: true }, stars: [4500, 5400],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '.111111.', '.122221.', '.122221.', '.122221.', '.111111.', '........', '........'] },
      { colours: 5, moves: 26, goals: { score: 5600 }, stars: [6400, 7600],
        map: ['##.###.##', '#.......#', '.........', '.........', '.........', '#.......#', '##.....##', '###...###', '####.####'] },
      { colours: 5, moves: 23, goals: { collect: { 4: 20 } }, stars: [2300, 3200],
        map: ['........', '........', '..IIII..', '..IIII..', '........', '........', '........', '........'] },
      { colours: 6, moves: 21, goals: { collect: { 0: 16, 1: 16, 2: 16 } }, stars: [3000, 3900],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 26, goals: { seeds: 2 }, stars: [5300, 6700],
        map: ['.o..S..o.', '....S....', '....S....', '....S....', '....S....', '....S....', '.........', '.........', '.........'] },
      { colours: 6, moves: 26, goals: { smog: true }, stars: [3200, 4300],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '........', '........', '........', '........', '........', '11111111', '11111111'] },
      { colours: 5, moves: 15, goals: { collect: { 3: 30 } }, stars: [4700, 5700],
        map: ['.........', '.........', '.........', '.........', '...v.v...', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 26, goals: { seeds: 3 }, stars: [5900, 7200],
        map: ['.o.#.#.o.', '...#.#...', '...#.#...', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 26, goals: { smog: true }, stars: [3700, 5000],
        map: ['.........', '.........', '.........', '..i...i..', '.........', '..i...i..', '.........', '.........', '.........'],
        fog: ['.........', '.........', '.........', '..22222..', '..22222..', '..22222..', '.........', '.........', '.........'] },
      { colours: 6, moves: 28, goals: { score: 4600 }, stars: [5500, 6700],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 5, moves: 16, goals: { smog: true }, stars: [4200, 5100],
        map: ['.........', '.........', '.sssssss.', '.........', '.........', '.........', '.........', '.........', '.........'],
        fog: ['.........', '.........', '.........', '.1111111.', '.1111111.', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 25, goals: { collect: { 4: 26, 5: 26 } }, stars: [4400, 5500],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 18, goals: { seeds: 2 }, stars: [5700, 6900],
        map: ['..o...o..', '.........', '.........', '.........', '..v...v..', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 32, goals: { smog: true }, stars: [4100, 5400],
        map: ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'],
        fog: ['........', '.2....2.', '.2....2.', '.222222.', '.222222.', '.2....2.', '.2....2.', '........'] },
      { colours: 6, moves: 29, goals: { collect: { 0: 28 } }, stars: [3600, 4900],
        map: ['.........', '.........', '..I...I..', '.........', '....I....', '.........', '..I...I..', '.........', '.........'] },
      { colours: 6, moves: 35, goals: { seeds: 3 }, stars: [5900, 7600],
        map: ['.o.....o.', '.........', '...SSS...', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 26, goals: { smog: true }, stars: [3600, 4900],
        map: ['.........', '.........', '.........', '....v....', '.........', '.........', '.........', '.........', '.........'],
        fog: ['.........', '.2222222.', '.2222222.', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 30, goals: { score: 6600 }, stars: [7300, 8500],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 31, goals: { seeds: 2, collect: { 1: 18 } }, stars: [5800, 7400],
        map: ['..o...o..', '.........', '.........', '.........', '..i...i..', '.........', '.........', '.........', '.........'],
        fog: ['.........', '.........', '.........', '.........', '.........', '.........', '...111...', '...111...', '.........'] }
    ];

    class Board {
      constructor(level, rng, saved) {
        this.L = level; this.rng = rng || Math.random; this.uid = 1;
        this.rows = level.map.length; this.cols = level.map[0].length;
        this.grid = [];
        this.moves = level.moves; this.score = 0; this.cascade = 0;
        this.collect = {}; this.seedsDone = 0; this.smogLeft = 0;
        this.pending = new Map(); this.fx = []; this.lastSwap = null;
        this.vineHit = false; this.seedSpawnedThisMove = false;
        if (saved) { this.restore(saved); return; }
        for (let r = 0; r < this.rows; r++) {
          const row = [];
          for (let c = 0; c < this.cols; c++) {
            const ch = level.map[r][c], f = level.fog ? level.fog[r][c] : '.';
            if (ch === '#' || ch === ' ') { row.push(null); continue; }
            const cell = { p: null, smog: f === '1' ? 1 : f === '2' ? 2 : 0, stone: ch === 's' ? 1 : ch === 'S' ? 2 : 0, vine: ch === 'v' };
            this.smogLeft += cell.smog;
            row.push(cell);
          }
          this.grid.push(row);
        }
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
          const cell = this.grid[r][c]; if (!cell || cell.stone || cell.vine) continue;
          const ch = level.map[r][c];
          if (ch === 'o') { cell.p = this.piece(SEED); continue; }
          cell.p = this.piece(this.safeType(r, c));
          if (ch === 'i') cell.p.ice = 1; else if (ch === 'I') cell.p.ice = 2;
        }
        this.tutMove = null;
        if (level.setup) this.plant(level.setup);
        if (!this.validMoves().length) this.shuffle();
      }
      // Plants a guaranteed opening for the tutorial levels: 'striped' (a 4-in-a-row swap),
      // 'bomb' (a T-shape swap) or 'combo' (a striped berry next to a bomb). Sets this.tutMove.
      plant(kind) {
        const R = this.rows, C = this.cols, n = this.L.colours;
        const free = (r, c) => { const x = this.cell(r, c); return !!(x && x.p && x.p.t >= 0 && !x.p.ice && !x.p.sp && !x.stone && !x.vine); };
        for (let attempt = 0; attempt < 40; attempt++) {
          const t = this.rnd(n), u = (t + 1 + this.rnd(n - 1)) % n;
          const r0 = R - 3 - (attempt % 3), c0 = 1 + this.rnd(Math.max(1, C - 5));
          let set = [], move = null;
          if (kind === 'striped') { set = [[r0, c0, t], [r0, c0 + 1, t], [r0, c0 + 2, u], [r0, c0 + 3, t], [r0 + 1, c0 + 2, t]]; move = [r0, c0 + 2, r0 + 1, c0 + 2]; }
          else if (kind === 'bomb') { set = [[r0, c0, t], [r0, c0 + 1, u], [r0, c0 + 2, t], [r0 - 1, c0 + 1, t], [r0 + 1, c0 + 1, t], [r0 + 2, c0 + 1, t]]; move = [r0 - 1, c0 + 1, r0, c0 + 1]; }
          else { set = [[r0, c0, t, 'h'], [r0, c0 + 1, u, 'b']]; move = [r0, c0, r0, c0 + 1]; }
          if (!set.every(([r, c]) => free(r, c))) continue;
          const fixed = new Set(set.map(([r, c]) => key(r, c)));
          for (const [r, c, tt, sp] of set) { const p = this.grid[r][c].p; p.t = tt; if (sp) p.sp = sp; }
          if (kind === 'striped') for (const cc of [c0 - 1, c0 + 4]) { const p = this.pieceAt(r0, cc); if (p && p.t === t && !fixed.has(key(r0, cc))) p.t = u; }
          for (let guard = 0; guard < 300; guard++) {
            const gs = this.findMatches(); if (!gs.length) break;
            for (const g of gs) {
              const k = g.cells.find(x => !fixed.has(x)); if (k == null) continue;
              const [r, c] = unkey(k); const p = this.pieceAt(r, c); if (p && p.t >= 0) p.t = (p.t + 1 + this.rnd(n - 1)) % n;
            }
          }
          if (this.findMatches().length) continue;
          if (kind !== 'combo') { const gs = (() => { const a = this.grid[move[0]][move[1]], b = this.grid[move[2]][move[3]]; const pa = a.p, pb = b.p; a.p = pb; b.p = pa; this.lastSwap = [key(move[0], move[1]), key(move[2], move[3])]; const r = this.findMatches(); a.p = pa; b.p = pb; this.lastSwap = null; return r; })();
            if (!gs.some(g => g.sp === (kind === 'bomb' ? 'b' : 'v'))) continue; }
          else if (!this.canSwap(move[0], move[1], move[2], move[3])) continue;
          this.tutMove = move; return true;
        }
        return false;
      }
      // Pre-level boosters chosen on the start sheet: o = {s: striped count, b: bombs, r: rainbows}.
      applyPre(o) {
        const out = [];
        const avoid = new Set(this.tutMove ? [key(this.tutMove[0], this.tutMove[1]), key(this.tutMove[2], this.tutMove[3])] : []);
        const pick = () => { const cand = []; for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const p = this.pieceAt(r, c); if (p && p.t >= 0 && !p.sp && !p.ice && !avoid.has(key(r, c))) cand.push([r, c]); } return cand.length ? cand[this.rnd(cand.length)] : null; };
        const put = (sp, n) => { for (let i = 0; i < (n || 0); i++) { const rc = pick(); if (!rc) return; const p = this.grid[rc[0]][rc[1]].p; p.sp = sp === 's' ? (this.rnd(2) ? 'h' : 'v') : sp; avoid.add(key(rc[0], rc[1])); out.push({ r: rc[0], c: rc[1], sp: p.sp }); } };
        put('s', o.s); put('b', o.b); put('r', o.r);
        return out;
      }
      piece(t, sp) { return { id: this.uid++, t, sp: sp || null, ice: 0 }; }
      rnd(n) { return Math.floor(this.rng() * n); }
      cell(r, c) { return (r >= 0 && c >= 0 && r < this.rows && c < this.cols) ? this.grid[r][c] : null; }
      pieceAt(r, c) { const x = this.cell(r, c); return x ? x.p : null; }
      typeAt(r, c) { const p = this.pieceAt(r, c); return p && p.t >= 0 ? p.t : -9; }
      // A random type that does not complete a line with already placed neighbours.
      safeType(r, c) {
        const n = this.L.colours, bad = new Set();
        if (this.typeAt(r, c - 1) >= 0 && this.typeAt(r, c - 1) === this.typeAt(r, c - 2)) bad.add(this.typeAt(r, c - 1));
        if (this.typeAt(r - 1, c) >= 0 && this.typeAt(r - 1, c) === this.typeAt(r - 2, c)) bad.add(this.typeAt(r - 1, c));
        let t = this.rnd(n), guard = 0;
        while (bad.has(t) && guard++ < 20) t = this.rnd(n);
        return t;
      }
      hasVines() { for (const row of this.grid) for (const x of row) if (x && x.vine) return true; return false; }
      isSpawner(r, c) { return !!this.grid[r][c] && !this.cell(r - 1, c); }
      isExit(r, c) { return !!this.grid[r][c] && !this.cell(r + 1, c); }

      /* ---- matching ---- */
      matchesAt(r, c) {
        const t = this.typeAt(r, c); if (t < 0) return false;
        let h = 1, v = 1;
        for (let k = c - 1; this.typeAt(r, k) === t; k--) h++;
        for (let k = c + 1; this.typeAt(r, k) === t; k++) h++;
        if (h >= 3) return true;
        for (let k = r - 1; this.typeAt(k, c) === t; k--) v++;
        for (let k = r + 1; this.typeAt(k, c) === t; k++) v++;
        return v >= 3;
      }
      findMatches() {
        const runs = [];
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols;) {
          const t = this.typeAt(r, c); if (t < 0) { c++; continue; }
          let e = c + 1; while (this.typeAt(r, e) === t) e++;
          if (e - c >= 3) runs.push({ t, dir: 'h', cells: Array.from({ length: e - c }, (_, i) => key(r, c + i)) });
          c = e;
        }
        for (let c = 0; c < this.cols; c++) for (let r = 0; r < this.rows;) {
          const t = this.typeAt(r, c); if (t < 0) { r++; continue; }
          let e = r + 1; while (this.typeAt(e, c) === t) e++;
          if (e - r >= 3) runs.push({ t, dir: 'v', cells: Array.from({ length: e - r }, (_, i) => key(r + i, c)) });
          r = e;
        }
        // Merge runs sharing a cell into groups.
        const groups = [];
        const owner = new Map();
        for (const run of runs) {
          let g = null;
          for (const k of run.cells) if (owner.has(k)) { g = owner.get(k); break; }
          if (!g) { g = { t: run.t, cells: new Set(), runs: [] }; groups.push(g); }
          g.runs.push(run); run.cells.forEach(k => { g.cells.add(k); owner.set(k, g); });
        }
        // Resolve chained merges (a run may touch two groups): union by cell sharing.
        for (const g of groups) {
          for (const run of g.runs) for (const k of run.cells) { const o = owner.get(k); if (o !== g && !o.dead) { o.cells.forEach(x => { g.cells.add(x); owner.set(x, g); }); g.runs.push(...o.runs); o.dead = true; } }
        }
        return groups.filter(g => !g.dead).map(g => {
          const maxRun = Math.max(...g.runs.map(x => x.cells.length));
          const hasH = g.runs.some(x => x.dir === 'h'), hasV = g.runs.some(x => x.dir === 'v');
          let sp = null;
          if (maxRun >= 5) sp = 'r'; else if (hasH && hasV) sp = 'b'; else if (maxRun === 4) sp = hasH ? 'v' : 'h';
          let at = null;
          if (sp) {
            const cand = [...g.cells].filter(k => { const [r, c] = unkey(k); const p = this.pieceAt(r, c); return p && !p.ice; });
            if (cand.length) {
              if (this.lastSwap) at = cand.find(k => this.lastSwap.includes(k));
              if (at == null && sp === 'b') at = cand.find(k => g.runs.filter(x => x.cells.includes(k)).length > 1);
              if (at == null) at = cand[Math.floor(cand.length / 2)];
            } else sp = null;
          }
          return { t: g.t, cells: [...g.cells], sp, at };
        });
      }
      /* ---- swapping ---- */
      canSwap(r1, c1, r2, c2) {
        if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        const a = this.cell(r1, c1), b = this.cell(r2, c2);
        if (!a || !b || !a.p || !b.p || a.p.ice || b.p.ice) return false;
        const pa = a.p, pb = b.p;
        if (pa.sp === 'r' || pb.sp === 'r') return !((pa.t === SEED && !pa.sp) || (pb.t === SEED && !pb.sp));
        if (pa.sp && pb.sp) return true;
        a.p = pb; b.p = pa;
        const ok = this.matchesAt(r1, c1) || this.matchesAt(r2, c2);
        a.p = pa; b.p = pb;
        return ok;
      }
      validMoves() {
        const out = [];
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
          if (this.canSwap(r, c, r, c + 1)) out.push([r, c, r, c + 1]);
          if (this.canSwap(r, c, r + 1, c)) out.push([r, c, r + 1, c]);
        }
        return out;
      }
      // Performs the swap (caller checked canSwap). Sets up special combos as pending blasts.
      swap(r1, c1, r2, c2) {
        const a = this.grid[r1][c1], b = this.grid[r2][c2];
        const pa = a.p, pb = b.p; a.p = pb; b.p = pa;
        this.lastSwap = [key(r1, c1), key(r2, c2)];
        this.cascade = 0;
        const combo = this.combo(pa, r2, c2, pb, r1, c1);
        return combo;
      }
      addPending(r, c, blast = true) { if (this.cell(r, c)) { const k = key(r, c); if (!this.pending.has(k)) this.pending.set(k, blast); } }
      cross(r, c) { for (let k = 0; k < this.cols; k++) this.addPending(r, k); for (let k = 0; k < this.rows; k++) this.addPending(k, c); }
      square(r, c, rad) { for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) this.addPending(r + i, c + j); }
      allOfType(t) { const out = []; for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const p = this.pieceAt(r, c); if (p && p.t === t) out.push([r, c]); } return out; }
      // pa now sits at (ra,ca), pb at (rb,cb). Returns combo name or null.
      combo(pa, ra, ca, pb, rb, cb) {
        const A = pa.sp, B = pb.sp;
        if (!A && !B) return null;
        if (A === 'r' || B === 'r') {
          const [rb_, other, orr, occ, rr, rc] = A === 'r' ? [pa, pb, rb, cb, ra, ca] : [pb, pa, ra, ca, rb, cb];
          if (other.sp === 'r') { for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) this.addPending(r, c); rb_.sp = null; other.sp = null; this.fx.push({ kind: 'nova', r: rr, c: rc }); return 'rr'; }
          rb_.sp = null; this.addPending(rr, rc);
          const t = other.t;
          if (other.sp === 'h' || other.sp === 'v') { this.allOfType(t).forEach(([r, c]) => { const p = this.grid[r][c].p; if (!p.sp) p.sp = this.rnd(2) ? 'h' : 'v'; this.addPending(r, c); }); this.fx.push({ kind: 'rainbow', r: rr, c: rc, t }); return 'rs'; }
          if (other.sp === 'b') { this.allOfType(t).forEach(([r, c]) => { const p = this.grid[r][c].p; if (!p.sp) p.sp = 'b'; this.addPending(r, c); }); this.fx.push({ kind: 'rainbow', r: rr, c: rc, t }); return 'rb'; }
          this.allOfType(t).forEach(([r, c]) => this.addPending(r, c)); this.fx.push({ kind: 'rainbow', r: rr, c: rc, t }); return 'rn';
        }
        if (A && B) {
          pa.sp = null; pb.sp = null;
          const isS = x => x === 'h' || x === 'v';
          if (isS(A) && isS(B)) { this.cross(ra, ca); this.fx.push({ kind: 'cross', r: ra, c: ca }); return 'ss'; }
          if (A === 'b' && B === 'b') { this.square(ra, ca, 2); this.fx.push({ kind: 'bigbomb', r: ra, c: ca }); return 'bb'; }
          for (let d = -1; d <= 1; d++) { this.cross(ra + d, ca); this.cross(ra, ca + d); }
          this.fx.push({ kind: 'bigcross', r: ra, c: ca }); return 'sb';
        }
        return null;
      }
      blastOf(sp, r, c, t) {
        const out = [];
        if (sp === 'h') for (let k = 0; k < this.cols; k++) out.push([r, k]);
        else if (sp === 'v') for (let k = 0; k < this.rows; k++) out.push([k, c]);
        else if (sp === 'b') for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push([r + i, c + j]);
        else if (sp === 'r') { // hit by a blast: pick a random colour present
          const present = []; for (let i = 0; i < this.rows; i++) for (let j = 0; j < this.cols; j++) { const p = this.pieceAt(i, j); if (p && p.t >= 0 && !(i === r && j === c)) present.push(p.t); }
          if (present.length) { const tt = present[this.rnd(present.length)]; this.allOfType(tt).forEach(x => out.push(x)); this.fx.push({ kind: 'rainbow', r, c, t: tt }); }
        }
        return out.filter(([i, j]) => this.cell(i, j));
      }
      /* ---- one clearing step: matches + pending blasts + special chain ---- */
      clearStep() {
        const groups = this.findMatches();
        if (!groups.length && !this.pending.size) return null;
        const hits = new Map(); // key -> {blast:boolean}
        const createdAt = new Map();
        for (const g of groups) { if (g.sp && g.at != null) createdAt.set(g.at, { sp: g.sp, t: g.t }); for (const k of g.cells) if (!hits.has(k)) hits.set(k, false); }
        for (const [k, blast] of this.pending) if (!hits.has(k)) hits.set(k, blast); else if (blast) hits.set(k, true);
        this.pending = new Map();
        // Chain-activate specials inside the hit set.
        const activated = [], queue = [];
        const fx = this.fx; this.fx = [];
        for (const k of hits.keys()) { const [r, c] = unkey(k); const p = this.pieceAt(r, c); if (p && p.sp && !createdAt.has(k)) queue.push(k); }
        const seen = new Set();
        while (queue.length) {
          const k = queue.shift(); if (seen.has(k)) continue; seen.add(k);
          const [r, c] = unkey(k); const p = this.pieceAt(r, c); if (!p || !p.sp) continue;
          activated.push({ r, c, sp: p.sp, t: p.t }); fx.push({ kind: p.sp, r, c, t: p.t });
          for (const [i, j] of this.blastOf(p.sp, r, c, p.t)) {
            const kk = key(i, j); if (!hits.has(kk)) hits.set(kk, true);
            const q = this.pieceAt(i, j); if (q && q.sp && !seen.has(kk) && !createdAt.has(kk)) queue.push(kk);
          }
        }
        // Adjacent blockers of matched cells get one hit each.
        const adj = new Set();
        for (const [k, blast] of hits) if (!blast) { const [r, c] = unkey(k); for (const [dr, dc] of DIRS4) { const x = this.cell(r + dr, c + dc); if (x && (x.stone || x.vine)) adj.add(key(r + dr, c + dc)); } }
        const removed = [], ice = [], smog = [], blocks = [], created = [];
        const hitCell = (r, c, cell) => { if (cell.smog > 0) { cell.smog--; this.smogLeft--; smog.push({ r, c, left: cell.smog }); } };
        for (const [k] of hits) {
          const [r, c] = unkey(k); const cell = this.grid[r][c]; if (!cell) continue;
          if (cell.stone || cell.vine) { adj.add(k); continue; }
          const p = cell.p;
          hitCell(r, c, cell);
          if (!p || p.t === SEED) continue;
          if (createdAt.has(k)) continue;
          if (p.ice > 0) { p.ice--; ice.push({ r, c, left: p.ice }); continue; }
          cell.p = null; removed.push({ r, c, t: p.t, sp: p.sp, id: p.id });
          this.collect[p.t] = (this.collect[p.t] || 0) + 1;
        }
        for (const k of adj) {
          const [r, c] = unkey(k); const cell = this.grid[r][c];
          if (cell.stone) { cell.stone--; blocks.push({ r, c, kind: 'stone', left: cell.stone }); }
          else if (cell.vine) { cell.vine = false; this.vineHit = true; blocks.push({ r, c, kind: 'vine', left: 0 }); }
        }
        for (const [k, v] of createdAt) { const [r, c] = unkey(k); const p = this.pieceAt(r, c); if (p) { p.sp = v.sp; created.push({ r, c, sp: v.sp, t: v.t }); } }
        const mult = this.cascade + 1;
        const pts = removed.length * 10 * mult + created.length * 60 + activated.length * 40;
        this.score += pts; this.cascade++;
        return { removed, ice, smog, blocks, created, activated, fx, pts, mult, cascade: this.cascade, matched: groups.length };
      }
      /* ---- gravity, spawning, seed exits ---- */
      fallStep() {
        const moved = new Map(), spawned = [], spawnedById = new Map(), collected = [];
        let pass = 0, again = true;
        const needSeed = () => this.L.goals.seeds && !this.seedSpawnedThisMove && (this.seedsDone + this.countSeeds()) < this.L.goals.seeds;
        while (again && pass++ < 12) {
          again = false;
          for (let c = 0; c < this.cols; c++) {
            let write = -1;
            for (let r = this.rows - 1; r >= 0; r--) {
              const cell = this.grid[r][c];
              if (!cell || cell.stone || cell.vine || (cell.p && cell.p.ice)) { write = -1; continue; }
              if (!cell.p) { if (write < 0) write = r; continue; }
              if (write >= 0) {
                const p = cell.p; this.grid[write][c].p = p; cell.p = null;
                const sp = spawnedById.get(p.id);
                if (sp) sp.r = write; else { const m = moved.get(p.id) || { id: p.id, from: r, to: write, c }; m.to = write; moved.set(p.id, m); }
                write--;
              }
            }
          }
          // Spawn into columns whose top cell has nothing above it.
          const spawnCols = [];
          for (let c = 0; c < this.cols; c++) for (let r = 0; r < this.rows; r++) {
            if (!this.isSpawner(r, c)) continue;
            const seg = []; let rr = r;
            while (rr < this.rows && this.grid[rr][c] && !this.grid[rr][c].stone && !this.grid[rr][c].vine && !this.grid[rr][c].p) { seg.push(rr); rr++; }
            if (seg.length) spawnCols.push({ c, seg, r });
          }
          let seedCol = -1;
          if (spawnCols.length && needSeed()) { seedCol = spawnCols[this.rnd(spawnCols.length)].c; this.seedSpawnedThisMove = true; }
          for (const s of spawnCols) {
            s.seg.forEach((row, i) => {
              const p = (i === 0 && s.c === seedCol) ? this.piece(SEED) : this.piece(this.rnd(this.L.colours));
              this.grid[row][s.c].p = p; const rec = { id: p.id, r: row, c: s.c, from: s.r - (s.seg.length - i), t: p.t }; spawned.push(rec); spawnedById.set(p.id, rec);
            });
          }
          // Seeds standing on an exit are collected; pieces above fall again.
          for (let c = 0; c < this.cols; c++) for (let r = 0; r < this.rows; r++) {
            const cell = this.grid[r][c]; if (!cell || !cell.p || cell.p.t !== SEED || !this.isExit(r, c)) continue;
            collected.push({ r, c, id: cell.p.id }); cell.p = null; this.seedsDone++; this.score += 500; again = true;
          }
        }
        if (!moved.size && !spawned.length && !collected.length) return null;
        return { moved: [...moved.values()], spawned, collected };
      }
      countSeeds() { let n = 0; for (const row of this.grid) for (const x of row) if (x && x.p && x.p.t === SEED) n++; return n; }
      /* ---- end of a move ---- */
      endMove() {
        this.moves--; this.cascade = 0; this.lastSwap = null;
        let vine = null;
        if (!this.vineHit && this.hasVines()) vine = this.spreadVine();
        this.vineHit = false; this.seedSpawnedThisMove = false;
        const win = this.goalsMet(); const lose = !win && this.moves <= 0;
        let shuffled = false;
        if (!win && !lose && !this.validMoves().length) shuffled = this.shuffle();
        return { win, lose, vine, shuffled };
      }
      spreadVine() {
        const cand = [];
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
          const x = this.grid[r][c]; if (!x || !x.vine) continue;
          for (const [dr, dc] of DIRS4) { const y = this.cell(r + dr, c + dc); if (y && y.p && y.p.t >= 0 && !y.p.sp && !y.p.ice) cand.push([r + dr, c + dc]); }
        }
        if (!cand.length) return null;
        const [r, c] = cand[this.rnd(cand.length)];
        this.grid[r][c].p = null; this.grid[r][c].vine = true;
        return { r, c };
      }
      goalsMet() {
        const g = this.L.goals;
        if (g.collect) for (const t in g.collect) if ((this.collect[t] || 0) < g.collect[t]) return false;
        if (g.smog && this.smogLeft > 0) return false;
        if (g.seeds && this.seedsDone < g.seeds) return false;
        if (g.score && this.score < g.score) return false;
        return true;
      }
      goalList() {
        const g = this.L.goals, out = [];
        if (g.collect) for (const t in g.collect) out.push({ kind: 'collect', t: +t, need: g.collect[t], have: Math.min(this.collect[t] || 0, g.collect[t]) });
        if (g.smog) { const total = this.L.fog.join('').split('').reduce((a, ch) => a + (ch === '1' ? 1 : ch === '2' ? 2 : 0), 0); out.push({ kind: 'smog', need: total, have: total - this.smogLeft }); }
        if (g.seeds) out.push({ kind: 'seeds', need: g.seeds, have: this.seedsDone });
        if (g.score) out.push({ kind: 'score', need: g.score, have: Math.min(this.score, g.score) });
        return out;
      }
      forceWin() { const g = this.L.goals; if (g.collect) for (const t in g.collect) this.collect[t] = g.collect[t]; if (g.smog) { this.smogLeft = 0; for (const row of this.grid) for (const x of row) if (x) x.smog = 0; } if (g.seeds) this.seedsDone = g.seeds; if (g.score) this.score = Math.max(this.score, g.score); }
      shuffle() {
        const pos = [], types = [];
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const p = this.pieceAt(r, c); if (p && p.t >= 0 && !p.sp && !p.ice) { pos.push([r, c]); types.push(p.t); } }
        if (pos.length < 3) return false;
        for (let tries = 0; tries < 80; tries++) {
          for (let i = types.length - 1; i > 0; i--) { const j = this.rnd(i + 1); [types[i], types[j]] = [types[j], types[i]]; }
          pos.forEach(([r, c], i) => { this.grid[r][c].p.t = types[i]; });
          if (!this.findMatches().length && this.validMoves().length) return true;
        }
        // Fallback: rebuild types safely.
        pos.forEach(([r, c]) => { this.grid[r][c].p.t = -9; });
        pos.forEach(([r, c]) => { this.grid[r][c].p.t = this.safeType(r, c); });
        return true;
      }
      hint() {
        const moves = this.validMoves(); if (!moves.length) return null;
        let best = moves[0], bs = -1;
        for (const m of moves) { const s = this.quickValue(m); if (s > bs) { bs = s; best = m; } }
        return best;
      }
      // Cheap static value of a swap: size of the match it makes plus specials involved.
      quickValue(m) {
        const [r1, c1, r2, c2] = m; const a = this.grid[r1][c1], b = this.grid[r2][c2];
        if (a.p.sp && b.p.sp) return 50; if (a.p.sp === 'r' || b.p.sp === 'r') return 30;
        const pa = a.p, pb = b.p; a.p = pb; b.p = pa;
        const gs = this.findMatches(); let v = 0;
        for (const g of gs) v += g.cells.length + (g.sp ? 4 : 0);
        a.p = pa; b.p = pb; return v;
      }
      hammer(r, c) { if (!this.cell(r, c)) return false; this.addPending(r, c, true); this.fx.push({ kind: 'hammer', r, c }); return true; }
      bonusStep() {
        if (this.moves <= 0) return null;
        const cand = [];
        for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) { const p = this.pieceAt(r, c); if (p && p.t >= 0 && !p.sp && !p.ice) cand.push([r, c]); }
        this.moves--;
        if (!cand.length) { this.score += 100; return { r: -1, c: -1 }; }
        const [r, c] = cand[this.rnd(cand.length)]; const p = this.grid[r][c].p;
        p.sp = ['h', 'v', 'b'][this.rnd(3)]; this.addPending(r, c, true); this.cascade = 0;
        return { r, c, sp: p.sp };
      }
      /* ---- persistence / cloning ---- */
      serialize() {
        return {
          grid: this.grid.map(row => row.map(x => x ? [x.p ? [x.p.t, x.p.sp, x.p.ice] : 0, x.smog, x.stone, x.vine ? 1 : 0] : null)),
          moves: this.moves, score: this.score, collect: this.collect, seedsDone: this.seedsDone, smogLeft: this.smogLeft
        };
      }
      restore(s) {
        this.grid = s.grid.map(row => row.map(x => x ? { p: x[0] ? { id: this.uid++, t: x[0][0], sp: x[0][1], ice: x[0][2] } : null, smog: x[1], stone: x[2], vine: !!x[3] } : null));
        this.moves = s.moves; this.score = s.score; this.collect = Object.assign({}, s.collect); this.seedsDone = s.seedsDone; this.smogLeft = s.smogLeft;
      }
      clone(rng) { const b = new Board(this.L, rng || this.rng, this.serialize()); b.vineHit = this.vineHit; b.seedSpawnedThisMove = this.seedSpawnedThisMove; return b; }
    }

    /* ---- greedy bot: simulate each move with an independent RNG, pick the best goal progress ---- */
    function progressValue(b) {
      const g = b.L.goals; let v = 0;
      if (g.collect) for (const t in g.collect) v += Math.min(b.collect[t] || 0, g.collect[t]) * 14;
      if (g.smog) v += (b.goalList().find(x => x.kind === 'smog').have) * 40;
      if (g.seeds) { v += b.seedsDone * 600; for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) { const p = b.pieceAt(r, c); if (p && p.t === SEED) v += r * 25; } }
      if (g.score) v += Math.min(b.score, g.score) * 0.08;
      v += b.score * 0.02;
      for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) { const p = b.pieceAt(r, c); if (p && p.sp) v += p.sp === 'r' ? 40 : 20; const x = b.grid[r][c]; if (x && (x.stone || x.vine)) v -= 15; if (p && p.ice) v -= 6; }
      return v;
    }
    function resolveAll(b) { for (let i = 0; i < 40; i++) { const c = b.clearStep(); b.fallStep(); if (!c) break; } }
    function botMove(board, simRng) {
      const moves = board.validMoves(); if (!moves.length) return null;
      const base = progressValue(board);
      let best = null, bs = -Infinity;
      for (const m of moves) {
        const b = board.clone(simRng || Math.random);
        b.swap(m[0], m[1], m[2], m[3]); resolveAll(b);
        const v = progressValue(b) - base + (simRng || Math.random)() * 2;
        if (v > bs) { bs = v; best = m; }
      }
      return best;
    }
    // Plays a whole level headlessly. Returns {win, score, movesLeft}.
    function playLevel(level, rng, simRng) {
      const b = new Board(level, rng);
      for (let guard = 0; guard < 200; guard++) {
        const m = botMove(b, simRng); if (!m) { b.shuffle(); continue; }
        b.swap(m[0], m[1], m[2], m[3]); resolveAll(b);
        const e = b.endMove();
        if (e.win) return { win: true, score: b.score, movesLeft: b.moves };
        if (e.lose) return { win: false, score: b.score, movesLeft: 0 };
      }
      return { win: false, score: b.score, movesLeft: b.moves };
    }

    return { LEVELS, Board, SEED, key, unkey, botMove, playLevel, resolveAll, progressValue };
  })();

  if (typeof window === 'undefined') { module.exports = Logic; return; }

  /* =====================================================================
     View — PixiJS 8 stage, baked glossy textures, GSAP motion, DOM HUD
     ===================================================================== */
  const { LEVELS, Board, SEED } = Logic;
  const LIFE_MAX = 5, LIFE_MS = 5 * 60 * 1000, HINT_MS = 4000;
  const CDN = {
    pixi: 'https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js',
    filters: 'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js',
    gsap: 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js'
  };
  // Colours for the hub SVG art (thumb/art).
  const TYPE_COL = [
    { a: '#a9c6ff', b: '#2f5fd0', d: '#16235c' },
    { a: '#ff9ec2', b: '#d91d5c', d: '#4f9a3a' },
    { a: '#e6f58a', b: '#7aa526', d: '#7a4a22' },
    { a: '#ffae80', b: '#e5321a', d: '#3f4a1c' },
    { a: '#cfa6ff', b: '#6a2fc9', d: '#5a2a3a' },
    { a: '#e8a874', b: '#8a4216', d: '#f0d3a8' }
  ];
  // Painted palettes: light, mid, dark, coloured shadow, bounce light, outline, juice colour.
  const PAL = [
    { l: '#c4dcff', m: '#3e72e4', d: '#142674', sh: 'rgba(20,45,150,.6)', rim: 'rgba(150,210,255,.95)', ol: 'rgba(8,18,70,.6)', juice: 0x6fa0ff },
    { l: '#ffc0d6', m: '#ee2f6d', d: '#760830', sh: 'rgba(160,10,60,.55)', rim: 'rgba(255,175,205,.95)', ol: 'rgba(85,4,32,.6)', juice: 0xff4d8d },
    { l: '#f6ffbd', m: '#9fcb3c', d: '#3b5f0c', sh: 'rgba(60,105,10,.55)', rim: 'rgba(235,255,170,.95)', ol: 'rgba(36,58,4,.6)', juice: 0xbde454 },
    { l: '#ffd0aa', m: '#ff4b22', d: '#8a1204', sh: 'rgba(170,30,5,.55)', rim: 'rgba(255,200,150,.95)', ol: 'rgba(88,12,0,.6)', juice: 0xff6a33 },
    { l: '#e3c6ff', m: '#8b45ea', d: '#2b0b66', sh: 'rgba(80,25,160,.55)', rim: 'rgba(215,180,255,.95)', ol: 'rgba(32,6,78,.6)', juice: 0xb070ff },
    { l: '#f6c08c', m: '#a9551f', d: '#3e1707', sh: 'rgba(90,35,8,.55)', rim: 'rgba(255,205,160,.85)', ol: 'rgba(42,14,2,.65)', juice: 0xd8924e }
  ];
  const RAINBOW = ['#ff4d5e', '#ffa53b', '#ffe45a', '#4fd36a', '#43a8ff', '#a86bff'];
  const RAINBOW_HEX = [0xff4d5e, 0xffa53b, 0xffe45a, 0x4fd36a, 0x43a8ff, 0xa86bff];
  const STR0 = Kit.strings({
    de: {
      map: 'Karte', play: 'Spielen', level: 'Level', lives: 'Leben', nextLife: 'Nächstes Leben in {t}', refill: 'Leben auffüllen (Anzeige)', noLives: 'Keine Leben mehr', noLivesSub: 'Warte kurz oder sieh eine Anzeige an, um alle Leben aufzufüllen.',
      goals: 'Ziele', moves: 'Züge', collect: 'Sammle {n}×', smog: 'Vertreibe den Smog', smogN: 'Smog: {n} Felder', seeds: 'Bring {n} Samen nach unten', score: 'Erreiche {n} Punkte',
      hammer: 'Hammer', shuffle: 'Mischen', plus5: '+5 Züge', hammerHint: 'Tippe auf eine Beere, die verschwinden soll', outOfMoves: 'Keine Züge mehr!', outSub: 'Noch {n} fehlen. +5 Züge für eine Anzeige?', adMoves: '+5 Züge (Anzeige)', giveUp: 'Aufgeben',
      levelDone: 'Level {n} geschafft!', levelLost: 'Level {n} nicht geschafft', scoreLine: '{s} Punkte · {m} Züge übrig', starsLine: 'Sterne: {s}', lifeLost: 'Ein Leben verloren – {n} übrig.', bonus: 'Bonus-Züge!', shuffled: 'Keine Züge möglich – neu gemischt', vine: 'Die Ranke wächst!',
      earnedHammer: 'Booster erhalten: Hammer', earnedPack: 'Booster erhalten: Mischen & +5 Züge', noBooster: 'Kein Booster übrig – spiel weiter, um welche zu verdienen', resume: 'Level fortgesetzt', chapter: 'Der Beerenwald',
      piece0: 'Blaubeere', piece1: 'Himbeere', piece2: 'Eichel', piece3: 'Hagebutte', piece4: 'Brombeere', piece5: 'Kastanie', seed: 'Samen',
      combo: 'Gut!|Super!|Fantastisch!|Unglaublich!|Legendär!',
      rules: `<p><b>Tausche</b> zwei benachbarte Beeren, damit mindestens drei gleiche in einer Reihe liegen. Jedes Level hat ein Ziel und begrenzte Züge.</p>
<ul><li><b>4 in einer Reihe</b> → gestreifte Beere: räumt eine Zeile oder Spalte.</li><li><b>L oder T</b> → Bombenbeere: sprengt 3×3.</li><li><b>5 in einer Reihe</b> → Regenbogenbeere: entfernt alle einer Farbe. Kombiniere zwei Spezialbeeren für Riesen-Effekte.</li>
<li><b>Smog</b> liegt unter den Beeren – sammle Beeren darauf, um ihn zu vertreiben.</li><li><b>Eis</b> hält Beeren fest: 1–2 Treffer befreien sie.</li><li><b>Steine</b> brauchen Matches direkt daneben.</li><li><b>Ranken</b> wachsen jeden Zug, wenn du keine entfernst.</li><li><b>Samen</b> fallen nach unten, wenn du darunter Platz schaffst.</li></ul>
<p>Übrige Züge werden am Ende zu Bonus-Beeren. Leben füllen sich alle 5 Minuten auf – oder sofort über eine Anzeige.</p>`
    },
    en: {
      map: 'Map', play: 'Play', level: 'Level', lives: 'Lives', nextLife: 'Next life in {t}', refill: 'Refill lives (ad)', noLives: 'No lives left', noLivesSub: 'Wait a bit or watch an ad to refill all lives.',
      goals: 'Goals', moves: 'Moves', collect: 'Collect {n}×', smog: 'Clear the smog', smogN: 'Smog: {n} tiles', seeds: 'Bring {n} seeds down', score: 'Reach {n} points',
      hammer: 'Hammer', shuffle: 'Shuffle', plus5: '+5 moves', hammerHint: 'Tap the berry you want to remove', outOfMoves: 'Out of moves!', outSub: '{n} still missing. +5 moves for an ad?', adMoves: '+5 moves (ad)', giveUp: 'Give up',
      levelDone: 'Level {n} complete!', levelLost: 'Level {n} failed', scoreLine: '{s} points · {m} moves left', starsLine: 'Stars: {s}', lifeLost: 'One life lost – {n} left.', bonus: 'Bonus moves!', shuffled: 'No moves left – reshuffled', vine: 'The vine is growing!',
      earnedHammer: 'Booster earned: Hammer', earnedPack: 'Boosters earned: Shuffle & +5 moves', noBooster: 'No booster left – keep playing to earn more', resume: 'Level resumed', chapter: 'Berry Woods',
      piece0: 'Blueberry', piece1: 'Raspberry', piece2: 'Acorn', piece3: 'Rosehip', piece4: 'Blackberry', piece5: 'Chestnut', seed: 'Seed',
      combo: 'Nice!|Super!|Fantastic!|Incredible!|Legendary!',
      rules: `<p><b>Swap</b> two neighbouring berries to line up at least three of a kind. Every level has a goal and a limited number of moves.</p>
<ul><li><b>4 in a row</b> → striped berry: clears a row or column.</li><li><b>L or T</b> → bomb berry: blasts 3×3.</li><li><b>5 in a row</b> → rainbow berry: removes every berry of one colour. Combine two specials for huge effects.</li>
<li><b>Smog</b> lies under the berries – collect berries on top of it to clear it.</li><li><b>Ice</b> locks berries: 1–2 hits free them.</li><li><b>Stones</b> need matches right next to them.</li><li><b>Vines</b> grow every move unless you remove one.</li><li><b>Seeds</b> fall down when you clear the space below.</li></ul>
<p>Leftover moves turn into bonus berries at the end. Lives refill every 5 minutes – or instantly via an ad.</p>`
    },
    ru: {
      map: 'Карта', play: 'Играть', level: 'Уровень', lives: 'Жизни', nextLife: 'Жизнь через {t}', refill: 'Восполнить жизни (реклама)', noLives: 'Жизни закончились', noLivesSub: 'Подожди немного или посмотри рекламу, чтобы восполнить все жизни.',
      goals: 'Цели', moves: 'Ходы', collect: 'Собери {n}×', smog: 'Разгони смог', smogN: 'Клеток со смогом: {n}', seeds: 'Опусти семена вниз: {n}', score: 'Набери очков: {n}',
      hammer: 'Молоток', shuffle: 'Смешать', plus5: '+5 ходов', hammerHint: 'Нажми на ягоду, которую нужно убрать', outOfMoves: 'Ходы закончились!', outSub: 'Не хватает ещё {n}. +5 ходов за рекламу?', adMoves: '+5 ходов (реклама)', giveUp: 'Сдаться',
      levelDone: 'Уровень {n} пройден!', levelLost: 'Уровень {n} не пройден', scoreLine: 'Очки: {s} · ходов осталось: {m}', starsLine: 'Звёзды: {s}', lifeLost: 'Потеряна жизнь — осталось {n}.', bonus: 'Бонусные ходы!', shuffled: 'Ходов нет — поле перемешано', vine: 'Лиана растёт!',
      earnedHammer: 'Бустер получен: молоток', earnedPack: 'Бустеры получены: перемешать и +5 ходов', noBooster: 'Бустеров нет — играй дальше, чтобы заработать', resume: 'Уровень продолжен', chapter: 'Ягодный лес',
      piece0: 'Голубика', piece1: 'Малина', piece2: 'Жёлудь', piece3: 'Шиповник', piece4: 'Ежевика', piece5: 'Каштан', seed: 'Семечко',
      combo: 'Хорошо!|Супер!|Фантастика!|Невероятно!|Легендарно!',
      rules: `<p><b>Меняй</b> две соседние ягоды местами, чтобы собрать три и больше одинаковых в ряд. У каждого уровня своя цель и ограниченное число ходов.</p>
<ul><li><b>4 в ряд</b> → полосатая ягода: очищает строку или столбец.</li><li><b>L или T</b> → ягода-бомба: взрывает 3×3.</li><li><b>5 в ряд</b> → радужная ягода: убирает все ягоды одного цвета. Соединяй две особые ягоды для мощных эффектов.</li>
<li><b>Смог</b> лежит под ягодами — собирай ягоды на нём, чтобы его разогнать.</li><li><b>Лёд</b> держит ягоды: 1–2 попадания освобождают.</li><li><b>Камни</b> нужно разбивать совпадениями рядом с ними.</li><li><b>Лианы</b> растут каждый ход, если ни одну не убрать.</li><li><b>Семена</b> падают вниз, когда под ними освобождается место.</li></ul>
<p>Оставшиеся ходы в конце превращаются в бонусные ягоды. Жизни восстанавливаются каждые 5 минут — или сразу за просмотр рекламы.</p>`
    },
    uk: {
      map: 'Мапа', play: 'Грати', level: 'Рівень', lives: 'Життя', nextLife: 'Життя через {t}', refill: 'Поповнити життя (реклама)', noLives: 'Життя закінчилися', noLivesSub: 'Зачекай трохи або переглянь рекламу, щоб поповнити всі життя.',
      goals: 'Цілі', moves: 'Ходи', collect: 'Збери {n}×', smog: 'Розжени смог', smogN: 'Клітинок зі смогом: {n}', seeds: 'Опусти насіння вниз: {n}', score: 'Набери очок: {n}',
      hammer: 'Молоток', shuffle: 'Змішати', plus5: '+5 ходів', hammerHint: 'Натисни на ягоду, яку треба прибрати', outOfMoves: 'Ходи закінчилися!', outSub: 'Бракує ще {n}. +5 ходів за рекламу?', adMoves: '+5 ходів (реклама)', giveUp: 'Здатися',
      levelDone: 'Рівень {n} пройдено!', levelLost: 'Рівень {n} не пройдено', scoreLine: 'Очки: {s} · ходів залишилось: {m}', starsLine: 'Зірки: {s}', lifeLost: 'Втрачено життя — залишилось {n}.', bonus: 'Бонусні ходи!', shuffled: 'Ходів немає — поле перемішано', vine: 'Ліана росте!',
      earnedHammer: 'Бустер отримано: молоток', earnedPack: 'Бустери отримано: перемішати та +5 ходів', noBooster: 'Бустерів немає — грай далі, щоб заробити', resume: 'Рівень продовжено', chapter: 'Ягідний ліс',
      piece0: 'Чорниця', piece1: 'Малина', piece2: 'Жолудь', piece3: 'Шипшина', piece4: 'Ожина', piece5: 'Каштан', seed: 'Насінина',
      combo: 'Добре!|Супер!|Фантастично!|Неймовірно!|Легендарно!',
      rules: `<p><b>Міняй</b> дві сусідні ягоди місцями, щоб зібрати три й більше однакових у ряд. Кожен рівень має свою ціль і обмежену кількість ходів.</p>
<ul><li><b>4 в ряд</b> → смугаста ягода: очищає рядок або стовпчик.</li><li><b>L або T</b> → ягода-бомба: вибухає 3×3.</li><li><b>5 в ряд</b> → райдужна ягода: прибирає всі ягоди одного кольору. Поєднуй дві особливі ягоди для потужних ефектів.</li>
<li><b>Смог</b> лежить під ягодами — збирай ягоди на ньому, щоб його розігнати.</li><li><b>Лід</b> тримає ягоди: 1–2 влучання звільняють.</li><li><b>Каміння</b> треба розбивати збігами поруч із ним.</li><li><b>Ліани</b> ростуть щоходу, якщо жодну не прибрати.</li><li><b>Насіння</b> падає донизу, коли під ним звільняється місце.</li></ul>
<p>Невикористані ходи наприкінці перетворюються на бонусні ягоди. Життя відновлюються кожні 5 хвилин — або одразу за перегляд реклами.</p>`
    }
  });

  // v0.9 strings (the v0.8 table above stays the fallback for its keys).
  const STRX = Kit.strings({
    de: {
      goalSmog: 'Smog', goalSeeds: 'Samen nach unten', tapSkip: 'Tippen zum Überspringen', piece4: 'Holunder', bonusTime: 'Bonus-Zeit!', cascade: 'Kaskade', goalsTitle: 'Deine Ziele', start: 'Los geht’s!', boosters: 'Booster zum Start',
      preS: 'Streifen', preB: 'Bündel', preR: 'Regenbogen', getOne: 'Gratis per Anzeige', menu: 'Menü', resumeBtn: 'Weiterspielen', toMap: 'Zur Karte',
      tut1: 'Zieh die Beere nach oben – 4 in einer Reihe ergeben eine Streifenbeere!', tut1b: 'Jetzt tausche die Streifenbeere – sie räumt eine ganze Reihe ab!',
      tut2: 'Bilde ein T – daraus wird ein leuchtendes Beerenbündel!', tut2b: 'Tausche das Bündel – BUMM! Es sprengt alles rundherum.',
      tut3: 'Tausche zwei Spezialbeeren miteinander – das gibt eine Riesen-Explosion!', tutFree: 'Super! Jetzt du – erfülle die Ziele.',
      newFog: 'Neu: Smog. Bilde Matches auf den Smogfeldern, um ihn zu vertreiben.', newSeed: 'Neu: Samen. Räum den Weg frei, bis sie unten ankommen.', newIce: 'Neu: Eis. Matches daneben oder darauf brechen es auf.',
      newStone: 'Neu: Steine. Bilde Matches direkt daneben.', newVine: 'Neu: Ranken. Sie wachsen jeden Zug – entferne sie schnell!',
      loading: 'Der Wald erwacht …', loadFail: 'Die Grafik konnte nicht geladen werden. Prüfe die Internetverbindung.', retry: 'Erneut versuchen', winTitle: 'Geschafft!', score: 'Punkte',
      failTitle: 'Keine Züge mehr!', failMissing: 'Es fehlt nur noch:', plus5ad: '+5 Züge', plus5sub: 'Anzeige ansehen und weiterspielen', moves: 'Züge', goalsDone: 'Alle Ziele erreicht!'
    },
    en: {
      goalSmog: 'Smog', goalSeeds: 'Seeds to the bottom', tapSkip: 'Tap to skip', piece4: 'Elderberry', bonusTime: 'Bonus time!', cascade: 'Cascade', goalsTitle: 'Your goals', start: 'Let’s go!', boosters: 'Starting boosters',
      preS: 'Striped', preB: 'Bundle', preR: 'Rainbow', getOne: 'Free for an ad', menu: 'Menu', resumeBtn: 'Resume', toMap: 'To the map',
      tut1: 'Drag the berry up – 4 in a row make a striped berry!', tut1b: 'Now swap the striped berry – it clears a whole line!',
      tut2: 'Make a T shape – it turns into a glowing berry bundle!', tut2b: 'Swap the bundle – BOOM! It blasts everything around it.',
      tut3: 'Swap two special berries with each other for a giant blast!', tutFree: 'Great! Your turn – complete the goals.',
      newFog: 'New: smog. Make matches on smog tiles to clear it.', newSeed: 'New: seeds. Clear the way until they reach the bottom.', newIce: 'New: ice. Matches on or next to it break it.',
      newStone: 'New: stones. Make matches right next to them.', newVine: 'New: vines. They grow every move – remove them fast!',
      loading: 'The forest wakes up …', loadFail: 'The graphics could not be loaded. Check your internet connection.', retry: 'Try again', winTitle: 'Well done!', score: 'Score',
      failTitle: 'Out of moves!', failMissing: 'Still missing:', plus5ad: '+5 moves', plus5sub: 'Watch an ad and keep playing', moves: 'Moves', goalsDone: 'All goals reached!'
    },
    ru: {
      goalSmog: 'Смог', goalSeeds: 'Семена вниз', tapSkip: 'Нажми, чтобы пропустить', piece4: 'Бузина', bonusTime: 'Бонус-время!', cascade: 'Каскад', goalsTitle: 'Твои цели', start: 'Поехали!', boosters: 'Бустеры на старт',
      preS: 'Полоски', preB: 'Узелок', preR: 'Радуга', getOne: 'Бесплатно за рекламу', menu: 'Меню', resumeBtn: 'Продолжить', toMap: 'На карту',
      tut1: 'Потяни ягоду вверх — 4 в ряд дают полосатую ягоду!', tut1b: 'Теперь поменяй полосатую ягоду — она очистит целый ряд!',
      tut2: 'Собери букву Т — получится светящийся ягодный узелок!', tut2b: 'Поменяй узелок — БУМ! Он взрывает всё вокруг.',
      tut3: 'Поменяй две особые ягоды друг с другом — будет гигантский взрыв!', tutFree: 'Отлично! Теперь сам — выполни цели.',
      newFog: 'Новое: смог. Собирай совпадения на клетках со смогом, чтобы его разогнать.', newSeed: 'Новое: семена. Расчищай путь, пока они не окажутся внизу.', newIce: 'Новое: лёд. Совпадения на нём или рядом раскалывают его.',
      newStone: 'Новое: камни. Собирай совпадения прямо рядом с ними.', newVine: 'Новое: лианы. Они растут каждый ход — убирай их быстрее!',
      loading: 'Лес просыпается …', loadFail: 'Не удалось загрузить графику. Проверь подключение к интернету.', retry: 'Повторить', winTitle: 'Получилось!', score: 'Очки',
      failTitle: 'Ходы закончились!', failMissing: 'Осталось совсем немного:', plus5ad: '+5 ходов', plus5sub: 'Посмотри рекламу и играй дальше', moves: 'Ходы', goalsDone: 'Все цели выполнены!'
    },
    uk: {
      goalSmog: 'Смог', goalSeeds: 'Насіння вниз', tapSkip: 'Натисни, щоб пропустити', piece4: 'Бузина', bonusTime: 'Бонус-час!', cascade: 'Каскад', goalsTitle: 'Твої цілі', start: 'Уперед!', boosters: 'Бустери на старт',
      preS: 'Смужки', preB: 'Вузлик', preR: 'Веселка', getOne: 'Безкоштовно за рекламу', menu: 'Меню', resumeBtn: 'Продовжити', toMap: 'До мапи',
      tut1: 'Потягни ягоду вгору — 4 в ряд дають смугасту ягоду!', tut1b: 'Тепер поміняй смугасту ягоду — вона очистить цілий ряд!',
      tut2: 'Склади літеру Т — вийде сяйливий ягідний вузлик!', tut2b: 'Поміняй вузлик — БУМ! Він підриває все довкола.',
      tut3: 'Поміняй дві особливі ягоди між собою — буде велетенський вибух!', tutFree: 'Чудово! Тепер ти — виконай цілі.',
      newFog: 'Нове: смог. Збирай збіги на клітинках зі смогом, щоб його розігнати.', newSeed: 'Нове: насіння. Розчищай шлях, доки воно не опиниться внизу.', newIce: 'Нове: лід. Збіги на ньому або поруч розколюють його.',
      newStone: 'Нове: каміння. Збирай збіги просто поруч із ним.', newVine: 'Нове: ліани. Вони ростуть щоходу — прибирай їх швидше!',
      loading: 'Ліс прокидається …', loadFail: 'Не вдалося завантажити графіку. Перевір підключення до інтернету.', retry: 'Спробувати ще', winTitle: 'Вийшло!', score: 'Очки',
      failTitle: 'Ходи закінчилися!', failMissing: 'Залишилося зовсім трохи:', plus5ad: '+5 ходів', plus5sub: 'Переглянь рекламу і грай далі', moves: 'Ходи', goalsDone: 'Усі цілі виконано!'
    }
  });
  const STR = (k, v) => { const r = STRX(k, v); return r === k ? STR0(k, v) : r; };

  /* ---------- sound: v0.9 event names, mapped to the old bank if the new engine is not there ---------- */
  const SND_OLD = { swap: 'whoosh', swap_fail: 'bad', land: 'drop', select: 'tap', deselect: 'tap', special_create: 'bell', special_blast: 'zap', bomb: 'shatter', rainbow: 'rare',
    lightning: 'zap', shock: 'rumble', combo_voice: 'fanfare', win_big: 'win', lose: 'gameover', ui_tap: 'tap', ui_open: 'open', ui_close: 'close', ui_back: 'back', ui_error: 'bad',
    ui_toggle: 'toggle', coins: 'coin', gem: 'harvest', unlock: 'levelup', clear_line: 'zap', countdown_tick: 'tick', warning: 'alarm', boost: 'buy', bubble_pop: 'pop' };
  function makeSound(ctx) {
    const last = {};
    return (name, o) => {
      const t = performance.now(); if (last[name] && t - last[name] < 45) return; last[name] = t;
      const bank = window.Snd && Snd.bank;
      if (!bank || bank.swap || bank.special_create) { ctx.sound(name, o || {}); return; }
      const n = bank[name] ? name : (SND_OLD[name] || name);
      ctx.sound(n, o ? (o.combo || o.step || o.i || o.level || undefined) : undefined);
    };
  }

  /* =====================================================================
     Texture painting — Canvas 2D, baked once per size into Pixi textures
     ===================================================================== */
  const TAU = Math.PI * 2;
  const A11Y = { big: false, hc: false }; // set from ctx.a11y at mount/layout
  function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h == null ? w : h)); return c; }
  // Blurred fill via the shadow-offset trick (works without ctx.filter, e.g. in Safari).
  function blurred(g, path, color, blur, dx = 0, dy = 0) {
    const OFF = 6000; g.save(); g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = OFF + dx; g.shadowOffsetY = dy;
    g.translate(-OFF, 0); path(g); g.fillStyle = '#000'; g.fill(); g.restore();
  }
  const E = (cx, cy, rx, ry, rot = 0) => g => { g.beginPath(); g.ellipse(cx, cy, Math.max(.1, rx), Math.max(.1, ry), rot, 0, TAU); };
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function starPath(g, x, y, ro, ri, n = 5, rot = -Math.PI / 2) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, d = i % 2 ? ri : ro; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }
  function prng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Glossy body: coloured soft shadow, base gradient, details, inner shading, bounce light, rim, outline, specular.
  function glossy(g, path, P, cx, cy, R, o = {}) {
    if (o.shadow !== false) blurred(g, path, P.sh, R * .3, 0, R * .17);
    // light outer rim so the pieces read on the dark felt (stronger in high contrast)
    g.save(); path(g); g.lineWidth = R * (A11Y.hc ? .2 : .13); g.strokeStyle = A11Y.hc ? 'rgba(255,255,255,.95)' : 'rgba(255,250,232,.6)'; g.stroke(); g.restore();
    g.save(); path(g); g.clip();
    const gr = g.createRadialGradient(cx - R * .38, cy - R * .45, R * .04, cx - R * .05, cy, R * 1.2);
    gr.addColorStop(0, P.l); gr.addColorStop(.52, P.m); gr.addColorStop(1, P.d);
    g.fillStyle = gr; g.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
    if (o.detail) o.detail(g);
    const sh = g.createRadialGradient(cx - R * .25, cy - R * .3, R * .5, cx, cy, R * 1.3);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.26)');
    g.fillStyle = sh; g.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
    blurred(g, E(cx + R * .12, cy + R * (o.bounceY || 1.02), R * .78, R * .34), P.rim, R * .26);
    g.restore();
    g.save(); path(g); g.clip(); g.lineWidth = R * .09;
    const rg = g.createLinearGradient(0, cy - R, 0, cy + R * .2); rg.addColorStop(0, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = rg; g.stroke(); g.restore();
    g.save(); path(g); g.lineWidth = Math.max(1, R * (A11Y.hc ? .07 : .04)); g.strokeStyle = A11Y.hc ? '#000' : P.ol; g.stroke(); g.restore();
    if (o.spec !== false) {
      const sx = cx + R * (o.sx != null ? o.sx : -.34), sy = cy + R * (o.sy != null ? o.sy : -.46), ss = o.ss || 1;
      blurred(g, E(sx, sy, R * .32 * ss, R * .19 * ss, -.55), 'rgba(255,255,255,.72)', R * .1);
      g.fillStyle = 'rgba(255,255,255,.95)'; E(sx - R * .07, sy - R * .03, R * .075, R * .048, -.55)(g); g.fill();
    }
  }
  function sphere(g, x, y, r, P, spec = true) {
    const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r * 1.08);
    gr.addColorStop(0, P.l); gr.addColorStop(.5, P.m); gr.addColorStop(1, P.d);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    if (spec) { g.fillStyle = 'rgba(255,255,255,.75)'; E(x - r * .35, y - r * .42, r * .3, r * .18, -.6)(g); g.fill(); }
  }
  function leaf(g, x, y, len, wid, ang, c1, c2) {
    g.save(); g.translate(x, y); g.rotate(ang);
    const gr = g.createLinearGradient(0, -wid, 0, wid); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -wid, len, 0); g.quadraticCurveTo(len * .5, wid, 0, 0); g.fill();
    g.strokeStyle = 'rgba(20,60,10,.5)'; g.lineWidth = Math.max(.6, wid * .1); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = Math.max(.6, wid * .12); g.beginPath(); g.moveTo(len * .1, 0); g.lineTo(len * .85, 0); g.stroke();
    g.restore();
  }

  // The six pieces. S = canvas size; the piece fills ~80 % with room for its shadow.
  function paintPiece(g, t, S) {
    const P = PAL[t], cx = S / 2, cy = S * .47, R = S * .355;
    if (t === 0) { // blueberry: round, dusty bloom, five-point crown
      const path = E(cx, cy + R * .04, R * .93, R * .9);
      glossy(g, path, P, cx, cy, R, { detail(g) {
        const rnd = prng(7); g.fillStyle = 'rgba(220,235,255,.10)';
        for (let i = 0; i < 70; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (.02 + rnd() * .03), 0, TAU); g.fill(); }
      } });
      const kx = cx + R * .05, ky = cy - R * .6;
      blurred(g, g => starPath(g, kx, ky + R * .03, R * .3, R * .14), 'rgba(0,0,30,.45)', R * .06);
      const cg = g.createLinearGradient(kx, ky - R * .3, kx, ky + R * .3); cg.addColorStop(0, '#3a4fa8'); cg.addColorStop(1, '#0d1648');
      g.fillStyle = cg; starPath(g, kx, ky, R * .29, R * .13); g.fill();
      g.strokeStyle = 'rgba(170,195,255,.55)'; g.lineWidth = R * .025; g.stroke();
      g.fillStyle = '#070c2c'; E(kx, ky, R * .1, R * .08)(g); g.fill();
      g.fillStyle = 'rgba(200,215,255,.5)'; E(kx - R * .03, ky - R * .03, R * .04, R * .025)(g); g.fill();
    } else if (t === 1) { // raspberry: rounded cone of glossy drupelets, green calyx
      const path = g => { g.beginPath(); g.moveTo(cx, cy + R * 1.0);
        g.bezierCurveTo(cx - R * .6, cy + R * .96, cx - R * 1.0, cy + R * .2, cx - R * .93, cy - R * .32);
        g.bezierCurveTo(cx - R * .86, cy - R * .86, cx + R * .86, cy - R * .86, cx + R * .93, cy - R * .32);
        g.bezierCurveTo(cx + R * 1.0, cy + R * .2, cx + R * .6, cy + R * .96, cx, cy + R * 1.0); g.closePath(); };
      glossy(g, path, P, cx, cy, R, { spec: false, detail(g) {
        const r = R * .19;
        for (let row = 0; row < 7; row++) { const y = cy - R * .66 + row * R * .29, off = row % 2 ? r : 0;
          for (let x = cx - R * 1.1 + off; x < cx + R * 1.1; x += r * 2) {
            g.fillStyle = 'rgba(70,0,20,.35)'; g.beginPath(); g.arc(x, y + r * .15, r * 1.02, 0, TAU); g.fill();
            sphere(g, x, y, r * .92, { l: '#ffd0e0', m: P.m, d: '#9a0c3e' }, false);
            g.fillStyle = 'rgba(255,255,255,.55)'; E(x - r * .32, y - r * .38, r * .28, r * .17, -.6)(g); g.fill();
          } }
      } });
      blurred(g, E(cx - R * .35, cy - R * .4, R * .25, R * .14, -.5), 'rgba(255,255,255,.55)', R * .12);
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * .5; leaf(g, cx, cy - R * .7, R * .42, R * .13, a + Math.PI, '#8fd65a', '#2f7a2a'); }
      g.fillStyle = '#3d8a2e'; rrect(g, cx - R * .05, cy - R * 1.02, R * .1, R * .3, R * .05); g.fill();
    } else if (t === 2) { // acorn: glossy green-gold nut, textured scaly cap and stem
      const nut = g => { g.beginPath(); g.moveTo(cx - R * .74, cy - R * .12);
        g.bezierCurveTo(cx - R * .8, cy + R * .55, cx - R * .3, cy + R * .98, cx, cy + R * 1.04);
        g.bezierCurveTo(cx + R * .3, cy + R * .98, cx + R * .8, cy + R * .55, cx + R * .74, cy - R * .12); g.closePath(); };
      glossy(g, nut, P, cx, cy + R * .2, R * .9, { sx: -.35, sy: .1, detail(g) {
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = R * .03;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * R * .22, cy); g.quadraticCurveTo(cx + i * R * .3, cy + R * .6, cx + i * R * .08, cy + R * 1.0); g.stroke(); }
      } });
      g.fillStyle = '#5a3a12'; E(cx, cy + R * 1.04, R * .06, R * .05)(g); g.fill();
      const cap = g => { g.beginPath(); g.moveTo(cx - R * .98, cy - R * .02);
        g.bezierCurveTo(cx - R * 1.02, cy - R * .78, cx - R * .45, cy - R * .98, cx, cy - R * .98);
        g.bezierCurveTo(cx + R * .45, cy - R * .98, cx + R * 1.02, cy - R * .78, cx + R * .98, cy - R * .02);
        for (let i = 0; i < 8; i++) { const x = cx + R * .98 - i * R * .245; g.quadraticCurveTo(x - R * .12, cy + R * .16, x - R * .245, cy - R * .02); }
        g.closePath(); };
      glossy(g, cap, { l: '#e7b57a', m: '#9a6230', d: '#4a2a0e', sh: 'rgba(60,30,5,.5)', rim: 'rgba(255,210,150,.6)', ol: 'rgba(40,20,4,.7)' }, cx, cy - R * .45, R * .75, { spec: false, detail(g) {
        for (let row = 0; row < 6; row++) { const y = cy - R * .92 + row * R * .17, off = row % 2 ? R * .1 : 0;
          for (let x = cx - R * 1.1 + off; x < cx + R * 1.1; x += R * .2) {
            g.fillStyle = 'rgba(40,18,2,.45)'; g.beginPath(); g.moveTo(x - R * .1, y); g.quadraticCurveTo(x, y + R * .2, x + R * .1, y); g.closePath(); g.fill();
            g.strokeStyle = 'rgba(255,220,170,.35)'; g.lineWidth = R * .025; g.beginPath(); g.moveTo(x - R * .08, y + R * .02); g.quadraticCurveTo(x, y + R * .14, x + R * .08, y + R * .02); g.stroke();
          } }
      } });
      blurred(g, E(cx - R * .4, cy - R * .7, R * .22, R * .08, -.3), 'rgba(255,240,210,.45)', R * .08);
      const sg = g.createLinearGradient(cx, cy - R * 1.3, cx, cy - R * .9); sg.addColorStop(0, '#8a5a2a'); sg.addColorStop(1, '#3e220a');
      g.fillStyle = sg; g.beginPath(); g.moveTo(cx - R * .07, cy - R * .92); g.quadraticCurveTo(cx - R * .05, cy - R * 1.2, cx + R * .12, cy - R * 1.3); g.lineTo(cx + R * .16, cy - R * 1.22); g.quadraticCurveTo(cx + R * .06, cy - R * 1.12, cx + R * .07, cy - R * .92); g.closePath(); g.fill();
    } else if (t === 3) { // rosehip: tall glossy oval, dark spiky sepals
      const path = g => { g.beginPath(); g.moveTo(cx, cy - R * .78);
        g.bezierCurveTo(cx + R * .55, cy - R * .78, cx + R * .78, cy - R * .1, cx + R * .7, cy + R * .45);
        g.bezierCurveTo(cx + R * .62, cy + R * .95, cx - R * .62, cy + R * .95, cx - R * .7, cy + R * .45);
        g.bezierCurveTo(cx - R * .78, cy - R * .1, cx - R * .55, cy - R * .78, cx, cy - R * .78); g.closePath(); };
      glossy(g, path, P, cx, cy + R * .08, R * .9, { sx: -.38, sy: -.35, ss: 1.1, detail(g) {
        const rnd = prng(3); g.fillStyle = 'rgba(255,230,180,.35)';
        for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(cx + (rnd() - .5) * R * 1.1, cy + (rnd() - .3) * R * 1.2, R * .025, 0, TAU); g.fill(); }
      } });
      g.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .42, len = R * (.42 + (i % 2) * .12);
        g.strokeStyle = i % 2 ? '#2f3d14' : '#4a5a1c'; g.lineWidth = R * .07;
        g.beginPath(); g.moveTo(cx, cy - R * .7); g.quadraticCurveTo(cx + Math.cos(a) * len * .4, cy - R * .7 + Math.sin(a) * len * .7, cx + Math.cos(a) * len, cy - R * .7 + Math.sin(a) * len); g.stroke(); }
      g.fillStyle = '#26300c'; E(cx, cy - R * .72, R * .14, R * .07)(g); g.fill();
    } else if (t === 4) { // elderberry: hanging triangle of small glossy berries on stems
      const rb = R * .27, rows = [[-1.5, -.5, .5, 1.5], [-1, 0, 1], [-.5, .5], [0]], pts = [];
      rows.forEach((xs, i) => xs.forEach(x => pts.push([cx + x * rb * 1.86, cy - R * .38 + i * R * .44])));
      g.strokeStyle = '#6a2a3c'; g.lineWidth = R * .05; g.lineCap = 'round';
      for (const [x, y] of pts) { g.beginPath(); g.moveTo(cx, cy - R * 1.0); g.quadraticCurveTo((cx + x) / 2, cy - R * .8, x, y - rb * .6); g.stroke(); }
      blurred(g, g => { g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + rb, y); g.arc(x, y, rb, 0, TAU); } }, P.sh, R * .25, 0, R * .16);
      for (const [x, y] of pts) {
        glossy(g, E(x, y, rb, rb), P, x, y, rb, { shadow: false, spec: false });
        g.fillStyle = 'rgba(255,255,255,.85)'; E(x - rb * .35, y - rb * .4, rb * .3, rb * .18, -.6)(g); g.fill();
        g.fillStyle = 'rgba(30,5,40,.7)'; g.beginPath(); g.arc(x + rb * .05, y + rb * .1, rb * .1, 0, TAU); g.fill();
      }
      leaf(g, cx, cy - R * 1.0, R * .5, R * .16, -.35, '#9be06a', '#2f7a2a');
    } else { // chestnut: wide glossy teardrop, pale base, tuft
      const path = g => { g.beginPath(); g.moveTo(cx, cy - R * .95);
        g.bezierCurveTo(cx + R * .45, cy - R * .85, cx + R * 1.02, cy - R * .12, cx + R * .93, cy + R * .45);
        g.bezierCurveTo(cx + R * .86, cy + R * .96, cx - R * .86, cy + R * .96, cx - R * .93, cy + R * .45);
        g.bezierCurveTo(cx - R * 1.02, cy - R * .12, cx - R * .45, cy - R * .85, cx, cy - R * .95); g.closePath(); };
      glossy(g, path, P, cx, cy, R, { sx: -.38, sy: -.3, ss: 1.15, detail(g) {
        g.strokeStyle = 'rgba(255,220,180,.12)'; g.lineWidth = R * .035;
        for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx + i * R * .05, cy - R * .9); g.quadraticCurveTo(cx + i * R * .33, cy, cx + i * R * .26, cy + R * .7); g.stroke(); }
        const bg = g.createLinearGradient(0, cy + R * .45, 0, cy + R * 1.0); bg.addColorStop(0, '#f5dcb0'); bg.addColorStop(1, '#c9a070');
        g.fillStyle = bg; E(cx, cy + R * .82, R * .9, R * .38)(g); g.fill();
        const rnd = prng(11); g.fillStyle = 'rgba(120,80,40,.35)';
        for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(cx + (rnd() - .5) * R * 1.5, cy + R * (.62 + rnd() * .3), R * .02, 0, TAU); g.fill(); }
      } });
      g.fillStyle = '#e9d29a'; g.beginPath(); g.moveTo(cx - R * .06, cy - R * .9); g.lineTo(cx, cy - R * 1.12); g.lineTo(cx + R * .06, cy - R * .9); g.closePath(); g.fill();
    }
  }
  function paintSeed(g, S) {
    const cx = S / 2, cy = S * .5, R = S * .34;
    const path = g => { g.beginPath(); g.moveTo(cx, cy - R * .5); g.bezierCurveTo(cx + R * .85, cy - R * .2, cx + R * .7, cy + R * .95, cx, cy + R * .95); g.bezierCurveTo(cx - R * .7, cy + R * .95, cx - R * .85, cy - R * .2, cx, cy - R * .5); g.closePath(); };
    glossy(g, path, { l: '#ffe7a8', m: '#d0913e', d: '#6a3c10', sh: 'rgba(120,70,10,.5)', rim: 'rgba(255,230,160,.9)', ol: 'rgba(70,40,5,.6)' }, cx, cy + R * .3, R * .85, { sx: -.3, sy: -.2 });
    g.strokeStyle = '#3f9a32'; g.lineWidth = R * .12; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy - R * .45); g.quadraticCurveTo(cx + R * .05, cy - R * .8, cx - R * .08, cy - R * 1.0); g.stroke();
    leaf(g, cx - R * .06, cy - R * .88, R * .5, R * .17, -2.6, '#b6ee7a', '#2f8a2a'); leaf(g, cx, cy - R * .78, R * .48, R * .16, -.5, '#b6ee7a', '#2f8a2a');
  }
  // Bomb: a glowing wrapped bundle in the piece colour with a mini berry on the front.
  function paintBundle(g, t, S, pieceCv) {
    const P = PAL[t], cx = S / 2, cy = S * .5, R = S * .36;
    const path = g => { g.beginPath(); g.moveTo(cx - R * .28, cy - R * .5); g.bezierCurveTo(cx - R * 1.08, cy - R * .38, cx - R * 1.08, cy + R * .95, cx, cy + R * .95);
      g.bezierCurveTo(cx + R * 1.08, cy + R * .95, cx + R * 1.08, cy - R * .38, cx + R * .28, cy - R * .5); g.closePath(); };
    glossy(g, path, P, cx, cy + R * .2, R * .95, { sx: -.45, sy: -.25, detail(g) {
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = R * .06; g.lineCap = 'round';
      for (const k of [-.6, -.25, .25, .6]) { g.beginPath(); g.moveTo(cx + k * R * .4, cy - R * .45); g.quadraticCurveTo(cx + k * R * 1.3, cy + R * .2, cx + k * R * .9, cy + R * .85); g.stroke(); }
      const dots = prng(t + 5); g.fillStyle = 'rgba(255,255,255,.25)';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(cx + (dots() - .5) * R * 1.4, cy + (dots() - .1) * R * .9, R * .05, 0, TAU); g.fill(); }
    } });
    const fr = g => { g.beginPath(); g.moveTo(cx - R * .25, cy - R * .5); g.lineTo(cx - R * .55, cy - R * .95); g.quadraticCurveTo(cx - R * .3, cy - R * .8, cx - R * .15, cy - R * 1.05); g.quadraticCurveTo(cx, cy - R * .85, cx + R * .15, cy - R * 1.05); g.quadraticCurveTo(cx + R * .3, cy - R * .8, cx + R * .55, cy - R * .95); g.lineTo(cx + R * .25, cy - R * .5); g.closePath(); };
    glossy(g, fr, P, cx, cy - R * .78, R * .45, { shadow: false, spec: false });
    const tw = g.createLinearGradient(0, cy - R * .62, 0, cy - R * .4); tw.addColorStop(0, '#fff1b8'); tw.addColorStop(1, '#c98f24');
    g.fillStyle = tw; rrect(g, cx - R * .42, cy - R * .62, R * .84, R * .2, R * .1); g.fill(); g.strokeStyle = 'rgba(90,50,0,.6)'; g.lineWidth = R * .04; g.stroke();
    g.fillStyle = '#ffd766'; E(cx + R * .48, cy - R * .62, R * .22, R * .12, -.6)(g); g.fill(); g.stroke(); E(cx + R * .5, cy - R * .36, R * .2, R * .1, .7)(g); g.fill(); g.stroke();
    if (pieceCv) { g.save(); g.globalAlpha = .96; g.drawImage(pieceCv, cx - R * .58, cy - R * .22, R * 1.16, R * 1.16); g.restore(); }
    g.fillStyle = '#fff'; starPath(g, cx - R * .62, cy + R * .1, R * .14, R * .04, 4, 0); g.fill();
  }
  function paintRainbow(g, S) {
    const cx = S / 2, cy = S * .49, R = S * .35;
    blurred(g, E(cx, cy, R, R), 'rgba(120,60,200,.45)', R * .3, 0, R * .16);
    g.save(); E(cx, cy, R, R)(g); g.clip();
    if (g.createConicGradient) { const cg = g.createConicGradient(-Math.PI / 2, cx, cy); RAINBOW.forEach((c, i) => cg.addColorStop(i / 6, c)); cg.addColorStop(1, RAINBOW[0]); g.fillStyle = cg; g.fillRect(0, 0, S, S); }
    else RAINBOW.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 1.2, i * TAU / 6, (i + 1) * TAU / 6); g.fill(); });
    const wg = g.createRadialGradient(cx - R * .2, cy - R * .25, 0, cx, cy, R); wg.addColorStop(0, 'rgba(255,255,255,.95)'); wg.addColorStop(.35, 'rgba(255,255,255,.35)'); wg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = wg; g.fillRect(0, 0, S, S);
    const sh = g.createRadialGradient(cx - R * .2, cy - R * .3, R * .5, cx, cy, R * 1.25); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(40,0,80,.45)');
    g.fillStyle = sh; g.fillRect(0, 0, S, S);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = R * .07; E(cx, cy, R * .97, R * .97)(g); g.stroke();
    blurred(g, E(cx - R * .35, cy - R * .45, R * .34, R * .2, -.55), 'rgba(255,255,255,.85)', R * .1);
    g.fillStyle = '#fff'; starPath(g, cx + R * .35, cy + R * .3, R * .16, R * .04, 4, 0); g.fill(); starPath(g, cx - R * .1, cy + R * .1, R * .1, R * .03, 4, .4); g.fill();
  }
  function paintStripes(g, S, dir, phase) { // light stripes; two phases are cross-faded so they seem to flow
    const cx = S / 2, cy = S * .47, R = S * .34;
    g.save(); E(cx, cy, R * 1.02, R * 1.02)(g); g.clip();
    for (let i = -3; i <= 3; i++) {
      const o = (i + phase * .5) * R * .52;
      const draw = (w, a) => { g.fillStyle = `rgba(255,255,255,${a})`; if (dir === 'h') g.fillRect(cx - R * 1.2, cy + o - w / 2, R * 2.4, w); else g.fillRect(cx + o - w / 2, cy - R * 1.2, w, R * 2.4); };
      draw(R * .2, .28); draw(R * .1, .8);
    }
    g.restore();
  }
  function paintSheen(g, S) {
    const cx = S / 2, cy = S / 2, R = S * .34;
    g.save(); E(cx, cy, R, R)(g); g.clip();
    blurred(g, g => { g.beginPath(); g.arc(cx, cy, R * .82, -1.9, -.4); g.arc(cx, cy, R * .55, -.4, -1.9, true); g.closePath(); }, 'rgba(255,255,255,.9)', R * .12);
    g.restore();
  }
  function paintGlow(g, S) {
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  // Obstacles (cell sized).
  function paintFog(g, S, lv, v) {
    const rnd = prng(17 + v * 31 + lv * 7), c = S / 2;
    const base = lv > 1 ? 'rgba(78,62,112,.85)' : 'rgba(140,128,172,.7)';
    for (let i = 0; i < 7; i++) { const a = rnd() * TAU, d = rnd() * S * .18, r = S * (.2 + rnd() * .1); blurred(g, E(c + Math.cos(a) * d, c + Math.sin(a) * d, r, r * .85), base, S * .09); }
    for (let i = 0; i < 4; i++) { const a = rnd() * TAU, d = rnd() * S * .16, r = S * (.09 + rnd() * .07); blurred(g, E(c - S * .06 + Math.cos(a) * d, c - S * .08 + Math.sin(a) * d, r, r * .7), lv > 1 ? 'rgba(200,185,235,.38)' : 'rgba(240,235,255,.45)', S * .05); }
  }
  function paintIce(g, S, lv) {
    const p = S * .05, w = S - p * 2, r = S * .2;
    g.save(); rrect(g, p, p, w, w, r); g.clip();
    const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, lv > 1 ? 'rgba(225,246,255,.82)' : 'rgba(225,246,255,.6)'); gr.addColorStop(1, lv > 1 ? 'rgba(110,180,240,.72)' : 'rgba(120,190,245,.45)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const rnd = prng(lv * 13);
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(255,255,255,${.08 + rnd() * .18})`; g.beginPath(); const x = rnd() * S, y = rnd() * S; g.moveTo(x, y); g.lineTo(x + (rnd() - .3) * S * .6, y + (rnd() - .5) * S * .5); g.lineTo(x + (rnd() - .5) * S * .5, y + rnd() * S * .6); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = S * .05; g.lineCap = 'round';
    g.beginPath(); g.moveTo(S * .2, S * .55); g.lineTo(S * .55, S * .2); g.stroke(); g.lineWidth = S * .03; g.beginPath(); g.moveTo(S * .28, S * .75); g.lineTo(S * .75, S * .28); g.stroke();
    if (lv === 1) { g.strokeStyle = 'rgba(30,80,150,.65)'; g.lineWidth = Math.max(1, S * .022);
      g.beginPath(); g.moveTo(S * .5, S * .5); g.lineTo(S * .3, S * .22); g.moveTo(S * .5, S * .5); g.lineTo(S * .82, S * .4); g.lineTo(S * .9, S * .6); g.moveTo(S * .5, S * .5); g.lineTo(S * .42, S * .86); g.moveTo(S * .5, S * .5); g.lineTo(S * .14, S * .6); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(.7, S * .01); g.beginPath(); g.moveTo(S * .51, S * .48); g.lineTo(S * .31, S * .2); g.moveTo(S * .52, S * .49); g.lineTo(S * .83, S * .38); g.stroke(); }
    g.restore();
    rrect(g, p, p, w, w, r); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = S * .035; g.stroke();
    rrect(g, p + S * .04, p + S * .04, w - S * .08, w - S * .08, r * .8); g.strokeStyle = 'rgba(80,150,220,.35)'; g.lineWidth = S * .02; g.stroke();
    g.fillStyle = '#fff'; starPath(g, S * .74, S * .22, S * .08, S * .02, 4, 0); g.fill();
  }
  function paintStone(g, S, lv) {
    const p = S * .06, w = S - p * 2;
    blurred(g, g => rrect(g, p, p + S * .04, w, w, S * .26), 'rgba(0,0,0,.45)', S * .08);
    g.save(); rrect(g, p, p, w, w, S * .26); g.clip();
    const gr = g.createRadialGradient(S * .35, S * .3, S * .05, S * .5, S * .5, S * .75); gr.addColorStop(0, lv > 1 ? '#c8cbd2' : '#d6d0c6'); gr.addColorStop(1, lv > 1 ? '#5c6270' : '#7a7062');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const rnd = prng(lv * 5 + 1);
    for (let i = 0; i < 90; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(rnd() * S, rnd() * S, S * (.008 + rnd() * .02), 0, TAU); g.fill(); }
    if (lv > 1) blurred(g, E(S * .3, S * .82, S * .25, S * .1), 'rgba(80,140,50,.6)', S * .05);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = S * .06; rrect(g, p, p, w, w, S * .26); g.stroke();
    g.restore();
    rrect(g, p, p, w, w, S * .26); g.strokeStyle = 'rgba(30,30,40,.55)'; g.lineWidth = S * .025; g.stroke();
    if (lv === 1) { g.strokeStyle = 'rgba(25,25,30,.75)'; g.lineWidth = S * .03; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(S * .22, S * .18); g.lineTo(S * .45, S * .45); g.lineTo(S * .38, S * .8); g.moveTo(S * .45, S * .45); g.lineTo(S * .8, S * .55); g.lineTo(S * .86, S * .78); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = S * .012; g.beginPath(); g.moveTo(S * .24, S * .16); g.lineTo(S * .47, S * .43); g.lineTo(S * .82, S * .53); g.stroke(); }
  }
  function paintVine(g, S) {
    const p = S * .02;
    g.fillStyle = 'rgba(25,60,25,.45)'; rrect(g, p, p, S - p * 2, S - p * 2, S * .2); g.fill();
    g.lineCap = 'round';
    const stem = (pts, w) => { g.strokeStyle = '#1f4f1c'; g.lineWidth = w * 1.35; g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); g.stroke();
      const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#6cc04a'); gr.addColorStop(1, '#2d7a2a'); g.strokeStyle = gr; g.lineWidth = w; g.stroke();
      g.strokeStyle = 'rgba(220,255,180,.4)'; g.lineWidth = w * .25; g.stroke(); };
    stem([S * .05, S * .9, S * .3, S * .2, S * .7, S * .8, S * .95, S * .12], S * .1);
    stem([S * .1, S * .15, S * .45, S * .35, S * .4, S * .8, S * .9, S * .88], S * .08);
    g.fillStyle = '#d9e8a0'; for (const [x, y, a] of [[.3, .45, -1], [.62, .58, 2], [.75, .3, .5], [.22, .7, 3]]) { g.save(); g.translate(x * S, y * S); g.rotate(a); g.beginPath(); g.moveTo(0, -S * .035); g.lineTo(S * .06, 0); g.lineTo(0, S * .035); g.fill(); g.restore(); }
    for (const [x, y, a, s] of [[.25, .32, -.8, 1], [.62, .45, .6, 1.1], [.78, .72, -.3, .9], [.4, .78, 2.4, .85], [.82, .2, -1.6, .8]]) leaf(g, x * S, y * S, S * .3 * s, S * .12 * s, a, '#a6e070', '#2f7a2a');
  }
  // Particles and UI glyphs.
  function paintDrop(g, S) { const gr = g.createRadialGradient(S * .45, S * .6, 0, S / 2, S * .6, S * .45); gr.addColorStop(0, '#fff'); gr.addColorStop(.6, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(S / 2, S * .05); g.bezierCurveTo(S * .85, S * .5, S * .8, S * .95, S / 2, S * .95); g.bezierCurveTo(S * .2, S * .95, S * .15, S * .5, S / 2, S * .05); g.fill(); }
  function paintSpark(g, S) { blurred(g, g => starPath(g, S / 2, S / 2, S * .45, S * .07, 4, 0), 'rgba(255,255,255,.9)', S * .06); g.fillStyle = '#fff'; starPath(g, S / 2, S / 2, S * .42, S * .06, 4, 0); g.fill(); }
  function paintShard(g, S) { const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = gr; g.beginPath(); g.moveTo(S * .5, S * .05); g.lineTo(S * .95, S * .7); g.lineTo(S * .2, S * .9); g.closePath(); g.fill(); }
  function paintBeam(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.36, 'rgba(255,255,255,.5)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(.64, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const fx = g.createLinearGradient(0, 0, w, 0); fx.addColorStop(0, 'rgba(0,0,0,1)'); fx.addColorStop(.1, 'rgba(0,0,0,0)'); fx.addColorStop(.9, 'rgba(0,0,0,0)'); fx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fx; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }
  function paintRing(g, S) { blurred(g, g => { g.beginPath(); g.arc(S / 2, S / 2, S * .44, 0, TAU); g.arc(S / 2, S / 2, S * .36, 0, TAU, true); }, 'rgba(255,255,255,.95)', S * .04); }
  function paintHand(g, S) { // original pointing-glove tutorial hand
    g.save(); g.translate(S * .5, S * .5); g.rotate(-.35); g.translate(-S * .5, -S * .5);
    const path = g => { g.beginPath(); g.moveTo(S * .42, S * .1); g.quadraticCurveTo(S * .5, S * .04, S * .58, S * .1); g.lineTo(S * .58, S * .45); g.quadraticCurveTo(S * .7, S * .38, S * .76, S * .48); g.quadraticCurveTo(S * .86, S * .46, S * .88, S * .58);
      g.lineTo(S * .86, S * .78); g.quadraticCurveTo(S * .82, S * .95, S * .62, S * .95); g.lineTo(S * .45, S * .95); g.quadraticCurveTo(S * .3, S * .92, S * .22, S * .72); g.lineTo(S * .14, S * .56); g.quadraticCurveTo(S * .14, S * .46, S * .26, S * .5); g.lineTo(S * .42, S * .62); g.closePath(); };
    blurred(g, path, 'rgba(0,0,0,.45)', S * .05, S * .03, S * .04);
    const gr = g.createLinearGradient(S * .2, 0, S * .9, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#d9dcef'); g.fillStyle = gr; path(g); g.fill();
    g.strokeStyle = '#2b2f4a'; g.lineWidth = S * .035; g.lineJoin = 'round'; g.stroke();
    g.strokeStyle = 'rgba(43,47,74,.45)'; g.lineWidth = S * .022; g.beginPath(); g.moveTo(S * .58, S * .45); g.lineTo(S * .6, S * .6); g.moveTo(S * .76, S * .48); g.lineTo(S * .76, S * .62); g.stroke();
    g.fillStyle = '#ffcf4a'; rrect(g, S * .4, S * .84, S * .44, S * .1, S * .04); g.fill(); g.stroke();
    g.restore();
  }
  function paintFox(g, S) { // the map marker: an original little fox with a green scarf
    const cx = S / 2, FUR = { l: '#ffc27a', m: '#f07a22', d: '#9a3a06', sh: 'rgba(120,50,5,.4)', rim: 'rgba(255,210,150,.7)', ol: 'rgba(70,25,0,.7)' };
    blurred(g, E(cx, S * .92, S * .3, S * .06), 'rgba(0,0,0,.4)', S * .04);
    const tail = g => { g.beginPath(); g.moveTo(cx + S * .12, S * .8); g.bezierCurveTo(cx + S * .5, S * .85, cx + S * .5, S * .4, cx + S * .32, S * .3); g.bezierCurveTo(cx + S * .36, S * .5, cx + S * .3, S * .66, cx + S * .1, S * .66); g.closePath(); };
    glossy(g, tail, FUR, cx + S * .3, S * .6, S * .2, { spec: false, shadow: false });
    g.fillStyle = '#fff6ea'; g.beginPath(); g.moveTo(cx + S * .3, S * .3); g.quadraticCurveTo(cx + S * .4, S * .36, cx + S * .38, S * .44); g.quadraticCurveTo(cx + S * .3, S * .42, cx + S * .3, S * .3); g.fill();
    const body = g => { g.beginPath(); g.moveTo(cx, S * .45); g.bezierCurveTo(cx + S * .25, S * .45, cx + S * .26, S * .9, cx, S * .9); g.bezierCurveTo(cx - S * .26, S * .9, cx - S * .25, S * .45, cx, S * .45); g.closePath(); };
    glossy(g, body, FUR, cx, S * .68, S * .22, { spec: false, shadow: false });
    g.fillStyle = '#fff6ea'; E(cx, S * .7, S * .1, S * .16)(g); g.fill();
    g.fillStyle = '#5a2a08'; E(cx - S * .09, S * .89, S * .07, S * .035)(g); g.fill(); E(cx + S * .09, S * .89, S * .07, S * .035)(g); g.fill();
    const head = g => { g.beginPath(); g.moveTo(cx - S * .22, S * .3); g.lineTo(cx - S * .2, S * .06); g.lineTo(cx - S * .07, S * .2); g.quadraticCurveTo(cx, S * .18, cx + S * .07, S * .2); g.lineTo(cx + S * .2, S * .06); g.lineTo(cx + S * .22, S * .3); g.quadraticCurveTo(cx + S * .2, S * .48, cx, S * .52); g.quadraticCurveTo(cx - S * .2, S * .48, cx - S * .22, S * .3); g.closePath(); };
    glossy(g, head, { l: '#ffd090', m: '#f37c24', d: '#a83e08', sh: 'rgba(120,50,5,.4)', rim: 'rgba(255,210,150,.7)', ol: 'rgba(70,25,0,.75)' }, cx, S * .32, S * .22, { shadow: false, sx: -.4, sy: -.3, ss: .7 });
    g.fillStyle = '#3a1404'; g.beginPath(); g.moveTo(cx - S * .2, S * .07); g.lineTo(cx - S * .16, S * .16); g.lineTo(cx - S * .12, S * .13); g.closePath(); g.fill(); g.beginPath(); g.moveTo(cx + S * .2, S * .07); g.lineTo(cx + S * .16, S * .16); g.lineTo(cx + S * .12, S * .13); g.closePath(); g.fill();
    g.fillStyle = '#fff6ea'; g.beginPath(); g.moveTo(cx - S * .2, S * .34); g.quadraticCurveTo(cx - S * .08, S * .34, cx, S * .42); g.quadraticCurveTo(cx + S * .08, S * .34, cx + S * .2, S * .34); g.quadraticCurveTo(cx + S * .16, S * .49, cx, S * .51); g.quadraticCurveTo(cx - S * .16, S * .49, cx - S * .2, S * .34); g.fill();
    g.fillStyle = '#1c1008'; E(cx, S * .43, S * .035, S * .025)(g); g.fill();
    g.strokeStyle = '#1c1008'; g.lineWidth = S * .022; g.lineCap = 'round';
    g.beginPath(); g.arc(cx - S * .085, S * .31, S * .035, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(cx + S * .085, S * .31, S * .035, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.fillStyle = 'rgba(255,120,120,.45)'; E(cx - S * .14, S * .38, S * .03, S * .018)(g); g.fill(); E(cx + S * .14, S * .38, S * .03, S * .018)(g); g.fill();
    g.fillStyle = '#2e7d5b'; rrect(g, cx - S * .13, S * .5, S * .26, S * .055, S * .027); g.fill(); g.beginPath(); g.moveTo(cx + S * .04, S * .53); g.lineTo(cx + S * .12, S * .66); g.lineTo(cx + S * .02, S * .64); g.closePath(); g.fill();
  }
  function paintNode(g, S, kind) { // saga map node discs: 'done' | 'cur' | 'lock'
    const cx = S / 2, cy = S * .48, R = S * .38;
    const P = kind === 'lock' ? { l: '#e9ecf2', m: '#9aa2b2', d: '#4a5162', sh: 'rgba(20,25,40,.45)', rim: 'rgba(255,255,255,.6)', ol: 'rgba(30,35,50,.7)' }
      : kind === 'cur' ? { l: '#ffe9a0', m: '#ffb020', d: '#9a5200', sh: 'rgba(150,80,0,.5)', rim: 'rgba(255,240,180,.9)', ol: 'rgba(90,45,0,.75)' }
        : { l: '#c9f7d2', m: '#3cba67', d: '#14572e', sh: 'rgba(10,70,30,.5)', rim: 'rgba(200,255,210,.9)', ol: 'rgba(8,50,20,.75)' };
    glossy(g, E(cx, cy, R, R * .92), P, cx, cy, R);
    g.save(); E(cx, cy, R * .74, R * .68)(g); g.clip();
    const ig = g.createLinearGradient(0, cy - R, 0, cy + R); ig.addColorStop(0, 'rgba(0,0,0,.28)'); ig.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = ig; g.fillRect(0, 0, S, S);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = S * .02; E(cx, cy, R * .74, R * .68)(g); g.stroke();
  }
  function paintLock(g, S) {
    const cx = S / 2;
    g.strokeStyle = '#3a3f52'; g.lineWidth = S * .1; g.beginPath(); g.arc(cx, S * .42, S * .2, Math.PI, 0); g.stroke();
    const gr = g.createLinearGradient(0, S * .4, 0, S * .9); gr.addColorStop(0, '#ffd45a'); gr.addColorStop(1, '#c98a10');
    g.fillStyle = gr; rrect(g, cx - S * .3, S * .42, S * .6, S * .45, S * .08); g.fill(); g.strokeStyle = '#7a5004'; g.lineWidth = S * .04; g.stroke();
    g.fillStyle = '#5a3a02'; g.beginPath(); g.arc(cx, S * .6, S * .06, 0, TAU); g.fill(); g.fillRect(cx - S * .025, S * .6, S * .05, S * .14);
  }
  function paintStar(g, S, on) {
    const cx = S / 2, cy = S / 2;
    blurred(g, g => starPath(g, cx, cy + S * .04, S * .46, S * .2), on ? 'rgba(160,80,0,.5)' : 'rgba(0,0,0,.35)', S * .06);
    const gr = g.createLinearGradient(0, 0, 0, S); if (on) { gr.addColorStop(0, '#fff3a0'); gr.addColorStop(.5, '#ffc21a'); gr.addColorStop(1, '#e07800'); } else { gr.addColorStop(0, '#d8dce6'); gr.addColorStop(1, '#8a91a2'); }
    g.fillStyle = gr; starPath(g, cx, cy, S * .46, S * .2); g.fill(); g.strokeStyle = on ? '#8a4a00' : '#565c6c'; g.lineWidth = S * .05; g.lineJoin = 'round'; g.stroke();
    if (on) { g.fillStyle = 'rgba(255,255,255,.7)'; E(cx - S * .1, cy - S * .12, S * .1, S * .06, -.5)(g); g.fill(); }
  }
  // Big announcer text: vertical gradient, thick outline, drop shadow, glossy top.
  function paintText(str, size, stops, stroke = '#3a1460') {
    const pad = size * .5, font = `900 ${size}px "Baloo 2","Nunito","Segoe UI",system-ui,sans-serif`;
    const m = cnv(4).getContext('2d'); m.font = font; const w = m.measureText(str).width;
    const c = cnv(w + pad * 2, size * 1.6 + pad), g = c.getContext('2d');
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const x = c.width / 2, y = c.height / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = size * .18; g.shadowOffsetY = size * .1; g.lineWidth = size * .26; g.strokeStyle = stroke; g.strokeText(str, x, y); g.restore();
    const gr = g.createLinearGradient(0, y - size * .5, 0, y + size * .5); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = gr; g.fillText(str, x, y);
    g.lineWidth = size * .035; g.strokeStyle = 'rgba(255,255,255,.6)'; g.strokeText(str, x, y - size * .02);
    return c;
  }

  /* ---------- procedural scenes (used when the AI art is missing) ---------- */
  function tree(g, x, y, s, col, kind) {
    if (kind) { // fir
      g.fillStyle = 'rgba(60,35,15,.9)'; g.fillRect(x - s * .06, y - s * .2, s * .12, s * .3);
      for (let i = 0; i < 3; i++) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - s * (1.15 - i * .28)); g.lineTo(x + s * (.36 + i * .1), y - s * (.45 - i * .25)); g.lineTo(x - s * (.36 + i * .1), y - s * (.45 - i * .25)); g.closePath(); g.fill(); }
    } else {
      g.fillStyle = 'rgba(60,35,15,.9)'; g.fillRect(x - s * .06, y - s * .35, s * .12, s * .45);
      g.fillStyle = col; for (const [dx, dy, r] of [[0, -.75, .38], [-.25, -.55, .3], [.26, -.56, .3], [0, -.5, .32]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - s * .1, y - s * .85, s * .16, 0, TAU); g.fill();
    }
  }
  function paintGameBg(W, H) {
    const k = Math.min(1, 1400 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    const c = cnv(w, h), g = c.getContext('2d'), rnd = prng(42);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#d9f3e2'); sky.addColorStop(.35, '#9fd9b0'); sky.addColorStop(.7, '#4f9c6c'); sky.addColorStop(1, '#22543a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sx = w * .78, sy = h * .08, sun = g.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * .55); sun.addColorStop(0, 'rgba(255,250,215,.95)'); sun.addColorStop(.25, 'rgba(255,240,190,.35)'); sun.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { const a = 1.75 + i * .16 + rnd() * .05, L = Math.max(w, h) * 1.3, sp = .035 + rnd() * .03;
      const gr = g.createLinearGradient(sx, sy, sx + Math.cos(a) * L, sy + Math.sin(a) * L); gr.addColorStop(0, 'rgba(255,250,220,.22)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - sp) * L, sy + Math.sin(a - sp) * L); g.lineTo(sx + Math.cos(a + sp) * L, sy + Math.sin(a + sp) * L); g.closePath(); g.fill(); }
    g.restore();
    const layer = (base, col, n, s0, s1, fir) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 24) g.lineTo(x, base + Math.sin(x / w * 7 + base) * h * .02); g.lineTo(w, h); g.closePath(); g.fill();
      for (let i = 0; i < n; i++) { const x = rnd() * w, s = (s0 + rnd() * (s1 - s0)) * h; tree(g, x, base + h * .02, s, col, fir || rnd() > .5); } };
    layer(h * .5, '#7fbf93', 22, .12, .2, true); layer(h * .62, '#4f9a6a', 16, .16, .26); layer(h * .76, '#2f7350', 12, .2, .32);
    g.fillStyle = '#1f553a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 30) g.lineTo(x, h * .88 + Math.sin(x * .03) * h * .015); g.lineTo(w, h); g.closePath(); g.fill();
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = h * (.86 + rnd() * .14); g.fillStyle = ['#ff8fb3', '#ffe27a', '#ffffff', '#9fd0ff'][i % 4]; g.globalAlpha = .7; g.beginPath(); g.arc(x, y, 1.5 + rnd() * 2.5, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const haze = g.createLinearGradient(0, 0, 0, h); haze.addColorStop(0, 'rgba(255,255,255,.18)'); haze.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = haze; g.fillRect(0, 0, w, h);
    return c;
  }
  function paintVignette(w, h) {
    const c = cnv(w, h), g = c.getContext('2d');
    const gr = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .3, w / 2, h * .5, Math.max(w, h) * .75); gr.addColorStop(0, 'rgba(0,20,10,0)'); gr.addColorStop(1, 'rgba(0,20,10,.55)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); return c;
  }
  function paintMapTile(w, h, seed) { // seamless-ish meadow tile for the saga map
    const c = cnv(w, h), g = c.getContext('2d'), rnd = prng(seed);
    const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#5fa868'); bg.addColorStop(.25, '#8fd17f'); bg.addColorStop(.75, '#8fd17f'); bg.addColorStop(1, '#5fa868');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(20,70,20,.08)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 20, 3 + rnd() * 8, 0, 0, TAU); g.fill(); }
    const pond = (x, y, r) => { const pg = g.createRadialGradient(x - r * .3, y - r * .2, 0, x, y, r); pg.addColorStop(0, '#bfeaff'); pg.addColorStop(1, '#3f9ad0'); g.fillStyle = '#4a7a3a'; g.beginPath(); g.ellipse(x, y + 3, r * 1.12, r * .62, 0, 0, TAU); g.fill(); g.fillStyle = pg; g.beginPath(); g.ellipse(x, y, r, r * .55, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x - r * .3, y - r * .15, r * .3, r * .08, 0, 0, TAU); g.fill(); };
    pond(w * .14, h * .62, w * .09);
    const items = [];
    for (let i = 0; i < 34; i++) { const side = rnd() > .5, x = side ? w * (.02 + rnd() * .2) : w * (.78 + rnd() * .2), y = rnd() * h; items.push([x, y, 34 + rnd() * 40, rnd() > .45]); }
    items.sort((a, b) => a[1] - b[1]);
    for (const [x, y, s, fir] of items) for (const dy of [-h, 0, h]) { if (y + dy < -80 || y + dy > h + 80) continue; g.fillStyle = 'rgba(0,40,0,.25)'; g.beginPath(); g.ellipse(x, y + dy + 4, s * .4, s * .12, 0, 0, TAU); g.fill(); tree(g, x, y + dy, s, fir ? '#2f7a4a' : '#3f9a52', fir); }
    for (let i = 0; i < 26; i++) { const x = w * (.25 + rnd() * .5), y = rnd() * h; g.fillStyle = '#3c8a3e'; g.beginPath(); g.arc(x, y, 7 + rnd() * 5, 0, TAU); g.fill(); g.fillStyle = ['#3e72e4', '#ee2f6d', '#8b45ea'][i % 3]; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x - 4 + k * 4, y - 2 + (k % 2) * 3, 2.4, 0, TAU); g.fill(); } }
    for (let i = 0; i < 90; i++) { g.fillStyle = ['#ffffff', '#ffe27a', '#ff9fc0', '#c7a6ff'][i % 4]; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.5 + rnd() * 2, 0, TAU); g.fill(); }
    for (let i = 0; i < 8; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = '#f1e6d0'; g.fillRect(x - 2, y - 6, 4, 7); g.fillStyle = '#d93a2b'; g.beginPath(); g.ellipse(x, y - 6, 7, 5, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 2, y - 8, 1.2, 0, TAU); g.arc(x + 3, y - 7, 1, 0, TAU); g.fill(); }
    return c;
  }
  // Inner shadow inside a path (temp canvas mask + shadow-offset trick).
  function innerShadow(g, path, color, blur, dx, dy) {
    const W = g.canvas.width, H = g.canvas.height, m = cnv(W, H), mg = m.getContext('2d');
    mg.setTransform(g.getTransform()); mg.fillStyle = '#000'; mg.save(); mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillRect(0, 0, W, H); mg.restore();
    mg.globalCompositeOperation = 'destination-out'; path(mg); mg.fill();
    g.save(); path(g); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0);
    const OFF = W + 50; g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = OFF + dx; g.shadowOffsetY = dy; g.drawImage(m, -OFF, 0); g.restore();
  }
  function addRR(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // Ornate wooden board: drop shadow, bevelled wood frame with grain, groove, felt with inner shadow, checker inlay, leaves.
  function paintBoard(board, cell, dpr) {
    const m = Math.round(cell * .44), W = board.cols * cell + m * 2, H = board.rows * cell + m * 2;
    const c = cnv(W * dpr, H * dpr), g = c.getContext('2d'); g.scale(dpr, dpr);
    const act = []; for (let r = 0; r < board.rows; r++) for (let cc = 0; cc < board.cols; cc++) if (board.grid[r][cc]) act.push([r, cc]);
    const U = (e, rad) => g => { g.beginPath(); for (const [r, cc] of act) addRR(g, m + cc * cell - e, m + r * cell - e, cell + e * 2, cell + e * 2, rad); };
    const sh = cell * .12;
    blurred(g, U(m * .86, m * .55), 'rgba(0,15,5,.55)', m * .7, 0, m * .4);
    g.save(); U(m * .88, m * .55)(g); g.clip();
    const wood = g.createLinearGradient(0, 0, 0, H); wood.addColorStop(0, '#c58a4e'); wood.addColorStop(.5, '#9a6232'); wood.addColorStop(1, '#6e3f1a');
    g.fillStyle = wood; g.fillRect(0, 0, W, H);
    const rnd = prng(9); g.lineWidth = 1.2;
    for (let y = 0; y < H; y += 3 + rnd() * 4) { g.strokeStyle = `rgba(${rnd() > .5 ? '255,220,170' : '60,30,10'},${.05 + rnd() * .1})`; g.beginPath(); const ph = rnd() * 10, am = 1 + rnd() * 3; for (let x = 0; x <= W; x += 12) g.lineTo(x, y + Math.sin(x / 40 + ph) * am); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = rnd() * W, y = rnd() * H; g.strokeStyle = 'rgba(60,30,10,.2)'; g.beginPath(); g.ellipse(x, y, 6 + rnd() * 6, 2 + rnd() * 2, 0, 0, TAU); g.stroke(); }
    g.restore();
    innerShadow(g, U(m * .88, m * .55), 'rgba(255,225,170,.85)', m * .25, m * .12, m * .12);
    innerShadow(g, U(m * .88, m * .55), 'rgba(40,18,4,.75)', m * .25, -m * .12, -m * .14);
    g.fillStyle = '#3a2210'; U(m * .3, m * .35)(g); g.fill();
    innerShadow(g, U(m * .3, m * .35), 'rgba(0,0,0,.7)', m * .2, m * .06, m * .1);
    const felt = g.createLinearGradient(0, m, 0, H - m); felt.addColorStop(0, A11Y.hc ? '#1d3a2a' : '#3a7a56'); felt.addColorStop(1, A11Y.hc ? '#10241a' : '#2a5e42');
    g.fillStyle = felt; U(cell * .04, cell * .16)(g); g.fill();
    for (const [r, cc] of act) {
      const x = m + cc * cell, y = m + r * cell, p = cell * .045;
      g.fillStyle = (r + cc) % 2 ? 'rgba(225,255,230,.2)' : 'rgba(225,255,230,.08)'; g.beginPath(); addRR(g, x + p, y + p, cell - p * 2, cell - p * 2, cell * .2); g.fill();
      g.strokeStyle = 'rgba(255,255,240,.10)'; g.lineWidth = 1; g.stroke();
    }
    innerShadow(g, U(cell * .04, cell * .16), 'rgba(0,10,5,.7)', cell * .3, 0, sh);
    // leafy corners at the outermost cells of the first and last row
    const rowsWith = act.map(a => a[0]), r0 = Math.min(...rowsWith), r1 = Math.max(...rowsWith);
    const ends = r => { const cs = act.filter(a => a[0] === r).map(a => a[1]); return [Math.min(...cs), Math.max(...cs)]; };
    const [a0, b0] = ends(r0), [a1, b1] = ends(r1);
    const cluster = (x, y, dir) => {
      for (const [ang, len, w] of [[-.6, 1.0, .34], [.2, .95, .3], [1.0, .85, .3], [-1.3, .8, .28], [.6, .7, .26]]) leaf(g, x, y, cell * .55 * len, cell * .2 * w / .3, ang + dir, '#9be070', '#2a6e2a');
      const P = PAL[(x * 7 + y) % 2 ? 0 : 1 | 0];
      for (const [dx, dy] of [[.12, .1], [-.05, .2], [.2, .25]]) { const bx = x + dx * cell * Math.cos(dir) - dy * cell * Math.sin(dir), by = y + dx * cell * Math.sin(dir) + dy * cell * Math.cos(dir); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(bx + 1, by + 2, cell * .09, 0, TAU); g.fill(); sphere(g, bx, by, cell * .085, P); }
    };
    cluster(m + a0 * cell - m * .45, m + r0 * cell - m * .45, Math.PI * 1.25 + .8);
    cluster(m + (b0 + 1) * cell + m * .45, m + r0 * cell - m * .45, Math.PI * 1.75 + .8);
    cluster(m + a1 * cell - m * .45, m + (r1 + 1) * cell + m * .45, Math.PI * .75 + .8);
    cluster(m + (b1 + 1) * cell + m * .45, m + (r1 + 1) * cell + m * .45, Math.PI * .25 + .8);
    return { canvas: c, m };
  }
  /* ---------- SVG art for the hub ---------- */
  function svgBerry(x, y, r, t, id) {
    const c = TYPE_COL[t];
    const grad = `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></radialGradient>`;
    const hi = `<ellipse cx="${x - r * .35}" cy="${y - r * .4}" rx="${r * .32}" ry="${r * .2}" fill="#fff" opacity=".55" transform="rotate(-30 ${x - r * .35} ${y - r * .4})"/>`;
    let body = '';
    if (t === 1 || t === 4) {
      body = [[-.13, -.12], [.13, -.12], [-.25, .04], [0, .02], [.25, .04], [-.13, .2], [.13, .2], [0, .32]].map(([dx, dy]) => `<circle cx="${x + dx * r * 2.6}" cy="${y + dy * r * 2.6}" r="${r * .36}" fill="url(#${id})"/><circle cx="${x + dx * r * 2.6 - r * .1}" cy="${y + dy * r * 2.6 - r * .12}" r="${r * .1}" fill="#fff" opacity=".6"/>`).join('')
        + `<ellipse cx="${x - r * .25}" cy="${y - r * .7}" rx="${r * .28}" ry="${r * .12}" fill="${c.d}" transform="rotate(-25 ${x - r * .25} ${y - r * .7})"/><ellipse cx="${x + r * .25}" cy="${y - r * .7}" rx="${r * .28}" ry="${r * .12}" fill="${c.d}" transform="rotate(25 ${x + r * .25} ${y - r * .7})"/>`;
    } else if (t === 2) {
      body = `<ellipse cx="${x}" cy="${y + r * .25}" rx="${r * .72}" ry="${r * .8}" fill="url(#${id})"/><path d="M${x - r * .85} ${y - r * .05} A${r * .85} ${r * .7} 0 0 1 ${x + r * .85} ${y - r * .05} Z" fill="${c.d}"/><rect x="${x - r * .85}" y="${y - r * .17}" width="${r * 1.7}" height="${r * .2}" rx="${r * .08}" fill="#5a3516"/><rect x="${x - r * .08}" y="${y - r * 1.15}" width="${r * .16}" height="${r * .35}" rx="${r * .08}" fill="#6b3f1c"/>` + hi;
    } else if (t === 3) {
      body = `<ellipse cx="${x}" cy="${y + r * .1}" rx="${r * .78}" ry="${r * .92}" fill="url(#${id})"/><path d="M${x - r * .3} ${y - r * .7} L${x - r * .4} ${y - r * 1.15} L${x - r * .05} ${y - r * .8} L${x} ${y - r * 1.25} L${x + r * .1} ${y - r * .8} L${x + r * .42} ${y - r * 1.1} L${x + r * .3} ${y - r * .7}Z" fill="${c.d}"/>` + hi;
    } else if (t === 5) {
      body = `<path d="M${x} ${y - r} C${x + r * .65} ${y - r * .85} ${x + r * 1.05} ${y - r * .15} ${x + r * .85} ${y + r * .5} C${x + r * .75} ${y + r * .85} ${x - r * .75} ${y + r * .85} ${x - r * .85} ${y + r * .5} C${x - r * 1.05} ${y - r * .15} ${x - r * .65} ${y - r * .85} ${x} ${y - r}Z" fill="url(#${id})"/><ellipse cx="${x}" cy="${y + r * .68}" rx="${r * .68}" ry="${r * .2}" fill="${c.d}"/>` + hi;
    } else {
      body = `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/><path d="M${x + r * .2} ${y - r * .68} l${r * .12} ${r * .22} l${r * .25} ${r * .02} l${-r * .2} ${r * .16} l${r * .06} ${r * .24} l${-r * .23} ${-r * .13} l${-r * .23} ${r * .13} l${r * .06} ${-r * .24} l${-r * .2} ${-r * .16} l${r * .25} ${-r * .02}Z" fill="${c.d}"/>` + hi;
    }
    return { grad, body };
  }
  function thumb() {
    const items = [[34, 42, 15, 0], [66, 38, 14, 1], [98, 44, 15, 2], [130, 38, 14, 3], [50, 68, 12, 4], [112, 70, 12, 5]];
    let defs = '', body = '';
    items.forEach(([x, y, r, t], i) => { const b = svgBerry(x, y, r, t, 'm3t' + i); defs += b.grad; body += b.body; });
    return `<defs><linearGradient id="m3tbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dff5e3"/><stop offset="1" stop-color="#7fbf8a"/></linearGradient>${defs}</defs>
      <rect width="160" height="80" fill="url(#m3tbg)"/>
      <path d="M0 80 L0 46 Q20 30 40 46 Q60 20 80 44 Q100 24 120 44 Q140 28 160 46 L160 80Z" fill="#3f8a5a" opacity=".35"/>
      <circle cx="140" cy="14" r="20" fill="#fff" opacity=".35"/>
      <g opacity=".55"><ellipse cx="22" cy="18" rx="16" ry="7" fill="#9b93b0"/><ellipse cx="34" cy="14" rx="12" ry="6" fill="#b5aec8"/></g>
      ${body}
      <path d="M78 10 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff" opacity=".9"/>`;
  }
  function art() {
    const grid = [[0, 1, 2], [3, 4, 5], [1, 0, 3]];
    let defs = '', body = '';
    grid.forEach((row, r) => row.forEach((t, c) => { const b = svgBerry(58 + c * 46, 48 + r * 44, 17, t, `m3a${r}${c}`); defs += b.grad; body += `<rect x="${58 + c * 46 - 21}" y="${48 + r * 44 - 21}" width="42" height="42" rx="11" fill="#fff" opacity=".28"/>` + b.body; }));
    const tree = (x, y, s, col) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -60 L26 -10 L14 -10 L34 30 L-34 30 L-14 -10 L-26 -10Z" fill="${col}"/><rect x="-6" y="30" width="12" height="16" rx="3" fill="#5b3a1e"/></g>`;
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="display:block">
      <defs><linearGradient id="m3abg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f7ea"/><stop offset=".55" stop-color="#9fd4ad"/><stop offset="1" stop-color="#3e8a5c"/></linearGradient>
      <radialGradient id="m3asun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
      <linearGradient id="m3asmog" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8e86a6" stop-opacity="0"/><stop offset="1" stop-color="#6f6690" stop-opacity=".85"/></linearGradient>${defs}</defs>
      <rect width="320" height="170" fill="url(#m3abg)"/>
      <circle cx="262" cy="30" r="60" fill="url(#m3asun)"/>
      ${tree(205, 120, .55, '#2f7a4f')}${tree(240, 128, .72, '#3c8f5e')}${tree(285, 118, .6, '#2b6e47')}${tree(305, 132, .45, '#3c8f5e')}
      <ellipse cx="200" cy="168" rx="200" ry="22" fill="#2f7a4f" opacity=".6"/>
      <path d="M180 60 Q230 40 320 58 L320 110 Q250 95 180 112Z" fill="url(#m3asmog)" opacity=".55"/>
      <g opacity=".6"><ellipse cx="275" cy="72" rx="34" ry="12" fill="#a79fbd"/><ellipse cx="300" cy="88" rx="26" ry="10" fill="#b7b0cc"/></g>
      <rect x="28" y="18" width="150" height="140" rx="22" fill="#fff" opacity=".22"/>
      ${body}
      <g fill="#fff"><path d="M190 36 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" opacity=".95"/><path d="M170 130 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" opacity=".8"/><path d="M12 60 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z" opacity=".7"/></g>
      <path d="M232 126 q10 -22 28 -4" stroke="#6cc14a" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="236" cy="112" rx="9" ry="4" fill="#8bd46a" transform="rotate(-30 236 112)"/>
    </svg>`;
  }


  /* ---------- small inline SVG icons for the DOM HUD ---------- */
  const ICON = {
    hammer: '<svg viewBox="0 0 48 48"><path d="M26 8l14 14-6 6-4-4-16 16a3 3 0 0 1-5-5l16-16-4-4z" fill="#8a5a2a" stroke="#3e2410" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 6l10-2 12 12-2 10-6-6-4-4z" fill="#c9ced6" stroke="#4a5162" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    shuffle: '<svg viewBox="0 0 48 48"><path d="M6 14h8c8 0 12 20 20 20h6M6 34h8c3 0 5-3 7-6M28 18c2-2 4-4 6-4h6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M36 8l7 6-7 6zM36 28l7 6-7 6z" fill="#fff"/></svg>',
    plus: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#2e7d5b" stroke="#fff" stroke-width="3"/><path d="M24 14v20M14 24h20" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
    menu: '<svg viewBox="0 0 48 48"><path d="M12 15h24M12 24h24M12 33h24" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
    heart: '<svg viewBox="0 0 48 48"><path d="M24 41S6 30 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 13-18 24-18 24z" fill="#ff4d6d" stroke="#8a0a2a" stroke-width="2.5"/><ellipse cx="15" cy="15" rx="4" ry="2.6" fill="#fff" opacity=".6" transform="rotate(-30 15 15)"/></svg>',
    star: '<svg viewBox="0 0 48 48"><path d="M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z" fill="#ffc21a" stroke="#8a4a00" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 48 48"><path d="M8 10h12a4 4 0 0 1 4 4v24a4 4 0 0 0-4-4H8zM40 10H28a4 4 0 0 0-4 4v24a4 4 0 0 1 4-4h12z" fill="#fff" stroke="#3a2210" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 48 48"><path d="M16 10l24 14-24 14z" fill="#fff"/></svg>',
    ad: '<svg viewBox="0 0 48 48"><rect x="4" y="10" width="40" height="28" rx="8" fill="#f59e0b"/><path d="M20 17l11 7-11 7z" fill="#fff"/></svg>'
  };

  function loadImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth ? im : null); im.onerror = () => res(null); im.src = src; }); }
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }
  async function loadStack() {
    if (Kit.pro) { try { const r = await withTimeout(Promise.resolve(Kit.pro()), 25000); if (r && r.filters) proFilters = r.filters; } catch (e) { /* fall back below */ } }
    if (!window.gsap) await withTimeout(Kit.loadScript(CDN.gsap), 20000);
    if (!window.PIXI || !PIXI.Application) await withTimeout(Kit.loadScript(CDN.pixi), 25000);
    if (!(FILTERS().ShockwaveFilter)) { try { await withTimeout(Kit.loadScript(CDN.filters), 15000); } catch (e) { /* optional */ } }
  }
  let proFilters = null;
  const FILTERS = () => proFilters || (window.PIXI && PIXI.filters) || window.PIXI_FILTERS || {};

  /* ===================================================================== mount */
  function mount(root, ctx) {
    const D = ctx.data;
    D.stars = D.stars || []; D.unlocked = D.unlocked || 0;
    D.lives = D.lives || { n: LIFE_MAX, t: Date.now() };
    D.boost = Object.assign({ hammer: 1, shuffle: 1, moves: 1 }, D.boost || {});
    D.pre = Object.assign({ s: 2, b: 2, r: 1 }, D.pre || {});
    D.tut = D.tut || {};
    const snd = makeSound(ctx), esc = s => UI.escapeHtml(String(s)), N = LEVELS.length;
    const COMBO = STR('combo').split('|');
    const pieceName = t => t === SEED ? STR('seed') : STR('piece' + t);
    const fmt = n => Math.round(n).toLocaleString(LOCALE());
    let PT_force = false;
    let dead = false, mode = 'load', app = null, board = null, lvl = 0, wide = false;
    const tweens = new Set();
    let gen = 0; // bumped on every level/map change; async flows started earlier stop at their next await
    const T = t => { tweens.add(t); if (tweens.size > 600) for (const x of tweens) if (!x.isActive() && x.progress() >= 1) tweens.delete(x); return t; };
    const tw = (o, v) => T(gsap.to(o, v));
    const twP = (o, v) => new Promise(res => { const c = v.onComplete; v.onComplete = () => { if (c) c(); res(); }; T(gsap.to(o, v)); });
    const wait = s => new Promise(res => { if (!dead) T(gsap.delayedCall(s, res)); });

    /* ---------- DOM skeleton ---------- */
    root.innerHTML = `<div class="m3x tall">
      <div class="m3x-stage"></div>
      <div class="m3x-hud" hidden>
        <div class="m3x-lvl"></div>
        <div class="m3x-moves"><small>${esc(STR('moves'))}</small><b>0</b></div>
        <div class="m3x-score"><div class="m3x-sbar"><i></i><span data-k="0">${ICON.star}</span><span data-k="1">${ICON.star}</span><span data-k="2">${ICON.star}</span></div><b>0</b></div>
        <div class="m3x-goals"></div>
        <div class="m3x-boost">
          <button class="m3x-bst" data-b="hammer">${ICON.hammer}<em></em><small>${esc(STR('hammer'))}</small></button>
          <button class="m3x-bst" data-b="shuffle">${ICON.shuffle}<em></em><small>${esc(STR('shuffle'))}</small></button>
          <button class="m3x-bst" data-b="moves">${ICON.plus}<em></em><small>${esc(STR('plus5'))}</small></button>
          <button class="m3x-bst menu" data-b="menu">${ICON.menu}<small>${esc(STR('menu'))}</small></button>
        </div>
      </div>
      <div class="m3x-maphud" hidden>
        <div class="m3x-pill lives">${ICON.heart}<b></b><small></small></div>
        <div class="m3x-chapter"></div>
        <div class="m3x-pill stars">${ICON.star}<b></b></div>
        <div class="m3x-mapbar">
          <button class="m3x-b3 round rules" aria-label="${esc(Kit.t('rules'))}">${ICON.book}</button>
          <button class="m3x-b3 green big play">${ICON.play}<span></span></button>
          <button class="m3x-b3 amber round refill" aria-label="${esc(STR('refill'))}">${ICON.heart}<em>+</em></button>
        </div>
      </div>
      <div class="m3x-tip" aria-live="polite"></div>
      <div class="m3x-fly"></div>
      <div class="m3x-ov"></div>
      <div class="m3x-load"><div class="m3x-load-card"><div class="m3x-load-dots"><i></i><i></i><i></i></div><b>${esc(STR('loading'))}</b><div class="m3x-shimmer"></div></div></div>
    </div>`;
    const el = root.querySelector('.m3x'), $ = s => el.querySelector(s);
    const stageEl = $('.m3x-stage'), hudEl = $('.m3x-hud'), mapHud = $('.m3x-maphud'), tipEl = $('.m3x-tip'), flyEl = $('.m3x-fly'), ovEl = $('.m3x-ov'), loadEl = $('.m3x-load');
    const movesEl = $('.m3x-moves'), movesB = movesEl.querySelector('b'), scoreEl = $('.m3x-score'), goalsEl = $('.m3x-goals'), boostEl = $('.m3x-boost');

    // Height: use the root's height when the hub gives one, otherwise fill the visible screen below the root.
    function fitHeight() {
      el.style.height = '';
      if (root.clientHeight >= 320 && el.clientHeight >= 320) return;
      const sc = root.closest('.screen') || document.scrollingElement;
      const top = root.getBoundingClientRect().top - (sc.getBoundingClientRect ? sc.getBoundingClientRect().top : 0);
      const h = Math.max(480, (sc.clientHeight || window.innerHeight) - Math.max(0, top) - 10);
      el.style.height = h + 'px';
    }
    fitHeight();

    /* ---------- lives ---------- */
    function lives() {
      const d = D.lives, now = Date.now();
      if (d.n >= LIFE_MAX) { d.t = now; return d.n; }
      while (d.n < LIFE_MAX && now - d.t >= LIFE_MS) { d.n++; d.t += LIFE_MS; }
      if (d.n >= LIFE_MAX) d.t = now;
      return d.n;
    }
    function lifeCountdown() { const d = D.lives; if (lives() >= LIFE_MAX) return ''; const s = Math.ceil(Math.max(0, LIFE_MS - (Date.now() - d.t)) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function loseLife() { lives(); if (D.lives.n >= LIFE_MAX) D.lives.t = Date.now(); D.lives.n = Math.max(0, D.lives.n - 1); ctx.save(); }
    async function refillLives() { const ok = await ctx.ad(); if (ok && !dead) { D.lives.n = LIFE_MAX; D.lives.t = Date.now(); ctx.save(); snd('unlock'); } return ok; }
    const starsOf = (L, score) => score >= L.stars[1] ? 3 : score >= L.stars[0] ? 2 : 1;

    /* ---------- loading / failure card ---------- */
    function showLoadFail() {
      loadEl.hidden = false;
      loadEl.innerHTML = `<div class="m3x-load-card fail"><div class="m3x-load-dots"><i></i><i></i><i></i></div><b>${esc(STR('loadFail'))}</b><button class="m3x-b3 green">${esc(STR('retry'))}</button></div>`;
      loadEl.querySelector('button').addEventListener('click', () => { loadEl.innerHTML = `<div class="m3x-load-card"><div class="m3x-load-dots"><i></i><i></i><i></i></div><b>${esc(STR('loading'))}</b><div class="m3x-shimmer"></div></div>`; boot(); });
    }

    /* =================================================================== Pixi setup */
    let L = {}, TX = {}, PT = null, texList = [], DPR = 1, bgImgs = { tall: undefined, wide: undefined, map: undefined };
    const tex = c => { const t = PIXI.Texture.from(c, true); texList.push(t); return t; };
    const canv = {}; // painted canvases (for DOM icons)
    async function initPixi() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      app = new PIXI.Application();
      await app.init({ resizeTo: stageEl, backgroundAlpha: 0, antialias: true, resolution: DPR, autoDensity: true, preference: 'webgl', powerPreference: 'high-performance' });
      if (dead) { app.destroy(true); app = null; return; }
      stageEl.appendChild(app.canvas); app.canvas.classList.add('m3x-canvas');
      const C = () => new PIXI.Container();
      L.bg = C(); L.motes = C(); L.vig = new PIXI.Sprite(); L.map = C(); L.game = C(); L.board = C(); L.over = C();
      L.frame = new PIXI.Sprite(); L.cellFx = C(); L.fog = C(); L.block = C(); L.piece = C(); L.ice = C(); L.fx = C(); L.top = C();
      L.bgSpr = new PIXI.Sprite(); L.bg.addChild(L.bgSpr, L.motes, L.vig);
      L.mask = new PIXI.Graphics();
      L.board.addChild(L.frame, L.cellFx, L.fog, L.block, L.piece, L.ice, L.fx, L.top, L.mask);
      L.piece.mask = L.mask;
      L.game.addChild(L.board);
      app.stage.addChild(L.bg, L.map, L.game, L.over);
      L.game.visible = false; L.map.visible = false;
      // shared textures
      const mk = (S, fn, h) => { const c = cnv(S, h); fn(c.getContext('2d'), S, h); return c; };
      TX.glow = tex(mk(128, (g, S) => paintGlow(g, S)));
      TX.drop = tex(mk(48, paintDrop)); TX.spark = tex(mk(64, paintSpark)); TX.shard = tex(mk(40, paintShard)); TX.ring = tex(mk(160, paintRing));
      TX.beam = tex(mk(512, (g, w, h) => paintBeam(g, w, h), 64));
      TX.hand = tex(mk(160, paintHand)); TX.fox = tex(canv.fox = mk(200, paintFox));
      TX.node = { done: tex(mk(128, (g, S) => paintNode(g, S, 'done'))), cur: tex(mk(128, (g, S) => paintNode(g, S, 'cur'))), lock: tex(mk(128, (g, S) => paintNode(g, S, 'lock'))) };
      TX.lock = tex(mk(64, paintLock));
      canv.starOn = mk(96, (g, S) => paintStar(g, S, true)); canv.starOff = mk(96, (g, S) => paintStar(g, S, false));
      TX.starOn = tex(canv.starOn); TX.starOff = tex(canv.starOff);
      TX.mapFog = tex(mk(160, (g, S) => paintFog(g, S, 1, 3)));
      buildPieceTex(96);
      for (let i = 0; i < 26; i++) { const m = new PIXI.Sprite(TX.glow); m.anchor.set(.5); m.blendMode = 'add'; m.tint = i % 3 ? 0xfff2b0 : 0xd8ffd0; m.m = { x: Math.random(), y: Math.random(), s: .04 + Math.random() * .1, sp: .01 + Math.random() * .03, ph: Math.random() * TAU }; L.motes.addChild(m); }
      app.ticker.add(onTick);
      // art (optional): never crash on a missing image
      loadImg('assets/art/match3_bg_portrait.jpg').then(im => { bgImgs.tall = im; if (!dead) layoutBg(true); });
      loadImg('assets/art/match3_bg_wide.jpg').then(im => { bgImgs.wide = im; if (!dead) layoutBg(true); });
      loadImg('assets/art/match3_map_portrait.jpg').then(im => { bgImgs.map = im; if (!dead && mode === 'map') buildMap(); });
    }
    // Piece/obstacle textures, sized to the on-screen cell (re-baked when the cell size changes a lot).
    function buildPieceTex(ts) {
      ts = Math.max(64, Math.min(220, Math.round(ts)));
      if (PT && !PT_force && Math.abs(PT.ts - ts) / PT.ts < .18) return false;
      PT_force = false;
      const old = PT; const n = { ts, piece: [], bundle: [], sH: [], sV: [], fog: [[], []], ice: [], stone: [] };
      const mk = fn => { const c = cnv(ts); fn(c.getContext('2d'), ts); return c; };
      for (let t = 0; t < 6; t++) { const pc = mk(g => paintPiece(g, t, ts)); canv['p' + t] = pc; n.piece.push(tex(pc)); n.bundle.push(tex(canv['b' + t] = mk(g => paintBundle(g, t, ts, pc)))); }
      for (const ph of [0, 1]) { n.sH.push(tex(mk(g => paintStripes(g, ts, 'h', ph)))); n.sV.push(tex(mk(g => paintStripes(g, ts, 'v', ph)))); }
      n.rainbow = tex(canv.rainbow = mk(g => paintRainbow(g, ts))); n.sheen = tex(mk(g => paintSheen(g, ts))); n.seed = tex(canv.seed = mk(g => paintSeed(g, ts)));
      for (const lv of [1, 2]) for (const v of [0, 1]) n.fog[lv - 1].push(tex(canv['fog' + lv + v] = mk(g => paintFog(g, ts, lv, v))));
      n.ice[1] = tex(mk(g => paintIce(g, ts, 1))); n.ice[2] = tex(mk(g => paintIce(g, ts, 2)));
      n.stone[1] = tex(mk(g => paintStone(g, ts, 1))); n.stone[2] = tex(mk(g => paintStone(g, ts, 2)));
      n.vine = tex(mk(g => paintVine(g, ts)));
      PT = n; iconCache.clear();
      if (old) setTimeout(() => { for (const k in old) { const v = old[k]; const all = Array.isArray(v) ? v.flat() : [v]; all.forEach(t => { if (t && t.destroy) { const i = texList.indexOf(t); if (i >= 0) texList.splice(i, 1); t.destroy(true); } }); } }, 200);
      return true;
    }
    // DOM icons from the baked canvases.
    const iconCache = new Map();
    function icon(kind, t) {
      const k = kind + (t != null ? t : '');
      if (iconCache.has(k)) return iconCache.get(k);
      let c;
      if (kind === 'collect') c = canv['p' + t]; else if (kind === 'seeds') c = canv.seed; else if (kind === 'score') c = canv.starOn;
      else if (kind === 'b') c = canv['b' + (t || 0)]; else if (kind === 'r') c = canv.rainbow;
      else if (kind === 's') { c = cnv(96); const g = c.getContext('2d'); g.drawImage(canv.p0, 0, 0, 96, 96); paintStripes(g, 96, 'h', 0); }
      else { c = cnv(96); const g = c.getContext('2d'); g.fillStyle = '#2c6447'; rrect(g, 8, 8, 80, 80, 18); g.fill(); g.drawImage(canv.fog21 || canv.fog20, 0, 0, 96, 96); }
      const url = c.toDataURL(); iconCache.set(k, url); return url;
    }

    /* ---------- background (art or procedural), vignette, ambient motes ---------- */
    let bgKey = '';
    function layoutBg(force) {
      if (!app) return;
      const W = app.screen.width, H = app.screen.height; if (W < 2 || H < 2) return;
      const tallA = W / H < 1;
      const im = tallA ? (bgImgs.tall || bgImgs.wide) : (bgImgs.wide || bgImgs.tall);
      const key = (im ? im.src : 'proc') + (im ? '' : '|' + Math.round(W / 160) + 'x' + Math.round(H / 160));
      if (force || key !== bgKey) {
        bgKey = key;
        const old = L.bgSpr.texture;
        L.bgSpr.texture = tex(im || paintGameBg(W, H));
        if (old && old !== PIXI.Texture.EMPTY && old !== PIXI.Texture.WHITE) { const i = texList.indexOf(old); if (i >= 0) { texList.splice(i, 1); old.destroy(true); } }
        const vo = L.vig.texture; L.vig.texture = tex(paintVignette(256, 256)); if (vo && vo !== PIXI.Texture.EMPTY) { const i = texList.indexOf(vo); if (i >= 0) { texList.splice(i, 1); vo.destroy(true); } }
      }
      const tw0 = L.bgSpr.texture.width, th0 = L.bgSpr.texture.height, k = Math.max(W / tw0, H / th0) * 1.04;
      L.bgSpr.scale.set(k); L.bgSpr.anchor.set(.5); L.bgSpr.x = W / 2; L.bgSpr.y = H / 2;
      L.vig.width = W; L.vig.height = H;
    }

    /* =================================================================== layout */
    let cell = 60, bx = 0, by = 0, frameM = 0, frameKey = '', layoutPending = false;
    const px = c => c * cell + cell / 2, py = r => r * cell + cell / 2;
    let roT = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(roT); roT = requestAnimationFrame(() => { if (!dead) layout(); }); });
    ro.observe(stageEl);
    const onWinResize = () => { fitHeight(); };
    window.addEventListener('resize', onWinResize);
    function syncA11y() {
      const a = ctx.a11y || {}, big = !!a.big, hc = !!a.hc;
      if (big === A11Y.big && hc === A11Y.hc) return false;
      A11Y.big = big; A11Y.hc = hc; el.classList.toggle('big', big); el.classList.toggle('hc', hc);
      PT_force = true; frameKey = ''; return true;
    }
    function layout() {
      if (!app) return;
      syncA11y();
      const W = stageEl.clientWidth, H = stageEl.clientHeight;
      wide = W >= 820 && W / H > 1.12;
      el.classList.toggle('wide', wide); el.classList.toggle('tall', !wide);
      layoutBg();
      if (mode === 'map') layoutMap();
      else if (board && L.game.visible) { if (busy) layoutPending = true; else layoutBoard(); }
    }
    function layoutBoard() {
      layoutPending = false;
      const W = stageEl.clientWidth, H = stageEl.clientHeight, sr = stageEl.getBoundingClientRect();
      let ax, ay, aw, ah;
      const rect = s => $(s).getBoundingClientRect();
      if (wide) {
        const left = Math.max(rect('.m3x-moves').right, rect('.m3x-score').right) - sr.left, right = Math.min(rect('.m3x-goals').left, rect('.m3x-boost').left) - sr.left;
        ax = left + 18; aw = right - 18 - ax; ay = 14; ah = H - 28;
      } else {
        const top = Math.max(rect('.m3x-moves').bottom, rect('.m3x-goals').bottom, rect('.m3x-score').bottom) - sr.top, bot = rect('.m3x-boost').top - sr.top;
        ax = 4; aw = W - 8; ay = top + 4; ah = bot - top - 8;
      }
      const pad = A11Y.big ? .5 : .95;
      const nc = Math.max(24, Math.min(A11Y.big ? 132 : 112, Math.floor(Math.min(aw / (board.cols + pad), ah / (board.rows + pad)))));
      const changed = nc !== cell; cell = nc;
      bx = Math.round(ax + (aw - cell * board.cols) / 2); by = Math.round(ay + (ah - cell * board.rows) / 2);
      L.board.x = bx; L.board.y = by;
      const texChanged = buildPieceTex(cell * 1.12 * DPR);
      const fk = lvl + '|' + cell + '|' + DPR;
      if (fk !== frameKey) {
        frameKey = fk;
        const f = paintBoard(board, cell, DPR); frameM = f.m;
        const old = L.frame.texture; L.frame.texture = tex(f.canvas); L.frame.scale.set(1 / DPR); L.frame.x = -frameM; L.frame.y = -frameM;
        if (old && old !== PIXI.Texture.EMPTY) { const i = texList.indexOf(old); if (i >= 0) { texList.splice(i, 1); old.destroy(true); } }
        L.mask.clear(); for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) if (board.grid[r][c]) L.mask.rect(c * cell - .5, r * cell - .5, cell + 1, cell + 1); L.mask.fill(0xffffff);
      }
      if (changed || texChanged) { for (const v of views.values()) { v.key = ''; dress(v); } }
      placeAll(); refreshStatic(true);
      if (hint) showHint(hint, true);
      if (tut && tut.move) showTutorial(tut);
    }

    /* =================================================================== pieces */
    const views = new Map();
    function view(p, r, c) { let v = views.get(p.id); if (!v) { v = new PIXI.Container(); v.body = new PIXI.Container(); v.addChild(v.body); v.p = p; v.key = ''; v.x = px(c); v.y = py(r); L.piece.addChild(v); views.set(p.id, v); dress(v); } return v; }
    function dress(v) {
      const p = v.p, key = p.t + '|' + (p.sp || '') + '|' + PT.ts + '|' + cell;
      if (v.key === key) return; v.key = key;
      v.body.removeChildren().forEach(ch => ch.destroy());
      v.aura = v.s1 = v.s2 = v.sheen = null;
      v.k = cell * 1.1 / PT.ts;
      if (p.sp === 'b' || p.sp === 'r' || p.t === SEED) { const a = new PIXI.Sprite(TX.glow); a.anchor.set(.5); a.blendMode = 'add'; a.tint = p.sp === 'r' ? 0xffffff : p.t === SEED ? 0xffe08a : PAL[p.t].juice; a.alpha = .55; a.scale.set(cell * 1.5 / 128); v.aura = a; v.body.addChild(a); }
      const s = new PIXI.Sprite(p.sp === 'r' ? PT.rainbow : p.t === SEED ? PT.seed : p.sp === 'b' ? PT.bundle[p.t] : PT.piece[p.t]);
      s.anchor.set(.5); s.scale.set(v.k); v.spr = s; v.body.addChild(s);
      if (p.sp === 'h' || p.sp === 'v') { const set = p.sp === 'h' ? PT.sH : PT.sV; v.s1 = new PIXI.Sprite(set[0]); v.s2 = new PIXI.Sprite(set[1]); for (const x of [v.s1, v.s2]) { x.anchor.set(.5); x.scale.set(v.k); x.blendMode = 'add'; v.body.addChild(x); } }
      if (p.sp === 'r') { v.sheen = new PIXI.Sprite(PT.sheen); v.sheen.anchor.set(.5); v.sheen.scale.set(v.k); v.sheen.blendMode = 'add'; v.body.addChild(v.sheen); }
    }
    function killView(id) { const v = views.get(id); if (!v) return; views.delete(id); gsap.killTweensOf([v, v.body, v.body.scale]); v.destroy({ children: true }); }
    function syncViews() {
      const live = new Set();
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) { const p = board.pieceAt(r, c); if (!p) continue; live.add(p.id); dress(view(p, r, c)); }
      for (const id of [...views.keys()]) if (!live.has(id)) killView(id);
    }
    function placeAll() {
      syncViews();
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) { const p = board.pieceAt(r, c); if (!p) continue; const v = views.get(p.id); v.x = px(c); v.y = py(r); v.body.scale.set(1); v.body.rotation = 0; v.body.y = 0; v.alpha = 1; }
    }
    // Static per-cell layers: fog (under pieces), stones/vines, ice (over pieces).
    const slots = { fog: new Map(), block: new Map(), ice: new Map() };
    function slot(kind, layer, k, texture, r, c, scale) {
      const m = slots[kind]; let s = m.get(k);
      if (!texture) { if (s) { gsap.killTweensOf([s, s.scale]); s.destroy(); m.delete(k); } return null; }
      if (!s) { s = new PIXI.Sprite(texture); s.anchor.set(.5); layer.addChild(s); m.set(k, s); s.ph = Math.random() * TAU; }
      s.texture = texture; s.x = px(c); s.y = py(r); s.base = scale; s.scale.set(scale); s.r = r; s.c = c; return s;
    }
    function refreshStatic() {
      const k1 = cell / PT.ts;
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) {
        const x = board.grid[r][c], k = r * 16 + c;
        slot('fog', L.fog, k, x && x.smog ? PT.fog[x.smog - 1][(r + c) % 2] : null, r, c, k1 * 1.42);
        slot('block', L.block, k, x && x.stone ? PT.stone[x.stone] : x && x.vine ? PT.vine : null, r, c, k1 * 1.04);
        slot('ice', L.ice, k, x && x.p && x.p.ice ? PT.ice[x.p.ice] : null, r, c, k1 * 1.04);
      }
    }

    /* =================================================================== particles */
    const parts = [], pool = [];
    function part(texture, x, y, o = {}) {
      if (parts.length > 420) return null;
      const s = pool.pop() || new PIXI.Sprite(); s.texture = texture; s.anchor.set(.5); s.blendMode = o.add === false ? 'normal' : 'add'; s.tint = o.tint != null ? o.tint : 0xffffff;
      s.alpha = o.a != null ? o.a : 1; s.a0 = s.alpha; s.x = x; s.y = y; s.rotation = o.rot || 0; s.s0 = o.s || 1; s.s1 = o.s1 != null ? o.s1 : s.s0 * .2; s.scale.set(s.s0);
      s.vx = o.vx || 0; s.vy = o.vy || 0; s.g = o.g != null ? o.g : 700; s.life = o.life || .6; s.age = -(o.delay || 0); s.spin = o.spin || 0; s.drag = o.drag || 0; s.align = !!o.align; s.visible = !o.delay;
      (o.layer || L.fx).addChild(s); parts.push(s); return s;
    }
    function stepParts(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const s = parts[i]; s.age += dt; if (s.age < 0) continue; s.visible = true;
        const p = s.age / s.life;
        if (p >= 1 || s.destroyed) { parts.splice(i, 1); if (!s.destroyed) { s.removeFromParent(); pool.push(s); } continue; }
        if (s.drag) { const f = Math.max(0, 1 - s.drag * dt); s.vx *= f; s.vy *= f; }
        s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        s.rotation = s.align ? Math.atan2(s.vy, s.vx) + Math.PI / 2 : s.rotation + s.spin * dt;
        s.alpha = s.a0 * (1 - p * p); s.scale.set(s.s0 + (s.s1 - s.s0) * p);
      }
    }
    const U = () => cell / 70; // particle speed unit
    function juice(x, y, t, n = 9, power = 1) {
      const col = t >= 0 ? PAL[t].juice : 0xffe08a, u = U();
      part(TX.glow, x, y, { tint: col, s: cell * 1.1 / 128, s1: cell * 2 / 128, life: .28, g: 0, a: .8 });
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (140 + Math.random() * 260) * u * power; part(TX.drop, x, y, { tint: col, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 * u, g: 1100 * u, s: cell * (.16 + Math.random() * .12) / 48, s1: cell * .05 / 48, life: .45 + Math.random() * .3, align: true }); }
      for (let i = 0; i < 2; i++) part(TX.spark, x + (Math.random() - .5) * cell * .5, y + (Math.random() - .5) * cell * .5, { s: cell * .45 / 64, s1: 0, life: .45, g: 0, spin: 6, delay: i * .05 });
    }
    function sparkle(x, y, n = 6, tint = 0xffffff, rad = .6) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.random() * cell * rad; part(TX.spark, x + Math.cos(a) * d, y + Math.sin(a) * d, { tint, s: cell * (.25 + Math.random() * .3) / 64, s1: 0, life: .5 + Math.random() * .3, g: -40, spin: 4, delay: Math.random() * .2 }); } }
    function ringFx(x, y, scale = 2.4, tint = 0xffffff, life = .45) { part(TX.ring, x, y, { tint, s: cell * .3 / 160, s1: cell * scale / 160, life, g: 0 }); }

    /* =================================================================== effects */
    function shake(power) {
      const tl = T(gsap.timeline());
      for (let i = 0; i < 7; i++) { const f = power * (1 - i / 7); tl.to(L.game, { x: (Math.random() - .5) * f * 2, y: (Math.random() - .5) * f * 2, duration: .035, ease: 'none' }); }
      tl.to(L.game, { x: 0, y: 0, duration: .08, ease: 'power2.out' });
    }
    function shockwave(x, y, big) {
      const F = FILTERS(); if (!F.ShockwaveFilter) return;
      try {
        const f = new F.ShockwaveFilter({ center: { x: L.board.x + x, y: L.board.y + y }, amplitude: big ? 34 : 22, wavelength: big ? 200 : 140, speed: big ? 1100 : 800, brightness: 1.25, radius: big ? -1 : cell * 6, time: 0 });
        app.stage.filters = [f];
        tw(f, { time: big ? 1.1 : .75, duration: big ? 1.1 : .75, ease: 'none', onComplete: () => { if (app && app.stage.filters && app.stage.filters[0] === f) app.stage.filters = null; f.destroy && f.destroy(); } });
      } catch (e) { /* filter optional */ }
    }
    function beam(row, col, tint = 0xfff1b8) {
      const horiz = row != null, len = (horiz ? board.cols : board.rows) * cell * 1.3;
      const b = new PIXI.Sprite(TX.beam); b.anchor.set(.5); b.blendMode = 'add'; b.tint = tint;
      if (horiz) { b.x = board.cols * cell / 2; b.y = py(row); } else { b.x = px(col); b.y = board.rows * cell / 2; b.rotation = Math.PI / 2; }
      b.scale.set(len / 512 * .2, cell * 1.4 / 64); L.fx.addChild(b);
      const core = new PIXI.Sprite(TX.beam); core.anchor.set(.5); core.blendMode = 'add'; core.x = b.x; core.y = b.y; core.rotation = b.rotation; core.scale.set(len / 512, cell * .45 / 64); L.fx.addChild(core);
      tw(b.scale, { x: len / 512, duration: .16, ease: 'expo.out' });
      tw([b, core], { alpha: 0, duration: .45, delay: .14, ease: 'power2.in', onComplete: () => { b.destroy(); core.destroy(); } });
      const u = U(), ox = horiz ? px(lastBlastC) : px(col), oy = horiz ? py(row) : py(lastBlastR);
      for (let i = 0; i < 16; i++) { const dir = i % 2 ? 1 : -1, sp = (700 + Math.random() * 700) * u; part(i % 3 ? TX.drop : TX.spark, ox, oy, { vx: horiz ? dir * sp : (Math.random() - .5) * 60, vy: horiz ? (Math.random() - .5) * 60 : dir * sp, g: 0, drag: 1.5, s: cell * .28 / 48, s1: 0, life: .4 + Math.random() * .2, align: true, tint }); }
    }
    let lastBlastR = 0, lastBlastC = 0;
    function bombFx(r, c, big) {
      const x = px(c), y = py(r);
      part(TX.glow, x, y, { tint: 0xffd36a, s: cell * 1.5 / 128, s1: cell * (big ? 9 : 5.5) / 128, life: .45, g: 0 });
      ringFx(x, y, big ? 7 : 4.2, 0xfff0c0, .5); ringFx(x, y, big ? 5 : 3, 0xffb347, .4);
      const u = U();
      for (let i = 0; i < (big ? 34 : 20); i++) { const a = Math.random() * TAU, sp = (300 + Math.random() * 600) * u; part(TX.shard, x, y, { tint: [0x8a5a2a, 0xffe08a, 0xffffff, 0x6aa84f][i % 4], add: i % 4 === 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200 * u, g: 1400 * u, s: cell * (.18 + Math.random() * .2) / 40, s1: cell * .08 / 40, life: .6 + Math.random() * .3, spin: (Math.random() - .5) * 18 }); }
      shake(big ? cell * .32 : cell * .2); shockwave(x, y, big); snd('bomb', { big: !!big });
    }
    function lightning(r, c, targets, tint = 0xbfe6ff) {
      const g = new PIXI.Graphics(); g.blendMode = 'add'; L.fx.addChild(g);
      const x0 = px(c), y0 = py(r);
      const draw = () => {
        g.clear();
        for (const [tr, tc] of targets) {
          const x1 = px(tc), y1 = py(tr), segs = 7, pts = [[x0, y0]];
          for (let i = 1; i < segs; i++) { const p = i / segs, j = (Math.random() - .5) * cell * .55; pts.push([x0 + (x1 - x0) * p + j * (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1), y0 + (y1 - y0) * p - j * (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1)]); }
          pts.push([x1, y1]);
          g.moveTo(pts[0][0], pts[0][1]); for (const q of pts) g.lineTo(q[0], q[1]);
        }
        g.stroke({ width: cell * .16, color: tint, alpha: .35, cap: 'round', join: 'round' });
        for (const [tr, tc] of targets) { const x1 = px(tc), y1 = py(tr); g.moveTo(x0, y0); let lx = x0, ly = y0; for (let i = 1; i <= 6; i++) { const p = i / 6, nx = x0 + (x1 - x0) * p + (i < 6 ? (Math.random() - .5) * cell * .35 : 0), ny = y0 + (y1 - y0) * p + (i < 6 ? (Math.random() - .5) * cell * .35 : 0); g.lineTo(nx, ny); lx = nx; ly = ny; } }
        g.stroke({ width: Math.max(1.5, cell * .045), color: 0xffffff, alpha: 1, cap: 'round', join: 'round' });
      };
      draw(); const iv = { n: 0 };
      tw(iv, { n: 1, duration: .5, ease: 'none', onUpdate: () => { if (Math.random() < .5) draw(); g.alpha = 1 - iv.n * iv.n; }, onComplete: () => g.destroy() });
      part(TX.glow, x0, y0, { tint: 0xffffff, s: cell * 1.4 / 128, s1: cell * 4 / 128, life: .5, g: 0 });
      for (const [tr, tc] of targets) sparkle(px(tc), py(tr), 2, tint, .3);
      snd('rainbow'); snd('lightning');
    }
    // Text sprites (combo announcer, score floats, cascade counter, banners).
    const textTex = new Map();
    function ttex(str, size, stops, stroke) { const k = str + '|' + size + '|' + stops.join() + stroke; let t = textTex.get(k); if (!t) { if (textTex.size > 120) { for (const [kk, tt] of textTex) { tt.destroy(true); textTex.delete(kk); const i = texList.indexOf(tt); if (i >= 0) texList.splice(i, 1); if (textTex.size < 60) break; } } t = tex(paintText(str, size, stops, stroke)); textTex.set(k, t); } return t; }
    const COMBO_STYLE = [[['#fffbe0', '#ffd23a', '#ff8a00'], '#6a2a00'], [['#ffe9f6', '#ff7ac2', '#d6247a'], '#4a0730'], [['#e9fbff', '#6fd8ff', '#2f7bff'], '#0b2a6a'], [['#fff7c0', '#ffd23a', '#ff5a1f'], '#5a0a3a'], [['#ffffff', '#c6ff6a', '#2fae4a'], '#0b3a14']];
    function announce(level, text) {
      const st = COMBO_STYLE[Math.min(COMBO_STYLE.length - 1, level)], size = Math.round(Math.min(96, cell * (.85 + level * .1)) * DPR);
      const s = new PIXI.Sprite(ttex(text || COMBO[Math.min(COMBO.length - 1, level)], size, st[0], st[1])); s.anchor.set(.5); s.scale.set(0); s.x = board.cols * cell / 2; s.y = board.rows * cell * .4; s.rotation = -.08; L.top.addChild(s);
      const k = 1 / DPR, tl = T(gsap.timeline({ onComplete: () => s.destroy() }));
      tl.to(s.scale, { x: k, y: k, duration: .7, ease: 'elastic.out(1,0.5)' }).to(s, { rotation: 0, duration: .5, ease: 'back.out(2)' }, 0)
        .to(s, { y: s.y - cell * .9, alpha: 0, duration: .45, ease: 'power2.in' }, .85);
      sparkle(s.x, s.y, 8, 0xfff2a0, 2.2);
      snd('combo_voice', { level: Math.min(4, level + 1) });
    }
    function floatScore(x, y, pts, big) {
      const size = Math.round(cell * (big ? .5 : .38) * DPR);
      const s = new PIXI.Sprite(ttex('+' + pts, size, big ? ['#fffbe0', '#ffd23a', '#ff8a00'] : ['#ffffff', '#fff3c4', '#ffd36a'], big ? '#6a2a00' : '#3a2a10')); s.anchor.set(.5); s.x = x; s.y = y; s.scale.set(.4 / DPR); L.top.addChild(s);
      tw(s.scale, { x: 1 / DPR, y: 1 / DPR, duration: .35, ease: 'back.out(3)' });
      tw(s, { y: y - cell * .9, duration: .9, ease: 'power1.out' }); tw(s, { alpha: 0, duration: .3, delay: .6, onComplete: () => s.destroy() });
    }
    let cascSpr = null;
    function cascadeCounter(n) {
      if (cascSpr) { gsap.killTweensOf([cascSpr, cascSpr.scale]); cascSpr.destroy(); }
      const s = cascSpr = new PIXI.Sprite(ttex(`${STR('cascade')} ×${n}`, Math.round(cell * .34 * DPR), ['#ffffff', '#c8f7ff', '#5fd0ff'], '#0b2a5a'));
      s.anchor.set(.5); s.x = board.cols * cell / 2; s.y = -frameM * .55; s.scale.set(.5 / DPR); L.top.addChild(s);
      tw(s.scale, { x: 1 / DPR, y: 1 / DPR, duration: .4, ease: 'elastic.out(1,0.45)' });
      tw(s, { alpha: 0, duration: .4, delay: 1.1, onComplete: () => { if (cascSpr === s) cascSpr = null; s.destroy(); } });
      snd('cascade', { step: Math.min(6, n) });
    }

    /* =================================================================== ticker */
    let tNow = 0, frames = [], lastFrameAt = 0;
    function onTick(tk) {
      const dt = Math.min(.05, tk.deltaMS / 1000); tNow += dt;
      const now = performance.now(); if (lastFrameAt) { frames.push(now - lastFrameAt); if (frames.length > 240) frames.shift(); } lastFrameAt = now;
      stepParts(dt);
      const W = app.screen.width, H = app.screen.height;
      for (const m of L.motes.children) { const d = m.m; d.y -= d.sp * dt * .25; if (d.y < -.05) { d.y = 1.05; d.x = Math.random(); } m.x = (d.x + Math.sin(tNow * .5 + d.ph) * .02) * W + parX * 14; m.y = d.y * H + parY * 10; m.scale.set(d.s); m.alpha = .35 + .35 * Math.sin(tNow * 1.3 + d.ph); }
      L.bgSpr.x = W / 2 + parX * 8; L.bgSpr.y = H / 2 + parY * 6;
      if (mode === 'map') tickMap(dt);
      if (!board || !L.game.visible) return;
      for (const v of views.values()) {
        if (!v.spr) continue;
        const b = 1 + .016 * Math.sin(tNow * 2.4 + v.p.id * .7), k = v.k * b; v.spr.scale.set(k);
        if (v.s1) { const ph = (Math.sin(tNow * 5 + v.p.id) + 1) / 2; v.s1.alpha = .35 + .65 * ph; v.s2.alpha = .35 + .65 * (1 - ph); v.s1.scale.set(k); v.s2.scale.set(k); }
        if (v.sheen) { v.sheen.rotation = tNow * 2.2; v.sheen.scale.set(k); }
        if (v.aura) v.aura.alpha = .4 + .3 * Math.sin(tNow * 3.2 + v.p.id);
      }
      for (const s of slots.fog.values()) { s.x = px(s.c) + Math.sin(tNow * .8 + s.ph) * cell * .05; s.rotation = Math.sin(tNow * .5 + s.ph) * .08; s.alpha = .88 + .12 * Math.sin(tNow * 1.1 + s.ph); }
      for (const s of slots.block.values()) if (s.texture === PT.vine) { s.rotation = Math.sin(tNow * 1.6 + s.ph) * .05; s.scale.set(s.base * (1 + .02 * Math.sin(tNow * 2 + s.ph))); }
      for (const g of hintGlows) g.alpha = .45 + .4 * Math.sin(tNow * 6);
      if (selGlow) selGlow.alpha = .55 + .3 * Math.sin(tNow * 7);
      if (mode === 'level' && !busy && !hint && !hammerMode && !tut && performance.now() - idleAt > HINT_MS) { const h = board.hint(); if (h) showHint(h); }
    }
    let parX = 0, parY = 0;

    /* =================================================================== HUD */
    function renderGoalsHud() {
      const gl = board.goalList();
      goalsEl.innerHTML = gl.map((g, i) => `<div class="m3x-goal" data-i="${i}"><svg viewBox="0 0 44 44" class="ring"><circle cx="22" cy="22" r="19" class="bg"/><circle cx="22" cy="22" r="19" class="fg" pathLength="100" stroke-dasharray="0 100"/></svg><img alt="" src="${icon(g.kind, g.t)}"><b></b><i class="ok">✓</i></div>`).join('');
      updateHud(true);
    }
    let lastMoves = -1, lastScore = 0;
    function updateHud(silent) {
      if (!board) return;
      const gl = board.goalList();
      gl.forEach((g, i) => {
        const n = goalsEl.querySelector(`.m3x-goal[data-i="${i}"]`); if (!n) return;
        const rem = Math.max(0, g.need - g.have), done = rem <= 0, txt = g.kind === 'score' ? (rem >= 1000 ? (rem / 1000).toFixed(1) + 'k' : String(rem)) : String(rem);
        const b = n.querySelector('b'); if (b.textContent !== txt) { b.textContent = txt; if (!silent) Kit.bump(n); }
        n.querySelector('.fg').setAttribute('stroke-dasharray', `${Math.round(100 * Math.min(1, g.have / g.need))} 100`);
        if (done && !n.classList.contains('done')) { n.classList.add('done'); if (!silent) { snd('gem'); Kit.bump(n); } }
      });
      if (board.moves !== lastMoves) { movesB.textContent = board.moves; if (lastMoves >= 0 && !silent) Kit.bump(movesEl); lastMoves = board.moves; }
      movesEl.classList.toggle('low', board.moves <= 5 && board.moves > 0);
      const Lv = LEVELS[lvl], max = Lv.stars[1] * 1.12, f = Math.min(1, board.score / max);
      scoreEl.querySelector('i').style.width = (f * 100).toFixed(1) + '%';
      const marks = [Lv.stars[0] * .5, Lv.stars[0], Lv.stars[1]];
      scoreEl.querySelectorAll('span').forEach((s, i) => { s.style.left = (marks[i] / max * 100).toFixed(1) + '%'; const on = board.score >= marks[i]; if (on && !s.classList.contains('on') && !silent) { s.classList.add('on'); Kit.bump(s); snd('star', { i: i + 1 }); } else s.classList.toggle('on', on); });
      const sb = scoreEl.querySelector('b');
      if (board.score !== lastScore) { const o = { v: lastScore }; lastScore = board.score; tw(o, { v: board.score, duration: .5, ease: 'power1.out', onUpdate: () => { sb.textContent = fmt(o.v); } }); }
      else sb.textContent = fmt(board.score);
      refreshBoosters();
    }
    function refreshBoosters() {
      boostEl.querySelectorAll('.m3x-bst').forEach(b => {
        const k = b.dataset.b; if (k === 'menu') return;
        const n = D.boost[k], em = b.querySelector('em');
        em.textContent = n > 0 ? n : '+'; em.classList.toggle('ad', n <= 0);
        b.classList.toggle('on', k === 'hammer' && hammerMode);
        b.disabled = k === 'moves' && plusUsed;
      });
    }
    function tip(text, ms) { tipEl.textContent = text || ''; tipEl.classList.toggle('show', !!text); clearTimeout(tip.t); if (text && ms) tip.t = setTimeout(() => { tipEl.classList.remove('show'); }, ms); }
    // Board → page coordinates (for DOM fly-ups).
    function pagePos(x, y) { const r = app.canvas.getBoundingClientRect(), er = el.getBoundingClientRect(); return [r.left - er.left + L.game.x + bx + x, r.top - er.top + L.game.y + by + y]; }
    function flyIcon(src, from, toEl, delay = 0, size = 0) {
      const er = el.getBoundingClientRect(), tr = toEl.getBoundingClientRect();
      const im = document.createElement('img'); im.src = src; im.className = 'm3x-flyimg'; const sz = size || Math.max(26, cell * .7);
      im.style.width = im.style.height = sz + 'px'; im.style.left = (from[0] - sz / 2) + 'px'; im.style.top = (from[1] - sz / 2) + 'px'; flyEl.appendChild(im);
      const dx = tr.left - er.left + tr.width / 2 - from[0], dy = tr.top - er.top + tr.height / 2 - from[1];
      const tl = T(gsap.timeline({ delay, onComplete: () => { im.remove(); Kit.bump(toEl); } }));
      tl.to(im, { scale: 1.25, duration: .12, ease: 'back.out(3)' }).to(im, { x: dx, duration: .55, ease: 'power2.in' }, '>').to(im, { y: dy, duration: .55, ease: 'back.in(1.4)' }, '<').to(im, { scale: .6, opacity: .9, duration: .55 }, '<');
      return tl;
    }

    /* =================================================================== hint / selection / tutorial */
    let hint = null, hintGlows = [], hintTl = null, selGlow = null, sel = null, cursor = null, idleAt = 0, hammerMode = false, busy = false, adUsed = false, plusUsed = false;
    function glowAt(r, c, tint, s = 1.5) { const g = new PIXI.Sprite(TX.glow); g.anchor.set(.5); g.blendMode = 'add'; g.tint = tint; g.x = px(c); g.y = py(r); g.scale.set(cell * s / 128); L.cellFx.addChild(g); return g; }
    function showHint(h, relayout) {
      clearHint(); hint = h;
      hintGlows = [glowAt(h[0], h[1], 0xfff6c0), glowAt(h[2], h[3], 0xfff6c0)];
      if (relayout) return;
      const a = board.pieceAt(h[0], h[1]), b = board.pieceAt(h[2], h[3]); const va = a && views.get(a.id), vb = b && views.get(b.id);
      if (!va || !vb) return;
      const dx = (h[3] - h[1]) * cell * .1, dy = (h[2] - h[0]) * cell * .1;
      hintTl = T(gsap.timeline({ repeat: -1, repeatDelay: .9 }));
      hintTl.to(va.body, { x: dx, y: dy, duration: .14, ease: 'power2.out' }).to(vb.body, { x: -dx, y: -dy, duration: .14, ease: 'power2.out' }, '<')
        .to([va.body, vb.body], { rotation: .16, duration: .07, yoyo: true, repeat: 5, ease: 'sine.inOut' })
        .to([va.body, vb.body], { x: 0, y: 0, rotation: 0, duration: .25, ease: 'back.out(2)' });
      hint.views = [va, vb];
    }
    function clearHint() {
      if (hintTl) { hintTl.kill(); hintTl = null; }
      if (hint && hint.views) hint.views.forEach(v => { if (!v.destroyed) { v.body.x = 0; v.body.y = 0; v.body.rotation = 0; } });
      hintGlows.forEach(g => g.destroy()); hintGlows = []; hint = null;
    }
    function setSel(rc) {
      if (selGlow) { selGlow.destroy(); selGlow = null; }
      if (sel) { const p = board.pieceAt(sel[0], sel[1]); const v = p && views.get(p.id); if (v) tw(v.body.scale, { x: 1, y: 1, duration: .2, ease: 'back.out(2)' }); }
      sel = rc;
      if (rc) { selGlow = glowAt(rc[0], rc[1], 0xffd84a, 1.6); const p = board.pieceAt(rc[0], rc[1]); const v = p && views.get(p.id); if (v) tw(v.body.scale, { x: 1.14, y: 1.14, duration: .22, ease: 'back.out(3)' }); }
    }
    let tut = null, tutTl = null, tutSpr = null, tutDim = null;
    function specialMove() { for (const m of board.validMoves()) { const a = board.pieceAt(m[0], m[1]), b = board.pieceAt(m[2], m[3]); if ((a && a.sp) || (b && b.sp)) return m; } return null; }
    function showTutorial(t) {
      clearTutorialGfx(); tut = t; if (!t.move) return;
      const [r1, c1, r2, c2] = t.move;
      tutDim = new PIXI.Graphics(); tutDim.rect(-frameM, -frameM, board.cols * cell + frameM * 2, board.rows * cell + frameM * 2).fill({ color: 0x06140c, alpha: .5 });
      const x0 = Math.min(c1, c2) * cell, y0 = Math.min(r1, r2) * cell; tutDim.roundRect(x0 + 2, y0 + 2, (Math.abs(c2 - c1) + 1) * cell - 4, (Math.abs(r2 - r1) + 1) * cell - 4, cell * .25).cut();
      L.ice.addChild(tutDim);
      hintGlows = [glowAt(r1, c1, 0xfff6c0, 1.7), glowAt(r2, c2, 0xfff6c0, 1.7)];
      tutSpr = new PIXI.Sprite(TX.hand); tutSpr.anchor.set(.28, .12); tutSpr.scale.set(cell * 1.15 / 160); L.top.addChild(tutSpr);
      const k = cell * 1.15 / 160;
      tutTl = T(gsap.timeline({ repeat: -1, repeatDelay: .35 }));
      tutTl.set(tutSpr, { x: px(c1) + cell * .1, y: py(r1) + cell * .15, alpha: 0 }).to(tutSpr, { alpha: 1, duration: .25 })
        .to(tutSpr.scale, { x: k * .86, y: k * .86, duration: .15 }).to(tutSpr, { x: px(c2) + cell * .1, y: py(r2) + cell * .15, duration: .6, ease: 'power2.inOut' })
        .to(tutSpr.scale, { x: k, y: k, duration: .15 }).to(tutSpr, { alpha: 0, duration: .25, delay: .2 });
      tip(t.text);
    }
    function clearTutorialGfx() { if (tutTl) { tutTl.kill(); tutTl = null; } if (tutSpr) { tutSpr.destroy(); tutSpr = null; } if (tutDim) { tutDim.destroy(); tutDim = null; } hintGlows.forEach(g => g.destroy()); hintGlows = []; }
    function endTutorial(done) { clearTutorialGfx(); tut = null; tip(''); if (done) { D.tut[lvl] = 1; ctx.save(); tip(STR('tutFree'), 2600); } }
    function nextTutorial() {
      if (!tut) return;
      const steps = tut.steps; tut.i++;
      if (tut.i >= steps.length) { endTutorial(true); return; }
      const st = steps[tut.i]; const m = st.special ? specialMove() : st.move;
      if (!m) { endTutorial(true); return; }
      showTutorial(Object.assign(tut, { move: m, text: STR(st.text) }));
    }
    const TUT = { 0: [{ text: 'tut1' }, { special: true, text: 'tut1b' }], 1: [{ text: 'tut2' }, { special: true, text: 'tut2b' }], 2: [{ text: 'tut3' }] };

    /* =================================================================== level start */
    function hideOverlays() { ovEl.innerHTML = ''; ovEl.className = 'm3x-ov'; }
    function cancelFlows() {
      // stop every running animation and async flow of the previous screen (bonus phase, cascades, fox hop)
      if (pendingWin) commitWin();
      gen++;
      tweens.forEach(t => t.kill()); tweens.clear();
      if (bonusSkip) { root.removeEventListener('pointerdown', bonusSkip); bonusSkip = null; }
      if (app) { app.stage.filters = null; L.game.x = 0; L.game.y = 0; for (const ch of L.over.removeChildren()) ch.destroy({ children: true }); }
      ovEl.querySelectorAll('.m3x-win').forEach(n => n.remove()); flyEl.innerHTML = ''; gsap.set([movesEl, goalsEl], { clearProps: 'transform,scale' });
    }
    function clearBoardView() {
      cancelFlows();
      clearHint(); clearTutorialGfx(); tut = null; setSel(null);
      for (const id of [...views.keys()]) killView(id);
      for (const k in slots) { for (const s of slots[k].values()) s.destroy(); slots[k].clear(); }
      L.fx.removeChildren(); L.top.removeChildren(); parts.length = 0; pool.length = 0; cascSpr = null;
    }
    function startLevel(i, saved, pre) {
      hideOverlays(); clearBoardView();
      lvl = i; mode = 'level'; const Lv = LEVELS[i];
      board = new Board(Lv, Math.random, saved && saved.s);
      adUsed = !!(saved && saved.adUsed); plusUsed = !!(saved && saved.plusUsed);
      hammerMode = false; busy = true; lastMoves = -1; lastScore = 0; frameKey = '';
      let preFx = [];
      if (!saved && pre) preFx = board.applyPre(pre);
      L.map.visible = false; L.game.visible = true; mapHud.hidden = true; hudEl.hidden = false;
      $('.m3x-lvl').textContent = `${STR('level')} ${i + 1}`;
      renderGoalsHud(); refreshBoosters();
      layoutBoard();
      saveCur();
      intro(!!saved, preFx);
    }
    async function intro(resumed, preFx) {
      // pieces drop in row by row with a squash
      for (const v of views.values()) { const ty = v.y; v.y = ty - cell * (board.rows + 1); v.alpha = 1; tw(v, { y: ty, duration: .5, delay: .02 * (board.rows - Math.round((ty - cell / 2) / cell)) + Math.random() * .05, ease: 'bounce.out' }); }
      snd('whoosh');
      await wait(.55); if (dead || mode !== 'level') return;
      if (!resumed) await goalsFlyIn(); else ctx.toast(STR('resume'));
      if (dead || mode !== 'level') return;
      for (const f of preFx) { const p = board.pieceAt(f.r, f.c); const v = p && views.get(p.id); if (v) { dress(v); v.key = ''; dress(v); ringFx(px(f.c), py(f.r), 2.6, 0xfff0a0); sparkle(px(f.c), py(f.r), 6); tw(v.body.scale, { x: 1.3, y: 1.3, duration: .15, yoyo: true, repeat: 1 }); snd('special_create'); } }
      if (preFx.length) await wait(.4);
      if (resumed && board.goalsMet()) { busy = true; winFlow(); return; }
      busy = false; idleAt = performance.now();
      if (!resumed && TUT[lvl] && !D.tut[lvl] && board.tutMove) { tut = { steps: TUT[lvl], i: -1 }; tut.steps[0].move = board.tutMove; nextTutorial(); }
      else if (TIPS[lvl] && !resumed) tip(STR(TIPS[lvl]), 4200);
      if (layoutPending) layoutBoard();
    }
    const TIPS = { 3: 'newFog', 4: 'newSeed', 5: 'newIce', 8: 'newStone', 10: 'newVine' };
    async function goalsFlyIn() {
      const gl = board.goalList();
      const card = document.createElement('div'); card.className = 'm3x-gintro';
      card.innerHTML = `<b>${esc(STR('goalsTitle'))}</b><div>${gl.map((g, i) => `<span data-i="${i}"><img alt="" src="${icon(g.kind, g.t)}"><em>${g.kind === 'score' ? fmt(g.need) : g.need}</em></span>`).join('')}</div>`;
      flyEl.appendChild(card);
      T(gsap.fromTo(card, { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: .5, ease: 'back.out(2)' })); snd('ui_open');
      await wait(1.0); if (dead) return;
      const er = el.getBoundingClientRect();
      card.querySelectorAll('span').forEach((s, i) => { const im = s.querySelector('img'), r = im.getBoundingClientRect(); const to = goalsEl.querySelector(`.m3x-goal[data-i="${i}"]`); if (to) flyIcon(im.src, [r.left - er.left + r.width / 2, r.top - er.top + r.height / 2], to, i * .08, r.width); });
      T(gsap.to(card, { opacity: 0, scale: .9, duration: .25, onComplete: () => card.remove() })); snd('whoosh');
      await wait(.7);
    }
    function saveCur() { if (mode !== 'level' || !board) return; D.cur = { i: lvl, adUsed, plusUsed, s: board.serialize() }; ctx.save(); }

    /* =================================================================== input */
    let drag = null, mapDrag = null;
    function localXY(e) { const r = app.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function cellAt(e) { const [x, y] = localXY(e); const c = Math.floor((x - bx - L.game.x) / cell), r = Math.floor((y - by - L.game.y) / cell); return (board && r >= 0 && c >= 0 && r < board.rows && c < board.cols && board.grid[r][c]) ? [r, c] : null; }
    function onDown(e) {
      if (!app) return;
      if (mode === 'map') { mapDown(e); return; }
      if (mode !== 'level' || busy) return;
      idleAt = performance.now(); clearHint();
      const rc = cellAt(e); if (!rc) { setSel(null); return; }
      try { app.canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      if (hammerMode) { doHammer(rc[0], rc[1]); return; }
      if (!board.pieceAt(rc[0], rc[1])) { setSel(null); return; }
      if (sel && Math.abs(sel[0] - rc[0]) + Math.abs(sel[1] - rc[1]) === 1) { const a = sel; setSel(null); trySwap(a, rc); drag = null; return; }
      setSel(rc); drag = { r: rc[0], c: rc[1], x: e.clientX, y: e.clientY }; snd('select');
    }
    let hoverV = null;
    function onMove(e) {
      if (!app) return;
      const [x, y] = localXY(e); parX = x / app.screen.width - .5; parY = y / app.screen.height - .5;
      if (mode === 'map') { mapMove(e); return; }
      if (mode !== 'level') return;
      if (drag && !busy) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * .32) return;
        const to = Math.abs(dx) > Math.abs(dy) ? [drag.r, drag.c + Math.sign(dx)] : [drag.r + Math.sign(dy), drag.c];
        const from = [drag.r, drag.c]; drag = null; setSel(null);
        if (board.cell(to[0], to[1])) trySwap(from, to);
        return;
      }
      if (e.pointerType === 'mouse' && !busy) { // desktop hover lift
        const rc = cellAt(e), p = rc && board.pieceAt(rc[0], rc[1]), v = p && views.get(p.id);
        if (v !== hoverV) { if (hoverV && !hoverV.destroyed && !(hint && hint.views && hint.views.includes(hoverV))) tw(hoverV.body, { y: 0, duration: .18 }); hoverV = v; if (v && !(hint && hint.views && hint.views.includes(v))) tw(v.body, { y: -cell * .05, duration: .18, ease: 'back.out(3)' }); }
        app.canvas.style.cursor = rc ? 'pointer' : 'default';
      }
    }
    function onUp(e) { if (mode === 'map') { mapUp(e); return; } drag = null; }
    function onWheel(e) { if (mode === 'map') { e.preventDefault(); mapVel = 0; mapY -= e.deltaY * (e.deltaMode === 1 ? 30 : 1); clampMap(true); } }
    function onKey(e) {
      if (mode !== 'level' || !board || ovEl.childElementCount) return;
      if (e.key === 'Escape') { setSel(null); hammerMode = false; refreshBoosters(); tip(''); return; }
      const dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (dirs[e.key]) {
        e.preventDefault(); idleAt = performance.now(); clearHint();
        if (!cursor) cursor = sel ? sel.slice() : [Math.floor(board.rows / 2), Math.floor(board.cols / 2)];
        else { const to = [cursor[0] + dirs[e.key][0], cursor[1] + dirs[e.key][1]]; if (!board.cell(to[0], to[1])) return; if (sel && !busy && sel[0] === cursor[0] && sel[1] === cursor[1]) { const a = sel; setSel(null); cursor = to; trySwap(a, to); return; } cursor = to; }
        showCursor();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); if (busy) return;
        if (!cursor) { cursor = [Math.floor(board.rows / 2), Math.floor(board.cols / 2)]; showCursor(); return; }
        if (hammerMode) { doHammer(cursor[0], cursor[1]); return; }
        if (sel && sel[0] === cursor[0] && sel[1] === cursor[1]) setSel(null); else if (sel && Math.abs(sel[0] - cursor[0]) + Math.abs(sel[1] - cursor[1]) === 1) { const a = sel; setSel(null); trySwap(a, cursor); } else if (board.pieceAt(cursor[0], cursor[1])) { setSel(cursor.slice()); snd('select'); }
      } else if (e.key.toLowerCase() === 'h') idleAt = -1e9;
    }
    let curG = null;
    function showCursor() { if (curG) curG.destroy(); if (!cursor) return; curG = new PIXI.Graphics(); curG.roundRect(cursor[1] * cell + 3, cursor[0] * cell + 3, cell - 6, cell - 6, cell * .22).stroke({ width: 3, color: 0x7c74ff, alpha: .95 }); L.cellFx.addChild(curG); }

    /* =================================================================== move resolution */
    function isTutMove(a, b) { if (!tut || !tut.move) return true; const m = tut.move; return (m[0] === a[0] && m[1] === a[1] && m[2] === b[0] && m[3] === b[1]) || (m[0] === b[0] && m[1] === b[1] && m[2] === a[0] && m[3] === a[1]); }
    async function trySwap(a, b) {
      if (busy || dead || mode !== 'level') return;
      const pa = board.pieceAt(a[0], a[1]), pb = board.pieceAt(b[0], b[1]);
      if (!pa || !pb) return;
      if (!isTutMove(a, b)) { snd('swap_fail'); const v = views.get(pa.id); if (v) T(gsap.fromTo(v.body, { x: -cell * .08 }, { x: 0, duration: .4, ease: 'elastic.out(1,0.3)' })); return; }
      busy = true; clearHint(); if (curG) { curG.destroy(); curG = null; } cursor = null;
      const va = view(pa, a[0], a[1]), vb = view(pb, b[0], b[1]);
      const ok = board.canSwap(a[0], a[1], b[0], b[1]);
      L.piece.addChild(va); snd('swap');
      await Promise.all([twP(va, { x: px(b[1]), y: py(b[0]), duration: .2, ease: 'back.out(2.4)' }), twP(vb, { x: px(a[1]), y: py(a[0]), duration: .2, ease: 'back.out(2.4)' })]);
      if (dead) return;
      if (!ok) {
        snd('swap_fail');
        await Promise.all([twP(va, { x: px(a[1]), y: py(a[0]), duration: .24, ease: 'back.out(2)' }), twP(vb, { x: px(b[1]), y: py(b[0]), duration: .24, ease: 'back.out(2)' })]);
        busy = false; idleAt = performance.now(); return;
      }
      if (tut) clearTutorialGfx();
      const combo = board.swap(a[0], a[1], b[0], b[1]);
      if (combo) { snd('special_blast'); tw([va.body.scale, vb.body.scale], { x: 1.35, y: 1.35, duration: .12, yoyo: true, repeat: 1 }); await wait(.18); if (combo === 'rr' || combo === 'bb' || combo === 'sb') announce(3); }
      await resolve();
      if (dead) return;
      await afterMove();
    }
    async function resolve(fast, until) {
      let cascade = 0;
      for (let guard = 0; guard < 60 && !dead; guard++) {
        if (until && performance.now() > until) { settleNow(); break; }
        const cs = board.clearStep(); if (!cs) break;
        cascade = cs.cascade;
        await animateClear(cs, fast); if (dead) return;
        const fs = board.fallStep();
        if (fs) { await animateFall(fs, fast); if (dead) return; }
        refreshStatic(); updateHud();
      }
      return cascade;
    }
    async function animateClear(cs, fast) {
      const created = cs.created;
      for (const f of cs.fx) {
        lastBlastR = f.r; lastBlastC = f.c;
        if (f.kind === 'h') { beam(f.r, null); snd('special_blast'); shake(cell * .07); }
        else if (f.kind === 'v') { beam(null, f.c); snd('special_blast'); shake(cell * .07); }
        else if (f.kind === 'cross') { beam(f.r, null); beam(null, f.c); snd('special_blast'); shake(cell * .12); }
        else if (f.kind === 'bigcross') { for (let d = -1; d <= 1; d++) { if (f.r + d >= 0 && f.r + d < board.rows) beam(f.r + d, null, 0xffe0a0); if (f.c + d >= 0 && f.c + d < board.cols) beam(null, f.c + d, 0xffe0a0); } shake(cell * .25); shockwave(px(f.c), py(f.r), true); snd('special_blast'); }
        else if (f.kind === 'b') bombFx(f.r, f.c, false);
        else if (f.kind === 'bigbomb') bombFx(f.r, f.c, true);
        else if (f.kind === 'rainbow') { const tg = cs.removed.filter(x => x.t === f.t).map(x => [x.r, x.c]).concat(cs.ice.map(x => [x.r, x.c])).slice(0, 40); lightning(f.r, f.c, tg.length ? tg : [[f.r, f.c]], [0xbfe6ff, 0xffd0f0, 0xd8ffb0][f.t % 3]); }
        else if (f.kind === 'nova') { const all = []; for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) if (board.grid[r][c] && (r + c) % 3 === 0) all.push([r, c]); lightning(f.r, f.c, all); part(TX.glow, board.cols * cell / 2, board.rows * cell / 2, { s: cell * 3 / 128, s1: cell * 16 / 128, life: .6, g: 0 }); shake(cell * .35); shockwave(px(f.c), py(f.r), true); }
        else if (f.kind === 'hammer') { ringFx(px(f.c), py(f.r), 2.4, 0xffffff); sparkle(px(f.c), py(f.r), 8); shake(cell * .12); snd('hit'); }
      }
      // pops (pieces of a new special fly into it first)
      const goalTypes = new Set(board.L.goals.collect ? Object.keys(board.L.goals.collect).map(Number) : []);
      let flown = 0;
      for (const x of cs.removed) {
        const v = views.get(x.id); views.delete(x.id);
        const cx = v ? v.x : px(x.c), cy = v ? v.y : py(x.r);
        const tgt = created.find(c => c.t === x.t && (c.r === x.r || c.c === x.c || Math.abs(c.r - x.r) + Math.abs(c.c - x.c) <= 2));
        if (goalTypes.has(x.t) && flown < 5 && !fast) { const to = [...goalsEl.querySelectorAll('.m3x-goal')].find((n, i) => { const g = board.goalList()[i]; return g && g.kind === 'collect' && g.t === x.t; }); if (to) { flyIcon(icon('collect', x.t), pagePos(cx, cy), to, flown * .04, cell * .7); flown++; } }
        if (!v) { juice(cx, cy, x.t); continue; }
        gsap.killTweensOf([v, v.body, v.body.scale]);
        if (tgt) { const tl = T(gsap.timeline({ onComplete: () => v.destroy({ children: true }) })); tl.to(v, { x: px(tgt.c), y: py(tgt.r), duration: .16, ease: 'power2.in' }).to(v, { alpha: 0, duration: .06 }); continue; }
        juice(cx, cy, x.t, x.sp ? 14 : 8, x.sp ? 1.4 : 1);
        const tl = T(gsap.timeline({ onComplete: () => v.destroy({ children: true }) }));
        tl.to(v.body.scale, { x: 1.28, y: 1.28, duration: .07, ease: 'power2.out' }).to(v.body.scale, { x: 0, y: 0, duration: .14, ease: 'back.in(2)' }).to(v, { alpha: 0, duration: .14 }, '<');
      }
      for (const x of cs.ice) { snd(x.left ? 'crack' : 'glass'); const s = slots.ice.get(x.r * 16 + x.c); for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, sp = (200 + Math.random() * 300) * U(); part(TX.shard, px(x.c), py(x.r), { tint: 0xd8f0ff, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150 * U(), g: 1200 * U(), s: cell * .22 / 40, life: .6, spin: 12 }); } if (s) T(gsap.fromTo(s.scale, { x: s.base * 1.15, y: s.base * 1.15 }, { x: s.base, y: s.base, duration: .25 })); }
      for (const x of cs.smog) { for (let i = 0; i < 4; i++) part(TX.glow, px(x.c) + (Math.random() - .5) * cell * .5, py(x.r) + (Math.random() - .5) * cell * .5, { add: false, tint: 0xb8a8d8, a: .7, s: cell * .7 / 128, s1: cell * 1.6 / 128, vy: -60 * U(), g: 0, life: .7 }); sparkle(px(x.c), py(x.r), 2, 0xf0e8ff, .4); }
      for (const x of cs.blocks) {
        snd(x.kind === 'stone' ? 'crack' : 'leaf');
        for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, sp = (220 + Math.random() * 320) * U(); part(TX.shard, px(x.c), py(x.r), { add: false, tint: x.kind === 'stone' ? 0x8a8f9c : 0x5cae3e, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200 * U(), g: 1300 * U(), s: cell * (.2 + Math.random() * .15) / 40, s1: cell * .1 / 40, life: .7, spin: 10 }); }
        const s = slots.block.get(x.r * 16 + x.c); if (s && x.left === 0) { slots.block.delete(x.r * 16 + x.c); T(gsap.to(s.scale, { x: 0, y: 0, duration: .25, ease: 'back.in(2)', onComplete: () => s.destroy() })); }
      }
      for (const x of created) {
        const p = board.pieceAt(x.r, x.c); const v = p && views.get(p.id);
        ringFx(px(x.c), py(x.r), 2.8, 0xfff2b0, .5); sparkle(px(x.c), py(x.r), 8, 0xfff6c8, .7);
        part(TX.glow, px(x.c), py(x.r), { tint: 0xffffff, s: cell * .8 / 128, s1: cell * 3 / 128, life: .4, g: 0 });
        snd('special_create');
        if (v) { gsap.killTweensOf(v.body.scale); setTimeout(() => { if (!v.destroyed) { dress(v); T(gsap.fromTo(v.body.scale, { x: .3, y: .3 }, { x: 1, y: 1, duration: .6, ease: 'elastic.out(1,0.4)' })); } }, fast ? 0 : 150); }
      }
      if (cs.removed.length) {
        snd('match', { combo: Math.min(6, cs.cascade) });
        const cx = cs.removed.reduce((a, x) => a + x.c, 0) / cs.removed.length, cy = cs.removed.reduce((a, x) => a + x.r, 0) / cs.removed.length;
        floatScore(cx * cell + cell / 2, cy * cell + cell / 2, cs.pts, cs.mult > 1 || cs.pts >= 200);
      }
      if (cs.cascade >= 2 && !fast) cascadeCounter(cs.cascade);
      const lvlC = cs.cascade >= 6 ? 4 : cs.cascade >= 5 ? 3 : cs.cascade >= 4 ? 2 : cs.cascade >= 3 ? 1 : cs.removed.length >= 12 ? 2 : cs.removed.length >= 8 ? 1 : cs.removed.length >= 6 && cs.cascade >= 2 ? 0 : -1;
      if (lvlC >= 0 && !fast) announce(lvlC);
      await wait(fast ? .12 : cs.activated.length || cs.fx.length ? .3 : .2);
    }
    async function animateFall(fs, fast) {
      let maxEnd = 0, landed = 0;
      for (const sp of fs.spawned) { const p = board.pieceAt(sp.r, sp.c); if (!p) continue; const v = view(p, sp.from, sp.c); v.x = px(sp.c); v.y = py(sp.from); v.alpha = 1; v.body.scale.set(1); }
      const all = fs.moved.map(m => ({ id: m.id, c: m.c, to: m.to })).concat(fs.spawned.map(s => ({ id: s.id, c: s.c, to: s.r })));
      for (const m of all) {
        const v = views.get(m.id); if (!v) continue;
        const ty = py(m.to), dist = Math.max(.4, (ty - v.y) / cell);
        const dur = (fast ? .7 : 1) * (.12 + .085 * Math.sqrt(dist) * 1.5), delay = m.c * .012 + (board.rows - m.to) * .016;
        maxEnd = Math.max(maxEnd, dur + delay + .1);
        gsap.killTweensOf(v);
        tw(v, { x: px(m.c), y: ty, duration: dur, delay, ease: 'power2.in', onComplete: () => {
          if (v.destroyed) return; landed++; if (landed === 1) snd('land');
          const tl = T(gsap.timeline()); tl.to(v.body.scale, { x: 1.16, y: .8, duration: .06, ease: 'power1.out' }).to(v.body.scale, { x: 1, y: 1, duration: .42, ease: 'elastic.out(1,0.35)' });
          v.body.y = 0; T(gsap.fromTo(v.body, { y: cell * .04 }, { y: 0, duration: .3, ease: 'power2.out' }));
        } });
      }
      for (const s of fs.collected) {
        snd('gem'); floatScore(px(s.c), py(s.r), 500, true); sparkle(px(s.c), py(s.r), 10, 0xffe08a, .8); ringFx(px(s.c), py(s.r), 3, 0xffe08a);
        const v = views.get(s.id); views.delete(s.id);
        const to = [...goalsEl.querySelectorAll('.m3x-goal')].find((n, i) => { const g = board.goalList()[i]; return g && g.kind === 'seeds'; });
        if (to) flyIcon(icon('seeds'), pagePos(px(s.c), py(s.r)), to, 0, cell * .9);
        if (v) T(gsap.to(v, { alpha: 0, y: v.y + cell * .5, duration: .25, onComplete: () => v.destroy({ children: true }) }));
      }
      if (all.length) await wait(Math.min(1.1, maxEnd));
    }
    async function afterMove() {
      const e = board.endMove();
      updateHud(); saveCur();
      if (e.vine) {
        snd('leaf'); refreshStatic(); const s = slots.block.get(e.vine.r * 16 + e.vine.c);
        const v = [...views.values()].find(v => Math.abs(v.x - px(e.vine.c)) < 1 && Math.abs(v.y - py(e.vine.r)) < 1 && !board.pieceAt(e.vine.r, e.vine.c));
        if (v) { views.delete(v.p.id); T(gsap.to(v.body.scale, { x: 0, y: 0, duration: .2, onComplete: () => v.destroy({ children: true }) })); }
        if (s) T(gsap.fromTo(s.scale, { x: 0, y: 0 }, { x: s.base, y: s.base, duration: .45, ease: 'back.out(2.5)' }));
        tip(STR('vine'), 1600); await wait(.35);
      }
      syncViews();
      if (e.shuffled) await animateShuffle();
      if (e.win) { await winFlow(); return; }
      if (e.lose) { await loseFlow(); return; }
      busy = false; idleAt = performance.now();
      if (tut) nextTutorial();
      if (layoutPending) layoutBoard();
    }
    async function animateShuffle(manual) {
      snd('whoosh'); if (!manual) tip(STR('shuffled'), 1600);
      const cx = board.cols * cell / 2, cy = board.rows * cell / 2, vs = [...views.values()];
      await Promise.all(vs.map((v, i) => twP(v, { x: cx + Math.cos(i) * cell * .6, y: cy + Math.sin(i) * cell * .6, duration: .3, ease: 'power2.in' })));
      for (const v of vs) { v.key = ''; dress(v); }
      syncViews();
      const ps = [];
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) { const p = board.pieceAt(r, c); if (!p) continue; const v = views.get(p.id); ps.push(twP(v, { x: px(c), y: py(r), duration: .45, delay: Math.random() * .1, ease: 'back.out(1.6)' })); }
      await Promise.all(ps);
    }

    /* =================================================================== win / lose */
    function rocket(b, delay) {
      return new Promise(res => {
        const mr = movesEl.getBoundingClientRect(), cr = app.canvas.getBoundingClientRect();
        const x0 = mr.left + mr.width / 2 - cr.left - bx, y0 = mr.top + mr.height / 2 - cr.top - by, x1 = px(b.c), y1 = py(b.r);
        const cxm = (x0 + x1) / 2 + (Math.random() - .5) * cell * 3, cym = Math.min(y0, y1) - cell * 2.5;
        const s = new PIXI.Sprite(TX.spark); s.anchor.set(.5); s.blendMode = 'add'; s.scale.set(cell * .55 / 64); s.tint = RAINBOW_HEX[Math.floor(Math.random() * 6)]; L.top.addChild(s);
        const o = { t: 0 };
        tw(o, { t: 1, duration: .55, delay, ease: 'power1.in', onStart: () => snd('whoosh'), onUpdate: () => { const t = o.t, u = 1 - t; s.x = u * u * x0 + 2 * u * t * cxm + t * t * x1; s.y = u * u * y0 + 2 * u * t * cym + t * t * y1; s.rotation += .3; if (Math.random() < .8) part(TX.glow, s.x, s.y, { tint: s.tint, s: cell * .35 / 128, s1: 0, life: .35, g: 60 }); },
          onComplete: () => {
            s.destroy();
            for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, sp = (260 + Math.random() * 120) * U(); part(TX.spark, x1, y1, { tint: RAINBOW_HEX[i % 6], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 260 * U(), drag: 2.2, s: cell * .3 / 64, s1: 0, life: .8 }); }
            part(TX.glow, x1, y1, { s: cell * .8 / 128, s1: cell * 2.6 / 128, life: .35, g: 0 });
            snd('pop'); const p = board.pieceAt(b.r, b.c); const v = p && views.get(p.id); if (v) { dress(v); T(gsap.fromTo(v.body.scale, { x: 1.5, y: 1.5 }, { x: 1, y: 1, duration: .4, ease: 'back.out(2)' })); }
            res();
          } });
      });
    }
    function banner(text, stops, stroke) {
      const s = new PIXI.Sprite(ttex(text, Math.round(Math.min(90, cell * 1.05) * DPR), stops || ['#fffbe0', '#ffd23a', '#ff6a00'], stroke || '#5a1a00')); s.anchor.set(.5); s.x = board.cols * cell / 2; s.y = board.rows * cell * .45; s.scale.set(0); L.top.addChild(s);
      const k = 1 / DPR; const tl = T(gsap.timeline({ onComplete: () => s.destroy() }));
      tl.to(s.scale, { x: k, y: k, duration: .6, ease: 'elastic.out(1,0.45)' }).to(s, { alpha: 0, y: s.y - cell, duration: .4, ease: 'power2.in' }, 1.1);
      sparkle(s.x, s.y, 12, 0xfff2a0, 3);
    }
    // Win flow: celebration -> bonus (hard cap ~4 s, tap skips) -> stars saved -> win card -> Kit.result.
    const BONUS_ROCKETS = 8, BONUS_CASH = 250;
    let pendingWin = null, bonusSkip = null;
    function settleNow() {
      // finish every pending clear/fall without animation (used by skip and the time cap)
      for (let g = 0; g < 80; g++) { const cs = board.clearStep(); const fs = board.fallStep(); if (!cs && !fs) break; }
      placeAll(); refreshStatic(); updateHud();
    }
    function commitWin() {
      if (!pendingWin) return null;
      const w = pendingWin; pendingWin = null;
      const st = starsOf(w.Lv, w.board.score);
      D.stars[w.lvl] = Math.max(D.stars[w.lvl] || 0, st);
      if (w.first && st === 3) { D.boost.hammer++; w.gifts.push(STR('earnedHammer')); }
      ctx.save();
      return { st, reward: w.first ? [0, 5, 8, 12][st] : 2, gifts: w.gifts };
    }
    async function winFlow() {
      busy = true; clearHint(); endTutorial(false); tip(''); updateHud();
      const myGen = gen;
      const Lv = LEVELS[lvl], first = !D.stars[lvl];
      const prevUnlocked = D.unlocked;
      // progress (unlock, packs, stars so far) is saved at once; stars are upgraded after the bonus
      D.unlocked = Math.max(D.unlocked, lvl + 1); D.cur = null;
      const gifts = [];
      if (first && (lvl + 1) % 5 === 0) { D.boost.shuffle++; D.boost.moves++; gifts.push(STR('earnedPack')); }
      if (first && (lvl + 1) % 4 === 0) { D.pre.s++; D.pre.b++; }
      if (first && (lvl + 1) % 10 === 0) D.pre.r++;
      ctx.save();
      if (D.unlocked >= 10) ctx.badge('match3_10'); if (D.unlocked >= 30) ctx.badge('match3_30');
      pendingWin = { lvl, Lv, first, gifts, board };
      // save the win with the stars earned so far right away; the bonus can only add to them
      D.stars[lvl] = Math.max(D.stars[lvl] || 0, starsOf(Lv, board.score)); ctx.save();
      snd('win'); banner(STR('goalsDone'), ['#ffffff', '#c6ff6a', '#2fae4a'], '#0b3a14');
      await wait(1.0); if (dead || myGen !== gen) return;
      if (board.moves > 0) {
        const t0 = performance.now(), cap = t0 + 3200;
        let skipped = false, skipRes;
        const skipP = new Promise(r => { skipRes = r; });
        const skip = e => { if (skipped) return; skipped = true; e && e.preventDefault && e.preventDefault(); skipRes(); };
        root.addEventListener('pointerdown', skip); bonusSkip = skip;
        tip(STR('tapSkip'));
        banner(STR('bonusTime')); snd('boost');
        await Promise.race([wait(.55), skipP]); if (dead || myGen !== gen) return;
        const shots = [];
        if (!skipped) {
          for (let i = 0; i < BONUS_ROCKETS && board.moves > 0; i++) { const b = board.bonusStep(); if (b && b.r >= 0) shots.push(b); }
          movesB.textContent = board.moves; Kit.bump(movesEl);
          await Promise.race([Promise.all(shots.map((b, i) => rocket(b, i * .06))), skipP]); if (dead || myGen !== gen) return;
          if (!skipped) { await Promise.race([resolve(true, cap), skipP]); if (dead || myGen !== gen) return; }
        } else { for (let i = 0; i < BONUS_ROCKETS && board.moves > 0; i++) board.bonusStep(); }
        settleNow();
        // the rest of the moves are paid out as points
        const rest = board.moves;
        if (rest > 0) {
          board.moves = 0; board.score += rest * BONUS_CASH;
          const o = { m: rest };
          await Promise.race([twP(o, { m: 0, duration: skipped ? .2 : Math.min(.5, Math.max(0, (cap - performance.now()) / 1000)), ease: 'none', onUpdate: () => { movesB.textContent = Math.round(o.m); } }), skipP.then(() => wait(.15))]);
          if (dead || myGen !== gen) return;
          snd('coins'); floatScore(board.cols * cell / 2, board.rows * cell / 2, rest * BONUS_CASH);
        }
        root.removeEventListener('pointerdown', skip); bonusSkip = null; tip('');
      }
      updateHud();
      const w = commitWin(); if (!w) return;
      const st = w.st, reward = w.reward;
      mode = 'done';
      await winScreen(st, board.score);
      if (dead || myGen !== gen) return;
      gifts.forEach((g, i) => setTimeout(() => !dead && ctx.toast(g), 600 + i * 900));
      const hop = D.unlocked > prevUnlocked ? lvl : null;
      Kit.result(ctx, {
        result: 'win', title: STR('levelDone', { n: lvl + 1 }), stars: reward, game: 'match3', starsEarned: st, score: board.score,
        lines: [STR('scoreLine', { s: fmt(board.score), m: 0 }), STR('starsLine', { s: '★'.repeat(st) + '☆'.repeat(3 - st) })],
        onNext: lvl + 1 < N ? () => { showMap(lvl + 1, hop, () => openSheet(lvl + 1)); } : null, nextLabel: Kit.t('next'),
        onAgain: () => { showMap(lvl, hop, () => openSheet(lvl)); }
      });
    }
    function winScreen(st, score) {
      return new Promise(res => {
        ovEl.className = 'm3x-ov on';
        ovEl.innerHTML = `<div class="m3x-win lite"><div class="m3x-rays"></div><div class="m3x-wincard lite">
          <h2 class="m3x-wintitle">${esc(STR('winTitle'))}</h2>
          <div class="m3x-stars3">${[0, 1, 2].map(i => `<span class="sl s${i}"><img alt="" src="${canv.starOff.toDataURL()}"><img class="on" alt="" src="${canv.starOn.toDataURL()}"></span>`).join('')}</div>
          <div class="m3x-winscore"><small>${esc(STR('score'))}</small><b>0</b></div></div></div>`;
        const card = ovEl.querySelector('.m3x-wincard'), sb = ovEl.querySelector('.m3x-winscore b');
        snd('win_big');
        const tl = T(gsap.timeline({ onComplete: () => { const w = ovEl.querySelector('.m3x-win'); if (w) T(gsap.to(w, { opacity: 0, duration: .25, onComplete: () => { ovEl.innerHTML = ''; ovEl.className = 'm3x-ov'; } })); res(); } }));
        tl.fromTo(ovEl.querySelector('.m3x-rays'), { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .6, ease: 'expo.out' })
          .fromTo(card, { scale: .2, opacity: 0, rotation: -6 }, { scale: 1, opacity: 1, rotation: 0, duration: .65, ease: 'back.out(1.8)' }, '<.1');
        const o = { v: 0 }; tl.to(o, { v: score, duration: .6, ease: 'power2.out', onUpdate: () => { sb.textContent = fmt(o.v); } }, '>-0.1');
        [0, 1, 2].forEach(i => {
          if (i >= st) return;
          const img = ovEl.querySelector(`.s${i} img.on`);
          tl.fromTo(img, { scale: 3.2, opacity: 0, rotation: -40 }, { scale: 1, opacity: 1, rotation: 0, duration: .3, ease: 'back.out(2.6)', onStart: () => snd('star', { i: i + 1 }),
            onComplete: () => { T(gsap.fromTo(card, { y: 6 }, { y: 0, duration: .3, ease: 'elastic.out(1,0.4)' })); const r = img.getBoundingClientRect(), cr = app.canvas.getBoundingClientRect(); confetti(r.left + r.width / 2 - cr.left, r.top + r.height / 2 - cr.top, 26); } }, i ? '>+0.05' : '<+0.15');
        });
        tl.add(() => confetti(app.screen.width / 2, -20, 90, true), '>');
        tl.to({}, { duration: .45 });
      });
    }
    function confetti(x, y, n, rain) {
      const W = app.screen.width;
      for (let i = 0; i < n; i++) {
        const a = rain ? Math.PI / 2 : Math.random() * TAU, sp = rain ? 80 + Math.random() * 200 : 250 + Math.random() * 450;
        part(i % 3 ? TX.shard : TX.drop, rain ? Math.random() * W : x, rain ? y - Math.random() * 200 : y, { layer: L.over, add: false, tint: RAINBOW_HEX[i % 6], vx: Math.cos(a) * sp + (rain ? (Math.random() - .5) * 80 : 0), vy: Math.sin(a) * sp - (rain ? 0 : 220), g: rain ? 160 : 600, drag: rain ? 0 : 1.2, s: (rain ? .55 : .45) + Math.random() * .4, s1: .3, life: rain ? 3 + Math.random() : 1.4, spin: (Math.random() - .5) * 14 });
      }
    }
    async function loseFlow() {
      const myGen = gen;
      busy = true; clearHint(); endTutorial(false);
      const gl = board.goalList().filter(g => g.have < g.need);
      if (!adUsed) {
        snd('warning');
        const more = await new Promise(res => {
          ovEl.className = 'm3x-ov on dim';
          ovEl.innerHTML = `<div class="m3x-card m3x-fail"><h3>${esc(STR('failTitle'))}</h3><p>${esc(STR('failMissing'))}</p>
            <div class="m3x-missing">${gl.map(g => `<span><img alt="" src="${icon(g.kind, g.t)}"><b>${g.kind === 'score' ? fmt(g.need - g.have) : g.need - g.have}</b></span>`).join('')}</div>
            <button class="m3x-b3 amber big more">${ICON.ad}<span>${esc(STR('plus5ad'))}</span></button><small class="m3x-sub">${esc(STR('plus5sub'))}</small>
            <button class="m3x-b3 ghost giveup">${esc(STR('giveUp'))}</button></div>`;
          T(gsap.fromTo(ovEl.querySelector('.m3x-card'), { y: 60, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.8)' }));
          ovEl.querySelector('.more').addEventListener('click', () => { snd('ui_tap'); res(true); });
          ovEl.querySelector('.giveup').addEventListener('click', () => { snd('ui_tap'); res(false); });
        });
        if (dead) return;
        hideOverlays();
        if (more) {
          adUsed = true; const ok = await ctx.ad(); if (dead || myGen !== gen) return;
          if (ok) { board.moves += 5; updateHud(); saveCur(); T(gsap.fromTo(movesEl, { scale: 1.6 }, { scale: 1, duration: .6, ease: 'elastic.out(1,0.4)' })); snd('boost'); busy = false; idleAt = performance.now(); return; }
        }
      }
      loseLife(); D.cur = null; ctx.save(); updateHud(); mode = 'done';
      snd('lose');
      Kit.result(ctx, { result: 'lose', title: STR('levelLost', { n: lvl + 1 }), lines: [STR('scoreLine', { s: fmt(board.score), m: 0 }), STR('lifeLost', { n: lives() })], onAgain: () => { showMap(lvl, null, () => openSheet(lvl)); } });
    }

    /* =================================================================== boosters */
    async function boosterClick(k) {
      if (mode !== 'level') return;
      snd('ui_tap');
      if (k === 'menu') { openMenu(); return; }
      if (busy) return;
      if (D.boost[k] <= 0) { const ok = await ctx.ad(); if (!ok || dead) return; D.boost[k]++; ctx.save(); refreshBoosters(); snd('unlock'); ctx.toast(STR(k === 'hammer' ? 'hammer' : k === 'shuffle' ? 'shuffle' : 'plus5') + ' +1'); return; }
      if (k === 'hammer') { hammerMode = !hammerMode; setSel(null); refreshBoosters(); tip(hammerMode ? STR('hammerHint') : ''); }
      else if (k === 'shuffle') { if (tut) return; D.boost.shuffle--; ctx.save(); refreshBoosters(); busy = true; clearHint(); board.shuffle(); await animateShuffle(true); saveCur(); busy = false; idleAt = performance.now(); }
      else if (k === 'moves') { if (plusUsed) return; D.boost.moves--; plusUsed = true; board.moves += 5; snd('boost'); ctx.save(); updateHud(); saveCur(); T(gsap.fromTo(movesEl, { scale: 1.5 }, { scale: 1, duration: .6, ease: 'elastic.out(1,0.4)' })); }
    }
    async function doHammer(r, c) {
      const x = board.cell(r, c); if (!x || (!x.p && !x.stone && !x.vine)) return;
      hammerMode = false; D.boost.hammer--; ctx.save(); refreshBoosters(); tip('');
      busy = true; board.hammer(r, c); await resolve(); if (dead) return;
      syncViews(); updateHud(); saveCur(); busy = false; idleAt = performance.now();
    }
    boostEl.addEventListener('click', e => { const b = e.target.closest('.m3x-bst'); if (b && !b.disabled) boosterClick(b.dataset.b); });
    function openMenu() {
      ovEl.className = 'm3x-ov on dim';
      ovEl.innerHTML = `<div class="m3x-card m3x-menu"><h3>${esc(STR('level'))} ${lvl + 1}</h3>
        <button class="m3x-b3 green big resume">${ICON.play}<span>${esc(STR('resumeBtn'))}</span></button>
        <button class="m3x-b3 blue rules">${ICON.book}<span>${esc(Kit.t('rules'))}</span></button>
        <button class="m3x-b3 ghost tomap">${esc(STR('toMap'))}</button></div>`;
      T(gsap.fromTo(ovEl.querySelector('.m3x-card'), { scale: .8, opacity: 0 }, { scale: 1, opacity: 1, duration: .35, ease: 'back.out(2)' })); snd('ui_open');
      ovEl.querySelector('.resume').addEventListener('click', () => { snd('ui_close'); hideOverlays(); idleAt = performance.now(); });
      ovEl.querySelector('.rules').addEventListener('click', () => { snd('ui_tap'); Kit.rules(L(Games.match3.name), STR('rules')); });
      ovEl.querySelector('.tomap').addEventListener('click', () => { snd('ui_tap'); if (busy) return; Kit.confirm(Kit.t('confirmNew'), () => { D.cur = null; ctx.save(); showMap(lvl); }); });
    }

    /* =================================================================== saga map */
    let mapY = 0, mapVel = 0, mapMin = 0, mapH = 0, mapNodes = [], mapFox = null, mapPts = [], mapCur = null, mapSP = 120;
    function nodePos(i, W) { const MW = Math.min(W, 720), amp = Math.min(MW * .25, 200); return [W / 2 + amp * Math.sin(i * .92), mapH - 170 - i * mapSP]; }
    function buildMap() {
      if (!app) return;
      L.map.removeChildren().forEach(c => c.destroy({ children: true }));
      const W = app.screen.width, H = app.screen.height;
      mapSP = Math.max(124, Math.min(160, H * .18)); mapH = 170 * 2 + (N - 1) * mapSP + 120; mapMin = Math.min(0, H - mapH);
      const tiles = new PIXI.Container(); L.map.addChild(tiles);
      const im = bgImgs.map; if (!TX.mapTile || (im && !TX.mapTileArt)) { TX.mapTile = tex(im || paintMapTile(540, 960, 5)); TX.mapTileArt = !!im; }
      // painted art in columns (mirrored side by side and top to bottom so the seams match)
      const tt = TX.mapTile, tw = Math.min(W, 720), k = tw / tt.width, th = tt.height * k;
      const cols = 0; // wide screens: one painted column in the middle, the game backdrop shows at the sides
      for (let cx = -cols; cx <= cols; cx++) for (let y = 0, i = 0; y < mapH + th; y += th, i++) { const s = new PIXI.Sprite(tt); const fx = cx % 2 ? -k : k; s.scale.set(fx, i % 2 ? -k : k); s.x = W / 2 - tw / 2 + cx * tw + (fx < 0 ? tw : 0); s.y = i % 2 ? y + th : y; if (cx) s.tint = 0xd8e0d0; tiles.addChild(s); }
      if (W > tw + 4) { const x0 = W / 2 - tw / 2, sh = new PIXI.Graphics(); for (let k2 = 0; k2 < 14; k2++) { const a = .05 * (1 - k2 / 14); sh.rect(x0 - 3 - k2 * 3, 0, 3, mapH + th).fill({ color: 0x0a1a10, alpha: a * 6 > 1 ? 1 : a * 6 }); sh.rect(x0 + tw + k2 * 3, 0, 3, mapH + th).fill({ color: 0x0a1a10, alpha: a * 6 > 1 ? 1 : a * 6 }); } sh.rect(x0 - 2, 0, 2, mapH + th).fill({ color: 0xe9c88a, alpha: .8 }); sh.rect(x0 + tw, 0, 2, mapH + th).fill({ color: 0xe9c88a, alpha: .8 }); tiles.addChild(sh); }
      // path (Catmull-Rom through the nodes)
      const P = []; for (let i = 0; i < N; i++) P.push(nodePos(i, W));
      mapPts = [];
      for (let i = 0; i < N - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(N - 1, i + 2)]; for (let s = 0; s < 12; s++) { const t = s / 12, t2 = t * t, t3 = t2 * t; mapPts.push([.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3), i + t]); } }
      mapPts.push([P[N - 1][0], P[N - 1][1], N - 1]);
      const road = new PIXI.Graphics();
      const stroke = (w, color, alpha, upto) => { road.moveTo(mapPts[0][0], mapPts[0][1]); for (const q of mapPts) { if (upto != null && q[2] > upto) break; road.lineTo(q[0], q[1]); } road.stroke({ width: w, color, alpha, cap: 'round', join: 'round' }); };
      stroke(34, 0x3e5a20, .35); stroke(28, 0xa07a42, 1); stroke(20, 0xe9d3a0, 1);
      mapPts.forEach((q, i) => { if (i % 4 === 0) road.circle(q[0] + Math.sin(i) * 4, q[1], 2.5).fill({ color: 0xb89a62, alpha: .9 }); });
      stroke(6, 0xffffff, .55, D.unlocked);
      L.map.addChild(road);
      // smog over the locked part of the forest
      const fogC = new PIXI.Container(); L.map.addChild(fogC);
      const yLock = nodePos(Math.min(N - 1, D.unlocked + 2), W)[1] - mapSP * .5;
      const fx0 = Math.max(-40, W / 2 - 400), fx1 = Math.min(W + 60, W / 2 + 400);
      for (let y = yLock; y > -100; y -= 70) for (let x = fx0; x < fx1; x += 110) { const f = new PIXI.Sprite(TX.mapFog); f.anchor.set(.5); f.x = x + (Math.random() - .5) * 50; f.y = y + (Math.random() - .5) * 40; f.scale.set(1.4 + Math.random() * .6); f.alpha = .38; f.ph = Math.random() * TAU; fogC.addChild(f); }
      L.mapFogC = fogC;
      // nodes
      mapNodes = [];
      const nodesC = new PIXI.Container(); L.map.addChild(nodesC);
      for (let i = 0; i < N; i++) {
        const [x, y] = P[i], st = D.stars[i] || 0, kind = i === D.unlocked ? 'cur' : i > D.unlocked ? 'lock' : 'done';
        const n = new PIXI.Container(); n.x = x; n.y = y; nodesC.addChild(n);
        if (kind === 'cur') { const g = new PIXI.Sprite(TX.glow); g.anchor.set(.5); g.blendMode = 'add'; g.tint = 0xffd36a; g.scale.set(1.9); n.addChild(g); n.glow = g;
          const ring = new PIXI.Graphics().circle(0, 0, 58).stroke({ width: 6, color: 0xfff2a8, alpha: .9 }); n.addChild(ring); n.ring = ring; }
        const d = new PIXI.Sprite(TX.node[kind]); d.anchor.set(.5); d.scale.set((kind === 'cur' ? 104 : 84) / 128); n.addChild(d); n.disc = d;
        const txt = new PIXI.Text({ text: String(i + 1), style: { fontFamily: '"Baloo 2","Nunito","Segoe UI",system-ui,sans-serif', fontWeight: '900', fontSize: kind === 'cur' ? 36 : 29, fill: kind === 'lock' ? '#e9ecf2' : '#ffffff', stroke: { color: kind === 'cur' ? '#7a3a00' : kind === 'lock' ? '#3a3f52' : '#0b4020', width: 5 } } });
        txt.anchor.set(.5); txt.y = -2; txt.resolution = DPR; n.addChild(txt);
        if (kind === 'lock') { const lk = new PIXI.Sprite(TX.lock); lk.anchor.set(.5); lk.scale.set(.5); lk.x = 27; lk.y = 22; n.addChild(lk); }
        if (kind === 'done') for (let s = 0; s < 3; s++) { const sp = new PIXI.Sprite(s < st ? TX.starOn : TX.starOff); sp.anchor.set(.5); sp.scale.set(30 / 96); sp.x = (s - 1) * 26; sp.y = -44 + (s === 1 ? -7 : 0); n.addChild(sp); }
        n.i = i; n.kind = kind; mapNodes.push(n);
      }
      mapFox = new PIXI.Sprite(TX.fox); mapFox.anchor.set(.5, .92); mapFox.scale.set(96 / 200); L.map.addChild(mapFox);
      placeFox(Math.min(N - 1, D.unlocked));
      // chapter title + top sign
      $('.m3x-chapter').textContent = STR('chapter');
    }
    function placeFox(i) { if (!mapFox) return; const [x, y] = nodePos(i, app.screen.width); mapFox.x = x + (x > app.screen.width / 2 ? -50 : 50); mapFox.y = y - 10; mapFox.base = mapFox.y; }
    function clampMap(hard) { if (hard) mapY = Math.max(mapMin, Math.min(0, mapY)); }
    function scrollToNode(i, anim) { const H = app.screen.height, y = Math.max(mapMin, Math.min(0, H * .58 - nodePos(i, app.screen.width)[1])); if (anim) { mapVel = 0; return twP({ get v() { return mapY; }, set v(x) { mapY = x; } }, { v: y, duration: .7, ease: 'power2.inOut' }); } mapY = y; }
    function tickMap(dt) {
      if (!mapDrag) { if (Math.abs(mapVel) > .05) { mapY += mapVel * dt * 60; mapVel *= Math.pow(.93, dt * 60); } if (mapY > 0) { mapY += (0 - mapY) * Math.min(1, dt * 12); mapVel = 0; } if (mapY < mapMin) { mapY += (mapMin - mapY) * Math.min(1, dt * 12); mapVel = 0; } }
      L.map.y = mapY;
      for (const n of mapNodes) if (n.glow) { n.glow.alpha = .6 + .35 * Math.sin(tNow * 3); n.glow.scale.set(1.75 + .2 * Math.sin(tNow * 3)); const ph = (tNow * .9) % 1; n.ring.scale.set(.9 + ph * .55); n.ring.alpha = 1 - ph; n.disc.scale.set((104 + 5 * Math.sin(tNow * 3)) / 128); }
      if (mapFox && !mapFox.hopping) mapFox.y = mapFox.base - Math.abs(Math.sin(tNow * 2.2)) * 4;
      if (L.mapFogC) for (const f of L.mapFogC.children) { f.x += Math.sin(tNow * .4 + f.ph) * .15; f.alpha = .32 + .08 * Math.sin(tNow * .7 + f.ph); }
    }
    function mapDown(e) { mapDrag = { y: e.clientY, y0: mapY, t: performance.now(), moved: 0, last: e.clientY, lt: performance.now() }; mapVel = 0; try { app.canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } }
    function mapMove(e) {
      if (!mapDrag) return;
      const dy = e.clientY - mapDrag.y; mapDrag.moved = Math.max(mapDrag.moved, Math.abs(dy));
      let y = mapDrag.y0 + dy; if (y > 0) y *= .4; if (y < mapMin) y = mapMin + (y - mapMin) * .4; mapY = y;
      const now = performance.now(), dtt = Math.max(1, now - mapDrag.lt); mapVel = (e.clientY - mapDrag.last) / dtt * 16; mapDrag.last = e.clientY; mapDrag.lt = now;
    }
    function mapUp(e) {
      if (!mapDrag) return; const d = mapDrag; mapDrag = null;
      if (performance.now() - d.lt > 90) mapVel = 0;
      if (d.moved < 8) { mapVel = 0; const [x, y] = localXY(e); const wy = y - mapY; for (const n of mapNodes) if (Math.hypot(n.x - x, n.y - wy) < 52 && n.kind !== 'lock') { snd('ui_tap'); T(gsap.fromTo(n.scale, { x: .85, y: .85 }, { x: 1, y: 1, duration: .4, ease: 'elastic.out(1,0.4)' })); openSheet(n.i); return; } }
    }
    let lifeIv = 0;
    function updateMapHud() { const n = lives(); mapHud.querySelector('.lives b').textContent = n; mapHud.querySelector('.lives small').textContent = lifeCountdown(); mapHud.querySelector('.stars b').textContent = D.stars.reduce((a, b) => a + (b || 0), 0) + '/' + N * 3; mapHud.querySelector('.refill').hidden = n >= LIFE_MAX; mapHud.querySelector('.play span').textContent = `${STR('level')} ${Math.min(N, D.unlocked + 1)}`; }
    async function showMap(focus, hopFrom, after) {
      hideOverlays(); clearBoardView(); board = null; tip('');
      mode = 'map'; busy = false; L.game.visible = false; L.map.visible = true; hudEl.hidden = true; mapHud.hidden = false;
      layout(); buildMap(); updateMapHud();
      clearInterval(lifeIv); lifeIv = setInterval(() => { if (!dead && mode === 'map') updateMapHud(); }, 1000);
      const target = Math.min(N - 1, focus != null ? focus : D.unlocked);
      if (hopFrom != null && hopFrom + 1 === D.unlocked && hopFrom + 1 < N) {
        placeFox(hopFrom); scrollToNode(hopFrom);
        await wait(.45); if (dead || mode !== 'map') return;
        const n = mapNodes[hopFrom + 1]; if (n) { T(gsap.fromTo(n.scale, { x: 0, y: 0 }, { x: 1, y: 1, duration: .7, ease: 'elastic.out(1,0.45)' })); snd('unlock'); }
        scrollToNode(hopFrom + 1, true);
        await foxHop(hopFrom, hopFrom + 1);
      } else scrollToNode(target);
      if (after && !dead && mode === 'map') after();
    }
    async function foxHop(a, b) {
      const pts = mapPts.filter(q => q[2] >= a && q[2] <= b); if (!pts.length || !mapFox) return;
      mapFox.hopping = true; const hops = 3;
      for (let h = 1; h <= hops && !dead; h++) {
        const q = pts[Math.min(pts.length - 1, Math.round(pts.length * h / hops) - 1)], sx = mapFox.x, sy = mapFox.y, ex = q[0] + (q[0] > app.screen.width / 2 ? -50 : 50), ey = q[1] - 10, o = { t: 0 };
        snd('jump');
        await twP(o, { t: 1, duration: .32, ease: 'power1.inOut', onUpdate: () => { mapFox.x = sx + (ex - sx) * o.t; mapFox.y = sy + (ey - sy) * o.t - Math.sin(o.t * Math.PI) * 34; mapFox.scale.x = (ex < sx ? -1 : 1) * 96 / 200; } });
        T(gsap.fromTo(mapFox.scale, { y: 96 / 200 * .8 }, { y: 96 / 200, duration: .3, ease: 'elastic.out(1,0.4)' })); snd('step');
      }
      mapFox.scale.x = 96 / 200; mapFox.base = mapFox.y; mapFox.hopping = false;
    }
    function layoutMap() { if (!app || mode !== 'map') return; const W = app.screen.width; if (Math.abs((buildMap.w || 0) - W) > 2 || Math.abs((buildMap.h || 0) - app.screen.height) > 40) { buildMap.w = W; buildMap.h = app.screen.height; const cur = nodeAtCenter(); buildMap(); scrollToNode(cur); } }
    function nodeAtCenter() { const H = app.screen.height; let best = Math.min(N - 1, D.unlocked), bd = 1e9; for (let i = 0; i < N; i++) { const d = Math.abs(nodePos(i, app.screen.width)[1] + mapY - H * .58); if (d < bd) { bd = d; best = i; } } return best; }
    mapHud.querySelector('.play').addEventListener('click', () => { snd('ui_tap'); openSheet(Math.min(N - 1, D.unlocked)); });
    mapHud.querySelector('.rules').addEventListener('click', () => { snd('ui_tap'); Kit.rules(L(Games.match3.name), STR('rules')); });
    mapHud.querySelector('.refill').addEventListener('click', async () => { snd('ui_tap'); if (await refillLives()) updateMapHud(); });

    /* ---------- start sheet: goals + booster choice ---------- */
    function goalName(g) { return g.kind === 'collect' ? pieceName(g.t) : g.kind === 'smog' ? STR('goalSmog') : g.kind === 'seeds' ? STR('goalSeeds') : STR('score'); }
    function goalLabel(g) { return g.kind === 'collect' ? STR('collect', { n: g.need }) + ' ' + pieceName(g.t) : g.kind === 'smog' ? STR('smogN', { n: g.need }) : g.kind === 'seeds' ? STR('seeds', { n: g.need }) : STR('score', { n: fmt(g.need) }); }
    function openSheet(i) {
      if (dead || mode !== 'map') return;
      const Lv = LEVELS[i], tmp = new Board(Lv, () => .5), n = lives(), chosen = { s: 0, b: 0, r: 0 }, st = D.stars[i] || 0;
      ovEl.className = 'm3x-ov on dim';
      ovEl.innerHTML = `<div class="m3x-card m3x-sheet"><button class="m3x-x" aria-label="${esc(Kit.t('close'))}">×</button>
        <div class="m3x-ribbon">${esc(STR('level'))} ${i + 1}</div>
        <div class="m3x-sstars">${[0, 1, 2].map(k => `<img alt="" src="${(k < st ? canv.starOn : canv.starOff).toDataURL()}">`).join('')}</div>
        <h4>${esc(STR('goalsTitle'))}</h4>
        <div class="m3x-sgoals">${tmp.goalList().map(g => `<div class="m3x-sgoal"><img alt="" src="${icon(g.kind, g.t)}"><b>${g.kind === 'score' ? fmt(g.need) : g.need}</b><small>${esc(goalName(g))}</small></div>`).join('')}</div>
        <div class="m3x-srow"><span>${esc(STR('moves'))}: <b>${Lv.moves}</b></span><span class="m3x-lv">${ICON.heart}<b>${n}</b></span></div>
        ${TIPS[i] ? `<p class="m3x-new">${esc(STR(TIPS[i]))}</p>` : ''}
        <h4>${esc(STR('boosters'))}</h4>
        <div class="m3x-pre">${[['s', 'preS', icon('s')], ['b', 'preB', icon('b', 1)], ['r', 'preR', icon('r')]].map(([k, lbl, src]) => `<button class="m3x-pretile" data-k="${k}"><img alt="" src="${src}"><small>${esc(STR(lbl))}</small><em class="${D.pre[k] > 0 ? '' : 'ad'}">${D.pre[k] > 0 ? D.pre[k] : '+'}</em><i class="chk">✓</i></button>`).join('')}</div>
        ${n > 0 ? `<button class="m3x-b3 green big go">${ICON.play}<span>${esc(STR('start'))}</span></button>` : `<p class="m3x-sub">${esc(STR('noLivesSub'))}</p><button class="m3x-b3 amber big refill2">${ICON.heart}<span>${esc(STR('refill'))}</span></button>`}
      </div>`;
      const card = ovEl.querySelector('.m3x-card');
      T(gsap.fromTo(card, { y: 80, opacity: 0, scale: .92 }, { y: 0, opacity: 1, scale: 1, duration: .5, ease: 'back.out(1.6)' })); snd('ui_open');
      T(gsap.fromTo(card.querySelectorAll('.m3x-sgoal'), { scale: 0 }, { scale: 1, duration: .5, stagger: .08, delay: .2, ease: 'back.out(3)' }));
      const close = () => { snd('ui_close'); T(gsap.to(card, { y: 60, opacity: 0, duration: .22, onComplete: hideOverlays })); };
      card.querySelector('.m3x-x').addEventListener('click', close);
      ovEl.onclick = e => { if (e.target === ovEl) close(); };
      card.querySelectorAll('.m3x-pretile').forEach(b => b.addEventListener('click', async () => {
        const k = b.dataset.k;
        if (chosen[k]) { chosen[k] = 0; b.classList.remove('on'); snd('ui_toggle'); return; }
        if (D.pre[k] <= 0) { const ok = await ctx.ad(); if (!ok || dead) return; D.pre[k]++; ctx.save(); const em = b.querySelector('em'); em.textContent = D.pre[k]; em.classList.remove('ad'); snd('unlock'); }
        chosen[k] = 1; b.classList.add('on'); snd('ui_toggle'); T(gsap.fromTo(b, { scale: .85 }, { scale: 1, duration: .4, ease: 'elastic.out(1,0.4)' }));
      }));
      const go = card.querySelector('.go');
      if (go) go.addEventListener('click', () => {
        snd('ui_tap'); if (lives() <= 0) return;
        for (const k in chosen) if (chosen[k]) { D.pre[k] = Math.max(0, D.pre[k] - 1); }
        ctx.save(); clearInterval(lifeIv);
        T(gsap.to(card, { scale: 1.06, opacity: 0, duration: .2, onComplete: () => startLevel(i, null, chosen) }));
      });
      const rf = card.querySelector('.refill2'); if (rf) rf.addEventListener('click', async () => { if (await refillLives()) openSheet(i); });
    }

    /* =================================================================== lifecycle */
    const cv = () => app && app.canvas;
    function bindCanvas() {
      const c = cv(); if (!c) return;
      c.addEventListener('pointerdown', onDown); c.addEventListener('pointermove', onMove); c.addEventListener('pointerup', onUp); c.addEventListener('pointercancel', onUp);
      c.addEventListener('wheel', onWheel, { passive: false });
    }
    window.addEventListener('keydown', onKey);
    const onVis = () => { if (!app) return; if (document.hidden) app.ticker.stop(); else { app.ticker.start(); idleAt = performance.now(); } };
    document.addEventListener('visibilitychange', onVis);
    async function boot() {
      loadEl.hidden = false;
      try { await loadStack(); } catch (e) { if (!dead) showLoadFail(); return; }
      if (dead) return;
      try { if (!app) await initPixi(); } catch (e) { console.error('[match3]', e); if (!dead) showLoadFail(); return; }
      if (dead || !app) return;
      bindCanvas();
      gsap.to(loadEl, { opacity: 0, duration: .35, onComplete: () => { loadEl.hidden = true; loadEl.style.opacity = ''; } });
      layout();
      if (D.cur && LEVELS[D.cur.i]) startLevel(D.cur.i, D.cur); else showMap();
    }
    const a11yIv = setInterval(() => { if (!dead && app && syncA11y()) { if (mode === 'map') buildMap(); layout(); if (board && L.game.visible && !busy) layoutBoard(); } }, 1500);
    boot();

    root.__game = {
      state: () => ({ mode, level: lvl + 1, moves: board && board.moves, score: board && board.score, goals: board && board.goalList(), lives: lives(), unlocked: D.unlocked, stars: D.stars.slice(), busy, tutorial: !!tut, cell, wide, grid: board && board.serialize().grid }),
      win() { if (mode !== 'level' || busy) return false; board.forceWin(); busy = true; winFlow(); return true; },
      lose() { if (mode !== 'level' || busy) return false; board.moves = 0; busy = true; loseFlow(); return true; },
      levelSelect(i) { document.querySelectorAll('.modal-backdrop').forEach(m => m.remove()); D.cur = null; startLevel(Math.max(0, Math.min(N - 1, i - 1))); },
      async bot() { if (mode !== 'level' || busy) return null; const m = tut && tut.move ? tut.move : Logic.botMove(board); if (!m) return null; await trySwap([m[0], m[1]], [m[2], m[3]]); return m; },
      fps() { if (!frames.length) return 0; const a = frames.reduce((x, y) => x + y, 0) / frames.length; return Math.round(1000 / a * 10) / 10; },
      frameStats() { const s = frames.slice().sort((a, b) => a - b); return { n: s.length, avg: s.reduce((a, b) => a + b, 0) / (s.length || 1), p95: s[Math.floor(s.length * .95)] || 0, max: s[s.length - 1] || 0 }; },
      resetFrames() { frames = []; },
      pixi: () => ({ app, L, TX, PT }), map: () => showMap(), sheet: i => openSheet(i - 1), board: () => board, logic: Logic, hint: () => { idleAt = -1e9; }, hop: i => showMap(i, i - 1)
    };
    return {
      leaveGuard: () => mode === 'level' && board && board.moves < LEVELS[lvl].moves,
      destroy() {
        if (pendingWin) { try { commitWin(); } catch (e) { /* ignore */ } }
        dead = true; clearInterval(lifeIv); clearInterval(a11yIv); clearTimeout(tip.t); ro.disconnect(); cancelAnimationFrame(roT);
        window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onWinResize); document.removeEventListener('visibilitychange', onVis);
        tweens.forEach(t => t.kill()); tweens.clear();
        if (app) { try { app.ticker.remove(onTick); app.stage.filters = null; app.destroy(true, { children: true }); } catch (e) { /* ignore */ } app = null; }
        texList.forEach(t => { try { t.destroy(true); } catch (e) { /* ignore */ } }); texList = [];
        root.innerHTML = ''; delete root.__game;
      }
    };
  }

  Games.register({
    id: 'match3', icon: '🫐', partner: 'p1', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
    name: { de: 'Beerenwald', en: 'Berry Woods', ru: 'Ягодный лес', uk: 'Ягідний ліс' },
    tagline: {
      de: 'Tausche Beeren, vertreibe den Smog und lass den Wald wieder atmen.',
      en: 'Swap berries, clear the smog and let the forest breathe again.',
      ru: 'Меняй ягоды, разгоняй смог и дай лесу снова дышать.',
      uk: 'Міняй ягоди, розганяй смог і дай лісу знову дихати.'
    },
    kicker: { de: '3-Gewinnt', en: 'Match-3', ru: 'Три в ряд', uk: 'Три в ряд' },
    badges: [
      { id: 'match3_10', icon: '🍃', name: { de: '10 Waldlevel geschafft', en: '10 forest levels cleared', ru: '10 лесных уровней пройдено', uk: '10 лісових рівнів пройдено' } },
      { id: 'match3_30', icon: '🌳', name: { de: 'Der ganze Beerenwald atmet', en: 'The whole Berry Woods breathe', ru: 'Весь Ягодный лес дышит', uk: 'Весь Ягідний ліс дихає' } }
    ],
    thumb, art, logic: Logic, mount
  });
})();
