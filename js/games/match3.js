// Beerenwald — match-3 in the forest. Swap berries and nuts, clear the smog, bring down the seeds.
// Pure logic (Logic) is DOM-free and Node-testable; the view renders on Canvas 2D with cached sprites.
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
      { colours: 4, moves: 20, goals: { collect: { 0: 12 } }, stars: [2600, 5200],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 4, moves: 20, goals: { collect: { 1: 12, 2: 12 } }, stars: [2700, 5000],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 4, moves: 18, goals: { score: 2600 }, stars: [3300, 4800],
        map: ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'] },
      { colours: 4, moves: 20, goals: { smog: true }, stars: [4900, 10200],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '........', '..1111..', '..1111..', '..1111..', '..1111..', '........', '........'] },
      { colours: 4, moves: 20, goals: { seeds: 2 }, stars: [11100, 19700],
        map: ['..o...o..', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 20, goals: { collect: { 3: 18 } }, stars: [1900, 3300],
        map: ['........', '........', '........', '.iiiiii.', '........', '........', '........', '........'] },
      { colours: 5, moves: 22, goals: { smog: true }, stars: [5300, 8400],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['11111111', '1......1', '1......1', '1......1', '1......1', '1......1', '1......1', '11111111'] },
      { colours: 5, moves: 22, goals: { collect: { 0: 16, 4: 16 } }, stars: [2000, 2900],
        map: ['###...###', '###...###', '###...###', '.........', '.........', '.........', '###...###', '###...###', '###...###'] },
      { colours: 5, moves: 20, goals: { collect: { 2: 22 } }, stars: [2900, 4200],
        map: ['........', '........', '........', 'ssssssss', '........', '........', '........', '........'] },
      { colours: 5, moves: 24, goals: { seeds: 3 }, stars: [6000, 10400],
        map: ['..o...o..', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 22, goals: { collect: { 1: 24 } }, stars: [3000, 4700],
        map: ['v......v', '........', '........', '........', '........', '........', '........', 'v......v'] },
      { colours: 5, moves: 22, goals: { smog: true }, stars: [4100, 5800],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '.111111.', '.122221.', '.122221.', '.122221.', '.111111.', '........', '........'] },
      { colours: 5, moves: 24, goals: { score: 6000 }, stars: [6900, 9900],
        map: ['##.###.##', '#.......#', '.........', '.........', '.........', '#.......#', '##.....##', '###...###', '####.####'] },
      { colours: 5, moves: 24, goals: { collect: { 4: 20 } }, stars: [1700, 2400],
        map: ['........', '........', '..IIII..', '..IIII..', '........', '........', '........', '........'] },
      { colours: 6, moves: 24, goals: { collect: { 0: 16, 1: 16, 2: 16 } }, stars: [2500, 3600],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 24, goals: { seeds: 2 }, stars: [5700, 8200],
        map: ['.o..S..o.', '....S....', '....S....', '....S....', '....S....', '....S....', '.........', '.........', '.........'] },
      { colours: 6, moves: 24, goals: { smog: true }, stars: [3100, 4400],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'],
        fog: ['........', '........', '........', '........', '........', '11111111', '11111111', '11111111'] },
      { colours: 5, moves: 24, goals: { collect: { 3: 30 } }, stars: [4200, 6100],
        map: ['.........', '.........', '.........', '.........', '...v.v...', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 25, goals: { seeds: 3 }, stars: [5600, 8000],
        map: ['.o.#.#.o.', '...#.#...', '...#.#...', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 26, goals: { smog: true }, stars: [3100, 5100],
        map: ['.........', '.........', '.........', '..i...i..', '.........', '..i...i..', '.........', '.........', '.........'],
        fog: ['.........', '.........', '.........', '..22222..', '..22222..', '..22222..', '.........', '.........', '.........'] },
      { colours: 6, moves: 24, goals: { score: 5000 }, stars: [5800, 8200],
        map: ['........', '........', '........', '........', '........', '........', '........', '........'] },
      { colours: 5, moves: 22, goals: { smog: true }, stars: [3100, 6100],
        map: ['.........', '.........', '.sssssss.', '.........', '.........', '.........', '.........', '.........', '.........'],
        fog: ['.........', '.........', '.........', '.1111111.', '.1111111.', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 26, goals: { collect: { 4: 26, 5: 26 } }, stars: [3700, 5300],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 5, moves: 22, goals: { seeds: 2 }, stars: [5600, 8600],
        map: ['..o...o..', '.........', '.........', '.........', '..v...v..', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 28, goals: { smog: true }, stars: [3400, 4800],
        map: ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'],
        fog: ['........', '.2....2.', '.2....2.', '.222222.', '.222222.', '.2....2.', '.2....2.', '........'] },
      { colours: 6, moves: 28, goals: { collect: { 0: 28 } }, stars: [2800, 4200],
        map: ['.........', '.........', '..I...I..', '.........', '....I....', '.........', '..I...I..', '.........', '.........'] },
      { colours: 6, moves: 30, goals: { seeds: 3 }, stars: [4900, 7000],
        map: ['.o.....o.', '.........', '...SSS...', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 24, goals: { smog: true }, stars: [3200, 4600],
        map: ['.........', '.........', '.........', '....v....', '.........', '.........', '.........', '.........', '.........'],
        fog: ['.........', '.2222222.', '.2222222.', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 28, goals: { score: 7000 }, stars: [8000, 11400],
        map: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] },
      { colours: 6, moves: 30, goals: { seeds: 2, collect: { 1: 18 } }, stars: [5000, 7200],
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
        if (!this.validMoves().length) this.shuffle();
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
     View — Canvas board, level map, lives, boosters, result flow
     ===================================================================== */
  const { LEVELS, Board, SEED } = Logic;
  const LIFE_MAX = 5, LIFE_MS = 5 * 60 * 1000, HINT_MS = 4000;
  const TYPE_COL = [
    { a: '#7fa8ff', b: '#2a4fb5', d: '#1a2f6e' },
    { a: '#ff7aa6', b: '#c21f5c', d: '#5aa83a' },
    { a: '#b7e26a', b: '#4f8f24', d: '#8b5a2b' },
    { a: '#ff9a5c', b: '#d13a1c', d: '#4a2a14' },
    { a: '#9d6ff5', b: '#3b1a78', d: '#5aa83a' },
    { a: '#c47a42', b: '#5e2a0d', d: '#efd3ac' }
  ];
  const RAINBOW = ['#ff5a5a', '#ffb13b', '#ffe85a', '#5fd16a', '#4aa8ff', '#b06bff'];
  const STR = Kit.strings({
    de: {
      map: 'Karte', play: 'Spielen', level: 'Level', lives: 'Leben', nextLife: 'Nächstes Leben in {t}', refill: 'Leben auffüllen (Anzeige)', noLives: 'Keine Leben mehr', noLivesSub: 'Warte kurz oder sieh eine Anzeige an – der Erlös geht an {p}.',
      goals: 'Ziele', moves: 'Züge', collect: 'Sammle {n}×', smog: 'Vertreibe den Smog', smogN: 'Smog: {n} Felder', seeds: 'Bring {n} Samen nach unten', score: 'Erreiche {n} Punkte',
      hammer: 'Hammer', shuffle: 'Mischen', plus5: '+5 Züge', hammerHint: 'Tippe auf eine Beere, die verschwinden soll', outOfMoves: 'Keine Züge mehr!', outSub: 'Noch {n} fehlen. +5 Züge für eine Anzeige?', adMoves: '+5 Züge (Anzeige)', giveUp: 'Aufgeben',
      levelDone: 'Level {n} geschafft!', levelLost: 'Level {n} nicht geschafft', scoreLine: '{s} Punkte · {m} Züge übrig', starsLine: 'Sterne: {s}', lifeLost: 'Ein Leben verloren – {n} übrig.', bonus: 'Bonus-Züge!', shuffled: 'Keine Züge möglich – neu gemischt', vine: 'Die Ranke wächst!',
      earnedHammer: 'Booster erhalten: Hammer', earnedPack: 'Booster erhalten: Mischen & +5 Züge', noBooster: 'Kein Booster übrig – spiel weiter, um welche zu verdienen', resume: 'Level fortgesetzt', chapter: 'Der Beerenwald',
      piece0: 'Blaubeere', piece1: 'Himbeere', piece2: 'Eichel', piece3: 'Hagebutte', piece4: 'Brombeere', piece5: 'Kastanie', seed: 'Samen',
      combo: 'Gut!|Super!|Fantastisch!|Unglaublich!|Legendär!',
      rules: `<p><b>Tausche</b> zwei benachbarte Beeren, damit mindestens drei gleiche in einer Reihe liegen. Jedes Level hat ein Ziel und begrenzte Züge.</p>
<ul><li><b>4 in einer Reihe</b> → gestreifte Beere: räumt eine Zeile oder Spalte.</li><li><b>L oder T</b> → Bombenbeere: sprengt 3×3.</li><li><b>5 in einer Reihe</b> → Regenbogenbeere: entfernt alle einer Farbe. Kombiniere zwei Spezialbeeren für Riesen-Effekte.</li>
<li><b>Smog</b> liegt unter den Beeren – sammle Beeren darauf, um ihn zu vertreiben.</li><li><b>Eis</b> hält Beeren fest: 1–2 Treffer befreien sie.</li><li><b>Steine</b> brauchen Matches direkt daneben.</li><li><b>Ranken</b> wachsen jeden Zug, wenn du keine entfernst.</li><li><b>Samen</b> fallen nach unten, wenn du darunter Platz schaffst.</li></ul>
<p>Übrige Züge werden am Ende zu Bonus-Beeren. Leben füllen sich alle 5 Minuten auf – oder sofort über eine Anzeige, deren Erlös gespendet wird.</p>`
    },
    en: {
      map: 'Map', play: 'Play', level: 'Level', lives: 'Lives', nextLife: 'Next life in {t}', refill: 'Refill lives (ad)', noLives: 'No lives left', noLivesSub: 'Wait a bit or watch an ad – the proceeds go to {p}.',
      goals: 'Goals', moves: 'Moves', collect: 'Collect {n}×', smog: 'Clear the smog', smogN: 'Smog: {n} tiles', seeds: 'Bring {n} seeds down', score: 'Reach {n} points',
      hammer: 'Hammer', shuffle: 'Shuffle', plus5: '+5 moves', hammerHint: 'Tap the berry you want to remove', outOfMoves: 'Out of moves!', outSub: '{n} still missing. +5 moves for an ad?', adMoves: '+5 moves (ad)', giveUp: 'Give up',
      levelDone: 'Level {n} complete!', levelLost: 'Level {n} failed', scoreLine: '{s} points · {m} moves left', starsLine: 'Stars: {s}', lifeLost: 'One life lost – {n} left.', bonus: 'Bonus moves!', shuffled: 'No moves left – reshuffled', vine: 'The vine is growing!',
      earnedHammer: 'Booster earned: Hammer', earnedPack: 'Boosters earned: Shuffle & +5 moves', noBooster: 'No booster left – keep playing to earn more', resume: 'Level resumed', chapter: 'Berry Woods',
      piece0: 'Blueberry', piece1: 'Raspberry', piece2: 'Acorn', piece3: 'Rosehip', piece4: 'Blackberry', piece5: 'Chestnut', seed: 'Seed',
      combo: 'Nice!|Super!|Fantastic!|Incredible!|Legendary!',
      rules: `<p><b>Swap</b> two neighbouring berries to line up at least three of a kind. Every level has a goal and a limited number of moves.</p>
<ul><li><b>4 in a row</b> → striped berry: clears a row or column.</li><li><b>L or T</b> → bomb berry: blasts 3×3.</li><li><b>5 in a row</b> → rainbow berry: removes every berry of one colour. Combine two specials for huge effects.</li>
<li><b>Smog</b> lies under the berries – collect berries on top of it to clear it.</li><li><b>Ice</b> locks berries: 1–2 hits free them.</li><li><b>Stones</b> need matches right next to them.</li><li><b>Vines</b> grow every move unless you remove one.</li><li><b>Seeds</b> fall down when you clear the space below.</li></ul>
<p>Leftover moves turn into bonus berries at the end. Lives refill every 5 minutes – or instantly via an ad whose proceeds are donated.</p>`
    },
    ru: {
      map: 'Карта', play: 'Играть', level: 'Уровень', lives: 'Жизни', nextLife: 'Жизнь через {t}', refill: 'Восполнить жизни (реклама)', noLives: 'Жизни закончились', noLivesSub: 'Подожди немного или посмотри рекламу — доход пойдёт на {p}.',
      goals: 'Цели', moves: 'Ходы', collect: 'Собери {n}×', smog: 'Разгони смог', smogN: 'Смог: {n} клеток', seeds: 'Опусти {n} семян', score: 'Набери {n} очков',
      hammer: 'Молоток', shuffle: 'Перемешать', plus5: '+5 ходов', hammerHint: 'Нажми на ягоду, которую нужно убрать', outOfMoves: 'Ходы закончились!', outSub: 'Не хватает ещё {n}. +5 ходов за рекламу?', adMoves: '+5 ходов (реклама)', giveUp: 'Сдаться',
      levelDone: 'Уровень {n} пройден!', levelLost: 'Уровень {n} не пройден', scoreLine: '{s} очков · {m} ходов осталось', starsLine: 'Звёзды: {s}', lifeLost: 'Потеряна жизнь — осталось {n}.', bonus: 'Бонусные ходы!', shuffled: 'Ходов нет — поле перемешано', vine: 'Лиана растёт!',
      earnedHammer: 'Бустер получен: молоток', earnedPack: 'Бустеры получены: перемешать и +5 ходов', noBooster: 'Бустеров нет — играй дальше, чтобы заработать', resume: 'Уровень продолжен', chapter: 'Ягодный лес',
      piece0: 'Голубика', piece1: 'Малина', piece2: 'Жёлудь', piece3: 'Шиповник', piece4: 'Ежевика', piece5: 'Каштан', seed: 'Семечко',
      combo: 'Хорошо!|Супер!|Фантастика!|Невероятно!|Легендарно!',
      rules: `<p><b>Меняй</b> две соседние ягоды местами, чтобы собрать три и больше одинаковых в ряд. У каждого уровня своя цель и ограниченное число ходов.</p>
<ul><li><b>4 в ряд</b> → полосатая ягода: очищает строку или столбец.</li><li><b>L или T</b> → ягода-бомба: взрывает 3×3.</li><li><b>5 в ряд</b> → радужная ягода: убирает все ягоды одного цвета. Соединяй две особые ягоды для мощных эффектов.</li>
<li><b>Смог</b> лежит под ягодами — собирай ягоды на нём, чтобы его разогнать.</li><li><b>Лёд</b> держит ягоды: 1–2 попадания освобождают.</li><li><b>Камни</b> нужно разбивать совпадениями рядом с ними.</li><li><b>Лианы</b> растут каждый ход, если ни одну не убрать.</li><li><b>Семена</b> падают вниз, когда под ними освобождается место.</li></ul>
<p>Оставшиеся ходы в конце превращаются в бонусные ягоды. Жизни восстанавливаются каждые 5 минут — или сразу за просмотр рекламы, доход от которой идёт на благотворительность.</p>`
    },
    uk: {
      map: 'Мапа', play: 'Грати', level: 'Рівень', lives: 'Життя', nextLife: 'Життя через {t}', refill: 'Поповнити життя (реклама)', noLives: 'Життя закінчилися', noLivesSub: 'Зачекай трохи або переглянь рекламу — дохід піде на {p}.',
      goals: 'Цілі', moves: 'Ходи', collect: 'Збери {n}×', smog: 'Розжени смог', smogN: 'Смог: {n} клітинок', seeds: 'Опусти {n} насінин', score: 'Набери {n} очок',
      hammer: 'Молоток', shuffle: 'Перемішати', plus5: '+5 ходів', hammerHint: 'Натисни на ягоду, яку треба прибрати', outOfMoves: 'Ходи закінчилися!', outSub: 'Бракує ще {n}. +5 ходів за рекламу?', adMoves: '+5 ходів (реклама)', giveUp: 'Здатися',
      levelDone: 'Рівень {n} пройдено!', levelLost: 'Рівень {n} не пройдено', scoreLine: '{s} очок · {m} ходів залишилось', starsLine: 'Зірки: {s}', lifeLost: 'Втрачено життя — залишилось {n}.', bonus: 'Бонусні ходи!', shuffled: 'Ходів немає — поле перемішано', vine: 'Ліана росте!',
      earnedHammer: 'Бустер отримано: молоток', earnedPack: 'Бустери отримано: перемішати та +5 ходів', noBooster: 'Бустерів немає — грай далі, щоб заробити', resume: 'Рівень продовжено', chapter: 'Ягідний ліс',
      piece0: 'Чорниця', piece1: 'Малина', piece2: 'Жолудь', piece3: 'Шипшина', piece4: 'Ожина', piece5: 'Каштан', seed: 'Насінина',
      combo: 'Добре!|Супер!|Фантастично!|Неймовірно!|Легендарно!',
      rules: `<p><b>Міняй</b> дві сусідні ягоди місцями, щоб зібрати три й більше однакових у ряд. Кожен рівень має свою ціль і обмежену кількість ходів.</p>
<ul><li><b>4 в ряд</b> → смугаста ягода: очищає рядок або стовпчик.</li><li><b>L або T</b> → ягода-бомба: вибухає 3×3.</li><li><b>5 в ряд</b> → райдужна ягода: прибирає всі ягоди одного кольору. Поєднуй дві особливі ягоди для потужних ефектів.</li>
<li><b>Смог</b> лежить під ягодами — збирай ягоди на ньому, щоб його розігнати.</li><li><b>Лід</b> тримає ягоди: 1–2 влучання звільняють.</li><li><b>Каміння</b> треба розбивати збігами поруч із ним.</li><li><b>Ліани</b> ростуть щоходу, якщо жодну не прибрати.</li><li><b>Насіння</b> падає донизу, коли під ним звільняється місце.</li></ul>
<p>Невикористані ходи наприкінці перетворюються на бонусні ягоди. Життя відновлюються кожні 5 хвилин — або одразу за перегляд реклами, дохід від якої іде на благодійність.</p>`
    }
  });

  /* ---------- sprite painting (Canvas 2D, cached per size) ---------- */
  const TAU = Math.PI * 2;
  function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function sphere(g, x, y, r, a, b, hi = true) {
    const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05);
    gr.addColorStop(0, a); gr.addColorStop(1, b);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    if (hi) { g.fillStyle = 'rgba(255,255,255,.55)'; ell(g, x - r * .35, y - r * .42, r * .32, r * .2, -.6); g.fill(); }
  }
  function leafCap(g, cx, cy, S, col) {
    g.fillStyle = col;
    ell(g, cx - S * .09, cy, S * .1, S * .045, -.5); g.fill();
    ell(g, cx + S * .09, cy, S * .1, S * .045, .5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; ell(g, cx - S * .1, cy - S * .01, S * .05, S * .015, -.5); g.fill();
  }
  function cluster(g, cx, cy, S, col) {
    const pts = [[-.13, -.12], [.13, -.12], [-.25, .04], [0, .02], [.25, .04], [-.13, .2], [.13, .2], [0, .32]];
    for (const [dx, dy] of pts) sphere(g, cx + dx * S, cy + dy * S, S * .135, col.a, col.b);
    leafCap(g, cx, cy - S * .26, S, col.d);
  }
  const PAINT = [
    (g, cx, cy, S, c) => { // blueberry
      sphere(g, cx, cy + S * .03, S * .34, c.a, c.b);
      g.fillStyle = c.d; g.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, a2 = a + TAU / 10; const x0 = cx + S * .07, y0 = cy - S * .13; g.lineTo(x0 + Math.cos(a) * S * .11, y0 + Math.sin(a) * S * .11); g.lineTo(x0 + Math.cos(a2) * S * .045, y0 + Math.sin(a2) * S * .045); }
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(cx + S * .07, cy - S * .13, S * .03, 0, TAU); g.fill();
    },
    (g, cx, cy, S, c) => cluster(g, cx, cy, S, c), // raspberry
    (g, cx, cy, S, c) => { // acorn
      const gr = g.createLinearGradient(cx - S * .25, 0, cx + S * .25, 0); gr.addColorStop(0, c.a); gr.addColorStop(1, c.b);
      g.fillStyle = gr; ell(g, cx, cy + S * .1, S * .25, S * .28); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; ell(g, cx - S * .1, cy + S * .1, S * .05, S * .14, .1); g.fill();
      const cg = g.createLinearGradient(0, cy - S * .36, 0, cy); cg.addColorStop(0, '#b07a45'); cg.addColorStop(1, c.d);
      g.fillStyle = cg; g.beginPath(); g.ellipse(cx, cy - S * .06, S * .3, S * .24, 0, Math.PI, 0); g.lineTo(cx + S * .3, cy - S * .02); g.lineTo(cx - S * .3, cy - S * .02); g.closePath(); g.fill();
      rr(g, cx - S * .3, cy - S * .06, S * .6, S * .07, S * .03); g.fillStyle = '#5a3516'; g.fill();
      g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = Math.max(1, S * .02);
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * S * .1, cy - S * .3); g.lineTo(cx + i * S * .13, cy - S * .07); g.stroke(); }
      rr(g, cx - S * .03, cy - S * .42, S * .06, S * .12, S * .03); g.fillStyle = '#6b3f1c'; g.fill();
    },
    (g, cx, cy, S, c) => { // rosehip
      const gr = g.createRadialGradient(cx - S * .1, cy - S * .05, S * .05, cx, cy + S * .05, S * .36); gr.addColorStop(0, c.a); gr.addColorStop(1, c.b);
      g.fillStyle = gr; ell(g, cx, cy + S * .05, S * .27, S * .32); g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, cx - S * .1, cy - S * .08, S * .07, S * .12, -.3); g.fill();
      g.fillStyle = c.d; g.beginPath(); g.moveTo(cx - S * .1, cy - S * .24); g.lineTo(cx - S * .14, cy - S * .4); g.lineTo(cx - S * .02, cy - S * .28); g.lineTo(cx, cy - S * .44); g.lineTo(cx + S * .04, cy - S * .28); g.lineTo(cx + S * .15, cy - S * .38); g.lineTo(cx + S * .1, cy - S * .24); g.closePath(); g.fill();
    },
    (g, cx, cy, S, c) => cluster(g, cx, cy, S, c), // blackberry
    (g, cx, cy, S, c) => { // chestnut
      const gr = g.createRadialGradient(cx - S * .1, cy - S * .05, S * .05, cx, cy + S * .05, S * .4); gr.addColorStop(0, c.a); gr.addColorStop(1, c.b);
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - S * .36);
      g.bezierCurveTo(cx + S * .22, cy - S * .3, cx + S * .36, cy - S * .05, cx + S * .3, cy + S * .18);
      g.bezierCurveTo(cx + S * .26, cy + S * .3, cx - S * .26, cy + S * .3, cx - S * .3, cy + S * .18);
      g.bezierCurveTo(cx - S * .36, cy - S * .05, cx - S * .22, cy - S * .3, cx, cy - S * .36); g.closePath(); g.fill();
      g.fillStyle = c.d; ell(g, cx, cy + S * .24, S * .24, S * .07); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = S * .05; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - S * .16, cy - S * .14); g.quadraticCurveTo(cx - S * .22, cy, cx - S * .18, cy + S * .1); g.stroke();
    }
  ];
  function paintSeed(g, cx, cy, S) {
    const glow = g.createRadialGradient(cx, cy, S * .1, cx, cy, S * .46); glow.addColorStop(0, 'rgba(255,240,170,.75)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, S * .46, 0, TAU); g.fill();
    const gr = g.createLinearGradient(cx - S * .2, cy, cx + S * .2, cy + S * .3); gr.addColorStop(0, '#c58b4a'); gr.addColorStop(1, '#6a3d14');
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy - S * .1); g.bezierCurveTo(cx + S * .26, cy, cx + S * .2, cy + S * .34, cx, cy + S * .34); g.bezierCurveTo(cx - S * .2, cy + S * .34, cx - S * .26, cy, cx, cy - S * .1); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; ell(g, cx - S * .07, cy + S * .1, S * .04, S * .1, .2); g.fill();
    g.strokeStyle = '#4f9a3a'; g.lineWidth = S * .05; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy - S * .08); g.quadraticCurveTo(cx + S * .02, cy - S * .25, cx - S * .04, cy - S * .36); g.stroke();
    g.fillStyle = '#6cc14a'; ell(g, cx - S * .12, cy - S * .3, S * .1, S * .05, -.6); g.fill(); ell(g, cx + S * .08, cy - S * .22, S * .09, S * .045, .5); g.fill();
  }
  function paintRainbow(g, cx, cy, S) {
    const r = S * .34;
    for (let i = 0; i < 6; i++) { g.fillStyle = RAINBOW[i]; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, i * TAU / 6 - Math.PI / 2, (i + 1) * TAU / 6 - Math.PI / 2); g.closePath(); g.fill(); }
    const gr = g.createRadialGradient(cx - r * .3, cy - r * .3, 0, cx, cy, r); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.5, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1.2, S * .035); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
    star(g, cx + r * .45, cy - r * .55, S * .09, '#fff'); star(g, cx - r * .55, cy + r * .3, S * .06, '#fff');
  }
  function star(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .3 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); }
  function paintStripes(g, cx, cy, S, sp) {
    g.save(); rr(g, cx - S * .36, cy - S * .36, S * .72, S * .76, S * .3); g.clip();
    g.fillStyle = 'rgba(255,255,255,.62)';
    for (let i = -1; i <= 1; i++) { if (sp === 'h') rr(g, cx - S * .5, cy + i * S * .2 - S * .045, S, S * .09, S * .04); else rr(g, cx + i * S * .2 - S * .045, cy - S * .5, S * .09, S, S * .04); g.fill(); }
    g.restore();
  }
  function paintBombRing(g, cx, cy, S) {
    const gr = g.createLinearGradient(cx - S * .4, cy - S * .4, cx + S * .4, cy + S * .4); gr.addColorStop(0, '#fff6d0'); gr.addColorStop(1, '#ffb703');
    g.strokeStyle = gr; g.lineWidth = Math.max(2, S * .055); g.beginPath(); g.arc(cx, cy + S * .01, S * .43, 0, TAU); g.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; star(g, cx + Math.cos(a) * S * .43, cy + S * .01 + Math.sin(a) * S * .43, S * .06, '#fff'); }
  }
  const spriteCache = new Map();
  function sprite(t, sp, S) {
    const k = t + '|' + (sp || '') + '|' + S;
    let cv = spriteCache.get(k); if (cv) return cv;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(S * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const cx = S / 2, cy = S / 2;
    g.fillStyle = 'rgba(20,50,30,.2)'; ell(g, cx, cy + S * .38, S * .28, S * .06); g.fill();
    if (sp === 'r') paintRainbow(g, cx, cy, S);
    else if (t === SEED) paintSeed(g, cx, cy, S);
    else if (PAINT[t]) PAINT[t](g, cx, cy, S, TYPE_COL[t]);
    if (sp === 'h' || sp === 'v') paintStripes(g, cx, cy, S, sp);
    if (sp === 'b') paintBombRing(g, cx, cy, S);
    spriteCache.set(k, cv); return cv;
  }
  function paintIce(g, x, y, S, layers) {
    rr(g, x + 2, y + 2, S - 4, S - 4, S * .22);
    g.fillStyle = layers > 1 ? 'rgba(190,228,255,.72)' : 'rgba(190,228,255,.5)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = S * .05; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + S * .2, y + S * .78); g.lineTo(x + S * .78, y + S * .2); g.stroke();
    g.beginPath(); g.moveTo(x + S * .15, y + S * .55); g.lineTo(x + S * .55, y + S * .15); g.stroke();
    if (layers === 1) { g.strokeStyle = 'rgba(40,80,140,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + S * .3, y + S * .25); g.lineTo(x + S * .5, y + S * .5); g.lineTo(x + S * .42, y + S * .75); g.moveTo(x + S * .5, y + S * .5); g.lineTo(x + S * .75, y + S * .6); g.stroke(); }
  }
  function paintStone(g, x, y, S, layers) {
    const gr = g.createRadialGradient(x + S * .35, y + S * .3, S * .05, x + S * .5, y + S * .5, S * .7); gr.addColorStop(0, '#c9ced6'); gr.addColorStop(1, '#6b7380');
    rr(g, x + 3, y + 3, S - 6, S - 6, S * .3); g.fillStyle = gr; g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; ell(g, x + S * .35, y + S * .3, S * .14, S * .08, -.5); g.fill();
    g.fillStyle = 'rgba(0,0,0,.12)'; ell(g, x + S * .6, y + S * .68, S * .18, S * .09); g.fill();
    if (layers === 1) { g.strokeStyle = 'rgba(30,35,45,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + S * .25, y + S * .2); g.lineTo(x + S * .48, y + S * .5); g.lineTo(x + S * .4, y + S * .8); g.moveTo(x + S * .48, y + S * .5); g.lineTo(x + S * .8, y + S * .45); g.stroke(); }
  }
  function paintVine(g, x, y, S) {
    g.fillStyle = 'rgba(40,90,40,.22)'; rr(g, x + 1, y + 1, S - 2, S - 2, S * .22); g.fill();
    g.strokeStyle = '#3f8f3a'; g.lineWidth = S * .09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + S * .1, y + S * .85); g.bezierCurveTo(x + S * .2, y + S * .3, x + S * .6, y + S * .7, x + S * .9, y + S * .15); g.stroke();
    g.beginPath(); g.moveTo(x + S * .15, y + S * .2); g.bezierCurveTo(x + S * .5, y + S * .2, x + S * .45, y + S * .8, x + S * .85, y + S * .8); g.stroke();
    g.fillStyle = '#6cbf4a';
    ell(g, x + S * .3, y + S * .55, S * .12, S * .06, -.7); g.fill(); ell(g, x + S * .68, y + S * .35, S * .12, S * .06, .6); g.fill(); ell(g, x + S * .8, y + S * .72, S * .1, S * .05, -.3); g.fill();
  }
  function paintSmog(g, x, y, S, layers, t) {
    g.fillStyle = layers > 1 ? 'rgba(96,86,118,.72)' : 'rgba(120,112,140,.5)';
    rr(g, x + 1, y + 1, S - 2, S - 2, S * .22); g.fill();
    const w = Math.sin(t / 900 + x) * S * .04;
    g.fillStyle = 'rgba(215,208,230,.45)';
    ell(g, x + S * .35 + w, y + S * .4, S * .22, S * .15); g.fill(); ell(g, x + S * .65 - w, y + S * .6, S * .2, S * .13); g.fill();
    if (layers > 1) { g.fillStyle = 'rgba(70,60,95,.5)'; ell(g, x + S * .5, y + S * .3 - w, S * .25, S * .1); g.fill(); }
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

  /* ---------- mount ---------- */
  function mount(root, ctx) {
    const D = ctx.data;
    D.stars = D.stars || []; D.unlocked = D.unlocked || 0;
    D.lives = D.lives || { n: LIFE_MAX, t: Date.now() };
    D.boost = D.boost || { hammer: 1, shuffle: 1, moves: 1 };
    const esc = s => UI.escapeHtml(s);
    const COMBO = STR('combo').split('|');
    const pieceName = t => t === SEED ? STR('seed') : STR('piece' + t);
    let dead = false, mode = 'map', sh = null, board = null, lvl = 0, raf = 0, lifeIv = 0;
    const wait = ms => new Promise(res => { const id = setTimeout(() => { timers.delete(id); res(); }, ms); timers.add(id); });
    const timers = new Set();

    /* lives */
    function lives() {
      const d = D.lives, now = Date.now();
      if (d.n >= LIFE_MAX) { d.t = now; return d.n; }
      while (d.n < LIFE_MAX && now - d.t >= LIFE_MS) { d.n++; d.t += LIFE_MS; }
      if (d.n >= LIFE_MAX) d.t = now;
      return d.n;
    }
    function lifeCountdown() { const d = D.lives; if (lives() >= LIFE_MAX) return ''; const left = Math.max(0, LIFE_MS - (Date.now() - d.t)); const s = Math.ceil(left / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function loseLife() { lives(); if (D.lives.n >= LIFE_MAX) D.lives.t = Date.now(); D.lives.n = Math.max(0, D.lives.n - 1); ctx.save(); }
    async function refillLives() { const ok = await ctx.ad(); if (ok && !dead) { D.lives.n = LIFE_MAX; D.lives.t = Date.now(); ctx.save(); ctx.sound('rare'); } return ok; }
    const starsOf = (L, score) => score >= L.stars[1] ? 3 : score >= L.stars[0] ? 2 : 1;

    /* ---------- level map ---------- */
    function showMap(focus) {
      mode = 'map'; stopLoop();
      sh = Kit.shell(root, { stats: [{ id: 'lives', icon: '❤️', value: lives() }, { id: 'stars', icon: '⭐', value: D.stars.reduce((a, b) => a + (b || 0), 0) + ' / 90' }], cls: 'm3-mapwrap flush' });
      sh.el.classList.add('m3');
      const N = LEVELS.length, H = 86, PAD = 70;
      const MW = 360; const pos = i => [MW / 2 + MW / 2 * Math.sin(i * 0.95) * .62, PAD + (N - 1 - i) * H];
      let path = '', nodes = '', deco = '';
      for (let i = 0; i < N; i++) { const [x, y] = pos(i); path += (i ? ' Q' : 'M') + (i ? `${pos(i - 1)[0] + (x - pos(i - 1)[0]) / 2} ${pos(i - 1)[1] + H / 2 + 14} ${x} ${y}` : `${x} ${y}`); }
      for (let i = 0; i < N; i++) {
        const [x, y] = pos(i); const st = D.stars[i] || 0, cur = i === D.unlocked, lock = i > D.unlocked;
        const side = Math.sin(i * 0.95) > 0 ? -1 : 1;
        deco += `<g transform="translate(${x + side * 95} 0)"><g transform="translate(0 ${y - 6})"><path d="M0 -26 L12 -6 L6 -6 L16 12 L-16 12 L-6 -6 L-12 -6Z" fill="${lock ? '#9aa3b0' : i % 3 ? '#3f8f5e' : '#2f7a4f'}" opacity="${lock ? .55 : .9}"/><rect x="-3" y="12" width="6" height="8" rx="2" fill="#5b3a1e"/></g></g>`;
        if (i % 4 === 2) { const bx = Math.max(28, Math.min(MW - 28, x - side * 80)); const t = i % 6; const b = svgBerry(0, 0, 9, t, 'm3m' + i); nodes += `<defs>${b.grad}</defs><g transform="translate(${bx} ${y + 30})" opacity="${lock ? .35 : .95}">${b.body}</g>`; }
        nodes += `<g class="m3-node ${cur ? 'cur' : lock ? 'lock' : 'done'}" data-i="${i}" transform="translate(${x} ${y})" role="button" tabindex="${lock ? -1 : 0}">
          <circle r="27" class="halo"/><circle r="21" class="bg"/><text y="1" class="num">${i + 1}</text>
          <g class="stars" transform="translate(0 30)">${[0, 1, 2].map(k => `<text x="${(k - 1) * 13}" y="0" class="${k < st ? 'on' : ''}">★</text>`).join('')}</g>
          ${lock ? '<text y="-30" class="lk">🔒</text>' : ''}</g>`;
      }
      const totalH = PAD * 2 + (N - 1) * H;
      sh.board.innerHTML = `<div class="m3-map" tabindex="0"><div class="m3-mapsky"></div><svg class="m3-mapsvg" viewBox="0 0 ${MW} ${totalH}" width="100%" preserveAspectRatio="xMidYMin meet">
        <defs><linearGradient id="m3mapg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd3e6"/><stop offset=".25" stop-color="#d6ecd9"/><stop offset="1" stop-color="#a9dcb6"/></linearGradient></defs>
        <rect width="${MW}" height="${totalH}" fill="url(#m3mapg)"/>
        <rect width="${MW}" height="${Math.max(0, pos(D.unlocked)[1] - 40)}" fill="#8e86a6" opacity=".35"/>
        <path d="${path}" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" opacity=".55"/>
        <path d="${path}" stroke="#c99a63" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="1 14"/>
        ${deco}${nodes}</svg></div>`;
      const mapEl = sh.board.querySelector('.m3-map');
      mapEl.querySelectorAll('.m3-node').forEach(n => { if (!n.classList.contains('lock')) { const open = () => { ctx.sound('tap'); openSheet(+n.dataset.i); }; n.addEventListener('click', open); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }); } });
      const target = Math.min(N - 1, focus != null ? focus : D.unlocked);
      requestAnimationFrame(() => { const k = mapEl.clientWidth / MW; mapEl.scrollTop = Math.max(0, pos(target)[1] * k - mapEl.clientHeight * .55); });
      sh.msg(STR('chapter'));
      sh.tool(`<span class="ico">▶</span>${STR('play')}`, () => openSheet(Math.min(N - 1, D.unlocked)), 'primary');
      if (lives() < LIFE_MAX) sh.tool(`<span class="ico">❤️</span>${STR('refill')}`, async () => { if (await refillLives()) showMap(); }, 'ad');
      sh.tool(`<span class="ico">📖</span>${Kit.t('rules')}`, () => Kit.rules(L(Games.match3.name), STR('rules')));
      clearInterval(lifeIv);
      lifeIv = setInterval(() => { if (dead || mode !== 'map') return; sh.stat('lives', lives()); const cd = lifeCountdown(); sh.msg(cd ? STR('nextLife', { t: cd }) : STR('chapter')); }, 1000);
    }
    function goalChipHtml(g) {
      const label = g.kind === 'collect' ? STR('collect', { n: g.need }) + ' ' + pieceName(g.t) : g.kind === 'smog' ? STR('smogN', { n: g.need }) : g.kind === 'seeds' ? STR('seeds', { n: g.need }) : STR('score', { n: g.need.toLocaleString(LOCALE()) });
      return `<div class="m3-goal"><canvas data-goal="${g.kind}" data-t="${g.t != null ? g.t : ''}" width="44" height="44"></canvas><span>${esc(label)}</span></div>`;
    }
    function paintGoalCanvases(scope) {
      scope.querySelectorAll('canvas[data-goal]').forEach(cv => {
        const g = cv.getContext('2d'), S = cv.width; g.clearRect(0, 0, S, S);
        const kind = cv.dataset.goal;
        if (kind === 'collect') g.drawImage(sprite(+cv.dataset.t, null, S), 0, 0, S, S);
        else if (kind === 'seeds') g.drawImage(sprite(SEED, null, S), 0, 0, S, S);
        else if (kind === 'smog') { rr(g, 4, 4, S - 8, S - 8, 10); g.fillStyle = '#d9f3de'; g.fill(); paintSmog(g, 2, 2, S - 4, 2, 0); }
        else { g.font = `${S * .6}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏁', S / 2, S / 2 + 2); }
      });
    }
    function openSheet(i) {
      const Lv = LEVELS[i]; const tmp = new Board(Lv, () => 0.5);
      const n = lives();
      const m = UI.modal({
        title: `${STR('level')} ${i + 1}`,
        html: `<div class="m3-sheet"><div class="m3-sheet-goals">${tmp.goalList().map(goalChipHtml).join('')}</div>
          <div class="m3-sheet-row"><span>🔁 ${esc(STR('moves'))}: <b>${Lv.moves}</b></span><span>❤️ ${esc(STR('lives'))}: <b>${n}</b></span></div>
          ${D.stars[i] ? `<div class="m3-sheet-stars">${'★'.repeat(D.stars[i])}${'☆'.repeat(3 - D.stars[i])}</div>` : ''}
          ${n <= 0 ? `<p class="small muted">${esc(STR('noLivesSub', { p: ctx.partner.name.replace(' (Beispiel)', '') }))}</p>` : ''}</div>`,
        actions: n > 0
          ? [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `▶ ${STR('play')}`, cls: 'btn-primary', onClick: () => startLevel(i) }]
          : [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `▶ ${STR('refill')}`, cls: 'btn-ad', async onClick() { if (await refillLives()) openSheet(i); } }]
      });
      paintGoalCanvases(m.box);
    }

    /* ---------- in-level view ---------- */
    let cv, g2, stage, goalsEl, comboEl, cell = 40, dpr = 1, W = 0, Hh = 0;
    const views = new Map(); let ghosts = [], parts = [], effects = [], tweens = [];
    let busy = false, sel = null, cursor = null, hint = null, idleAt = 0, hammerMode = false, adUsed = false, plusUsed = false, pausedAt = 0;
    const now = () => performance.now();
    function view(p, c, r) { let v = views.get(p.id); if (!v) { v = { x: c, y: r, sx: 1, sy: 1, a: 1 }; views.set(p.id, v); } return v; }
    function tween(obj, to, dur, ease = 'io') {
      return new Promise(res => { const from = {}; for (const k in to) from[k] = obj[k]; tweens.push({ obj, from, to, t0: now(), dur, ease, res }); });
    }
    const EASE = { io: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, in: p => p * p, out: p => 1 - (1 - p) * (1 - p), lin: p => p };
    function stepTweens(t) {
      for (let i = tweens.length - 1; i >= 0; i--) {
        const tw = tweens[i]; const p = Math.min(1, (t - tw.t0) / tw.dur), e = EASE[tw.ease](p);
        for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
        if (p >= 1) { tweens.splice(i, 1); tw.res(); }
      }
    }
    function burst(x, y, col, n = 10, spread = 1) {
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (40 + Math.random() * 120) * spread; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 1, decay: 1.6 + Math.random(), r: 2 + Math.random() * 3.5, col, shape: Math.random() < .3 ? 'star' : 'dot' }); }
    }
    function cellXY(c, r) { return [c * cell, r * cell]; }
    function startLevel(i, saved) {
      lvl = i; mode = 'level'; const Lv = LEVELS[i];
      board = new Board(Lv, Math.random, saved && saved.s);
      adUsed = !!(saved && saved.adUsed); plusUsed = !!(saved && saved.plusUsed);
      views.clear(); ghosts = []; parts = []; effects = []; tweens = []; sel = null; cursor = null; hint = null; hammerMode = false; busy = false;
      clearInterval(lifeIv);
      sh = Kit.shell(root, { stats: [{ id: 'moves', icon: '🔁', value: board.moves }, { id: 'score', icon: '🏆', value: 0 }, { id: 'lives', icon: '❤️', value: lives() }], cls: 'm3-wrap flush' });
      sh.el.classList.add('m3');
      sh.board.innerHTML = `<div class="m3-stage"><div class="m3-goals"></div><div class="m3-canvaswrap"><canvas class="m3-canvas"></canvas><div class="m3-combo"></div></div></div>`;
      stage = sh.board.querySelector('.m3-stage'); goalsEl = stage.querySelector('.m3-goals'); comboEl = stage.querySelector('.m3-combo');
      cv = stage.querySelector('.m3-canvas'); g2 = cv.getContext('2d');
      cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
      const bHammer = sh.tool(`<span class="ico">🔨</span>${STR('hammer')} <small>${D.boost.hammer}</small>`, () => useHammer(), 'm3-tool');
      const bShuffle = sh.tool(`<span class="ico">🔀</span>${STR('shuffle')} <small>${D.boost.shuffle}</small>`, () => useShuffle(), 'm3-tool');
      const bPlus = sh.tool(`<span class="ico">➕</span>${STR('plus5')} <small>${D.boost.moves}</small>`, () => usePlus(), 'm3-tool');
      sh.tool(`<span class="ico">📖</span>${Kit.t('rules')}`, () => Kit.rules(L(Games.match3.name), STR('rules')));
      sh.tool(`<span class="ico">🗺️</span>${STR('map')}`, () => { if (busy) return; Kit.confirm(Kit.t('confirmNew'), () => { D.cur = null; ctx.save(); showMap(lvl); }); });
      sh._boost = { bHammer, bShuffle, bPlus };
      refreshBoosters();
      resize(); renderGoals();
      if (saved) ctx.toast(STR('resume'));
      idleAt = now(); startLoop(); saveCur();
    }
    function refreshBoosters() {
      const b = sh._boost; if (!b) return;
      b.bHammer.querySelector('small').textContent = D.boost.hammer; b.bShuffle.querySelector('small').textContent = D.boost.shuffle; b.bPlus.querySelector('small').textContent = D.boost.moves;
      b.bHammer.classList.toggle('on', hammerMode); b.bPlus.disabled = plusUsed;
    }
    function saveCur() { if (mode !== 'level' || !board) return; D.cur = { i: lvl, adUsed, plusUsed, s: board.serialize() }; ctx.save(); }
    function resize() {
      if (!cv || !stage) return;
      const w = stage.clientWidth - 16; if (w <= 0) return;
      const maxH = Math.max(240, Math.min(460, (root.closest('.screen') || document.body).clientHeight - 280));
      cell = Math.floor(Math.min(w / board.cols, maxH / board.rows));
      W = cell * board.cols; Hh = cell * board.rows; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
      stage.querySelector('.m3-canvaswrap').style.width = W + 'px';
    }
    function renderGoals() {
      const gl = board.goalList();
      goalsEl.innerHTML = gl.map(g => `<div class="m3-g ${g.have >= g.need ? 'done' : ''}"><canvas data-goal="${g.kind}" data-t="${g.t != null ? g.t : ''}" width="36" height="36"></canvas><b>${g.have >= g.need ? '✓' : (g.kind === 'score' ? g.have.toLocaleString(LOCALE()) + '/' + g.need.toLocaleString(LOCALE()) : (g.need - g.have))}</b></div>`).join('');
      paintGoalCanvases(goalsEl);
    }
    function updateHud() { sh.stat('moves', board.moves); sh.stat('score', board.score.toLocaleString(LOCALE())); sh.stat('lives', lives()); renderGoals(); }

    /* ---- render loop ---- */
    // rAF drives the loop; a slow watchdog keeps tweens settling in throttled webviews where rAF stalls.
    let wd = 0, lastFrame = 0;
    function startLoop() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); if (!wd) wd = setInterval(() => { if (!dead && mode === 'level' && !document.hidden && now() - lastFrame > 220) frame(now()); }, 120); }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; clearInterval(wd); wd = 0; }
    let lastT = 0;
    function frame(t) {
      if (raf) cancelAnimationFrame(raf); raf = 0; if (dead || mode !== 'level') return; lastFrame = t;
      const dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
      stepTweens(t);
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= p.decay * dt; if (p.life <= 0) parts.splice(i, 1); }
      ghosts = ghosts.filter(gh => t - gh.t0 < gh.dur);
      effects = effects.filter(e => t - e.t0 < e.dur);
      if (!busy && !hint && t - idleAt > HINT_MS && !hammerMode) { hint = board.hint(); }
      draw(t);
      raf = requestAnimationFrame(frame);
    }
    function draw(t) {
      const g = g2; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      const S = cell, pad = S * .06;
      // cells + smog
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) {
        const x = board.grid[r][c]; if (!x) continue;
        const [px, py] = cellXY(c, r);
        rr(g, px + pad / 2, py + pad / 2, S - pad, S - pad, S * .22); g.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.34)'; g.fill();
        if (x.smog) paintSmog(g, px, py, S, x.smog, t);
      }
      // selection / cursor / hint
      if (sel) glowCell(g, sel[1], sel[0], 'rgba(255,214,0,.9)', 1);
      if (cursor) glowCell(g, cursor[1], cursor[0], 'rgba(79,70,229,.85)', 0.6);
      if (hint) { const pulse = .5 + .5 * Math.sin(t / 220); glowCell(g, hint[1], hint[0], `rgba(255,255,255,${.35 + .45 * pulse})`, 1); glowCell(g, hint[3], hint[2], `rgba(255,255,255,${.35 + .45 * pulse})`, 1); }
      // effects below pieces: streaks
      for (const e of effects) if (e.kind === 'h' || e.kind === 'v' || e.kind === 'cross') drawStreak(g, e, t);
      // blockers
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) {
        const x = board.grid[r][c]; if (!x) continue; const [px, py] = cellXY(c, r);
        if (x.stone) paintStone(g, px, py, S, x.stone); else if (x.vine) paintVine(g, px, py, S);
      }
      // pieces
      for (let r = 0; r < board.rows; r++) for (let c = 0; c < board.cols; c++) {
        const x = board.grid[r][c]; if (!x || !x.p) continue;
        const p = x.p, v = view(p, c, r);
        let sc = 1; if (hint && ((hint[0] === r && hint[1] === c) || (hint[2] === r && hint[3] === c))) sc = 1 + .06 * Math.sin(t / 160);
        drawPiece(g, p, v.x * S + S / 2, v.y * S + S / 2, v.sx * sc, v.sy * sc, v.a, t);
        if (p.ice) paintIce(g, v.x * S, v.y * S, S, p.ice);
      }
      for (const gh of ghosts) { const p = (t - gh.t0) / gh.dur; const sc = p < .3 ? 1 + p * .9 : Math.max(0, 1.27 - (p - .3) * 1.8); g.globalAlpha = 1 - p * p; g.drawImage(sprite(gh.t, gh.sp, S), 0, 0, S, S, gh.x - S * sc / 2, gh.y - S * sc / 2, S * sc, S * sc); g.globalAlpha = 1; }
      for (const e of effects) if (e.kind === 'b' || e.kind === 'bigbomb' || e.kind === 'rainbow' || e.kind === 'nova' || e.kind === 'spark' || e.kind === 'bigcross') drawEffect(g, e, t);
      for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life)); if (p.shape === 'star') star(g, p.x, p.y, p.r * 1.6, p.col); else { g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); } }
      g.globalAlpha = 1;
    }
    function drawPiece(g, p, x, y, sx, sy, a, t) {
      const S = cell; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(sx, sy);
      if (p.sp === 'b' || p.sp === 'r') { const pulse = .5 + .5 * Math.sin(t / 260 + p.id); g.shadowColor = p.sp === 'r' ? 'rgba(255,255,255,.9)' : 'rgba(255,183,3,.9)'; g.shadowBlur = 6 + 10 * pulse; }
      g.drawImage(sprite(p.t, p.sp, S), -S / 2, -S / 2, S, S); g.restore();
    }
    function glowCell(g, c, r, col, w) { const S = cell; rr(g, c * S + 2, r * S + 2, S - 4, S - 4, S * .22); g.strokeStyle = col; g.lineWidth = 2.5 * w + 1; g.stroke(); }
    function drawStreak(g, e, t) {
      const p = (t - e.t0) / e.dur, S = cell, a = (1 - p) * .9;
      g.fillStyle = `rgba(255,245,200,${a})`;
      if (e.kind === 'h' || e.kind === 'cross') { rr(g, 0, e.r * S + S * .18, W, S * .64, S * .3); g.fill(); }
      if (e.kind === 'v' || e.kind === 'cross') { rr(g, e.c * S + S * .18, 0, S * .64, Hh, S * .3); g.fill(); }
    }
    function drawEffect(g, e, t) {
      const p = (t - e.t0) / e.dur, S = cell, x = e.c * S + S / 2, y = e.r * S + S / 2;
      if (e.kind === 'b' || e.kind === 'bigbomb') { const R = (e.kind === 'b' ? 1.6 : 2.7) * S * p; g.strokeStyle = `rgba(255,200,60,${1 - p})`; g.lineWidth = S * .25 * (1 - p) + 1; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); }
      else if (e.kind === 'bigcross') { g.fillStyle = `rgba(255,245,200,${(1 - p) * .8})`; rr(g, 0, y - S * 1.5, W, S * 3, S * .4); g.fill(); rr(g, x - S * 1.5, 0, S * 3, Hh, S * .4); g.fill(); }
      else if (e.kind === 'rainbow') { g.strokeStyle = `rgba(255,255,255,${(1 - p) * .9})`; g.lineWidth = 2; for (const [r, c] of e.targets || []) { g.beginPath(); g.moveTo(x, y); g.lineTo(c * S + S / 2, r * S + S / 2); g.stroke(); } }
      else if (e.kind === 'nova') { g.fillStyle = `rgba(255,255,255,${(1 - p) * .85})`; g.fillRect(0, 0, W, Hh); }
      else if (e.kind === 'spark') { g.save(); g.translate(x, y); g.rotate(p * 2); g.globalAlpha = 1 - p; star(g, 0, 0, S * (.3 + p * .5), '#fff'); g.restore(); }
    }
    function shake(big) { stage.classList.remove('m3-shake', 'm3-shake-big'); void stage.offsetWidth; stage.classList.add(big ? 'm3-shake-big' : 'm3-shake'); }
    function comboText(i) { const txt = COMBO[Math.min(COMBO.length - 1, i)]; const el = document.createElement('span'); el.textContent = txt; el.className = 'm3-combo-txt c' + Math.min(4, i); comboEl.appendChild(el); setTimeout(() => el.remove(), 1000); }
    function floatText(c, r, text, cls) { const rect = cv.getBoundingClientRect(); FX.float(rect.left + c * cell + cell / 2, rect.top + r * cell + cell / 2, text, cls || ''); }

    /* ---- input ---- */
    let drag = null;
    function cellFromEvent(e) { const rect = cv.getBoundingClientRect(); const c = Math.floor((e.clientX - rect.left) / cell), r = Math.floor((e.clientY - rect.top) / cell); return (r >= 0 && c >= 0 && r < board.rows && c < board.cols) ? [r, c] : null; }
    function onDown(e) {
      if (busy || mode !== 'level') return; idleAt = now(); hint = null;
      const rc = cellFromEvent(e); if (!rc) return; cv.setPointerCapture(e.pointerId);
      if (hammerMode) { doHammer(rc[0], rc[1]); return; }
      const x = board.grid[rc[0]][rc[1]]; if (!x || !x.p) { sel = null; return; }
      if (sel && Math.abs(sel[0] - rc[0]) + Math.abs(sel[1] - rc[1]) === 1) { trySwap(sel, rc); sel = null; drag = null; return; }
      sel = rc; drag = { r: rc[0], c: rc[1], x: e.clientX, y: e.clientY }; ctx.sound('tap');
    }
    function onMove(e) {
      if (!drag || busy) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * .35) return;
      const to = Math.abs(dx) > Math.abs(dy) ? [drag.r, drag.c + Math.sign(dx)] : [drag.r + Math.sign(dy), drag.c];
      const from = [drag.r, drag.c]; drag = null; sel = null;
      if (board.cell(to[0], to[1])) trySwap(from, to);
    }
    function onUp() { drag = null; }
    function onKey(e) {
      if (mode !== 'level' || !board) return;
      if (e.key === 'Escape') { sel = null; hammerMode = false; refreshBoosters(); return; }
      const dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (dirs[e.key]) {
        e.preventDefault(); idleAt = now(); hint = null;
        if (!cursor) { cursor = sel ? sel.slice() : [Math.floor(board.rows / 2), Math.floor(board.cols / 2)]; return; }
        const to = [cursor[0] + dirs[e.key][0], cursor[1] + dirs[e.key][1]];
        if (to[0] < 0 || to[1] < 0 || to[0] >= board.rows || to[1] >= board.cols) return;
        if (sel && !busy && sel[0] === cursor[0] && sel[1] === cursor[1]) { trySwap(sel, to); sel = null; cursor = to; return; }
        cursor = to;
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); if (busy) return;
        if (!cursor) cursor = [Math.floor(board.rows / 2), Math.floor(board.cols / 2)];
        if (hammerMode) { doHammer(cursor[0], cursor[1]); return; }
        if (sel && sel[0] === cursor[0] && sel[1] === cursor[1]) sel = null; else if (sel && Math.abs(sel[0] - cursor[0]) + Math.abs(sel[1] - cursor[1]) === 1) { trySwap(sel, cursor); sel = null; } else { sel = cursor.slice(); ctx.sound('tap'); }
      } else if (e.key.toLowerCase() === 'h') { idleAt = -1e9; }
    }

    /* ---- move resolution ---- */
    async function trySwap(a, b) {
      if (busy || dead) return; busy = true; hint = null; idleAt = now();
      const pa = board.pieceAt(a[0], a[1]), pb = board.pieceAt(b[0], b[1]);
      if (!pa || !pb) { busy = false; return; }
      const va = view(pa, a[1], a[0]), vb = view(pb, b[1], b[0]);
      const ok = board.canSwap(a[0], a[1], b[0], b[1]);
      ctx.sound('whoosh');
      await Promise.all([tween(va, { x: b[1], y: b[0] }, 120), tween(vb, { x: a[1], y: a[0] }, 120)]);
      if (dead) return;
      if (!ok) { ctx.sound('bad'); await Promise.all([tween(va, { x: a[1], y: a[0] }, 140), tween(vb, { x: b[1], y: b[0] }, 140)]); busy = false; return; }
      const combo = board.swap(a[0], a[1], b[0], b[1]);
      if (combo) { ctx.sound('zap'); shake(combo === 'rr' || combo === 'bb'); }
      await resolve();
      if (dead) return;
      await afterMove();
    }
    async function resolve() {
      let cascade = 0;
      for (let guard = 0; guard < 60 && !dead; guard++) {
        const cs = board.clearStep(); if (!cs) break;
        cascade = cs.cascade;
        await animateClear(cs); if (dead) return;
        const fs = board.fallStep();
        if (fs) { await animateFall(fs); if (dead) return; }
        updateHud();
      }
      return cascade;
    }
    async function animateClear(cs) {
      const S = cell, t0 = now();
      for (const f of cs.fx) {
        if (f.kind === 'h' || f.kind === 'v' || f.kind === 'cross' || f.kind === 'bigcross') effects.push({ kind: f.kind, r: f.r, c: f.c, t0, dur: 420 });
        if (f.kind === 'b' || f.kind === 'bigbomb') { effects.push({ kind: f.kind, r: f.r, c: f.c, t0, dur: 450 }); shake(f.kind === 'bigbomb'); ctx.sound('shatter'); }
        if (f.kind === 'rainbow') { effects.push({ kind: 'rainbow', r: f.r, c: f.c, t0, dur: 380, targets: cs.removed.filter(x => x.t === f.t).map(x => [x.r, x.c]) }); ctx.sound('rare'); }
        if (f.kind === 'nova') { effects.push({ kind: 'nova', r: f.r, c: f.c, t0, dur: 500 }); shake(true); ctx.sound('fanfare'); }
        if (f.kind === 'hammer') { ctx.sound('brick'); burst(f.c * S + S / 2, f.r * S + S / 2, '#fff', 10); }
      }
      for (const x of cs.removed) {
        const v = views.get(x.id); const px = v ? v.x * S + S / 2 : x.c * S + S / 2, py = v ? v.y * S + S / 2 : x.r * S + S / 2;
        ghosts.push({ t: x.t, sp: x.sp, x: px, y: py, t0, dur: 260 }); views.delete(x.id);
        burst(px, py, TYPE_COL[x.t] ? TYPE_COL[x.t].a : '#fff', 6 + (x.sp ? 8 : 0), x.sp ? 1.5 : 1);
      }
      for (const x of cs.ice) { ctx.sound('glass'); burst(x.c * S + S / 2, x.r * S + S / 2, '#cfe8ff', 10); }
      for (const x of cs.smog) burst(x.c * S + S / 2, x.r * S + S / 2, 'rgba(200,190,220,.9)', 8, .7);
      for (const x of cs.blocks) { ctx.sound(x.kind === 'stone' ? 'crack' : 'leaf'); burst(x.c * S + S / 2, x.r * S + S / 2, x.kind === 'stone' ? '#9aa3af' : '#6cbf4a', 12); }
      for (const x of cs.created) { effects.push({ kind: 'spark', r: x.r, c: x.c, t0, dur: 500 }); ctx.sound('bell'); const p = board.pieceAt(x.r, x.c); if (p) { const v = view(p, x.c, x.r); tween(v, { sx: 1.35, sy: 1.35 }, 140, 'out').then(() => tween(v, { sx: 1, sy: 1 }, 160, 'io')); } }
      if (cs.removed.length) {
        ctx.sound(cs.cascade > 1 ? 'cascade' : 'match', cs.cascade);
        const cx = cs.removed.reduce((a, x) => a + x.c, 0) / cs.removed.length, cy = cs.removed.reduce((a, x) => a + x.r, 0) / cs.removed.length;
        floatText(cx, cy, '+' + cs.pts, cs.mult > 1 ? 'gold big' : '');
      }
      if (cs.cascade >= 2 || cs.removed.length >= 7) comboText(Math.max(cs.cascade - 2, cs.removed.length >= 10 ? 2 : cs.removed.length >= 7 ? 1 : 0));
      await wait(cs.activated.length ? 320 : 230);
    }
    async function animateFall(fs) {
      const S = cell, ps = [];
      for (const sp of fs.spawned) { const p = board.pieceAt(sp.r, sp.c); if (!p) continue; const v = view(p, sp.c, sp.from); v.x = sp.c; v.y = sp.from; v.a = 1; }
      const all = fs.moved.map(m => ({ id: m.id, c: m.c, to: m.to })).concat(fs.spawned.map(s => ({ id: s.id, c: s.c, to: s.r })));
      let maxDur = 0;
      for (const m of all) {
        const v = views.get(m.id); if (!v) continue;
        const dist = Math.max(.5, m.to - v.y); const dur = 90 + dist * 60; maxDur = Math.max(maxDur, dur);
        ps.push(tween(v, { x: m.c, y: m.to }, dur, 'in').then(() => { v.sy = .82; v.sx = 1.12; return tween(v, { sx: 1, sy: 1 }, 130, 'out'); }));
      }
      if (all.length) ctx.sound('drop');
      for (const s of fs.collected) { ctx.sound('harvest'); floatText(s.c, s.r, '+500', 'gold big'); burst(s.c * S + S / 2, s.r * S + S / 2, '#ffe08a', 16, 1.4); views.delete(s.id); }
      if (ps.length) await Promise.race([Promise.all(ps), wait(maxDur + 140)]);
    }
    async function afterMove() {
      const e = board.endMove();
      updateHud(); saveCur();
      if (e.vine) { ctx.sound('plant'); burst(e.vine.c * cell + cell / 2, e.vine.r * cell + cell / 2, '#6cbf4a', 10); sh.msg(STR('vine')); await wait(250); }
      if (e.shuffled) { await animateShuffle(); }
      if (e.win) { await winFlow(); return; }
      if (e.lose) { await loseFlow(); return; }
      busy = false; idleAt = now();
    }
    async function animateShuffle() {
      ctx.sound('whoosh'); sh.msg(STR('shuffled'), 'accent');
      const vs = [...views.values()];
      await Promise.all(vs.map(v => tween(v, { sx: 0, sy: 0 }, 180, 'in')));
      await Promise.all(vs.map(v => tween(v, { sx: 1, sy: 1 }, 220, 'out')));
      setTimeout(() => sh.msg(''), 1200);
    }
    async function winFlow() {
      ctx.sound('ok'); sh.msg(STR('bonus'), 'good');
      const preBonus = board.score; let shown = 0;
      while (board.moves > 0 && !dead) {
        const b = board.bonusStep(); if (!b) break;
        if (b.r >= 0 && shown < 7) { shown++; effects.push({ kind: 'spark', r: b.r, c: b.c, t0: now(), dur: 300 }); ctx.sound('coin', shown); await wait(140); await resolve(); updateHud(); }
      }
      updateHud(); sh.msg('');
      if (dead) return;
      const Lv = LEVELS[lvl], st = starsOf(Lv, preBonus), first = !D.stars[lvl];
      const reward = first ? [0, 5, 8, 12][st] : 2;
      D.stars[lvl] = Math.max(D.stars[lvl] || 0, st);
      D.unlocked = Math.max(D.unlocked, lvl + 1); D.cur = null;
      if (first && st === 3) { D.boost.hammer++; ctx.toast(STR('earnedHammer')); }
      if (first && (lvl + 1) % 5 === 0) { D.boost.shuffle++; D.boost.moves++; setTimeout(() => ctx.toast(STR('earnedPack')), 900); }
      ctx.save();
      if (D.unlocked >= 10) ctx.badge('match3_10'); if (D.unlocked >= 30) ctx.badge('match3_30');
      await wait(300);
      Kit.result(ctx, {
        result: 'win', title: STR('levelDone', { n: lvl + 1 }), stars: reward,
        lines: [STR('scoreLine', { s: board.score.toLocaleString(LOCALE()), m: 0 }), STR('starsLine', { s: '★'.repeat(st) + '☆'.repeat(3 - st) })],
        onNext: lvl + 1 < LEVELS.length ? () => { showMap(lvl + 1); openSheet(lvl + 1); } : null, nextLabel: Kit.t('next'),
        onAgain: () => { showMap(lvl); openSheet(lvl); }
      });
      mode = 'done';
    }
    async function loseFlow() {
      const missing = board.goalList().reduce((a, g) => a + (g.kind === 'score' ? 0 : g.need - g.have), 0);
      if (!adUsed) {
        const more = await new Promise(res => UI.modal({
          dismissible: false, title: STR('outOfMoves'), html: `<p style="font-size:15px;margin:4px 0">${esc(STR('outSub', { n: missing || 1 }))}</p>`,
          actions: [{ label: STR('giveUp'), cls: 'btn-ghost', onClick: () => res(false) }, { label: `▶ ${STR('adMoves')}`, cls: 'btn-ad', onClick: () => res(true) }]
        }));
        if (dead) return;
        if (more) { adUsed = true; const ok = await ctx.ad(); if (dead) return; if (ok) { board.moves += 5; updateHud(); saveCur(); busy = false; idleAt = now(); ctx.sound('ok'); return; } }
      }
      loseLife(); D.cur = null; ctx.save(); updateHud();
      const n = lives();
      Kit.result(ctx, {
        result: 'lose', title: STR('levelLost', { n: lvl + 1 }), lines: [STR('scoreLine', { s: board.score.toLocaleString(LOCALE()), m: 0 }), STR('lifeLost', { n })],
        onAgain: () => { showMap(lvl); openSheet(lvl); }
      });
      mode = 'done';
    }

    /* ---- boosters ---- */
    function useHammer() { if (busy) return; if (D.boost.hammer <= 0) { ctx.toast(STR('noBooster')); return; } hammerMode = !hammerMode; sel = null; refreshBoosters(); sh.msg(hammerMode ? STR('hammerHint') : '', 'accent'); }
    async function doHammer(r, c) {
      const x = board.cell(r, c); if (!x || (!x.p && !x.stone && !x.vine)) return;
      hammerMode = false; D.boost.hammer--; ctx.save(); refreshBoosters(); sh.msg('');
      busy = true; board.hammer(r, c); await resolve(); if (dead) return;
      updateHud(); saveCur(); busy = false; idleAt = now();
    }
    async function useShuffle() { if (busy) return; if (D.boost.shuffle <= 0) { ctx.toast(STR('noBooster')); return; } D.boost.shuffle--; ctx.save(); refreshBoosters(); busy = true; board.shuffle(); await animateShuffle(); saveCur(); busy = false; idleAt = now(); }
    function usePlus() { if (busy || plusUsed) return; if (D.boost.moves <= 0) { ctx.toast(STR('noBooster')); return; } D.boost.moves--; plusUsed = true; board.moves += 5; ctx.sound('ok'); ctx.save(); refreshBoosters(); updateHud(); saveCur(); }

    /* ---- lifecycle ---- */
    const onVis = () => {
      if (document.hidden) { stopLoop(); pausedAt = now(); }
      else if (mode === 'level') { const d = now() - pausedAt; tweens.forEach(t => t.t0 += d); ghosts.forEach(t => t.t0 += d); effects.forEach(t => t.t0 += d); idleAt = now(); lastT = 0; startLoop(); }
    };
    const onResize = () => { if (mode === 'level') resize(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);

    if (D.cur && LEVELS[D.cur.i]) startLevel(D.cur.i, D.cur); else showMap();

    root.__game = {
      state: () => ({ mode, level: lvl + 1, moves: board && board.moves, score: board && board.score, goals: board && board.goalList(), lives: lives(), unlocked: D.unlocked, stars: D.stars.slice(), busy, grid: board && board.serialize().grid }),
      win() { if (mode !== 'level' || busy) return false; board.forceWin(); busy = true; winFlow(); return true; },
      levelSelect(i) { document.querySelectorAll('.modal-backdrop').forEach(m => m.remove()); startLevel(Math.max(0, Math.min(LEVELS.length - 1, i - 1))); },
      async bot() { if (mode !== 'level' || busy) return null; const m = Logic.botMove(board); if (!m) return null; await trySwap([m[0], m[1]], [m[2], m[3]]); return m; },
      board: () => board, logic: Logic, map: () => showMap()
    };

    return {
      leaveGuard: () => mode === 'level' && board && board.moves < LEVELS[lvl].moves,
      destroy() {
        dead = true; stopLoop(); clearInterval(lifeIv); timers.forEach(clearTimeout);
        document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey);
        root.innerHTML = '';
      }
    };
  }

  Games.register({
    id: 'match3', icon: '🫐', partner: 'p1', tier: 'top', cat: 'casual', isNew: true,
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
