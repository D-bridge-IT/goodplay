// Hofgarten — merge game (v0.9 pro remake). Restore a neglected neighbourhood courtyard into a playground and garden.
// 7×9 merge board with six item chains, three generators, energy, resident orders and 12 renovation stages.
// Rendering: PixiJS 8 + GSAP (lazy from CDN). Logic is unchanged from v0.8 and testable in Node via Games.merge.logic.
// Original GoodPlay IP for the Spielplatz-Initiative partner; genre mechanics only.
(function () {
  'use strict';

  const COLS = 7, ROWS = 9, N = COLS * ROWS;
  const esc = s => (window.UI ? UI.escapeHtml(s) : String(s));

  /* =====================================================================
     Pure logic (no DOM) — testable in Node via Games.merge.logic
     ===================================================================== */
  const Logic = (function () {
    const ENERGY_MAX = 100, ENERGY_REGEN_MS = 120000, ENERGY_AD = 50;
    const SELL = [1, 3, 8, 20, 50];
    const STAGES = 12;
    const STAGE_NEED = [1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4]; // tasks per stage
    const INV_MIN = 8, INV_MAX = 12, INV_SLOT_COST = 120, SPEEDUP_COST = 30;

    // Six chains, five levels each. Names in four languages.
    const CHAINS = [
      { id: 'plant', hue: '#5cb85c', names: [
        { de: 'Samen', en: 'Seeds', ru: 'Семена', uk: 'Насіння' }, { de: 'Keimling', en: 'Sprout', ru: 'Росток', uk: 'Паросток' },
        { de: 'Blume', en: 'Flower', ru: 'Цветок', uk: 'Квітка' }, { de: 'Busch', en: 'Bush', ru: 'Куст', uk: 'Кущ' }, { de: 'Baum', en: 'Tree', ru: 'Дерево', uk: 'Дерево' }] },
      { id: 'stone', hue: '#8d99ae', names: [
        { de: 'Kiesel', en: 'Pebble', ru: 'Галька', uk: 'Галька' }, { de: 'Stein', en: 'Stone', ru: 'Камень', uk: 'Камінь' },
        { de: 'Ziegel', en: 'Brick', ru: 'Кирпич', uk: 'Цегла' }, { de: 'Mauer', en: 'Wall', ru: 'Стена', uk: 'Стіна' }, { de: 'Bank', en: 'Bench', ru: 'Скамейка', uk: 'Лавка' }] },
      { id: 'wood', hue: '#c98b4a', names: [
        { de: 'Brett', en: 'Plank', ru: 'Доска', uk: 'Дошка' }, { de: 'Bretterstapel', en: 'Boards', ru: 'Доски', uk: 'Дошки' },
        { de: 'Zaun', en: 'Fence', ru: 'Забор', uk: 'Паркан' }, { de: 'Tor', en: 'Gate', ru: 'Калитка', uk: 'Хвіртка' }, { de: 'Schaukel', en: 'Swing', ru: 'Качели', uk: 'Гойдалка' }] },
      { id: 'water', hue: '#4ea8de', names: [
        { de: 'Eimer', en: 'Bucket', ru: 'Ведро', uk: 'Відро' }, { de: 'Gießkanne', en: 'Watering can', ru: 'Лейка', uk: 'Поливалка' },
        { de: 'Schlauch', en: 'Hose', ru: 'Шланг', uk: 'Шланг' }, { de: 'Brunnen', en: 'Fountain', ru: 'Фонтан', uk: 'Фонтан' }, { de: 'Teich', en: 'Pond', ru: 'Пруд', uk: 'Ставок' }] },
      { id: 'tools', hue: '#e76f51', names: [
        { de: 'Nagel', en: 'Nail', ru: 'Гвоздь', uk: 'Гвіздок' }, { de: 'Hammer', en: 'Hammer', ru: 'Молоток', uk: 'Молоток' },
        { de: 'Säge', en: 'Saw', ru: 'Пила', uk: 'Пилка' }, { de: 'Bohrer', en: 'Drill', ru: 'Дрель', uk: 'Дриль' }, { de: 'Schubkarre', en: 'Wheelbarrow', ru: 'Тачка', uk: 'Тачка' }] },
      { id: 'light', hue: '#f4b942', names: [
        { de: 'Kerze', en: 'Candle', ru: 'Свеча', uk: 'Свічка' }, { de: 'Lampe', en: 'Lamp', ru: 'Лампа', uk: 'Лампа' },
        { de: 'Laterne', en: 'Lantern', ru: 'Фонарик', uk: 'Ліхтарик' }, { de: 'Laternenpfahl', en: 'Lamp post', ru: 'Фонарь', uk: 'Ліхтар' }, { de: 'Lichterkette', en: 'String lights', ru: 'Гирлянда', uk: 'Гірлянда' }] }
    ];
    const LEVELS = 5;

    // Generators: capacity, regen per charge (ms), spawn table [chain, level, weight].
    const GENS = {
      seedbag: { cap: 8, regen: 25000, spawns: [[0, 0, 6], [0, 1, 2], [3, 0, 2], [5, 0, 1]] },
      compost: { cap: 6, regen: 35000, spawns: [[0, 1, 3], [0, 0, 2], [3, 0, 3], [3, 1, 1], [1, 0, 2]] },
      toolbox: { cap: 7, regen: 30000, spawns: [[4, 0, 4], [1, 0, 3], [2, 0, 4], [5, 0, 2], [2, 1, 1], [4, 1, 1]] }
    };
    const GEN_ORDER = ['seedbag', 'compost', 'toolbox'];

    const RESIDENTS = [
      { id: 'oezdemir', skin: '#e8b48a', hair: '#3b2a20', hairStyle: 'bun', glasses: false, name: { de: 'Frau Özdemir', en: 'Mrs Özdemir', ru: 'Фрау Оздемир', uk: 'Пані Оздемір' } },
      { id: 'kowalski', skin: '#f1c9a5', hair: '#b7b7b7', hairStyle: 'short', glasses: true, name: { de: 'Herr Kowalski', en: 'Mr Kowalski', ru: 'Пан Ковальский', uk: 'Пан Ковальський' } },
      { id: 'lina', skin: '#f6d2b5', hair: '#d9893b', hairStyle: 'pigtails', glasses: false, name: { de: 'Lina (7)', en: 'Lina (7)', ru: 'Лина (7 лет)', uk: 'Ліна (7 років)' } },
      { id: 'omar', skin: '#c68b59', hair: '#1f1a17', hairStyle: 'curly', glasses: false, name: { de: 'Omar', en: 'Omar', ru: 'Омар', uk: 'Омар' } },
      { id: 'schmidt', skin: '#f3cfae', hair: '#e6e6e6', hairStyle: 'bob', glasses: true, name: { de: 'Frau Schmidt', en: 'Mrs Schmidt', ru: 'Фрау Шмидт', uk: 'Пані Шмідт' } },
      { id: 'pavlo', skin: '#ecbf9a', hair: '#6b4a2b', hairStyle: 'short', glasses: false, name: { de: 'Pavlo', en: 'Pavlo', ru: 'Павло', uk: 'Павло' } }
    ];

    const key = (c, l) => c * 10 + l;
    const isItem = cell => !!cell && cell.c != null && !cell.k;
    const isGen = cell => !!cell && !!cell.g;
    const isLocked = cell => !!cell && !!cell.k;
    const idx = (r, c) => r * COLS + c;
    const rc = i => [Math.floor(i / COLS), i % COLS];
    const neighbours = i => { const [r, c] = rc(i); const out = []; if (r > 0) out.push(i - COLS); if (r < ROWS - 1) out.push(i + COLS); if (c > 0) out.push(i - 1); if (c < COLS - 1) out.push(i + 1); return out; };

    function sellValue(item) { return SELL[item.l] || 1; }
    function stageStars(stage) { return 6 + Math.round(stage * 9 / (STAGES - 1)); } // 6 … 15

    // Energy: {e, t} → value at `now` and the carried timestamp.
    function energyAt(en, now) {
      if (!en) return { e: ENERGY_MAX, t: now };
      if (en.e >= ENERGY_MAX) return { e: ENERGY_MAX, t: now };
      const n = Math.floor((now - en.t) / ENERGY_REGEN_MS);
      const e = Math.min(ENERGY_MAX, en.e + Math.max(0, n));
      return { e, t: e >= ENERGY_MAX ? now : en.t + Math.max(0, n) * ENERGY_REGEN_MS };
    }
    function energyNextIn(en, now) { if (!en || en.e >= ENERGY_MAX) return 0; return Math.max(0, ENERGY_REGEN_MS - ((now - en.t) % ENERGY_REGEN_MS)); }

    // Generator charges: {ch, t} with cfg {cap, regen}.
    function genAt(g, cfg, now) {
      if (!g) return { ch: cfg.cap, t: now, nextIn: 0 };
      if (g.ch >= cfg.cap) return { ch: cfg.cap, t: now, nextIn: 0 };
      const dt = Math.max(0, now - g.t), n = Math.floor(dt / cfg.regen);
      const ch = Math.min(cfg.cap, g.ch + n);
      if (ch >= cfg.cap) return { ch, t: now, nextIn: 0 };
      return { ch, t: g.t + n * cfg.regen, nextIn: cfg.regen - (dt % cfg.regen) };
    }

    function pickSpawn(cfg, rnd) {
      const total = cfg.spawns.reduce((a, s) => a + s[2], 0);
      let x = rnd() * total;
      for (const s of cfg.spawns) { x -= s[2]; if (x <= 0) return { c: s[0], l: s[1] }; }
      const s = cfg.spawns[cfg.spawns.length - 1]; return { c: s[0], l: s[1] };
    }

    // Nearest empty cell to i (BFS), or -1.
    function nearestEmpty(board, i) {
      const seen = new Set([i]); let q = [i];
      while (q.length) {
        const nq = [];
        for (const j of q) for (const n of neighbours(j)) { if (seen.has(n)) continue; seen.add(n); if (!board[n]) return n; nq.push(n); }
        q = nq;
      }
      return -1;
    }

    // Can `from` be dropped on `to` as a merge?
    function canMerge(board, from, to) {
      if (from === to) return false;
      const a = board[from], b = board[to];
      if (!isItem(a) || !isItem(b)) return false;
      if (a.b || b.b) return false;
      return a.c === b.c && a.l === b.l && a.l < LEVELS - 1;
    }

    // Connected cluster of identical, free items containing `to`, ignoring `from`.
    function cluster(board, to, from) {
      const t = board[to], k = key(t.c, t.l), out = [to], seen = new Set([to, from]);
      let q = [to];
      while (q.length) {
        const nq = [];
        for (const j of q) for (const n of neighbours(j)) {
          if (seen.has(n)) continue; seen.add(n);
          const x = board[n]; if (isItem(x) && !x.b && key(x.c, x.l) === k) { out.push(n); nq.push(n); }
        }
        q = nq;
      }
      return out;
    }

    // Perform a merge. Mutates board. Returns {big, made:[idx], removed:[idx], unlocked:[idx]} or null.
    function merge(board, from, to) {
      if (!canMerge(board, from, to)) return null;
      const a = board[from];
      const cl = cluster(board, to, from); // includes `to`
      const made = [], removed = [from];
      let big = false;
      if (cl.length >= 4) { // 4 on board + dragged = 5 → two upgraded items
        big = true;
        const use = cl.slice(0, 4);
        use.forEach(j => { if (j !== to) { board[j] = null; removed.push(j); } });
        board[to] = { c: a.c, l: a.l + 1 }; made.push(to);
        board[from] = { c: a.c, l: a.l + 1 }; made.push(from);
        removed.splice(removed.indexOf(from), 1);
      } else {
        board[to] = { c: a.c, l: a.l + 1 }; made.push(to);
        board[from] = null;
      }
      // Unlock locked cells next to the merge result(s).
      const unlocked = [];
      made.forEach(m => neighbours(m).forEach(n => { if (isLocked(board[n])) { board[n] = board[n].h || null; unlocked.push(n); } }));
      return { big, made, removed, unlocked };
    }

    // Task generation. rnd: () => [0,1). stage: current stage index.
    const PHRASES = 6;
    function makeTask(rnd, stage, seq) {
      const who = Math.floor(rnd() * RESIDENTS.length);
      const lines = stage >= 4 && rnd() < 0.5 ? 2 : 1;
      const lo = stage < 2 ? 1 : stage < 5 ? 2 : stage < 8 ? 2 : 3;
      const hi = stage < 2 ? 2 : stage < 5 ? 3 : stage < 8 ? 4 : 4;
      const needs = [];
      const usedChains = new Set();
      for (let i = 0; i < lines; i++) {
        let c = Math.floor(rnd() * CHAINS.length); if (usedChains.has(c)) c = (c + 1) % CHAINS.length; usedChains.add(c);
        const l = lo + Math.floor(rnd() * (hi - lo + 1));
        const n = l >= 3 ? 1 : (rnd() < 0.45 ? 2 : 1);
        needs.push({ c, l, n });
      }
      const reward = needs.reduce((a, x) => a + SELL[x.l] * x.n, 0) * 2 + 5 * (stage + 1);
      return { id: seq, who, needs, reward, phrase: Math.floor(rnd() * PHRASES) };
    }

    // Count available items (board free items + inventory) by key.
    function stock(board, inv) {
      const m = {};
      board.forEach(x => { if (isItem(x) && !x.b) m[key(x.c, x.l)] = (m[key(x.c, x.l)] || 0) + 1; });
      (inv || []).forEach(x => { if (x) m[key(x.c, x.l)] = (m[key(x.c, x.l)] || 0) + 1; });
      return m;
    }
    function canDeliver(task, board, inv) { const st = stock(board, inv); return task.needs.every(nd => (st[key(nd.c, nd.l)] || 0) >= nd.n); }
    // Remove needed items (inventory first). Returns {board:[idx], inv:[idx]} removed positions.
    function deliver(task, board, inv) {
      if (!canDeliver(task, board, inv)) return null;
      const outB = [], outI = [];
      task.needs.forEach(nd => {
        let left = nd.n;
        for (let i = 0; i < inv.length && left > 0; i++) if (inv[i] && inv[i].c === nd.c && inv[i].l === nd.l) { inv[i] = null; outI.push(i); left--; }
        for (let i = N - 1; i >= 0 && left > 0; i--) { const x = board[i]; if (isItem(x) && !x.b && x.c === nd.c && x.l === nd.l) { board[i] = null; outB.push(i); left--; } }
      });
      return { board: outB, inv: outI };
    }

    // Fresh board: generators at the bottom, overgrown top rows, a few starter items.
    function newBoard(rnd) {
      const b = new Array(N).fill(null);
      b[idx(8, 1)] = { g: 'seedbag' }; b[idx(8, 3)] = { g: 'compost' }; b[idx(8, 5)] = { g: 'toolbox' };
      for (let r = 0; r < 4; r++) for (let c = 0; c < COLS; c++) {
        if (r === 3 && (c === 0 || c === 6)) continue;
        const ch = Math.floor(rnd() * CHAINS.length), l = r === 0 ? 2 : (rnd() < .5 ? 1 : 0) + (r === 1 ? 1 : 0);
        b[idx(r, c)] = { k: 1, h: { c: ch, l: Math.min(3, l) } };
      }
      const starters = [[0, 0], [0, 0], [0, 0], [1, 0], [1, 0], [2, 0], [2, 0], [4, 0], [3, 0]];
      const spots = [[6, 1], [6, 3], [6, 5], [7, 0], [7, 2], [7, 4], [7, 6], [5, 2], [5, 4]];
      starters.forEach((s, i) => { b[idx(spots[i][0], spots[i][1])] = { c: s[0], l: s[1] }; });
      return b;
    }

    // Save/restore: plain JSON-able copies.
    function serialize(st) { return JSON.parse(JSON.stringify(st)); }

    return {
      COLS, ROWS, N, LEVELS, CHAINS, GENS, GEN_ORDER, RESIDENTS, STAGES, STAGE_NEED, SELL, PHRASES,
      ENERGY_MAX, ENERGY_REGEN_MS, ENERGY_AD, INV_MIN, INV_MAX, INV_SLOT_COST, SPEEDUP_COST,
      key, isItem, isGen, isLocked, idx, rc, neighbours, sellValue, stageStars,
      energyAt, energyNextIn, genAt, pickSpawn, nearestEmpty, canMerge, cluster, merge,
      makeTask, stock, canDeliver, deliver, newBoard, serialize
    };
  })();

  /* =====================================================================
     Art — glossy vector icons (SVG strings, baked to textures at runtime)
     ===================================================================== */
  const Art = (function () {
    const OUT = ['#20501a', '#363d4c', '#5a3110', '#17466d', '#5a2310', '#6b4300'];
    const S = (o, w = 2.6) => `stroke="${o}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
    const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const rg = (id, a, b, cx = .38, cy = .3, r = .78) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
    const hl = (x, y, rx, ry, rot = -30, o = .62) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
    const sh = (rx = 19, cy = 57, o = .22) => `<ellipse cx="32" cy="${cy}" rx="${rx}" ry="${(rx * .24).toFixed(1)}" fill="#1a1006" opacity="${o}"/>`;
    const svg = (defs, body, vb = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;
    // union outline: same shapes drawn thick in the outline colour, then filled on top → one clean silhouette
    const uni = (shapes, fill, o, w = 5.2) => `<g fill="${o}" stroke="${o}" stroke-width="${w}" stroke-linejoin="round">${shapes}</g><g fill="${fill}">${shapes}</g>`;
    const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    const berry = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#7a1030" stroke-width="1"/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .35}" fill="#fff" opacity=".75"/>`;
    const pot = (o, g1, g2, r1, r2) => `${lg('p', g1, g2, 1, 0)}${lg('r', r1, r2)}`;

    const ITEMS = [
      // ---------------- plant ----------------
      [
        () => { const o = OUT[0]; return svg(lg('s', '#9b6a3a', '#5a3517') + rg('d', '#e0a56a', '#7a4318'),
          `${sh(20, 55)}<path d="M8 48 Q32 30 56 48 Q55 56 32 56 Q9 56 8 48Z" fill="url(#s)" ${S('#4a2a10')}/>
          <path d="M14 47 Q32 37 50 47" stroke="#c48a55" stroke-width="2" fill="none" opacity=".55"/>
          ${[[22, 38, -32], [33, 32, 8], [44, 39, 36]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 -10 C7 -7 8 5 0 9 C-8 5 -7 -7 0 -10Z" fill="url(#d)" ${S('#4a2a10', 2.2)}/><ellipse cx="-2.5" cy="-3" rx="2" ry="3.6" fill="#fff" opacity=".6"/></g>`).join('')}
          <path d="M33 23 Q31 16 36 12" stroke="#4f9d3a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M36 12 C40 9 45 11 44 14 C41 16 37 15 36 12Z" fill="#7fd357" ${S(o, 1.6)}/>`); },
        () => { const o = OUT[0]; return svg(pot(o, '#f39a6a', '#b9481f', '#ffb48a', '#d96236') + lg('l', '#a6ec72', '#3f9a2c'),
          `${sh(17, 58)}<path d="M18 38 H46 L42 56 Q32 59 22 56Z" fill="url(#p)" ${S('#6e2a0f')}/><rect x="14" y="32" width="36" height="9" rx="3.5" fill="url(#r)" ${S('#6e2a0f')}/>
          <path d="M22 43 L24.5 53" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>
          <path d="M32 33 V19" stroke="#3d8a2a" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M32 25 C25 13 13 16 11 21 C16 29 27 30 32 25Z" fill="url(#l)" ${S(o)}/><path d="M32 21 C38 8 51 9 54 14 C49 23 38 24 32 21Z" fill="url(#l)" ${S(o)}/>
          <path d="M30 24 Q21 21 15 21 M34 20 Q43 15 50 14" stroke="#2f7a22" stroke-width="1.4" fill="none" opacity=".7"/>${hl(19, 19, 4, 1.8, -12, .55)}${hl(45, 12, 4, 1.8, -12, .55)}`); },
        () => { const o = OUT[0]; return svg(pot(o, '#7cc3f5', '#2d6bb0', '#a8daff', '#4a8fd6') + lg('l', '#a6ec72', '#3f9a2c') + rg('f', '#ffd3ea', '#e23f8e', .45, .4) + rg('c', '#fff6b0', '#f0a400'),
          `${sh(17, 58)}<path d="M19 40 H45 L41.5 56 Q32 59 22.5 56Z" fill="url(#p)" ${S('#173f70')}/><rect x="15" y="35" width="34" height="8" rx="3.5" fill="url(#r)" ${S('#173f70')}/>
          <path d="M23 45 L25 53" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>
          <path d="M32 36 V20" stroke="#3d8a2a" stroke-width="3.6" fill="none" stroke-linecap="round"/>
          <path d="M32 31 C25 23 16 26 15 29 C20 34 28 34 32 31Z" fill="url(#l)" ${S(o, 2.2)}/><path d="M32 28 C38 20 48 22 49 25 C45 31 37 31 32 28Z" fill="url(#l)" ${S(o, 2.2)}/>
          <g ${S('#8c1d50', 2.2)}>${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="32" cy="7" rx="6" ry="8.2" fill="url(#f)" transform="rotate(${a} 32 16)"/>`).join('')}</g>
          <circle cx="32" cy="16" r="6" fill="url(#c)" ${S('#9a5a00', 2)}/>${hl(30, 14, 2.4, 1.4, -30, .8)}${hl(27, 6, 2.6, 1.4, -40, .5)}`); },
        () => { const o = OUT[0]; return svg(lg('b', '#e3ad73', '#9a6230') + rg('g', '#9ef06f', '#2a8128', .4, .28),
          `${sh(23, 58)}${uni(C(19, 36, 10.5) + C(45, 36, 10.5) + C(32, 29, 14) + C(24, 20, 9.5) + C(40, 20, 9.5) + C(32, 40, 10), 'url(#g)', o)}
          ${hl(24, 18, 6, 3.4, -30, .5)}${hl(14, 32, 3.4, 2, -40, .4)}
          ${berry(22, 32, 3, '#ff4d6d')}${berry(38, 24, 3, '#ff4d6d')}${berry(45, 37, 3, '#ff4d6d')}${berry(30, 41, 3, '#ff4d6d')}${berry(28, 22, 2.6, '#ffd166')}${berry(40, 36, 2.6, '#ffd166')}
          <path d="M13 43 H51 L47.5 58 H16.5Z" fill="url(#b)" ${S('#5a3110')}/><path d="M14.6 50.5 H49.4" stroke="#7a4a20" stroke-width="1.6" opacity=".7"/>
          <circle cx="17.5" cy="46.5" r="1.3" fill="#5a3110"/><circle cx="46.5" cy="46.5" r="1.3" fill="#5a3110"/>${hl(20, 46, 4, 1.4, 0, .4)}`); },
        () => { const o = OUT[0]; return svg(lg('t', '#b47a44', '#603714', 1, 0) + rg('g', '#a8f57a', '#24782a', .4, .26) + lg('gr', '#8ee063', '#3d9a2e'),
          `${sh(25, 59, .26)}<ellipse cx="32" cy="55" rx="23" ry="5.5" fill="url(#gr)" ${S(o, 2.2)}/>
          <path d="M26 56 Q29 46 28 36 L36 36 Q35 46 38 56Z" fill="url(#t)" ${S('#4a2608')}/><path d="M29 40 Q24 36 21 33 M35 40 Q40 36 43 34" stroke="#4a2608" stroke-width="3" fill="none" stroke-linecap="round"/>
          ${uni(C(32, 21, 15) + C(17, 28, 10.5) + C(47, 28, 10.5) + C(23, 12, 9.5) + C(41, 12, 9.5) + C(32, 33, 10), 'url(#g)', o)}
          ${hl(24, 11, 6.5, 3.4, -30, .55)}${hl(14, 25, 3.6, 2, -40, .45)}${hl(42, 9, 3.4, 1.8, -30, .4)}
          ${berry(20, 26, 3.2, '#ff3b4f')}${berry(36, 16, 3.2, '#ff3b4f')}${berry(46, 30, 3.2, '#ff3b4f')}${berry(28, 32, 3.2, '#ff3b4f')}${berry(41, 25, 3, '#ff3b4f')}
          ${[[26, 18], [38, 31], [17, 33], [44, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/><circle cx="${x}" cy="${y}" r=".9" fill="#ffd166"/>`).join('')}
          <path d="M14 55 l2 -5 1 5 M48 55 l1.5 -5 1.5 5 M22 57 l1 -4 1.5 4" stroke="#2f8a22" stroke-width="1.6" fill="none"/>`); }
      ],
      // ---------------- stone ----------------
      [
        () => { const o = OUT[1]; return svg(rg('r', '#dfe5ee', '#7d889b', .35, .3),
          `${sh(19, 54)}<path d="M13 42 C13 30 26 25 34 26 C47 27 53 35 51 44 C49 51 37 53 29 52 C19 51 13 48 13 42Z" fill="url(#r)" ${S(o)}/>
          ${hl(26, 33, 8, 3.8, -18, .7)}<circle cx="40" cy="45" r="1.4" fill="#5d6779" opacity=".5"/><circle cx="22" cy="46" r="1" fill="#5d6779" opacity=".5"/>`); },
        () => { const o = OUT[1]; return svg('',
          `${sh(22, 56)}<path d="M9 46 L15 25 L30 14 L47 19 L55 36 L49 51 L23 54Z" fill="#9aa4b6"/>
          <path d="M15 25 L30 14 L47 19 L37 30 L21 32Z" fill="#d0d7e2"/><path d="M47 19 L55 36 L49 51 L37 30Z" fill="#6f7a8d"/><path d="M21 32 L37 30 L49 51 L23 54Z" fill="#8792a6"/>
          <path d="M9 46 L15 25 L30 14 L47 19 L55 36 L49 51 L23 54Z" fill="none" ${S(o)}/><path d="M15 25 L21 32 L37 30 L47 19 M21 32 L23 54 M37 30 L49 51" stroke="${o}" stroke-width="1.5" opacity=".55" fill="none"/>
          ${hl(28, 21, 6, 2.4, -20, .7)}<path d="M12 44 L16 30" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>`); },
        () => { const o = '#5e1c10'; return svg(lg('f', '#e4664a', '#a8331f'),
          `${sh(24, 56)}<path d="M8 31 H44 V51 H8Z" fill="url(#f)"/><path d="M8 31 L20 20 H56 L44 31Z" fill="#f08a70"/><path d="M44 31 L56 20 V40 L44 51Z" fill="#8e2a1a"/>
          <path d="M8 31 L20 20 H56 V40 L44 51 H8Z" fill="none" ${S(o)}/><path d="M8 31 H44 L56 20 M44 31 V51" stroke="${o}" stroke-width="1.6" opacity=".7" fill="none"/>
          ${[[14, 38], [24, 44], [36, 37], [30, 47], [17, 47]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#6e1e12" opacity=".5"/>`).join('')}
          <path d="M14 27 L22 21.5 H40" stroke="#fff" stroke-width="2.2" opacity=".55" stroke-linecap="round" fill="none"/>`); },
        () => { const o = OUT[1]; const br = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="8.4" rx="1.4" fill="url(#br)"/><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="2" rx="1" fill="#fff" opacity=".25"/>`;
          return svg(lg('br', '#e06a4e', '#a5341f'),
          `${sh(26, 58)}<path d="M5 26 L15 18 H60 L50 26Z" fill="#e8dccb"/><path d="M50 26 L60 18 V47 L50 56Z" fill="#a89c8a"/><rect x="5" y="26" width="45" height="30" fill="#d9ccb8"/>
          ${br(6, 27, 13)}${br(20.5, 27, 13.5)}${br(35.5, 27, 13.5)}${br(6, 36.6, 6.5)}${br(14, 36.6, 13.5)}${br(29, 36.6, 13.5)}${br(44, 36.6, 5)}${br(6, 46.2, 13)}${br(20.5, 46.2, 13.5)}${br(35.5, 46.2, 13.5)}
          <path d="M5 26 L15 18 H60 V47 L50 56 H5Z" fill="none" ${S(o)}/><path d="M5 26 H50 L60 18 M50 26 V56" stroke="${o}" stroke-width="1.5" opacity=".6" fill="none"/>
          ${uni(C(15, 21, 4) + C(21, 19, 4.4) + C(27, 21, 3.4), '#69c24a', '#20501a', 3.6)}${hl(19, 18, 2.4, 1.2, -20, .6)}`); },
        () => { const o = '#3a2a1c'; return svg(lg('w', '#e9b47a', '#a8692e') + lg('st', '#c5ccd8', '#7c8698'),
          `${sh(27, 58)}<rect x="10" y="38" width="9" height="18" rx="2" fill="url(#st)" ${S(o)}/><rect x="45" y="38" width="9" height="18" rx="2" fill="url(#st)" ${S(o)}/>
          <rect x="13" y="11" width="5" height="28" rx="1.5" fill="#4a5162" ${S(o, 2)}/><rect x="46" y="11" width="5" height="28" rx="1.5" fill="#4a5162" ${S(o, 2)}/>
          <rect x="7" y="13" width="50" height="8" rx="3" fill="url(#w)" ${S(o)}/><rect x="7" y="23" width="50" height="8" rx="3" fill="url(#w)" ${S(o)}/>
          <rect x="4" y="34" width="56" height="8" rx="3" fill="url(#w)" ${S(o)}/>
          <path d="M11 16 H40 M11 26 H30 M9 37 H46" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>
          <path d="M18 18 Q22 16 26 18 M34 28 Q38 26 42 28" stroke="#a8692e" stroke-width="1.2" fill="none"/>
          ${uni(C(52, 29, 4) + C(56, 27, 3.6), '#ff6b8a', '#8c1d50', 2.6)}<rect x="51" y="31" width="7" height="3" fill="#69c24a"/>`); }
      ],
      // ---------------- wood ----------------
      [
        () => { const o = OUT[2]; return svg(lg('w', '#f0bf85', '#b0712f'),
          `${sh(22, 54)}<g transform="rotate(-16 32 36)"><rect x="5" y="28" width="54" height="14" rx="3.5" fill="url(#w)" ${S(o)}/>
          <path d="M11 32 Q22 30 32 33 T55 32 M13 38 Q30 35.5 52 38" stroke="#a8692e" stroke-width="1.4" fill="none"/><ellipse cx="40" cy="35" rx="3" ry="1.6" fill="none" stroke="#a8692e" stroke-width="1.2"/>
          <circle cx="10.5" cy="35" r="1.8" fill="#b9c2cc" stroke="#555" stroke-width=".8"/><circle cx="53.5" cy="35" r="1.8" fill="#b9c2cc" stroke="#555" stroke-width=".8"/>
          <path d="M9 31 H50" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/></g>`); },
        () => { const o = OUT[2]; const pl = (y, c) => `<rect x="7" y="${y}" width="50" height="9" rx="2.6" fill="${c}" ${S(o)}/><path d="M12 ${y + 3} H46" stroke="#fff" stroke-width="1.8" opacity=".4" stroke-linecap="round"/>`;
          return svg(lg('w', '#f0bf85', '#b0712f') + lg('w2', '#e2a865', '#9a5a22'),
          `${sh(25, 58)}${pl(45, 'url(#w2)')}${pl(35, 'url(#w)')}${pl(25, 'url(#w2)')}${pl(15, 'url(#w)')}
          <path d="M22 13 V56 M43 13 V56" stroke="#7a4a20" stroke-width="5" opacity=".9"/><path d="M22 13 V56 M43 13 V56" stroke="#d9b07a" stroke-width="2.6"/>
          <path d="M18 30 Q22 33 26 30 M39 41 Q43 44 47 41" stroke="#7a4a20" stroke-width="1.6" fill="none"/>`); },
        () => { const o = OUT[2]; const pk = x => `<path d="M${x} 20 L${x + 5.5} 12 L${x + 11} 20 V54 H${x}Z" fill="url(#w)" ${S(o)}/><path d="M${x + 2.6} 22 V50" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/>`;
          return svg(lg('w', '#f5d3a2', '#c58a4a'),
          `${sh(27, 57)}<rect x="4" y="26" width="56" height="7" rx="2" fill="#b87a3e" ${S(o)}/><rect x="4" y="41" width="56" height="7" rx="2" fill="#b87a3e" ${S(o)}/>
          ${pk(8)}${pk(26.5)}${pk(45)}<circle cx="13.5" cy="29.5" r="1.3" fill="#555"/><circle cx="32" cy="29.5" r="1.3" fill="#555"/><circle cx="50.5" cy="29.5" r="1.3" fill="#555"/>
          <circle cx="13.5" cy="44.5" r="1.3" fill="#555"/><circle cx="32" cy="44.5" r="1.3" fill="#555"/><circle cx="50.5" cy="44.5" r="1.3" fill="#555"/>
          ${uni(C(8, 52, 4) + C(13, 54, 3.4), '#69c24a', '#20501a', 3)}${uni(C(54, 53, 4), '#69c24a', '#20501a', 3)}<circle cx="54" cy="51" r="1.6" fill="#ffd166"/>`); },
        () => { const o = OUT[2]; return svg(lg('w', '#f5d3a2', '#c58a4a') + lg('p', '#8b96a8', '#4a5262'),
          `${sh(27, 58)}<rect x="5" y="14" width="8" height="43" rx="2" fill="url(#p)" ${S('#2a2f3a')}/><rect x="51" y="14" width="8" height="43" rx="2" fill="url(#p)" ${S('#2a2f3a')}/>
          <circle cx="9" cy="12" r="4.5" fill="#f4b942" ${S('#6b4300', 2)}/><circle cx="55" cy="12" r="4.5" fill="#f4b942" ${S('#6b4300', 2)}/>
          <path d="M13 22 Q32 5 51 22" stroke="${o}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M13 22 Q32 5 51 22" stroke="#d9a066" stroke-width="3.6" fill="none" stroke-linecap="round"/>
          ${[17, 25, 33, 41].map((x, i) => `<rect x="${x}" y="${i === 1 || i === 2 ? 17 : 20}" width="6" height="${i === 1 || i === 2 ? 38 : 35}" rx="1.6" fill="url(#w)" ${S(o, 2)}/>`).join('')}
          <rect x="15" y="31" width="34" height="5" rx="1.5" fill="#b87a3e" ${S(o, 2)}/><circle cx="43" cy="42" r="2" fill="#f4b942" stroke="#6b4300" stroke-width="1"/>
          <path d="M19 22 V50" stroke="#fff" stroke-width="1.6" opacity=".45"/>${hl(8, 10, 1.6, 1, 0, .8)}${hl(54, 10, 1.6, 1, 0, .8)}`); },
        () => { const o = OUT[2]; return svg(lg('w', '#f0bf85', '#a8692e', 1, 0) + lg('seat', '#ff7a6b', '#c8382a'),
          `${sh(28, 59)}<path d="M8 58 L18 9 M56 58 L46 9 M4 58 L14 9 M60 58 L50 9" stroke="${o}" stroke-width="7" stroke-linecap="round"/><path d="M8 58 L18 9 M56 58 L46 9 M4 58 L14 9 M60 58 L50 9" stroke="url(#w)" stroke-width="4" stroke-linecap="round"/>
          <rect x="9" y="5" width="46" height="8" rx="3" fill="url(#w)" ${S(o)}/><path d="M13 8 H48" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>
          <path d="M24 13 V41 M40 13 V41" stroke="#7a5a3a" stroke-width="2.2" stroke-dasharray="2.4 1.6"/>
          <rect x="19" y="40" width="26" height="7" rx="3" fill="url(#seat)" ${S('#6e1810')}/><path d="M22 42.5 H40" stroke="#fff" stroke-width="1.8" opacity=".55" stroke-linecap="round"/>
          ${uni(C(10, 56, 4) + C(16, 57, 3.4), '#69c24a', '#20501a', 3)}${uni(C(52, 56, 4) + C(57, 57, 3), '#69c24a', '#20501a', 3)}<circle cx="11" cy="54" r="1.5" fill="#ff6b8a"/><circle cx="54" cy="54" r="1.5" fill="#ffd166"/>`); }
      ],
      // ---------------- water ----------------
      [
        () => { const o = OUT[3]; return svg(lg('b', '#7cc6f5', '#2a6fb3', 1, 0) + lg('wa', '#bfe9ff', '#5fb8ef'),
          `${sh(18, 57)}<path d="M13 20 Q32 4 51 20" stroke="#3b4252" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <path d="M12 22 L17 54 Q32 58 47 54 L52 22Z" fill="url(#b)" ${S(o)}/><ellipse cx="32" cy="22" rx="20" ry="6" fill="url(#wa)" ${S(o)}/>
          <path d="M14 33 Q32 37 50 33 M15.5 44 Q32 48 48.5 44" stroke="${o}" stroke-width="1.6" fill="none" opacity=".55"/>
          ${hl(28, 21, 7, 1.8, 0, .7)}<path d="M18 27 L21 50" stroke="#fff" stroke-width="3" opacity=".42" stroke-linecap="round"/>`); },
        () => { const o = OUT[3]; return svg(lg('b', '#5fd0c8', '#1f8a8c', 1, 0) + lg('h', '#3fb3ad', '#17696c'),
          `${sh(21, 57)}<path d="M41 34 L56 18" stroke="${o}" stroke-width="8" stroke-linecap="round"/><path d="M41 34 L56 18" stroke="url(#h)" stroke-width="4.4" stroke-linecap="round"/>
          <ellipse cx="57" cy="16" rx="5" ry="3.4" transform="rotate(-45 57 16)" fill="#ffd166" ${S('#6b4300', 2)}/>
          <path d="M15 24 Q24 9 33 24" stroke="${o}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M15 24 Q24 9 33 24" stroke="url(#h)" stroke-width="3.6" fill="none" stroke-linecap="round"/>
          <path d="M9 27 Q9 22 14 22 H38 Q43 22 43 27 V50 Q43 56 37 56 H15 Q9 56 9 50Z" fill="url(#b)" ${S(o)}/>
          <rect x="9" y="33" width="34" height="5" fill="#ffd166" stroke="${o}" stroke-width="1.5"/>${hl(17, 30, 3.4, 1.6, 0, .6)}<path d="M14 41 V51" stroke="#fff" stroke-width="3" opacity=".4" stroke-linecap="round"/>
          <circle cx="60" cy="24" r="1.6" fill="#7cc6f5"/><circle cx="62" cy="29" r="1.2" fill="#7cc6f5"/>`); },
        () => { const o = '#1d5a1a'; return svg(lg('r', '#ffd166', '#e0a000') + lg('h', '#7fdc5a', '#2f8a22'),
          `${sh(22, 58)}<rect x="10" y="51" width="44" height="6" rx="3" fill="#8a5a33" ${S('#4a2a10', 2)}/>
          <circle cx="32" cy="33" r="20" fill="url(#r)" ${S('#6b4300')}/>
          ${[17, 13, 9].map(r => `<circle cx="32" cy="33" r="${r}" fill="none" stroke="${o}" stroke-width="6.4"/><circle cx="32" cy="33" r="${r}" fill="none" stroke="url(#h)" stroke-width="3.8"/>`).join('')}
          <circle cx="32" cy="33" r="4.4" fill="#e0a000" ${S('#6b4300', 2)}/><path d="M49 33 Q58 33 58 43" stroke="${o}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M49 33 Q58 33 58 43" stroke="url(#h)" stroke-width="3.4" fill="none" stroke-linecap="round"/>
          <rect x="54.5" y="42" width="7" height="8" rx="2" fill="#ffd166" ${S('#6b4300', 2)}/>${hl(25, 21, 6, 2.2, -25, .55)}`); },
        () => { const o = OUT[3]; return svg(lg('st', '#e6e9ef', '#9aa4b6') + lg('wa', '#a8e2ff', '#3f9fe0'),
          `${sh(26, 58)}<path d="M6 44 Q6 56 32 56 Q58 56 58 44 Z" fill="url(#st)" ${S('#363d4c')}/><ellipse cx="32" cy="44" rx="26" ry="7" fill="url(#wa)" ${S('#363d4c')}/>
          <rect x="28" y="25" width="8" height="19" fill="url(#st)" ${S('#363d4c', 2.2)}/><ellipse cx="32" cy="25" rx="11" ry="4" fill="url(#st)" ${S('#363d4c', 2.2)}/>
          <path d="M32 22 Q24 6 14 18 M32 22 Q40 6 50 18 M32 22 V8" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M32 22 Q24 6 14 18 M32 22 Q40 6 50 18 M32 22 V8" stroke="#6cc4f5" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <circle cx="13" cy="24" r="2" fill="#6cc4f5"/><circle cx="51" cy="24" r="2" fill="#6cc4f5"/><circle cx="32" cy="5" r="2" fill="#6cc4f5"/>
          <path d="M18 45 Q24 43 30 45 M36 44 Q42 42 48 44" stroke="#fff" stroke-width="1.6" opacity=".7" fill="none"/>${hl(14, 49, 4, 1.4, 10, .5)}`); },
        () => { const o = OUT[3]; return svg(rg('wa', '#9fe0ff', '#2a7fc8', .42, .38) + lg('lp', '#8ee063', '#2f8a22') + rg('lo', '#ffe0f0', '#f05aa0', .5, .4),
          `${sh(28, 57)}${uni(C(10, 40, 6) + C(18, 30, 6) + C(32, 26, 7) + C(46, 30, 6) + C(55, 40, 6) + C(44, 51, 7) + C(22, 51, 7) + C(32, 53, 6), '#b8c0cc', '#363d4c', 4.4)}
          <ellipse cx="32" cy="40" rx="22" ry="12" fill="url(#wa)" ${S(o, 2.2)}/>
          <path d="M18 38 Q24 35 30 38 M34 45 Q40 42 46 45" stroke="#fff" stroke-width="1.8" opacity=".7" fill="none"/>
          <path d="M16 44 a6 4 0 1 0 10 -2 l-5 2z" fill="url(#lp)" ${S('#20501a', 1.6)}/><path d="M38 34 a5 3.4 0 1 0 9 -1.6 l-4.5 1.6z" fill="url(#lp)" ${S('#20501a', 1.6)}/>
          <g ${S('#8c1d50', 1.6)}>${[-40, 0, 40].map(a => `<ellipse cx="21" cy="38" rx="2.6" ry="5" fill="url(#lo)" transform="rotate(${a} 21 42)"/>`).join('')}</g>
          <g transform="translate(40 40)"><ellipse cx="0" cy="3" rx="7" ry="4" fill="#ffd166" ${S('#6b4300', 1.8)}/><circle cx="5" cy="-2" r="3.6" fill="#ffd166" ${S('#6b4300', 1.8)}/><path d="M8 -2 l4 1 -4 1.4z" fill="#ff8c42"/><circle cx="6" cy="-3" r=".9" fill="#222"/></g>
          ${hl(26, 34, 7, 2, -10, .5)}`); }
      ],
      // ---------------- tools ----------------
      [
        () => { const o = '#3a4150'; const nail = (r, x) => `<g transform="rotate(${r} 32 32) translate(${x} 0)"><rect x="29.6" y="16" width="4.8" height="34" rx="1.2" fill="url(#m)" ${S(o, 2)}/><path d="M29.6 50 L32 57 L34.4 50Z" fill="url(#m)" ${S(o, 2)}/><rect x="24" y="12" width="16" height="5.4" rx="2" fill="url(#m)" ${S(o, 2)}/><path d="M31 19 V48" stroke="#fff" stroke-width="1.2" opacity=".7"/></g>`;
          return svg(lg('m', '#eef2f7', '#8a94a6', 1, 0), `${sh(18, 57)}${nail(-24, -5)}${nail(18, 6)}`); },
        () => { const o = '#3a2a1c'; return svg(lg('w', '#f0bf85', '#a8692e', 1, 0) + lg('m', '#d6dce6', '#6c7688'),
          `${sh(20, 58)}<g transform="rotate(-30 32 32)"><rect x="28.5" y="22" width="7" height="36" rx="3" fill="url(#w)" ${S(o)}/><path d="M30.5 27 V54" stroke="#fff" stroke-width="1.6" opacity=".5"/>
          <rect x="28" y="44" width="8" height="10" rx="2" fill="#e04f3a" ${S(o, 2)}/>
          <path d="M14 10 H44 Q49 10 49 15 V20 Q49 24 44 24 H14 Q12 24 12 22 V12 Q12 10 14 10Z" fill="url(#m)" ${S(o)}/><path d="M12 12 L6 10 L8 18 L12 22" fill="#8a94a6" ${S(o, 2)}/>
          <path d="M16 13 H44" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/></g>`); },
        () => { const o = '#3a2a1c'; return svg(lg('m', '#eef2f7', '#9aa4b6') + lg('h', '#ff7a5c', '#c0391f'),
          `${sh(24, 57)}<g transform="rotate(-24 32 32)"><path d="M18 26 H58 L58 34 L18 42Z" fill="url(#m)" ${S('#3a4150')}/>
          <path d="M20 41.6 ${Array.from({ length: 10 }, (_, i) => `l2 3 l2 -3.4`).join(' ')}" stroke="#3a4150" stroke-width="1.6" fill="#c3cad6"/>
          <path d="M22 29 H54" stroke="#fff" stroke-width="2" opacity=".7" stroke-linecap="round"/><circle cx="54" cy="30" r="1.4" fill="#3a4150"/>
          <path d="M4 22 Q4 18 8 18 H18 Q21 18 21 22 V44 Q21 48 17 48 H8 Q4 48 4 44Z" fill="url(#h)" ${S(o)}/><rect x="8" y="26" width="8" height="12" rx="3" fill="#7a1c0c"/>${hl(8, 21, 3, 1.4, 0, .6)}</g>`); },
        () => { const o = '#3a2a1c'; return svg(lg('b', '#ffa34d', '#d0561a') + lg('m', '#eef2f7', '#8a94a6', 1, 0),
          `${sh(22, 58)}<rect x="44" y="21" width="16" height="5" rx="1.5" fill="url(#m)" ${S('#3a4150', 2)}/><path d="M48 23.5 H60" stroke="#3a4150" stroke-width="1" stroke-dasharray="1.6 1.2"/>
          <path d="M10 18 Q10 12 16 12 H40 Q46 12 46 18 V28 Q46 32 42 32 H16 Q10 32 10 26Z" fill="url(#b)" ${S(o)}/>
          <path d="M18 31 H32 L30 52 Q30 56 26 56 H22 Q18 56 18 52Z" fill="#3b4252" ${S(o)}/><rect x="6" y="15" width="6" height="14" rx="2" fill="#3b4252" ${S(o, 2)}/>
          <rect x="31" y="34" width="3.4" height="7" rx="1.2" fill="#ffd166" ${S(o, 1.6)}/><path d="M15 16 H40" stroke="#fff" stroke-width="2.4" opacity=".55" stroke-linecap="round"/>
          <circle cx="38" cy="22" r="3.4" fill="#fff" opacity=".9"/><circle cx="38" cy="22" r="1.6" fill="#d0561a"/>`); },
        () => { const o = '#3a2a1c'; return svg(lg('t', '#ff6b5a', '#b8281c') + lg('d', '#9b6a3a', '#5a3517'),
          `${sh(27, 58)}<path d="M38 40 L60 44" stroke="${o}" stroke-width="6" stroke-linecap="round"/><path d="M38 40 L60 44" stroke="#c98b4a" stroke-width="3" stroke-linecap="round"/>
          <path d="M22 44 L18 56 M34 44 L36 56" stroke="${o}" stroke-width="3.6" stroke-linecap="round"/>
          ${uni(C(18, 22, 6) + C(27, 18, 7) + C(36, 22, 6), 'url(#d)', '#4a2a10', 4)}${uni(C(22, 15, 4) + C(30, 12, 4.6), '#69c24a', '#20501a', 3.2)}
          <path d="M5 24 H47 L41 44 H14Z" fill="url(#t)" ${S(o)}/><path d="M9 28 H44" stroke="#fff" stroke-width="2.4" opacity=".55" stroke-linecap="round"/>
          <circle cx="13" cy="50" r="8" fill="#3b4252" ${S(o)}/><circle cx="13" cy="50" r="3.4" fill="#c3cad6" ${S(o, 1.6)}/><path d="M17 43 L24 44" stroke="${o}" stroke-width="3"/>`); }
      ],
      // ---------------- light ----------------
      [
        () => { const o = OUT[5]; return svg(rg('gl', '#fff6c0', 'rgba(255,200,60,0)', .5, .5, .5) + lg('c', '#fffaf0', '#e8d6b0', 1, 0) + rg('fl', '#fffbe0', '#ff9d1a', .5, .7),
          `<circle cx="32" cy="14" r="16" fill="url(#gl)"/>${sh(18, 57)}<ellipse cx="32" cy="51" rx="17" ry="5.5" fill="#f4b942" ${S('#6b4300')}/><path d="M48 50 Q56 49 55 44" stroke="#6b4300" stroke-width="3" fill="none"/>
          <rect x="24" y="24" width="16" height="27" rx="3" fill="url(#c)" ${S(o)}/><path d="M24 28 Q28 31 31 27 Q35 32 40 28" fill="#f3e6c6" stroke="none"/>
          <path d="M32 23 V19" stroke="#3a2a1c" stroke-width="1.6"/><path d="M32 6 C37 12 37 18 32 20 C27 18 27 12 32 6Z" fill="url(#fl)" ${S('#c25a00', 1.6)}/><ellipse cx="32" cy="16" rx="1.6" ry="3" fill="#fff"/>
          <path d="M27 30 V47" stroke="#fff" stroke-width="2.4" opacity=".6" stroke-linecap="round"/>`); },
        () => { const o = OUT[5]; return svg(rg('gl', '#fff3b0', 'rgba(255,200,60,0)', .5, .5, .5) + lg('sh', '#ffd36b', '#e59a12') + lg('w', '#c98b4a', '#7a4a20', 1, 0),
          `<ellipse cx="32" cy="30" rx="22" ry="16" fill="url(#gl)"/>${sh(16, 58)}<ellipse cx="32" cy="54" rx="13" ry="4" fill="url(#w)" ${S('#3a2a1c')}/>
          <path d="M29 30 H35 V52 H29Z" fill="url(#w)" ${S('#3a2a1c', 2)}/><ellipse cx="32" cy="34" rx="5" ry="3" fill="url(#w)" ${S('#3a2a1c', 2)}/>
          <path d="M18 30 L24 8 H40 L46 30Z" fill="url(#sh)" ${S(o)}/><path d="M18 30 Q32 34 46 30" fill="#fff4c2" stroke="${o}" stroke-width="1.6"/>
          <path d="M25 12 L22 26" stroke="#fff" stroke-width="2.6" opacity=".6" stroke-linecap="round"/><path d="M24 8 Q32 6 40 8" stroke="#fff" stroke-width="1.4" opacity=".6" fill="none"/>`); },
        () => { const o = '#1e2b30'; return svg(rg('gl', '#fff3b0', 'rgba(255,200,60,0)', .5, .5, .5) + lg('fr', '#3e6b74', '#1c3940', 1, 0) + rg('gla', '#fffbe0', '#ffc23a', .5, .55),
          `<circle cx="32" cy="36" r="24" fill="url(#gl)"/>${sh(15, 59)}<circle cx="32" cy="7" r="4.4" fill="none" ${S(o, 3)}/>
          <path d="M22 18 L32 10 L42 18Z" fill="url(#fr)" ${S(o)}/><rect x="21" y="18" width="22" height="5" rx="1.5" fill="url(#fr)" ${S(o, 2.2)}/>
          <path d="M23 23 H41 L39 50 H25Z" fill="url(#gla)" ${S(o)}/><path d="M32 23 V50 M24 36 H40" stroke="${o}" stroke-width="2"/>
          <rect x="21" y="50" width="22" height="6" rx="2" fill="url(#fr)" ${S(o, 2.2)}/><ellipse cx="32" cy="38" rx="4" ry="6" fill="#fff" opacity=".7"/>
          <path d="M26 26 L27 34" stroke="#fff" stroke-width="2" opacity=".7" stroke-linecap="round"/>`); },
        () => { const o = '#1e2b30'; return svg(rg('gl', '#fff3b0', 'rgba(255,200,60,0)', .5, .5, .5) + lg('p', '#4d7f60', '#1f4a33', 1, 0) + rg('gla', '#fffbe0', '#ffc23a', .5, .55),
          `<circle cx="32" cy="14" r="17" fill="url(#gl)"/>${sh(15, 59)}<path d="M24 58 L26 50 H38 L40 58Z" fill="url(#p)" ${S(o)}/>
          <rect x="29.5" y="22" width="5" height="29" fill="url(#p)" ${S(o, 2.2)}/><path d="M34.5 30 Q44 28 46 34" stroke="${o}" stroke-width="2.4" fill="none"/>
          <path d="M22 9 L32 3 L42 9Z" fill="url(#p)" ${S(o, 2.2)}/><path d="M23 9 H41 L39 22 H25Z" fill="url(#gla)" ${S(o, 2.4)}/><rect x="23" y="21" width="18" height="4" rx="1.4" fill="url(#p)" ${S(o, 2)}/>
          <path d="M32 9 V22" stroke="${o}" stroke-width="1.6"/><ellipse cx="29" cy="15" rx="1.8" ry="3.4" fill="#fff" opacity=".75"/>
          ${uni(C(46, 36, 3.4) + C(49, 39, 3), '#ff6b8a', '#8c1d50', 2.4)}<path d="M31 26 V48" stroke="#fff" stroke-width="1.4" opacity=".35"/>`); },
        () => { const cols = ['#ff5d8f', '#ffd166', '#5ec8ff', '#7ee06a', '#ff9d3c', '#b28dff'];
          return svg(rg('gl', '#ffffff', 'rgba(255,255,255,0)', .5, .5, .5),
          `${sh(24, 59, .16)}<path d="M3 12 Q32 40 61 12" stroke="#2b3440" stroke-width="2.2" fill="none"/><path d="M3 34 Q32 60 61 34" stroke="#2b3440" stroke-width="2.2" fill="none"/>
          ${[0.12, 0.31, 0.5, 0.69, 0.88].map((t, i) => { const x = 3 + 58 * t, y = 12 + 28 * 4 * t * (1 - t) * .5 * 2 * .5 + 0; const yy = 12 + 28 * (1 - Math.pow(2 * t - 1, 2)) * .5 * 2 * .5; return bulb(x, 12 + (40 - 12) * (1 - Math.pow(2 * t - 1, 2)) * .5 + 3, cols[i]); }).join('')}
          ${[0.18, 0.39, 0.61, 0.82].map((t, i) => bulb(3 + 58 * t, 34 + (60 - 34) * (1 - Math.pow(2 * t - 1, 2)) * .5 + 3, cols[(i + 3) % 6])).join('')}`);
          function bulb(x, y, c) { return `<circle cx="${x}" cy="${y + 5}" r="8" fill="${c}" opacity=".28"/><rect x="${x - 2}" y="${y - 2}" width="4" height="4" rx="1" fill="#2b3440"/><ellipse cx="${x}" cy="${y + 5}" rx="3.8" ry="4.8" fill="${c}" stroke="#2b3440" stroke-width="1.3"/><ellipse cx="${x - 1.2}" cy="${y + 3.6}" rx="1.2" ry="1.8" fill="#fff" opacity=".8"/>`; } }
      ]
    ];
    function item(c, l) { return ITEMS[c][Math.min(l, 4)](); }

    function gen(id) {
      if (id === 'seedbag') return svg(lg('b', '#e9c38c', '#a8743c', 1, 0) + rg('lb', '#b8f08a', '#3f9a2c'),
        `${sh(24, 59, .26)}<path d="M14 24 Q9 44 14 56 Q32 61 50 56 Q55 44 50 24 Q32 30 14 24Z" fill="url(#b)" ${S('#5a3110')}/>
        <path d="M14 24 Q20 14 24 10 Q32 16 40 10 Q44 14 50 24 Q32 30 14 24Z" fill="#d8ab70" ${S('#5a3110')}/><path d="M20 26 Q32 31 44 26" stroke="#7a4a20" stroke-width="3.4" fill="none"/>
        <path d="M18 34 Q17 46 19 52 M46 34 Q47 46 45 52" stroke="#fff" stroke-width="2.4" opacity=".35" stroke-linecap="round" fill="none"/>
        <circle cx="32" cy="42" r="9" fill="url(#lb)" ${S('#20501a', 2.2)}/><path d="M32 47 V39 M32 42 Q28 38 26 39 M32 40 Q36 36 38 37" stroke="#20501a" stroke-width="2" fill="none" stroke-linecap="round"/>
        ${[[24, 9], [32, 6], [40, 9]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.6" fill="#8a5a2b" stroke="#4a2a10" stroke-width="1.2"/>`).join('')}${hl(22, 34, 3, 6, 10, .3)}`);
      if (id === 'compost') return svg(lg('b', '#5fbf5a', '#2c7a33', 1, 0) + lg('l', '#78d36e', '#3f9a44'),
        `${sh(24, 59, .26)}<path d="M10 22 H54 L50 57 H14Z" fill="url(#b)" ${S('#173f1a')}/>
        ${[19, 28, 37, 46].map(x => `<path d="M${x} 24 L${x - .6} 55" stroke="#173f1a" stroke-width="1.6" opacity=".55"/>`).join('')}
        <path d="M14 34 H50 M13 45 H51" stroke="#173f1a" stroke-width="1.4" opacity=".4"/>
        <path d="M6 18 Q32 6 58 18 L56 24 H8Z" fill="url(#l)" ${S('#173f1a')}/><rect x="26" y="11" width="12" height="4" rx="2" fill="#2c7a33" ${S('#173f1a', 2)}/>
        <path d="M30 6 Q28 0 33 -1" stroke="#4f9d3a" stroke-width="2.4" fill="none"/>${uni(C(22, 36, 6) + C(32, 33, 7) + C(42, 36, 6), '#8a5a2b', '#4a2a10', 3.6)}
        <path d="M40 38 q4 -4 8 0 t8 0" stroke="#ff9db3" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M16 26 L17 50" stroke="#fff" stroke-width="2.6" opacity=".35" stroke-linecap="round"/>
        ${uni(C(32, 18, 3) + C(37, 15, 3.4), '#9ef06f', '#20501a', 2.6)}`);
      return svg(lg('b', '#ff6b55', '#c0301c') + lg('m', '#eef2f7', '#8a94a6', 1, 0),
        `${sh(26, 59, .26)}<path d="M22 20 V12 Q22 8 26 8 H38 Q42 8 42 12 V20" stroke="#2b3440" stroke-width="7" fill="none"/><path d="M22 20 V12 Q22 8 26 8 H38 Q42 8 42 12 V20" stroke="#5a6475" stroke-width="3.6" fill="none"/>
        <path d="M12 23 L16 15 H24 L28 23 M42 24 L46 13 L52 14" stroke="#3a4150" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M12 23 L16 15 H24 L28 23" stroke="url(#m)" stroke-width="2.2" fill="none"/>
        <rect x="6" y="22" width="52" height="35" rx="5" fill="url(#b)" ${S('#5a1608')}/><rect x="6" y="22" width="52" height="10" rx="4" fill="#ff8a70" ${S('#5a1608')}/>
        <rect x="27" y="29" width="10" height="8" rx="2" fill="#ffd166" ${S('#6b4300', 2)}/><path d="M11 40 V52" stroke="#fff" stroke-width="2.8" opacity=".4" stroke-linecap="round"/><path d="M12 26 H50" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`);
    }

    const crate = alt => svg(lg('cr', alt ? '#e6b77c' : '#dcab70', alt ? '#b98446' : '#ad783e') + lg('in', alt ? '#f6dcb0' : '#f2d3a2', alt ? '#e8c48c' : '#e3bb83'),
      `<rect x="1.5" y="1.5" width="61" height="61" rx="9" fill="url(#cr)" stroke="#7a4a20" stroke-width="2"/>
      <rect x="7" y="7" width="50" height="50" rx="5" fill="url(#in)"/><rect x="7" y="7" width="50" height="5" rx="3" fill="#7a4a20" opacity=".14"/>
      <path d="M8 23.5 H56 M8 40.5 H56" stroke="#c9975a" stroke-width="1.4" opacity=".55"/><path d="M8 24.6 H56 M8 41.6 H56" stroke="#fff" stroke-width="1" opacity=".35"/>
      <path d="M4 4 L9 9 M60 4 L55 9 M4 60 L9 55 M60 60 L55 55" stroke="#7a4a20" stroke-width="1.4" opacity=".5"/>
      ${[[4.6, 4.6], [59.4, 4.6], [4.6, 59.4], [59.4, 59.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#6b4a2b"/>`).join('')}
      <path d="M5 3.4 H59" stroke="#fff" stroke-width="1.4" opacity=".4" stroke-linecap="round"/>`);

    const vines = () => svg(lg('v', '#5fae3e', '#2d6b22') + lg('lf', '#8fd864', '#3b8a2a'),
      `<rect x="3" y="3" width="58" height="58" rx="8" fill="#2f5a22" opacity=".55"/>
      <g stroke="#24521a" stroke-width="3.4" fill="none" stroke-linecap="round"><path d="M6 60 Q12 40 8 26 Q6 14 14 4"/><path d="M22 62 Q18 44 28 32 Q36 22 30 4"/><path d="M40 62 Q46 44 38 30 Q34 18 44 6"/><path d="M58 58 Q52 40 58 24 Q62 14 54 4"/><path d="M4 34 Q20 30 32 40 Q46 50 62 42"/></g>
      ${[[9, 50, 20], [12, 30, -30], [14, 12, 40], [26, 46, -50], [28, 24, 30], [33, 10, -20], [42, 52, 40], [38, 34, -40], [46, 16, 20], [55, 46, -30], [57, 28, 40], [52, 8, -20], [20, 36, 70], [48, 44, 80], [32, 56, 10], [20, 6, -60]].map(([x, y, a]) =>
        `<path d="M0 0 C4 -5 11 -4 12 0 C11 4 4 5 0 0Z" fill="url(#lf)" stroke="#20501a" stroke-width="1.4" transform="translate(${x} ${y}) rotate(${a}) translate(-6 0)"/>`).join('')}
      ${[[18, 20], [44, 26], [30, 48], [52, 54], [10, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#fff" stroke="#c9a" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="1" fill="#ffd166"/>`).join('')}`);

    const bubble = () => svg(rg('bb', 'rgba(220,245,255,.05)', 'rgba(140,210,255,.55)', .5, .5, .55),
      `<circle cx="32" cy="32" r="29" fill="url(#bb)" stroke="#e8f8ff" stroke-width="2"/><path d="M14 22 Q18 12 28 10" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".95"/><circle cx="46" cy="46" r="3" fill="#fff" opacity=".7"/>`);

    // Portraits for the orders panel
    const SHIRT = ['#e76f51', '#4f46e5', '#f59e0b', '#2a9d8f', '#8e6bd6', '#3b82f6'];
    const BG = ['#ffe3d6', '#e3e1ff', '#fff1c9', '#d5f3ee', '#efe3ff', '#dbeafe'];
    function hairPath(res, s) {
      const h = 'url(#hr)', o = 'stroke="#3a2416" stroke-width="1.2" stroke-opacity=".55"';
      const shine = '<path d="M21 17 Q30 11 40 13" stroke="#fff" stroke-width="2.6" fill="none" opacity=".35" stroke-linecap="round"/>';
      return ({
        bun: `<circle cx="32" cy="${10 * s}" r="${7 * s}" fill="${h}" ${o}/><path d="M15 30 Q14 12 32 12 Q50 12 49 30 L46 24 Q32 16 18 24Z" fill="${h}" ${o}/>`,
        short: `<path d="M15 29 Q15 10 32 10 Q49 10 49 29 L45 23 Q38 17 30 19 Q24 20 19 23Z" fill="${h}" ${o}/>`,
        pigtails: `<circle cx="13" cy="33" r="6.4" fill="${h}" ${o}/><circle cx="51" cy="33" r="6.4" fill="${h}" ${o}/><path d="M15 30 Q15 10 32 10 Q49 10 49 30 L46 24 Q32 15 18 24Z" fill="${h}" ${o}/>`,
        curly: `${[[19, 18], [26, 12], [34, 11], [42, 14], [47, 21], [16, 25]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.6" fill="${h}" ${o}/>`).join('')}<path d="M18 26 Q32 18 47 26" fill="${h}"/>`,
        bob: `<path d="M13 41 Q11 10 32 10 Q53 10 51 41 L45 39 L45 24 Q32 16 19 24 L19 39Z" fill="${h}" ${o}/>`
      }[res.hairStyle] || '') + shine;
    }
    // painted defs: skin with warm core + cool edge, hair with sheen, cloth with fold shading, rim light
    function pdefs(res, shirt) {
      return rg('sk', '#fff1e4', res.skin, .42, .34, .72) + `<radialGradient id="skE" cx=".5" cy=".5" r=".5"><stop offset=".72" stop-color="#7a3a20" stop-opacity="0"/><stop offset="1" stop-color="#7a3a20" stop-opacity=".28"/></radialGradient>`
        + lg('hr', shade(res.hair, .28), shade(res.hair, -.3)) + lg('sh', shade(shirt, .18), shade(shirt, -.38), 1, 1)
        + `<linearGradient id="rim" x1="0" y1="0" x2="1" y2="0"><stop offset=".7" stop-color="#ffe9b0" stop-opacity="0"/><stop offset="1" stop-color="#ffe9b0" stop-opacity=".75"/></linearGradient>`;
    }
    function headG(res, r) {
      const eye = (x) => `<ellipse cx="${x}" cy="30" rx="2.9" ry="3.3" fill="#fff"/><circle cx="${x + .3}" cy="30.4" r="2.2" fill="${res.eyes || '#5a3a1e'}"/><circle cx="${x + .3}" cy="30.4" r="1.1" fill="#1a0e08"/><circle cx="${x + 1}" cy="29.3" r=".8" fill="#fff"/>`;
      return `<path d="M27 42 h10 v6 q-5 3 -10 0z" fill="${shade(res.skin, -.12)}"/><circle cx="32" cy="29" r="${r}" fill="url(#sk)"/><circle cx="32" cy="29" r="${r}" fill="url(#skE)"/><circle cx="32" cy="29" r="${r}" fill="url(#rim)"/>
        <circle cx="32" cy="29" r="${r}" fill="none" stroke="#6b3a20" stroke-width="1.1" stroke-opacity=".5"/>
        <ellipse cx="${32 - r}" cy="31" rx="2.4" ry="3.4" fill="${shade(res.skin, -.08)}"/><ellipse cx="${32 + r}" cy="31" rx="2.4" ry="3.4" fill="${shade(res.skin, -.08)}"/>
        ${hairPath(res, 1)}${eye(26.5)}${eye(37.5)}<path d="M23.5 25.2 Q26.5 23.6 29.5 25.2 M34.5 25.2 Q37.5 23.6 40.5 25.2" stroke="${shade(res.hair, -.25)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <path d="M32 31.5 Q33.4 34.5 31.4 35" stroke="${shade(res.skin, -.3)}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <ellipse cx="22.5" cy="35.4" rx="3.2" ry="1.9" fill="#ff7a6a" opacity=".32"/><ellipse cx="41.5" cy="35.4" rx="3.2" ry="1.9" fill="#ff7a6a" opacity=".32"/>
        <path d="M27.8 37.4 Q32 40.6 36.2 37.4 Q32 39 27.8 37.4Z" fill="#a8402a" stroke="#8a3020" stroke-width="1.2" stroke-linejoin="round"/>
        ${res.glasses ? `<g fill="rgba(200,230,255,.18)" stroke="#2b3440" stroke-width="1.4"><circle cx="26.5" cy="30" r="4.8"/><circle cx="37.5" cy="30" r="4.8"/><path d="M31.3 30h1.4" fill="none"/></g>` : ''}
        <ellipse cx="25" cy="21.5" rx="5.5" ry="2.2" fill="#fff" opacity=".22" transform="rotate(-20 25 21.5)"/>`;
    }
    function face(res, i) {
      const ri = Logic.RESIDENTS.indexOf(res); const k = ri < 0 ? (i || 0) : ri; const shirt = SHIRT[k % 6];
      return svg(pdefs(res, shirt) + rg('bg', '#ffffff', BG[k % 6], .5, .35, .75),
        `<circle cx="32" cy="32" r="30" fill="url(#bg)"/><path d="M7 63 Q9 44 32 44 Q55 44 57 63Z" fill="url(#sh)"/><path d="M7 63 Q9 44 32 44 Q55 44 57 63Z" fill="url(#rim)"/><path d="M24 45 Q32 52 40 45" stroke="#fff" stroke-width="1.6" fill="none" opacity=".45"/>
        ${headG(res, 15)}`);
    }
    // Full-body resident for the courtyard scene (viewBox 0 0 80 160)
    function person(res) {
      const k = Math.max(0, Logic.RESIDENTS.indexOf(res)); const shirt = SHIRT[k % 6];
      const kid = res.id === 'lina'; const ol = 'stroke="#3a2416" stroke-width="1.4" stroke-opacity=".6"';
      const body = `<path d="M26 104 L27 148 H39 L40 112 L41 148 H53 L54 104Z" fill="url(#pt)" ${ol}/><path d="M40 112 L41 146" stroke="#1c2840" stroke-width="1.4" opacity=".5"/>
        <path d="M23 148 H40 Q41 156 33 156 H23Z M40 148 H57 Q58 156 50 156 H40Z" fill="url(#bt)" ${ol}/>
        <path d="M22 70 Q22 57 40 57 Q58 57 58 70 L60 108 H20Z" fill="url(#sh)" ${ol}/><path d="M22 70 Q22 57 40 57 Q58 57 58 70 L60 108 H20Z" fill="url(#rim)"/>
        <path d="M30 76 Q34 90 30 104 M50 78 Q47 92 51 104" stroke="#000" stroke-width="2.4" fill="none" opacity=".1"/><path d="M31 61 Q40 71 49 61" stroke="#fff" stroke-width="2" fill="none" opacity=".45"/>
        <path d="M23 72 Q15 86 13 100" stroke="url(#sh)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M57 72 Q65 84 67 96" stroke="url(#sh)" stroke-width="9" fill="none" stroke-linecap="round"/>
        <path d="M57 72 Q65 84 67 96" stroke="#ffe9b0" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round" transform="translate(2 0)"/>
        <circle cx="13" cy="102" r="5" fill="url(#sk)" ${ol}/><circle cx="67" cy="98" r="5" fill="url(#sk)" ${ol}/>`;
      return svg(pdefs(res, shirt) + lg('pt', '#5a6c94', '#2e3a5c', 1, 1) + lg('bt', '#5a4030', '#2a1a10'),
        `<ellipse cx="40" cy="155" rx="25" ry="5.5" fill="#2a1a08" opacity=".28"/><g transform="${kid ? 'translate(8 30) scale(.8)' : ''}">${body}<g transform="translate(8 6) scale(1.06)">${headG(res, 17)}</g></g>`, '0 0 80 160');
    }
    function shade(hex, f) {
      const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      const t = f < 0 ? 0 : 255, p = Math.abs(f);
      r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    /* ---------------- courtyard scene (world 1600×1000) ---------------- */
    const WORLD = { w: 1600, h: 1000 };
    function sceneBase() {
      const win = (x, y, w, h, flower, curtain) => `<g><rect x="${x - 4}" y="${y - 4}" width="${w + 8}" height="${h + 8}" rx="4" fill="#fff8ee" stroke="#8a6a4a" stroke-width="2"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="url(#glass)"/><path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h * .45} H${x + w}" stroke="#fff8ee" stroke-width="4"/>
        <path d="M${x + 6} ${y + h - 8} L${x + w * .4} ${y + 8}" stroke="#fff" stroke-width="5" opacity=".35"/>
        ${curtain ? `<path d="M${x} ${y} Q${x + 10} ${y + h * .5} ${x + 4} ${y + h} H${x} Z M${x + w} ${y} Q${x + w - 10} ${y + h * .5} ${x + w - 4} ${y + h} H${x + w}Z" fill="${curtain}" opacity=".85"/>` : ''}
        <rect x="${x - 8}" y="${y + h + 2}" width="${w + 16}" height="8" rx="3" fill="#e6d2b8" stroke="#8a6a4a" stroke-width="2"/>
        ${flower ? `<rect x="${x - 4}" y="${y + h - 10}" width="${w + 8}" height="14" rx="3" fill="#b8693a" stroke="#6e3a18" stroke-width="2"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${x + 2 + i * (w + 4) / 4}" cy="${y + h - 14}" r="7" fill="${['#ff6b8a', '#ffd166', '#ff8c42', '#ff6b8a', '#b28dff'][i]}" stroke="#7a1c40" stroke-width="1.4"/>`).join('')}<path d="M${x - 4} ${y + h - 10} q8 -10 16 0 t16 0 t16 0 t16 0" fill="#5fae3e"/>` : ''}</g>`;
      const sideWin = (x, y, w, h, sk) => `<path d="M${x} ${y} L${x + w} ${y + sk} L${x + w} ${y + sk + h} L${x} ${y + h}Z" fill="url(#glass)" stroke="#8a6a4a" stroke-width="3"/><path d="M${x + w / 2} ${y + sk / 2} V${y + sk / 2 + h}" stroke="#fff8ee" stroke-width="4"/>`;
      let facadeWins = '';
      const curt = ['#ff9db3', null, '#9ec5ff', null, '#ffd166', null, '#c7f0a8', null];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) { if (r === 2 && (c === 3 || c === 4)) continue; facadeWins += win(300 + c * 132, 210 + r * 120, 62, 74, (r + c) % 3 === 1, curt[(c + r * 3) % 8]); }
      let leftWins = '', rightWins = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { leftWins += sideWin(40 + c * 100, 120 + r * 130 + c * 50, 54, 76, 22); rightWins += sideWin(1506 - c * 100, 120 + r * 130 + c * 50 + 22, 54, 76, -22); }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><defs>
        ${lg('sky', '#7cc6ff', '#e4f5ff')}${rg('sun', '#fffbe0', 'rgba(255,240,170,0)', .5, .5, .5)}${lg('fac', '#f6e3c7', '#e3c49c')}${lg('roof', '#c4573d', '#8a3324')}
        ${lg('glass', '#bfe6ff', '#6aa9d8')}${lg('lh', '#e9c39c', '#c99d72', 1, 0)}${lg('rh', '#cdb4e6', '#e3d2f2', 1, 0)}${lg('gr', '#c4a074', '#94704a')}${lg('door', '#7a4a2a', '#4a2a14')}
        ${lg('wall2', '#d9c2a3', '#c3a984')}</defs>
        <rect width="1600" height="1000" fill="url(#sky)"/><circle cx="1240" cy="110" r="190" fill="url(#sun)"/><circle cx="1240" cy="110" r="52" fill="#fff6c8"/>
        <path d="M200 260 L200 200 L260 200 L260 170 L330 170 L330 220 L420 220 L420 150 L470 150 L470 200 L560 200 L560 240 L1050 240 L1050 180 L1120 180 L1120 140 L1170 140 L1170 210 L1260 210 L1260 170 L1330 170 L1330 260Z" fill="#a9c9e6" opacity=".7"/>
        <path d="M180 150 L250 96 H1350 L1420 150Z" fill="url(#roof)" stroke="#5a1e12" stroke-width="4"/>
        ${Array.from({ length: 18 }, (_, i) => `<path d="M${262 + i * 62} 100 L${248 + i * 66} 148" stroke="#6e2618" stroke-width="3" opacity=".5"/>`).join('')}
        <rect x="200" y="150" width="1200" height="460" fill="url(#fac)" stroke="#8a6a4a" stroke-width="4"/>
        <rect x="200" y="150" width="1200" height="16" fill="#000" opacity=".08"/><path d="M200 420 H1400" stroke="#c9a77d" stroke-width="6" opacity=".6"/>
        ${facadeWins}
        <rect x="738" y="452" width="124" height="158" rx="8" fill="url(#door)" stroke="#2e1a0c" stroke-width="4"/><path d="M800 452 V610" stroke="#2e1a0c" stroke-width="3"/>
        <rect x="752" y="470" width="38" height="50" rx="4" fill="#9ec5e8" opacity=".8"/><rect x="810" y="470" width="38" height="50" rx="4" fill="#9ec5e8" opacity=".8"/><circle cx="790" cy="550" r="4" fill="#f4b942"/><circle cx="810" cy="550" r="4" fill="#f4b942"/>
        <path d="M720 452 Q800 400 880 452" fill="#c4573d" stroke="#5a1e12" stroke-width="4"/>
        <rect x="712" y="608" width="176" height="14" rx="3" fill="#cfc4b4" stroke="#7a6a5a" stroke-width="2"/>
        <path d="M232 170 V600 M1368 170 V600" stroke="#9aa4b6" stroke-width="10"/><path d="M232 170 V600 M1368 170 V600" stroke="#c3cad6" stroke-width="5"/>
        <path d="M0 0 L240 120 L240 610 L0 730Z" fill="url(#lh)" stroke="#7a5a3a" stroke-width="4"/>${leftWins}
        <path d="M1600 0 L1360 120 L1360 610 L1600 730Z" fill="url(#rh)" stroke="#6a5a8a" stroke-width="4"/>${rightWins}
        <path d="M240 610 L1360 610 L1600 730 L1600 1000 L0 1000 L0 730Z" fill="url(#gr)"/>
        <path d="M240 610 L1360 610" stroke="#7a5a3a" stroke-width="4"/>
        ${Array.from({ length: 26 }, (_, i) => { const x = (i * 263) % 1500 + 60, y = 650 + (i * 137) % 330; return `<ellipse cx="${x}" cy="${y}" rx="${18 + (i % 4) * 9}" ry="${6 + (i % 3) * 3}" fill="#7a5a38" opacity=".35"/>`; }).join('')}
        ${Array.from({ length: 40 }, (_, i) => { const x = (i * 197) % 1560 + 20, y = 640 + (i * 89) % 350; return `<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" fill="#e2c9a4" opacity=".6"/>`; }).join('')}
      </svg>`;
    }
    const WEEDS = { x: 0, y: 560, w: 1600, h: 440 };
    function weeds() {
      const tuft = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q-6 -26 -16 -40 M0 0 Q2 -30 -2 -52 M0 0 Q8 -24 20 -38 M0 0 Q-14 -14 -26 -18 M0 0 Q14 -12 28 -16" stroke="#5f7f2f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M0 0 Q-6 -26 -16 -40 M0 0 Q2 -30 -2 -52 M0 0 Q8 -24 20 -38" stroke="#8aab4a" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
      let s = '';
      [[120, 160], [260, 300], [420, 210], [560, 380], [700, 130], [830, 300], [980, 220], [1120, 360], [1260, 170], [1420, 300], [340, 120], [1500, 420], [640, 420], [200, 400], [1050, 110], [900, 410]].forEach(([x, y], i) => { s += tuft(x, y, .9 + (i % 3) * .25); });
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 440">
        <ellipse cx="380" cy="300" rx="90" ry="22" fill="#6a8aa8" opacity=".55"/><ellipse cx="1150" cy="250" rx="70" ry="18" fill="#6a8aa8" opacity=".5"/>
        <g transform="translate(1290 280)"><ellipse cx="0" cy="0" rx="62" ry="40" fill="#2b2b2b" stroke="#111" stroke-width="4"/><ellipse cx="0" cy="-4" rx="30" ry="18" fill="#7a5a38"/></g>
        <g transform="translate(250 190) rotate(-8)"><rect x="-60" y="-50" width="120" height="70" fill="#c69a5e" stroke="#6e4a20" stroke-width="4"/><path d="M-60 -50 L-40 -76 H80 L60 -50Z" fill="#d9b07a" stroke="#6e4a20" stroke-width="4"/><path d="M-20 -50 V20" stroke="#a87a40" stroke-width="5"/></g>
        <g transform="translate(860 360) rotate(6)"><rect x="-90" y="-16" width="180" height="16" fill="#a8743c" stroke="#5a3110" stroke-width="3"/><rect x="-90" y="-44" width="180" height="16" fill="#a8743c" stroke="#5a3110" stroke-width="3"/><path d="M-70 -44 V0 M0 -44 V0 M70 -44 V0" stroke="#5a3110" stroke-width="6"/></g>
        ${s}</svg>`;
    }
    // Stage parts: bbox in world units + art drawn in local coords. focus = camera target.
    const W_ = (w, h, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
    function flowerDots(n, w, h, seed) { let s = ''; for (let i = 0; i < n; i++) { const x = (i * 97 + seed * 31) % w, y = (i * 53 + seed * 17) % h; s += `<circle cx="${x}" cy="${y}" r="${5 + i % 3}" fill="${['#ff6b8a', '#ffd166', '#fff', '#b28dff', '#ff8c42'][i % 5]}" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>`; } return s; }
    const STAGE_ART = [
      { focus: [800, 820], parts: [{ x: 0, y: 600, w: 1600, h: 400, svg: () => W_(1600, 400, `<path d="M240 10 L1360 10 L1600 130 L1600 400 L0 400 L0 130Z" fill="url(#g)"/>
          ${Array.from({ length: 9 }, (_, i) => `<path d="M${80 + i * 180} 400 L${300 + i * 125} 10" stroke="#9fe07a" stroke-width="60" opacity=".22"/>`).join('')}
          <g transform="translate(0 30)">${flowerDots(60, 1600, 360, 3)}</g>`, lg('g', '#86d265', '#4ea83e')) }] },
      { focus: [800, 800], parts: [{ x: 0, y: 610, w: 1600, h: 390, svg: () => W_(1600, 390, `<path d="M740 0 H860 Q900 170 1060 230 Q1300 300 1600 300 L1600 390 L0 390 L0 300 Q300 300 540 230 Q700 170 740 0Z" fill="url(#p)" stroke="#8a7a62" stroke-width="5"/>
          ${Array.from({ length: 80 }, (_, i) => { const x = 40 + (i * 211) % 1520, y = 250 + (i * 37) % 130; return `<ellipse cx="${x}" cy="${y}" rx="22" ry="9" fill="#efe4d2" stroke="#b0a088" stroke-width="2"/>`; }).join('')}
          ${Array.from({ length: 14 }, (_, i) => `<ellipse cx="${790 + (i % 2) * 20}" cy="${16 + i * 16}" rx="${18 + i * 2}" ry="6" fill="#efe4d2" stroke="#b0a088" stroke-width="2"/>`).join('')}`, lg('p', '#e4d6bf', '#cbb99c')) }] },
      { focus: [800, 760], parts: [0, 1].map(k => ({ x: k ? 1170 : 110, y: 660, w: 320, h: 170, svg: () => W_(320, 170, `<ellipse cx="160" cy="110" rx="150" ry="52" fill="#6e4a24" stroke="#3e2410" stroke-width="5"/><ellipse cx="160" cy="100" rx="140" ry="44" fill="#8a5a33"/>
          ${Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2, x = 160 + Math.cos(a) * (40 + (i % 3) * 30), y = 96 + Math.sin(a) * (14 + (i % 3) * 9); return `<path d="M${x} ${y} v-26" stroke="#3f9a2c" stroke-width="4"/><circle cx="${x}" cy="${y - 30}" r="10" fill="${['#ff6b8a', '#ffd166', '#ff8c42', '#b28dff', '#fff'][i % 5]}" stroke="#5a2a3a" stroke-width="2"/><circle cx="${x}" cy="${y - 30}" r="3.6" fill="#ffd166"/>`; }).join('')}
          ${Array.from({ length: 12 }, (_, i) => `<ellipse cx="${30 + i * 24}" cy="${150 - Math.sin(i / 11 * Math.PI) * 4}" rx="13" ry="9" fill="#cfc4b4" stroke="#7a6a5a" stroke-width="2"/>`).join('')}`) })) },
      { focus: [660, 700], parts: [{ x: 540, y: 600, w: 260, h: 150, svg: () => W_(260, 150, `<ellipse cx="130" cy="142" rx="120" ry="8" fill="#000" opacity=".2"/>
          <rect x="34" y="78" width="22" height="62" rx="5" fill="#9aa4b6" stroke="#3a4150" stroke-width="4"/><rect x="204" y="78" width="22" height="62" rx="5" fill="#9aa4b6" stroke="#3a4150" stroke-width="4"/>
          <rect x="44" y="8" width="12" height="80" fill="#4a5162" stroke="#2a2f3a" stroke-width="3"/><rect x="204" y="8" width="12" height="80" fill="#4a5162" stroke="#2a2f3a" stroke-width="3"/>
          <rect x="20" y="10" width="220" height="22" rx="7" fill="url(#w)" stroke="#5a3110" stroke-width="4"/><rect x="20" y="38" width="220" height="22" rx="7" fill="url(#w)" stroke="#5a3110" stroke-width="4"/>
          <rect x="6" y="72" width="248" height="24" rx="8" fill="url(#w)" stroke="#5a3110" stroke-width="4"/><path d="M30 18 H200 M30 46 H160 M20 80 H220" stroke="#fff" stroke-width="5" opacity=".45" stroke-linecap="round"/>`, lg('w', '#f0bf85', '#a8692e')) }] },
      { focus: [1230, 640], parts: [{ x: 1070, y: 450, w: 320, h: 320, svg: () => W_(320, 320, `<ellipse cx="160" cy="312" rx="150" ry="10" fill="#000" opacity=".2"/>
          <path d="M30 310 L80 20 M70 310 L90 20 M290 310 L240 20 M250 310 L230 20" stroke="#5a3110" stroke-width="18" stroke-linecap="round"/><path d="M30 310 L80 20 M70 310 L90 20 M290 310 L240 20 M250 310 L230 20" stroke="#d9a066" stroke-width="11" stroke-linecap="round"/>
          <rect x="60" y="8" width="200" height="26" rx="10" fill="url(#w)" stroke="#5a3110" stroke-width="5"/>
          <path d="M110 34 V214 M150 34 V214 M180 34 V200 M220 34 V200" stroke="#6a5a4a" stroke-width="5" stroke-dasharray="10 6"/>
          <rect x="94" y="208" width="76" height="20" rx="8" fill="#ff6b55" stroke="#6e1810" stroke-width="4"/><rect x="166" y="194" width="70" height="20" rx="8" fill="#5ec8ff" stroke="#173f70" stroke-width="4"/>`, lg('w', '#f0bf85', '#a8692e')) }] },
      { focus: [960, 860], parts: [{ x: 790, y: 780, w: 340, h: 180, svg: () => W_(340, 180, `<ellipse cx="170" cy="170" rx="165" ry="10" fill="#000" opacity=".18"/><path d="M20 60 L320 60 L300 170 L40 170Z" fill="url(#wd)" stroke="#5a3110" stroke-width="6"/>
          <path d="M44 74 L296 74 L282 156 L58 156Z" fill="url(#sand)"/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${70 + (i * 53) % 210}" cy="${84 + (i * 29) % 64}" r="2.6" fill="#d8b46a"/>`).join('')}
          <path d="M120 110 q20 -40 50 -10 q12 14 -6 26 q-30 14 -44 -16z" fill="#f0d08a" stroke="#c49a4a" stroke-width="3"/><rect x="210" y="96" width="34" height="26" rx="4" fill="#5ec8ff" stroke="#173f70" stroke-width="3"/><path d="M244 100 l20 -24" stroke="#ff6b55" stroke-width="6" stroke-linecap="round"/>
          <path d="M70 110 l-14 -30 l16 4z" fill="#ff6b55" stroke="#6e1810" stroke-width="3"/>`, lg('wd', '#e9b47a', '#a8692e') + lg('sand', '#ffe6a8', '#f0c870')) }] },
      { focus: [800, 640], parts: [{ x: 690, y: 500, w: 220, h: 230, svg: () => W_(220, 230, `<ellipse cx="110" cy="214" rx="104" ry="12" fill="#000" opacity=".2"/><path d="M8 170 Q8 214 110 214 Q212 214 212 170Z" fill="url(#st)" stroke="#3a4150" stroke-width="5"/>
          <ellipse cx="110" cy="170" rx="102" ry="26" fill="url(#wa)" stroke="#3a4150" stroke-width="5"/><rect x="96" y="80" width="28" height="92" fill="url(#st)" stroke="#3a4150" stroke-width="4"/>
          <ellipse cx="110" cy="80" rx="42" ry="14" fill="url(#st)" stroke="#3a4150" stroke-width="4"/>
          <path d="M110 70 Q74 0 34 60 M110 70 Q146 0 186 60 M110 70 V8" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".9"/><path d="M110 70 Q74 0 34 60 M110 70 Q146 0 186 60 M110 70 V8" stroke="#6cc4f5" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M50 176 q14 -6 28 0 M130 172 q14 -6 28 0" stroke="#fff" stroke-width="4" opacity=".7" fill="none"/>`, lg('st', '#eef1f5', '#9aa4b6') + lg('wa', '#a8e2ff', '#3f9fe0')) }] },
      { focus: [800, 560], parts: [430, 1250].map(x => ({ x, y: 400, w: 90, h: 320, svg: () => W_(90, 320, `<circle cx="45" cy="50" r="44" fill="#ffd36b" opacity=".35"/><ellipse cx="45" cy="314" rx="30" ry="6" fill="#000" opacity=".2"/>
          <path d="M28 314 L32 290 H58 L62 314Z" fill="#2f5a40" stroke="#14281c" stroke-width="4"/><rect x="39" y="70" width="12" height="222" fill="#2f5a40" stroke="#14281c" stroke-width="4"/>
          <path d="M22 38 L45 22 L68 38Z" fill="#2f5a40" stroke="#14281c" stroke-width="4"/><path d="M24 38 H66 L62 70 H28Z" fill="#fff3b0" stroke="#14281c" stroke-width="4"/><rect x="24" y="68" width="42" height="8" rx="2" fill="#2f5a40" stroke="#14281c" stroke-width="3"/>`) })) },
      { focus: [800, 380], parts: [{ x: 560, y: 248, w: 480, h: 150, svg: () => W_(480, 150, `<rect x="4" y="4" width="472" height="142" rx="16" fill="url(#m)" stroke="#6e4a20" stroke-width="6"/>
          <circle cx="80" cy="70" r="40" fill="#ffd166"/>${Array.from({ length: 10 }, (_, i) => `<path d="M80 70 L${80 + Math.cos(i / 10 * 6.283) * 62} ${70 + Math.sin(i / 10 * 6.283) * 62}" stroke="#ffd166" stroke-width="6" opacity=".7"/>`).join('')}
          <path d="M4 120 Q120 70 240 112 T476 100 V146 H4Z" fill="#7ee06a" opacity=".9"/><path d="M180 100 q30 -60 60 0 q-30 20 -60 0z" fill="#ff6b8a"/><path d="M300 96 q26 -50 52 0 q-26 18 -52 0z" fill="#5ec8ff"/>
          ${[[160, 40, '#ff6b8a'], [230, 30, '#b28dff'], [330, 40, '#ff8c42'], [400, 60, '#5ec8ff']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="16" fill="${c}"/><circle cx="${x - 5}" cy="${y - 5}" r="5" fill="#fff" opacity=".6"/>`).join('')}
          <path d="M260 60 q20 -20 40 0" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>`, lg('m', '#bfe7ff', '#fff4d6')) }] },
      { focus: [1400, 560], parts: [{ x: 1290, y: 300, w: 300, h: 440, svg: () => W_(300, 440, `<ellipse cx="150" cy="430" rx="130" ry="12" fill="#000" opacity=".22"/>
          <path d="M130 430 Q138 330 130 250 L170 250 Q164 330 174 430Z" fill="url(#t)" stroke="#3a2008" stroke-width="5"/>
          <g stroke="#1d4a18" stroke-width="10">${[[150, 140, 100], [80, 200, 70], [220, 200, 70], [110, 90, 66], [190, 90, 66], [150, 230, 70]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
          <g fill="url(#g)">${[[150, 140, 100], [80, 200, 70], [220, 200, 70], [110, 90, 66], [190, 90, 66], [150, 230, 70]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
          ${Array.from({ length: 14 }, (_, i) => `<circle cx="${60 + (i * 67) % 190}" cy="${70 + (i * 43) % 190}" r="9" fill="#ff3b4f" stroke="#7a1030" stroke-width="2"/>`).join('')}
          <ellipse cx="110" cy="70" rx="34" ry="16" fill="#fff" opacity=".25" transform="rotate(-25 110 70)"/>`, lg('t', '#b47a44', '#603714') + rg('g', '#a8f57a', '#2a7f2a', .4, .3)) }] },
      { focus: [300, 600], parts: [{ x: 110, y: 420, w: 360, h: 250, svg: () => W_(360, 250, `<ellipse cx="180" cy="240" rx="170" ry="10" fill="#000" opacity=".2"/>
          <path d="M10 170 H350 V236 H10Z" fill="url(#w)" stroke="#5a3110" stroke-width="5"/>${[60, 120, 180, 240, 300].map(x => `<path d="M${x} 170 V236" stroke="#8a5a2a" stroke-width="3"/>`).join('')}
          <rect x="20" y="20" width="18" height="152" fill="#8a5a2a" stroke="#3a2008" stroke-width="4"/><rect x="322" y="20" width="18" height="152" fill="#8a5a2a" stroke="#3a2008" stroke-width="4"/>
          <path d="M10 14 H350 V40 Q180 60 10 40Z" fill="#c8382a" stroke="#5a1008" stroke-width="5"/><path d="M38 40 Q60 110 50 170 H38Z M322 40 Q300 110 310 170 H322Z" fill="#e04f3a" stroke="#5a1008" stroke-width="4"/>
          ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${30 + i * 48} 40 l14 22 l14 -22" fill="${['#ffd166', '#5ec8ff', '#7ee06a', '#ff6b8a'][i % 4]}" stroke="#3a2008" stroke-width="2"/>`).join('')}
          <circle cx="180" cy="140" r="16" fill="#ffd166" stroke="#6b4300" stroke-width="4"/><path d="M174 134 l14 6 -14 6z" fill="#6b4300"/>`, lg('w', '#f0bf85', '#a8692e')) }] },
      { focus: [800, 600], parts: [
        { x: 180, y: 300, w: 1240, h: 170, svg: () => W_(1240, 170, `<path d="M0 20 Q310 140 620 40 Q930 140 1240 20" stroke="#3a2a1c" stroke-width="4" fill="none"/>
          ${Array.from({ length: 24 }, (_, i) => { const t = (i + .5) / 24, half = t < .5 ? t * 2 : (t - .5) * 2, x = t * 1240, y = (t < .5 ? 20 + (40 - 20) * half : 40 + (20 - 40) * half) + Math.sin(half * Math.PI) * 76; return `<path d="M${x - 18} ${y} L${x} ${y + 40} L${x + 18} ${y}Z" fill="${['#ff6b8a', '#ffd166', '#5ec8ff', '#7ee06a', '#b28dff'][i % 5]}" stroke="#3a2a1c" stroke-width="2.4"/>`; }).join('')}`) },
        { x: 1170, y: 420, w: 140, h: 240, svg: () => W_(140, 240, `${[[40, 50, '#ff6b8a'], [80, 34, '#ffd166'], [104, 70, '#5ec8ff'], [60, 86, '#7ee06a']].map(([x, y, c]) => `<path d="M${x} ${y + 34} Q${x + 6} ${y + 120} 70 236" stroke="#3a2a1c" stroke-width="2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="26" ry="32" fill="${c}" stroke="#3a2a1c" stroke-width="3"/><ellipse cx="${x - 8}" cy="${y - 10}" rx="7" ry="11" fill="#fff" opacity=".55"/>`).join('')}`) },
        { x: 560, y: 790, w: 460, h: 190, svg: () => W_(460, 190, [0, 1, 2, 3, 4].map(i => { const x = 50 + i * 90, c = ['#ff6b55', '#4f46e5', '#2a9d8f', '#f59e0b', '#8e6bd6'][i], sk = ['#f1c9a5', '#c68b59', '#f6d2b5', '#e8b48a', '#ecbf9a'][i], h = i % 2 ? 0 : 14;
          return `<g transform="translate(${x} ${h})"><ellipse cx="0" cy="172" rx="26" ry="6" fill="#000" opacity=".2"/><path d="M-22 170 V96 Q-22 78 0 78 Q22 78 22 96 V170Z" fill="${c}" stroke="#2a1a10" stroke-width="4"/>
          <path d="M-20 98 L-40 ${60 + i * 4} M20 98 L40 ${64 - i * 3}" stroke="#2a1a10" stroke-width="12" stroke-linecap="round"/><path d="M-20 98 L-40 ${60 + i * 4} M20 98 L40 ${64 - i * 3}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
          <circle cx="0" cy="54" r="24" fill="${sk}" stroke="#2a1a10" stroke-width="4"/><path d="M-8 60 Q0 68 8 60" stroke="#2a1a10" stroke-width="3" fill="none"/><circle cx="-8" cy="50" r="3" fill="#2a1a10"/><circle cx="8" cy="50" r="3" fill="#2a1a10"/>
          <path d="M-24 46 Q-22 26 0 26 Q22 26 24 46 Q12 36 -24 46Z" fill="${['#3b2a20', '#1f1a17', '#d9893b', '#6b4a2b', '#b7b7b7'][i]}"/></g>`; }).join('')) }] }
    ];
    const marker = () => W_(120, 150, `<ellipse cx="60" cy="142" rx="40" ry="8" fill="#000" opacity=".2"/><rect x="54" y="60" width="12" height="84" rx="3" fill="#a8692e" stroke="#4a2a10" stroke-width="4"/>
      <rect x="10" y="10" width="100" height="62" rx="12" fill="url(#w)" stroke="#4a2a10" stroke-width="5"/><path d="M22 22 H96" stroke="#fff" stroke-width="5" opacity=".5" stroke-linecap="round"/>
      <g transform="translate(60 42) rotate(-35)"><rect x="-4" y="-6" width="8" height="34" rx="3" fill="#7a4a20"/><rect x="-16" y="-18" width="32" height="14" rx="4" fill="#9aa4b6" stroke="#3a4150" stroke-width="3"/></g>`, lg('w', '#ffd36b', '#f0a400'));
    const cloud = k => W_(260, 120, `<g fill="#fff">${(k ? [[60, 74, 40], [110, 56, 52], [170, 70, 42], [210, 82, 30]] : [[70, 70, 46], [130, 52, 50], [190, 76, 36]]).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}<rect x="30" y="74" width="200" height="34" rx="17"/></g><rect x="30" y="92" width="200" height="16" rx="8" fill="#d6ecff" opacity=".7"/>`);
    const coin = () => svg(rg('c', '#fff3b0', '#e8a400', .38, .32), `<circle cx="32" cy="32" r="27" fill="url(#c)" stroke="#8a5a00" stroke-width="3.4"/><circle cx="32" cy="32" r="19" fill="none" stroke="#b37800" stroke-width="2.6" opacity=".7"/><path d="M27 22 h10 l-3 8 h5 l-12 14 l3 -10 h-5z" fill="#b37800" opacity=".75"/><ellipse cx="23" cy="20" rx="7" ry="3.4" fill="#fff" opacity=".7" transform="rotate(-30 23 20)"/>`);
    const bolt = () => svg(lg('b', '#fff27a', '#ffb800'), `<path d="M36 4 L12 36 H29 L24 60 L52 24 H34Z" fill="url(#b)" stroke="#8a5a00" stroke-width="3.4" stroke-linejoin="round"/><path d="M33 10 L19 31" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/>`);

    return { item, gen, crate, vines, bubble, face, person, WORLD, sceneBase, WEEDS, weeds, STAGE_ART, marker, cloud, coin, bolt, shade };
  })();

  const url = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const urlCache = {};
  const itemURL = (c, l) => urlCache['i' + c + l] || (urlCache['i' + c + l] = url(Art.item(c, l)));
  const faceURL = res => urlCache['f' + res.id] || (urlCache['f' + res.id] = url(Art.face(res)));

  /* =====================================================================
     Strings
     ===================================================================== */
  const STR = {
    de: {
      energy: 'Energie', coins: 'Münzen', stage: 'Etappe', tasks: 'Wünsche', deliver: 'Abgeben', sell: 'Verkaufen', store: 'Ablegen', back: 'Zurück aufs Brett',
      boardFull: 'Kein Platz auf dem Brett – verschmelze oder verkaufe etwas.', noEnergy: 'Keine Energie', noEnergyText: 'Die Energie ist aufgebraucht. Sie füllt sich alle 2 Minuten um 1 auf.',
      adEnergy: 'Anzeige ansehen · +{n} Energie', wait: 'Warten', nextIn: 'Nächste in {t}', locked: 'Überwuchert – verschmelze direkt daneben, um es freizulegen.',
      merged: '{a} → {b}', bigMerge: 'Großer Merge! Zwei {b}!', maxLevel: 'Höchste Stufe – wird für Wünsche gebraucht.', sold: '+{n} Münzen', invFull: 'Lager voll',
      newSlot: 'Lagerplatz +1 · {n} Münzen', speedup: 'Sofort aufladen · {n} Münzen', notEnoughCoins: 'Nicht genug Münzen', charged: 'Aufgeladen!',
      stageDone: 'Etappe {n} fertig!', stageNames: ['Unkraut entfernt', 'Wege angelegt', 'Blumenbeete', 'Bank aufgestellt', 'Schaukel gebaut', 'Sandkasten', 'Brunnen', 'Laternen', 'Wandbild', 'Baum gepflanzt', 'Kleine Bühne', 'Hoffest!'],
      allDone: 'Der Hof ist fertig – Zeit fürs Hoffest!', progress: '{a}/{b} Wünsche bis zur nächsten Etappe', thanks: ['Danke!', 'Wunderbar!', 'Genau das!', 'Du bist ein Schatz!', 'Super, danke!', 'Toll gemacht!'],
      phrases: ['Ich brauche für den Hof:', 'Kannst du mir helfen? Ich suche:', 'Für die Nachbarschaft bräuchte ich:', 'Mein Wunsch für unseren Hof:', 'Hast du vielleicht:', 'Für die Kinder bräuchten wir:'],
      reward: 'Belohnung', have: 'vorhanden', resetTitle: 'Hof neu beginnen?', resetText: 'Brett, Wünsche und Etappen werden zurückgesetzt. Münzen bleiben.', reset: 'Neu beginnen',
      resumed: 'Willkommen zurück im Hof!', hintDrag: 'Ziehe zwei gleiche Dinge aufeinander.', tapGen: 'Tippe auf eine Kiste, um Dinge zu bekommen.',
      bubble: 'Blase geplatzt!', bubbleHint: 'Tippe auf die Blase, bevor sie wegfliegt.',
      rulesHtml: `<p><b>Hofgarten</b> – aus einem verwahrlosten Hinterhof wird ein Spielplatz mit Garten.</p><ul>
        <li><b>Verschmelzen:</b> Ziehe zwei gleiche Dinge aufeinander – daraus wird die nächste Stufe (Samen → Keimling → Blume → Busch → Baum). Fünf gleiche nebeneinander ergeben <b>zwei</b> neue.</li>
        <li><b>Kisten:</b> Samenbeutel, Kompost und Werkzeugkiste liefern neue Dinge. Jeder Tipp kostet 1 Energie und eine Ladung; Ladungen füllen sich mit der Zeit.</li>
        <li><b>Energie:</b> 100 maximal, +1 alle 2 Minuten. Mit einer Anzeige sofort +50.</li>
        <li><b>Wünsche:</b> Die Nachbarn links wünschen sich Dinge. Abgeben bringt Münzen und baut den Hof Etappe für Etappe aus – 12 Etappen bis zum Hoffest.</li>
        <li><b>Überwuchert:</b> Verschmelze direkt neben einer überwucherten Zelle, um sie freizulegen.</li>
        <li><b>Münzen</b> kaufen nur Komfort: Lagerplätze und Sofort-Aufladen. Kein Zufall, kein Glücksspiel.</li></ul>`
    },
    en: {
      energy: 'Energy', coins: 'Coins', stage: 'Stage', tasks: 'Wishes', deliver: 'Deliver', sell: 'Sell', store: 'Store', back: 'Back to board',
      boardFull: 'No space on the board – merge or sell something.', noEnergy: 'Out of energy', noEnergyText: 'Your energy is used up. It refills by 1 every 2 minutes.',
      adEnergy: 'Watch an ad · +{n} energy', wait: 'Wait', nextIn: 'Next in {t}', locked: 'Overgrown – merge right next to it to clear it.',
      merged: '{a} → {b}', bigMerge: 'Big merge! Two {b}!', maxLevel: 'Top level – needed for wishes.', sold: '+{n} coins', invFull: 'Storage full',
      newSlot: 'Storage slot +1 · {n} coins', speedup: 'Recharge now · {n} coins', notEnoughCoins: 'Not enough coins', charged: 'Recharged!',
      stageDone: 'Stage {n} complete!', stageNames: ['Weeds cleared', 'Paths laid', 'Flower beds', 'Bench placed', 'Swing built', 'Sandbox', 'Fountain', 'Lanterns', 'Mural', 'Tree planted', 'Little stage', 'Courtyard party!'],
      allDone: 'The courtyard is finished – time for the party!', progress: '{a}/{b} wishes to the next stage', thanks: ['Thank you!', 'Wonderful!', 'Exactly that!', 'You are a gem!', 'Great, thanks!', 'Well done!'],
      phrases: ['For the courtyard I need:', 'Can you help me? I am looking for:', 'For the neighbourhood I could use:', 'My wish for our courtyard:', 'Do you happen to have:', 'For the kids we would need:'],
      reward: 'Reward', have: 'in stock', resetTitle: 'Start the courtyard over?', resetText: 'Board, wishes and stages are reset. Coins are kept.', reset: 'Start over',
      resumed: 'Welcome back to the courtyard!', hintDrag: 'Drag two identical items onto each other.', tapGen: 'Tap a box to get new items.',
      bubble: 'Bubble popped!', bubbleHint: 'Tap the bubble before it floats away.',
      rulesHtml: `<p><b>Courtyard Garden</b> – turn a neglected backyard into a playground and garden.</p><ul>
        <li><b>Merge:</b> drag two identical items onto each other to get the next level (Seeds → Sprout → Flower → Bush → Tree). Five identical items next to each other give <b>two</b> new ones.</li>
        <li><b>Boxes:</b> seed bag, compost and toolbox produce items. Each tap costs 1 energy and one charge; charges refill over time.</li>
        <li><b>Energy:</b> 100 max, +1 every 2 minutes. An ad gives +50 at once.</li>
        <li><b>Wishes:</b> the neighbours on the left ask for items. Delivering earns coins and renovates the courtyard stage by stage – 12 stages up to the party.</li>
        <li><b>Overgrown:</b> merge right next to an overgrown cell to clear it.</li>
        <li><b>Coins</b> only buy convenience: storage slots and instant recharge. No randomness, no gambling.</li></ul>`
    },
    ru: {
      energy: 'Энергия', coins: 'Монеты', stage: 'Этап', tasks: 'Просьбы', deliver: 'Отдать', sell: 'Продать', store: 'В склад', back: 'Вернуть на поле',
      boardFull: 'На поле нет места — слейте или продайте что-нибудь.', noEnergy: 'Энергия закончилась', noEnergyText: 'Энергия израсходована. Она восполняется на 1 каждые 2 минуты.',
      adEnergy: 'Посмотреть рекламу · +{n} энергии', wait: 'Подождать', nextIn: 'Следующая через {t}', locked: 'Заросло — слейте предметы рядом, чтобы расчистить.',
      merged: '{a} → {b}', bigMerge: 'Большое слияние! Два предмета: {b}!', maxLevel: 'Высший уровень — нужен для просьб.', sold: '+{n} монет', invFull: 'Склад полон',
      newSlot: 'Место на складе +1 · {n} монет', speedup: 'Зарядить сразу · {n} монет', notEnoughCoins: 'Не хватает монет', charged: 'Заряжено!',
      stageDone: 'Этап {n} завершён!', stageNames: ['Сорняки убраны', 'Дорожки', 'Клумбы', 'Скамейка', 'Качели', 'Песочница', 'Фонтан', 'Фонари', 'Мурал', 'Дерево посажено', 'Маленькая сцена', 'Праздник двора!'],
      allDone: 'Двор готов — пора праздновать!', progress: '{a}/{b} просьб до следующего этапа', thanks: ['Спасибо!', 'Чудесно!', 'То, что нужно!', 'Ты золото!', 'Супер, спасибо!', 'Отлично!'],
      phrases: ['Для двора мне нужно:', 'Поможешь? Я ищу:', 'Для соседей пригодилось бы:', 'Моё желание для двора:', 'Нет ли у тебя:', 'Детям нужно:'],
      reward: 'Награда', have: 'в наличии', resetTitle: 'Начать двор заново?', resetText: 'Поле, просьбы и этапы сбросятся. Монеты останутся.', reset: 'Начать заново',
      resumed: 'С возвращением во двор!', hintDrag: 'Перетащите два одинаковых предмета друг на друга.', tapGen: 'Нажмите на ящик, чтобы получить предметы.',
      bubble: 'Пузырь лопнул!', bubbleHint: 'Нажмите на пузырь, пока он не улетел.',
      rulesHtml: `<p><b>Дворовый сад</b> — заброшенный двор превращается в площадку с садом.</p><ul>
        <li><b>Слияние:</b> перетащите два одинаковых предмета друг на друга — получится следующий уровень (Семена → Росток → Цветок → Куст → Дерево). Пять одинаковых рядом дают <b>два</b> новых.</li>
        <li><b>Ящики:</b> мешок семян, компост и ящик с инструментами дают предметы. Нажатие стоит 1 энергию и один заряд; заряды восполняются со временем.</li>
        <li><b>Энергия:</b> максимум 100, +1 каждые 2 минуты. Реклама даёт сразу +50.</li>
        <li><b>Просьбы:</b> соседи слева просят предметы. Отдавая их, вы получаете монеты и шаг за шагом обустраиваете двор — 12 этапов до праздника.</li>
        <li><b>Заросли:</b> слейте предметы рядом с заросшей клеткой, чтобы расчистить её.</li>
        <li><b>Монеты</b> покупают только удобства: места на складе и мгновенную зарядку. Никакой случайности и азарта.</li></ul>`
    },
    uk: {
      energy: 'Енергія', coins: 'Монети', stage: 'Етап', tasks: 'Прохання', deliver: 'Віддати', sell: 'Продати', store: 'На склад', back: 'Повернути на поле',
      boardFull: 'На полі немає місця — злийте або продайте щось.', noEnergy: 'Енергія закінчилася', noEnergyText: 'Енергію витрачено. Вона відновлюється на 1 кожні 2 хвилини.',
      adEnergy: 'Переглянути рекламу · +{n} енергії', wait: 'Почекати', nextIn: 'Наступна через {t}', locked: 'Заросло — злийте предмети поруч, щоб розчистити.',
      merged: '{a} → {b}', bigMerge: 'Велике злиття! Два предмети: {b}!', maxLevel: 'Найвищий рівень — потрібен для прохань.', sold: '+{n} монет', invFull: 'Склад повний',
      newSlot: 'Місце на складі +1 · {n} монет', speedup: 'Зарядити одразу · {n} монет', notEnoughCoins: 'Не вистачає монет', charged: 'Заряджено!',
      stageDone: 'Етап {n} завершено!', stageNames: ['Бурʼяни прибрано', 'Доріжки', 'Клумби', 'Лавка', 'Гойдалка', 'Пісочниця', 'Фонтан', 'Ліхтарі', 'Мурал', 'Дерево посаджено', 'Маленька сцена', 'Свято двору!'],
      allDone: 'Двір готовий — час святкувати!', progress: '{a}/{b} прохань до наступного етапу', thanks: ['Дякую!', 'Чудово!', 'Саме це!', 'Ти золото!', 'Супер, дякую!', 'Молодець!'],
      phrases: ['Для двору мені потрібно:', 'Допоможеш? Я шукаю:', 'Для сусідів знадобилося б:', 'Моє бажання для двору:', 'Чи немає в тебе:', 'Дітям потрібно:'],
      reward: 'Нагорода', have: 'є', resetTitle: 'Почати двір заново?', resetText: 'Поле, прохання та етапи скинуться. Монети залишаться.', reset: 'Почати заново',
      resumed: 'З поверненням у двір!', hintDrag: 'Перетягніть два однакові предмети один на інший.', tapGen: 'Натисніть на скриньку, щоб отримати предмети.',
      bubble: 'Бульбашка луснула!', bubbleHint: 'Натисніть на бульбашку, поки вона не полетіла.',
      rulesHtml: `<p><b>Подвірʼя-сад</b> — занедбаний двір перетворюється на майданчик із садом.</p><ul>
        <li><b>Злиття:</b> перетягніть два однакові предмети один на інший — вийде наступний рівень (Насіння → Паросток → Квітка → Кущ → Дерево). Пʼять однакових поруч дають <b>два</b> нові.</li>
        <li><b>Скриньки:</b> мішок насіння, компост і скринька з інструментами дають предмети. Натискання коштує 1 енергію та один заряд; заряди відновлюються з часом.</li>
        <li><b>Енергія:</b> максимум 100, +1 кожні 2 хвилини. Реклама дає одразу +50.</li>
        <li><b>Прохання:</b> сусіди ліворуч просять предмети. Віддаючи їх, ви отримуєте монети й крок за кроком облаштовуєте двір — 12 етапів до свята.</li>
        <li><b>Зарослі:</b> злийте предмети поруч із зарослою клітинкою, щоб розчистити її.</li>
        <li><b>Монети</b> купують лише зручності: місця на складі та миттєву зарядку. Жодної випадковості й азарту.</li></ul>`
    }
  };
  const STR2 = {
    de: { combo: ['Super!', 'Fantastisch!', 'Unglaublich!'], serve: 'Abgeben', loading: 'Der Hof wird vorbereitet…', loadFail: 'Die Grafik konnte nicht geladen werden. Bitte prüfe die Internetverbindung.', retry: 'Nochmal versuchen', full: 'voll', wish: 'Wunsch', tapEnergy: 'Energie auffüllen', nextStage: 'Nächste Etappe', buildIt: 'Gleich wird gebaut!' },
    en: { combo: ['Great!', 'Fantastic!', 'Incredible!'], serve: 'Deliver', loading: 'Getting the courtyard ready…', loadFail: 'The graphics could not be loaded. Please check your internet connection.', retry: 'Try again', full: 'full', wish: 'Wish', tapEnergy: 'Refill energy', nextStage: 'Next stage', buildIt: 'Building time!' },
    ru: { combo: ['Супер!', 'Фантастика!', 'Невероятно!'], serve: 'Отдать', loading: 'Двор готовится…', loadFail: 'Не удалось загрузить графику. Проверьте подключение к интернету.', retry: 'Попробовать снова', full: 'полно', wish: 'Просьба', tapEnergy: 'Пополнить энергию', nextStage: 'Следующий этап', buildIt: 'Время строить!' },
    uk: { combo: ['Супер!', 'Фантастика!', 'Неймовірно!'], serve: 'Віддати', loading: 'Двір готується…', loadFail: 'Не вдалося завантажити графіку. Перевірте підключення до інтернету.', retry: 'Спробувати знову', full: 'повно', wish: 'Прохання', tapEnergy: 'Поповнити енергію', nextStage: 'Наступний етап', buildIt: 'Час будувати!' }
  };
  ['de', 'en', 'ru', 'uk'].forEach(l => Object.assign(STR[l], STR2[l]));

  /* =====================================================================
     Pro stack loader (PixiJS 8 + pixi-filters + GSAP)
     ===================================================================== */
  const LIBS = [
    'https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js',
    'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/PixiPlugin.min.js'
  ];
  // RU/UK noun plurals after numbers (Intl.PluralRules): "1 монета", "3 монеты", "5 монет"
  const PLF = {
    ru: [[/монет(?:а|ы)?/, ['монета', 'монеты', 'монет']], [/брос(?:ок|ка|ков)/, ['бросок', 'броска', 'бросков']], [/кидк(?:ів|и)|кидок/, ['кидок', 'кидки', 'кидків']]],
    uk: [[/монет(?:а|и)?/, ['монета', 'монети', 'монет']], [/кидк(?:ів|и)|кидок/, ['кидок', 'кидки', 'кидків']]]
  };
  function plur(text) {
    const lang = window.LANG; const F = PLF[lang]; if (!F || typeof text !== 'string') return text;
    const pr = new Intl.PluralRules(lang === 'uk' ? 'uk-UA' : 'ru-RU');
    return text.replace(/(\d[\d\u00a0\u202f .]*)\s+([А-Яа-яЁёІіЇїЄєҐґ]+)/g, (m, num, word) => {
      const n = parseInt(num.replace(/\D/g, ''), 10); if (isNaN(n)) return m;
      for (const [re, forms] of F) { const mm = word.match(new RegExp('^(' + re.source + ')$')); if (mm) { const c = pr.select(n); return num.trimEnd() + ' ' + (c === 'one' ? forms[0] : c === 'few' ? forms[1] : forms[2]); } }
      return m;
    });
  }
  function loadPro() {
    let p;
    if (Kit.pro) p = Promise.resolve(Kit.pro());
    else if (window.PIXI && window.gsap && PIXI.Application) p = Promise.resolve();
    else if (Kit.loadScripts) p = Kit.loadScripts(LIBS);
    else p = LIBS.reduce((a, u) => a.then(() => Kit.loadScript(u)), Promise.resolve());
    return p.then(() => {
      if (!window.PIXI || !window.gsap) throw new Error('libs');
      if (window.PixiPlugin && !loadPro.reg) { try { gsap.registerPlugin(PixiPlugin); PixiPlugin.registerPIXI(PIXI); } catch (e) { } loadPro.reg = 1; }
    });
  }
  function loadImg(src) { return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

  /* =====================================================================
     Mount
     ===================================================================== */
  function mount(root, ctx) {
    const s0 = Kit.strings(STR), s = (k, p) => plur(s0(k, p));
    const A11Y = ctx.a11y || {};
    const d = ctx.data;
    const Lg = Logic;
    const now = () => Date.now();
    let destroyed = false;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };
    const rnd = Math.random;
    const nameOf = it => L(Lg.CHAINS[it.c].names[it.l]);
    const fmtT = ms => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    const snd = (n, o) => { try { ctx.sound(n, o); } catch (e) { } };
    const TAG = 'mg' + Math.random();

    /* ---------- state (unchanged save format; v0.8 saves load as-is) ---------- */
    let board, inv, tasks, stage, stageDone, coins, seq, energy, gens, tutorialSeen;
    function fresh() {
      board = Lg.newBoard(rnd); inv = new Array(Lg.INV_MIN).fill(null); tasks = []; stage = 0; stageDone = 0; seq = 0;
      coins = d.coins || 0; energy = { e: Lg.ENERGY_MAX, t: now() };
      gens = {}; Lg.GEN_ORDER.forEach(g => { gens[g] = { ch: Lg.GENS[g].cap, t: now() }; });
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, stage, seq++));
      tutorialSeen = !!d.tut;
    }
    function load() {
      const sv = d.save; if (!sv || !Array.isArray(sv.board) || sv.board.length !== Lg.N) return false;
      board = sv.board.map(x => (x && typeof x === 'object') ? x : null);
      inv = Array.isArray(sv.inv) && sv.inv.length >= Lg.INV_MIN ? sv.inv.slice(0, Lg.INV_MAX) : new Array(Lg.INV_MIN).fill(null);
      tasks = (sv.tasks || []).filter(t => t && Array.isArray(t.needs)); stage = Math.min(Lg.STAGES, sv.stage || 0); stageDone = sv.stageDone || 0;
      coins = sv.coins || 0; seq = sv.seq || tasks.length; energy = sv.energy || { e: Lg.ENERGY_MAX, t: now() }; gens = sv.gens || {};
      Lg.GEN_ORDER.forEach(g => { if (!gens[g]) gens[g] = { ch: Lg.GENS[g].cap, t: now() }; });
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, Math.min(stage, Lg.STAGES - 1), seq++));
      tutorialSeen = !!d.tut;
      return true;
    }
    function save() {
      d.save = Lg.serialize({ board, inv, tasks, stage, stageDone, coins, seq, energy, gens });
      d.coins = coins; d.stage = stage; d.best = Math.max(d.best || 0, stage); d.v = 9;
      ctx.save();
    }
    if (!load()) { fresh(); save(); var isNew = true; }

    /* ---------- DOM shell ---------- */
    if (root.clientHeight < 300) { root.style.height = Math.max(520, window.innerHeight - root.getBoundingClientRect().top - 8) + 'px'; }
    root.innerHTML = '';
    const el = document.createElement('div'); el.className = 'mg'; if (A11Y.big) el.classList.add('mg-big'); if (A11Y.hc) el.classList.add('mg-hc');
    el.innerHTML = `
      <div class="mg-canvas"></div>
      <div class="mg-hud">
        <div class="mg-top">
          <button class="mg-pill mg-energy" title="${esc(s('tapEnergy'))}"><img class="mg-pi" src="${url(Art.bolt())}" alt=""><span class="mg-ebar"><i></i><b>100</b></span><small class="mg-etime"></small><span class="mg-plus">+</span></button>
          <div class="mg-pill mg-coins"><img class="mg-pi" src="${url(Art.coin())}" alt=""><b>0</b></div>
          <div class="mg-sp"></div>
          <button class="mg-rb" data-a="rules" title="${esc(Kit.t('rules'))}">?</button>
          <button class="mg-rb" data-a="reset" title="${esc(s('reset'))}">↻</button>
        </div>
        <div class="mg-stagecard"><div class="mg-sc-ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg"/></svg><b></b></div><div class="mg-sc-txt"><b class="mg-sc-title"></b><span class="mg-sc-bar"><i></i></span><small class="mg-sc-prog"></small></div></div>
        <div class="mg-orders"></div>
        <div class="mg-inv"></div>
        <div class="mg-info" hidden></div>
        <div class="mg-speech" hidden><span></span></div>
        <div class="mg-hint" hidden></div>
      </div>
      <div class="mg-loader"><div class="mg-ld-card"><div class="mg-ld-icons">${[[0, 4], [2, 4], [3, 4]].map(([c, l]) => `<img src="${itemURL(c, l)}" alt="">`).join('')}</div><b>Hofgarten</b><span class="mg-ld-txt">${esc(s('loading'))}</span><span class="mg-ld-bar"><i></i></span></div></div>`;
    root.appendChild(el);
    const $ = q => el.querySelector(q);
    const host = $('.mg-canvas'), hud = $('.mg-hud'), topEl = $('.mg-top'), ordersEl = $('.mg-orders'), invEl = $('.mg-inv'), infoEl = $('.mg-info');
    const speechEl = $('.mg-speech'), hintEl = $('.mg-hint'), stageCard = $('.mg-stagecard'), loaderEl = $('.mg-loader');
    const energyBtn = $('.mg-energy'), ebarFill = $('.mg-ebar i'), ebarVal = $('.mg-ebar b'), etime = $('.mg-etime'), coinsEl = $('.mg-coins'), coinsVal = $('.mg-coins b');

    topEl.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      snd('ui_tap');
      if (b.dataset.a === 'rules') Kit.rules(Kit.t('rules'), s('rulesHtml'));
      if (b.dataset.a === 'reset') Kit.confirm(s('resetText'), () => { fresh(); save(); if (ready) { rebuildBoard(); renderAll(); applyStages(false); } hint(s('tapGen')); });
    });
    energyBtn.addEventListener('click', () => { snd('ui_open'); offerEnergy(); });

    let hintT = 0;
    function hint(text, cls) { hintEl.hidden = false; hintEl.className = 'mg-hint' + (cls ? ' ' + cls : ''); hintEl.textContent = text; hintEl.classList.remove('mg-in'); void hintEl.offsetWidth; hintEl.classList.add('mg-in'); clearTimeout(hintT); hintT = setTimeout(() => { hintEl.classList.remove('mg-in'); }, 2600); }

    /* ---------- Pixi world ---------- */
    let app = null, ready = false, P = null; // P = pixi namespace
    let L_ = { W: 0, H: 0, wide: false, cs: 50, B: { x: 0, y: 0 }, S: { x: 0, y: 0, w: 0, h: 0 } };
    const tex = {}; // baked textures
    let sceneC, world, boardC, cellsC, glowC, itemsC, fxC, dragC, frameSpr, sceneMask, vignette, markerC;
    const views = new Array(N).fill(null);
    const viewKey = new Array(N).fill(undefined);
    const crates = [];
    let stageSprites = []; // [stage] -> [sprites]
    let weedsSpr = null, residentSpr = null, clouds = [], motes = [];
    const cam = { x: 800, y: 700, z: 1 };
    let camBusy = false;

    const to = (t, v) => gsap.to(t, Object.assign({ data: TAG }, v));
    const fromTo = (t, a, b) => gsap.fromTo(t, a, Object.assign({ data: TAG }, b));

    function bakeSVG(svgStr, w, h) {
      return loadImg(url(svgStr)).then(im => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        if (im) c.getContext('2d').drawImage(im, 0, 0, w, h);
        return P.Texture.from(c);
      });
    }
    function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return P.Texture.from(c); }

    async function init() {
      try { await loadPro(); } catch (e) { return showRetry(); }
      if (destroyed) return;
      P = PIXI;
      const bar = $('.mg-ld-bar i');
      app = new P.Application();
      try {
        await app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, powerPreference: 'high-performance' });
      } catch (e) { return showRetry(); }
      if (destroyed) { app.destroy(true); return; }
      host.appendChild(app.canvas);
      // bake textures
      const jobs = [];
      const T = (k, p) => jobs.push(p.then(t => { tex[k] = t; if (bar) bar.style.width = (Object.keys(tex).length / 75 * 100) + '%'; }));
      for (let c = 0; c < 6; c++) for (let l = 0; l < 5; l++) T('i' + c + l, bakeSVG(Art.item(c, l), 160, 160));
      Lg.GEN_ORDER.forEach(g => T('g' + g, bakeSVG(Art.gen(g), 170, 170)));
      T('crate0', bakeSVG(Art.crate(0), 128, 128)); T('crate1', bakeSVG(Art.crate(1), 128, 128));
      T('vines', bakeSVG(Art.vines(), 160, 160)); T('bubble', bakeSVG(Art.bubble(), 160, 160)); T('coin', bakeSVG(Art.coin(), 64, 64));
      T('marker', bakeSVG(Art.marker(), 120, 150)); T('cloud0', bakeSVG(Art.cloud(0), 260, 120)); T('cloud1', bakeSVG(Art.cloud(1), 260, 120));
      Lg.RESIDENTS.forEach(r => T('p' + r.id, bakeSVG(Art.person(r), 160, 320)));
      T('weeds', bakeSVG(Art.weeds(), 1600, 440));
      Art.STAGE_ART.forEach((st, i) => st.parts.forEach((pt, j) => { const k = Math.min(1, 1400 / pt.w); T('s' + i + '_' + j, bakeSVG(pt.svg(), Math.round(pt.w * k), Math.round(pt.h * k))); }));
      // background: AI art if present, else procedural courtyard
      const wideImg = loadImg('assets/art/merge_bg_wide.jpg');
      T('base', wideImg.then(im => im ? P.Texture.from(im) : bakeSVG(Art.sceneBase(), 1600, 1000)).then(t => { tex.hasArt = t.width !== 1600 || t.height !== 1000 ? 1 : 0; return t; }));
      await Promise.all(jobs);
      if (destroyed) return;
      makeProcTextures();
      buildScene(); buildBoard(); fxC = new P.Container(); dragC = new P.Container(); app.stage.addChild(fxC, dragC);
      ready = true;
      layout(); rebuildBoard(); renderAll(); applyStages(false);
      app.ticker.add(onTick);
      loaderEl.classList.add('mg-gone'); later(() => loaderEl.remove(), 600);
      if (isNew) later(() => hint(s('tapGen'), 'accent'), 700); else later(() => hint(s('resumed')), 600);
      later(() => residentSay(), 1400);
    }
    function showRetry() {
      if (destroyed) return;
      if (Kit.fail) { loaderEl.style.display = 'none'; Kit.fail(el, () => { if (destroyed) return; loaderEl.style.display = ''; init(); }); return; }
      loaderEl.innerHTML = `<div class="mg-ld-card"><div class="mg-ld-icons"><img src="${itemURL(0, 2)}" alt=""></div><b>Hofgarten</b><span class="mg-ld-txt">${esc(s('loadFail'))}</span><button class="mg-btn3d">${esc(s('retry'))}</button></div>`;
      loaderEl.querySelector('button').addEventListener('click', () => { snd('ui_tap'); loaderEl.innerHTML = `<div class="mg-ld-card"><b>Hofgarten</b><span class="mg-ld-txt">${esc(s('loading'))}</span><span class="mg-ld-bar"><i></i></span></div>`; init(); });
    }
    function makeProcTextures() {
      tex.dot = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
      tex.star = canvasTex(64, 64, g => { g.translate(32, 32); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 8; g.fill(); });
      tex.spark = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.15, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(32, 32, 32, 5, 0, 0, Math.PI * 2); g.ellipse(32, 32, 5, 32, 0, 0, Math.PI * 2); g.fill(); });
      tex.conf = canvasTex(16, 10, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 10); });
      tex.puff = canvasTex(96, 96, g => { for (let i = 0; i < 6; i++) { const x = 30 + Math.cos(i) * 16 + 18, y = 48 + Math.sin(i * 2) * 10, r = 22 + (i % 3) * 6; const rr = g.createRadialGradient(x, y, 0, x, y, r); rr.addColorStop(0, 'rgba(255,255,255,.95)'); rr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } });
      tex.leaf = canvasTex(32, 20, g => { g.fillStyle = '#6cc04a'; g.strokeStyle = '#2d6b22'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 10); g.quadraticCurveTo(16, -4, 30, 10); g.quadraticCurveTo(16, 24, 2, 10); g.fill(); g.stroke(); });
      tex.ring = canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.shadowColor = '#fff'; g.shadowBlur = 10; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); });
      tex.rays = canvasTex(256, 256, g => { g.translate(128, 128); for (let i = 0; i < 14; i++) { g.rotate(Math.PI * 2 / 14); const gr = g.createLinearGradient(0, 0, 0, -128); gr.addColorStop(0, 'rgba(255,240,180,.9)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, -128); g.lineTo(14, -128); g.closePath(); g.fill(); } });
      tex.shine = canvasTex(64, 128, g => { const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,230,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); });
      tex.sel = canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.shadowColor = '#fff'; g.shadowBlur = 12; const r = 22; g.beginPath(); g.roundRect ? g.roundRect(10, 10, 108, 108, r) : g.rect(10, 10, 108, 108); g.stroke(); });
    }

    /* ---------- scene ---------- */
    function buildScene() {
      sceneC = new P.Container(); world = new P.Container(); sceneC.addChild(world);
      sceneMask = new P.Graphics(); sceneC.addChild(sceneMask); sceneC.mask = sceneMask;
      const base = new P.Sprite(tex.base);
      const k = Math.max(Art.WORLD.w / tex.base.width, Art.WORLD.h / tex.base.height); base.scale.set(k);
      base.anchor.set(.5); base.position.set(Art.WORLD.w / 2, Art.WORLD.h / 2); world.addChild(base);
      clouds = [0, 1, 2, 3].map(i => { const c = new P.Sprite(tex['cloud' + (i % 2)]); c.anchor.set(.5); c.scale.set(.7 + (i % 3) * .25); c.alpha = .92; c.position.set(200 + i * 420, 60 + (i % 2) * 70); c.vx = 6 + i * 3; world.addChild(c); return c; });
      if (tex.hasArt) clouds.forEach(c => { c.visible = false; });
      weedsSpr = new P.Sprite(tex.weeds); weedsSpr.position.set(Art.WEEDS.x, Art.WEEDS.y); weedsSpr.width = Art.WEEDS.w; weedsSpr.height = Art.WEEDS.h; world.addChild(weedsSpr);
      stageSprites = Art.STAGE_ART.map((st, i) => st.parts.map((pt, j) => {
        const sp = new P.Sprite(tex['s' + i + '_' + j]); sp.anchor.set(.5, 1);
        sp.position.set(pt.x + pt.w / 2, pt.y + pt.h); sp.width = pt.w; sp.height = pt.h; sp.baseSX = sp.scale.x; sp.baseSY = sp.scale.y; sp.visible = false; sp.zIndex = pt.y + pt.h; sp.baseA = 1; if (tex.hasArt && pt.w > 1000) { sp.blendMode = 'multiply'; sp.baseA = .42; }
        return sp;
      }));
      const layerC = new P.Container(); layerC.sortableChildren = true; world.addChild(layerC);
      stageSprites.forEach((parts, i) => parts.forEach(sp => { if (i <= 1) sp.zIndex = i; layerC.addChild(sp); }));
      markerC = new P.Container(); const ring = new P.Graphics(); markerC.addChild(ring); markerC.ring = ring;
      const sign = new P.Sprite(tex.marker); sign.anchor.set(.5, 1); sign.scale.set(.9); markerC.addChild(sign); markerC.sign = sign; markerC.zIndex = 5000; layerC.addChild(markerC);
      residentSpr = new P.Sprite(tex['p' + Lg.RESIDENTS[0].id]); residentSpr.anchor.set(.5, 1); residentSpr.width = 120; residentSpr.height = 240; residentSpr.zIndex = 6000; layerC.addChild(residentSpr);
      residentSpr.baseSX = residentSpr.scale.x; residentSpr.baseSY = residentSpr.scale.y;
      motes = Array.from({ length: 22 }, (_, i) => { const m = new P.Sprite(tex.dot); m.anchor.set(.5); m.blendMode = 'add'; m.tint = i % 3 ? 0xfff2b0 : 0xffffff; m.alpha = .5; m.scale.set(.18 + (i % 4) * .06); m.position.set(rnd() * 1600, 300 + rnd() * 650); m.ph = rnd() * 6; world.addChild(m); return m; });
      vignette = new P.Sprite(canvasTex(256, 256, (g, w) => { const r = g.createRadialGradient(128, 118, 60, 128, 128, 182); r.addColorStop(0, 'rgba(20,12,0,0)'); r.addColorStop(1, 'rgba(20,12,0,.45)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
      sceneC.addChild(vignette);
      app.stage.addChild(sceneC);
    }
    function applyCam() {
      const S = L_.S; if (!S.w) return;
      const base = Math.max(S.w / Art.WORLD.w, S.h / Art.WORLD.h), sc = base * cam.z;
      const hw = S.w / 2 / sc, hh = S.h / 2 / sc;
      cam.x = Math.max(hw, Math.min(Art.WORLD.w - hw, cam.x)); cam.y = Math.max(hh, Math.min(Art.WORLD.h - hh, cam.y));
      world.scale.set(sc); world.position.set(S.x + S.w / 2 - cam.x * sc, S.y + S.h / 2 - cam.y * sc);
    }
    function homeCam() { return L_.wide ? { x: 800, y: 600, z: 1.05 } : { x: 800, y: 800, z: 1.3 }; }
    const w2s = (x, y) => ({ x: world.position.x + x * world.scale.x, y: world.position.y + y * world.scale.y });
    function applyStages(animate) {
      stageSprites.forEach((parts, i) => parts.forEach(sp => { if (!animate || i < stage - 1) { sp.visible = i < stage; sp.scale.set(sp.baseSX, sp.baseSY); sp.alpha = sp.baseA; } }));
      weedsSpr.visible = stage === 0 || (animate && stage === 1); if (!animate) weedsSpr.alpha = 1;
      placeMarker(); placeResident(); renderStage();
    }
    function placeMarker() {
      if (stage >= Lg.STAGES) { markerC.visible = false; return; }
      const f = Art.STAGE_ART[stage].focus, p = Art.STAGE_ART[stage].parts[0];
      const mx = stage <= 1 ? 800 : p.x + p.w / 2, my = stage <= 1 ? 800 : Math.min(980, p.y + p.h + 6);
      markerC.visible = true; markerC.position.set(mx, my); markerC.f = f;
      const g = markerC.ring; g.clear();
      const rx = Math.min(150, (stage <= 1 ? 140 : p.w * .45)), ry = rx * .3;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) g.moveTo(Math.cos(a) * rx, Math.sin(a) * ry).lineTo(Math.cos(a + .14) * rx, Math.sin(a + .14) * ry);
      g.stroke({ width: 6, color: 0xffffff, alpha: .9 });
      markerC.sign.y = -4;
    }
    function placeResident() {
      const tk = tasks[0]; if (!tk) return;
      const res = Lg.RESIDENTS[tk.who];
      if (residentSpr.who !== res.id) { residentSpr.texture = tex['p' + res.id]; residentSpr.who = res.id; residentSpr.width = 120; residentSpr.height = 240; residentSpr.baseSX = residentSpr.scale.x; residentSpr.baseSY = residentSpr.scale.y; }
      // stand where the viewer can see it: lower-left of the visible area
      const S = L_.S; if (!S.w) return;
      const sc = world.scale.x, vis = { x0: (S.x - world.position.x) / sc, x1: (S.x + S.w - world.position.x) / sc, y1: (S.y + S.h - (L_.wide ? 0 : L_.ordersOver) - world.position.y) / sc };
      residentSpr.position.set(Math.max(vis.x0 + 120, Math.min(vis.x1 - 120, vis.x0 + (vis.x1 - vis.x0) * .2)), Math.min(985, vis.y1 - 12));
    }

    /* ---------- board ---------- */
    function buildBoard() {
      boardC = new P.Container(); frameSpr = new P.Sprite(); boardC.addChild(frameSpr);
      cellsC = new P.Container(); glowC = new P.Container(); itemsC = new P.Container(); boardC.addChild(cellsC, glowC, itemsC);
      for (let i = 0; i < N; i++) { const sp = new P.Sprite(tex[(Math.floor(i / COLS) + i) % 2 ? 'crate1' : 'crate0']); sp.anchor.set(.5); cellsC.addChild(sp); crates.push(sp); }
      boardC.selSpr = new P.Sprite(tex.sel); boardC.selSpr.anchor.set(.5); boardC.selSpr.tint = 0xffd84a; boardC.selSpr.visible = false; boardC.selSpr.blendMode = 'add'; glowC.addChild(boardC.selSpr);
      app.stage.addChild(boardC);
    }
    function drawFrame() {
      const cs = L_.cs, w = cs * COLS, h = cs * ROWS, pad = Math.round(cs * .22), R = app.renderer.resolution;
      if (frameSpr.texture && frameSpr.texture !== P.Texture.EMPTY) frameSpr.texture.destroy(true);
      const W = Math.ceil((w + pad * 2) * R), H = Math.ceil((h + pad * 2 + pad * .6) * R);
      frameSpr.texture = canvasTex(W, H, g => {
        g.scale(R, R); const ww = w + pad * 2, hh = h + pad * 2;
        g.fillStyle = 'rgba(40,20,0,.35)'; rr(g, 2, pad * .6, ww - 4, hh, pad * 1.1); g.fill();
        const gr = g.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#c9874a'); gr.addColorStop(1, '#8a5326'); g.fillStyle = gr; rr(g, 0, 0, ww, hh, pad * 1.1); g.fill();
        g.strokeStyle = '#4a2a10'; g.lineWidth = 3; rr(g, 1.5, 1.5, ww - 3, hh - 3, pad * 1.05); g.stroke();
        g.strokeStyle = 'rgba(255,230,190,.55)'; g.lineWidth = 2; rr(g, 5, 4, ww - 10, hh - 10, pad * .9); g.stroke();
        for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(90,50,16,.25)'; g.lineWidth = 1.2; g.beginPath(); const y = 6 + i * (hh / 9); g.moveTo(6, y); g.bezierCurveTo(ww * .3, y + 4, ww * .6, y - 4, ww - 6, y + 2); g.stroke(); }
        g.fillStyle = '#5a3416'; rr(g, pad - 4, pad - 4, w + 8, h + 8, pad * .55); g.fill();
        g.fillStyle = 'rgba(0,0,0,.25)'; rr(g, pad - 2, pad - 2, w + 4, h * .04 + 4, pad * .4); g.fill();
        [[pad * .5, pad * .5], [ww - pad * .5, pad * .5], [pad * .5, hh - pad * .5], [ww - pad * .5, hh - pad * .5]].forEach(([x, y]) => { const rg = g.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, pad * .3); rg.addColorStop(0, '#fff3c0'); rg.addColorStop(1, '#a86f1a'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, pad * .28, 0, Math.PI * 2); g.fill(); });
      });
      frameSpr.scale.set(1 / R); frameSpr.position.set(-pad, -pad);
    }
    function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    const cellXY = i => { const c = i % COLS, r = Math.floor(i / COLS), cs = L_.cs; return { x: (c + .5) * cs, y: (r + .5) * cs }; };
    const cellG = i => { const p = cellXY(i); return { x: L_.B.x + p.x, y: L_.B.y + p.y }; };
    const isFrontier = i => Lg.neighbours(i).some(n => !Lg.isLocked(board[n]));

    function makeView(i) {
      const x = board[i]; if (!x) return null;
      const cs = L_.cs, v = new P.Container(); v.i = i;
      const body = new P.Container(); body.y = cs * .4; v.addChild(body); v.body = body;
      const br = new P.Container(); body.addChild(br); v.br = br; v.ph = rnd() * 6.28;
      if (x.g) {
        const ring = new P.Graphics(); v.addChildAt(ring, 0); v.ring = ring;
        const sp = new P.Sprite(tex['g' + x.g]); sp.anchor.set(.5); sp.width = sp.height = cs * .96; sp.y = -cs * .42; br.addChild(sp); v.spr = sp;
        const badge = new P.Container(); const bg = new P.Graphics(); bg.circle(0, 0, cs * .17).fill({ color: 0x2e7d5b }).stroke({ width: 2.4, color: 0xffffff }); badge.addChild(bg);
        const tx = new P.Text({ text: '0', style: { fontFamily: 'Segoe UI, system-ui, sans-serif', fontSize: Math.round(cs * .21), fontWeight: '900', fill: '#ffffff' } }); tx.anchor.set(.5); badge.addChild(tx); badge.tx = tx;
        badge.position.set(cs * .33, -cs * .3); v.addChild(badge); v.badge = badge; v.kind = 'gen';
      } else if (x.k) {
        v.kind = 'lock'; const fr = isFrontier(i); v.front = fr;
        if (x.h) { const hs = new P.Sprite(tex['i' + x.h.c + x.h.l]); hs.anchor.set(.5); hs.width = hs.height = cs * .7; hs.y = -cs * .4; hs.alpha = fr ? .55 : .3; hs.tint = fr ? 0xcfe8c0 : 0x7a9a70; br.addChild(hs); }
        const vs = new P.Sprite(tex.vines); vs.anchor.set(.5); vs.width = vs.height = cs * .98; vs.y = -cs * .4; vs.alpha = fr ? .82 : .97; if (!fr) vs.tint = 0xb8c8b0; br.addChild(vs); v.vines = vs;
        if (fr) { const m = new P.Graphics(); m.roundRect(-cs * .46, -cs * .86, cs * .92, cs * .92, cs * .14).fill({ color: 0xffffff }); body.addChild(m); const sh = new P.Sprite(tex.shine); sh.anchor.set(.5); sh.height = cs * 1.4; sh.width = cs * .55; sh.rotation = .45; sh.y = -cs * .4; sh.blendMode = 'add'; sh.alpha = .8; sh.mask = m; body.addChild(sh); v.shine = sh; v.shT = rnd() * 3; }
      } else {
        v.kind = 'item';
        if (x.l >= 3) { const gl = new P.Sprite(tex.dot); gl.anchor.set(.5); gl.y = -cs * .4; gl.width = gl.height = cs * 1.15; gl.blendMode = 'add'; gl.tint = x.l === 4 ? 0xffd34a : parseInt(Lg.CHAINS[x.c].hue.slice(1), 16); gl.alpha = x.l === 4 ? .55 : .3; br.addChild(gl); v.glow = gl; }
        const sp = new P.Sprite(tex['i' + x.c + x.l]); sp.anchor.set(.5); sp.width = sp.height = cs * (.9 + x.l * .02); sp.y = -cs * .42; br.addChild(sp); v.spr = sp;
        if (x.b) { const bb = new P.Sprite(tex.bubble); bb.anchor.set(.5); bb.width = bb.height = cs * .98; bb.y = -cs * .42; br.addChild(bb); v.bub = bb; sp.scale.set(sp.scale.x * .8); }
        v.max = x.l === Lg.LEVELS - 1; v.twT = rnd() * 2;
      }
      const p = cellXY(i); v.position.set(p.x, p.y);
      return v;
    }
    function syncCell(i, force) {
      const x = board[i], k = x ? JSON.stringify(x) + (x.k ? (isFrontier(i) ? 'F' : '') : '') : '';
      if (!force && viewKey[i] === k) return views[i];
      viewKey[i] = k;
      if (views[i]) { gsap.killTweensOf(views[i]); gsap.killTweensOf(views[i].body.scale); views[i].destroy({ children: true }); views[i] = null; }
      const v = makeView(i); views[i] = v; if (v) itemsC.addChild(v);
      return v;
    }
    function rebuildBoard() { for (let i = 0; i < N; i++) syncCell(i, true); renderGens(); }
    function syncAll() { for (let i = 0; i < N; i++) syncCell(i); }

    /* ---------- layout ---------- */
    function layout() {
      const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
      const wide = W >= 820 && W / H >= 1.05;
      L_.W = W; L_.H = H; L_.wide = wide;
      el.classList.toggle('mg-wide', wide); el.classList.toggle('mg-narrow', !wide); if (!wide) el.classList.remove('mg-ocompact');
      let cs, B, S;
      if (wide) {
        const topH = 64, ordH = 112, invH = 74, pad = 16;
        cs = Math.floor(Math.min((H - topH - ordH - invH - pad * 3) / ROWS, (W * .46) / COLS, 88));
        const bw = cs * COLS, colW = bw + pad * 2 + cs * .44;
        const colX = W - colW;
        B = { x: Math.round(colX + (colW - bw) / 2), y: Math.round(topH + ordH + pad * 1.4) };
        S = { x: 0, y: 0, w: Math.round(colX), h: H };
        place(ordersEl, colX + 10, topH + 4, colW - 20, ordH - 6);
        el.classList.toggle('mg-ocompact', (colW - 20) / 3 < 150);
        place(invEl, colX + 10, B.y + cs * ROWS + pad * 1.2, colW - 20, invH - 10);
        place(topEl, 0, 0, W, topH);
        place(stageCard, 18, topH + 6, Math.min(360, S.w - 36), null);
        L_.ordersOver = 0;
      } else {
        const topH = 52, ordH = 86, invH = 60, gap = 8, minScene = 228;
        cs = Math.floor(Math.max(40, Math.min((W - 14) / COLS, (H - topH - invH - minScene - gap * 2) / ROWS, 74)));
        const bw = cs * COLS, bh = cs * ROWS;
        const by = H - invH - gap - bh;
        B = { x: Math.round((W - bw) / 2), y: Math.round(by) };
        S = { x: 0, y: topH, w: W, h: Math.max(80, by - topH - gap * 1.4) };
        const ordTop = S.y + S.h - ordH + 6;
        place(ordersEl, 6, ordTop, W - 12, ordH - 6);
        place(invEl, 6, H - invH + 2, W - 12, invH - 6);
        place(topEl, 0, 0, W, topH);
        place(stageCard, 8, topH + 6, Math.min(300, W - 16), null);
        L_.ordersOver = ordH - 6;
      }
      L_.cs = cs; L_.B = B; L_.S = S;
      place(infoEl, B.x + 6, B.y + cs * ROWS - 64, cs * COLS - 12, null);
      hintEl.style.left = (B.x + cs * COLS / 2) + 'px'; hintEl.style.top = (B.y - 8) + 'px';
      if (!ready) return;
      boardC.position.set(B.x, B.y); drawFrame();
      crates.forEach((sp, i) => { const p = cellXY(i); sp.position.set(p.x, p.y); sp.width = sp.height = cs - 2; });
      boardC.selSpr.width = boardC.selSpr.height = cs * 1.02;
      sceneMask.clear().rect(S.x, S.y, S.w, S.h).fill({ color: 0xffffff });
      vignette.position.set(S.x, S.y); vignette.width = S.w; vignette.height = S.h;
      if (!camBusy) Object.assign(cam, homeCam());
      applyCam(); rebuildBoard(); placeResident(); positionSpeech();
    }
    function place(node, x, y, w, h) { node.style.left = Math.round(x) + 'px'; node.style.top = Math.round(y) + 'px'; node.style.width = Math.round(w) + 'px'; if (h != null) node.style.height = Math.round(h) + 'px'; }
    const ro = new ResizeObserver(() => { if (!destroyed) layout(); }); ro.observe(el);

    /* ---------- HUD rendering ---------- */
    let shownCoins = null;
    function renderStats() {
      const t = now(); const en = Lg.energyAt(energy, t); energy = en;
      ebarFill.style.width = (en.e / Lg.ENERGY_MAX * 100) + '%'; if (ebarVal.textContent !== String(en.e)) { ebarVal.textContent = en.e; bump(energyBtn); }
      etime.textContent = en.e >= Lg.ENERGY_MAX ? s('full') : fmtT(Lg.energyNextIn(en, t));
      energyBtn.classList.toggle('mg-low', en.e < 10);
      if (shownCoins !== coins) { countTo(coinsVal, shownCoins == null ? coins : shownCoins, coins); if (shownCoins != null) bump(coinsEl); shownCoins = coins; }
    }
    function countTo(node, a, b) { const t0 = performance.now(), dur = Math.min(900, 250 + Math.abs(b - a) * 8); const step = () => { if (destroyed) return; const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3); node.textContent = Math.round(a + (b - a) * e).toLocaleString(LOCALE()); if (k < 1) requestAnimationFrame(step); }; step(); }
    function bump(n) { n.classList.remove('mg-bump'); void n.offsetWidth; n.classList.add('mg-bump'); }
    function renderStage() {
      const names = s('stageNames'), done = stage >= Lg.STAGES;
      const need = done ? 1 : Lg.STAGE_NEED[stage], have = done ? 1 : stageDone;
      stageCard.querySelector('.mg-sc-title').textContent = done ? names[Lg.STAGES - 1] : `${names[stage]}`;
      stageCard.querySelector('.mg-sc-prog').textContent = done ? s('allDone') : s('progress', { a: have, b: need });
      stageCard.querySelector('.mg-sc-bar i').style.width = (have / need * 100) + '%';
      stageCard.querySelector('.mg-sc-ring b').textContent = `${Math.min(stage + (done ? 0 : 1), Lg.STAGES)}`;
      const C = 2 * Math.PI * 15; stageCard.querySelector('.mg-sc-ring .fg').style.strokeDasharray = `${C * Math.min(stage, Lg.STAGES) / Lg.STAGES} ${C}`;
    }
    const lastOk = {};
    function renderTasks(animIn) {
      const st = Lg.stock(board, inv);
      const html = tasks.slice(0, 3).map((tk, i) => {
        const res = Lg.RESIDENTS[tk.who], ok = Lg.canDeliver(tk, board, inv);
        const needs = tk.needs.map((nd, j) => { const have = Math.min(nd.n, st[Lg.key(nd.c, nd.l)] || 0), done = have >= nd.n; const k = tk.id + '_' + j; const pop = done && lastOk[k] === false; lastOk[k] = done;
          return `<span class="mg-need${done ? ' ok' : ''}${pop ? ' pop' : ''}"><img src="${itemURL(nd.c, nd.l)}" alt=""><b>${done ? '' : `${have}/${nd.n}`}</b>${done ? '<i>✓</i>' : ''}</span>`; }).join('');
        return `<div class="mg-order${ok ? ' mg-ready' : ''}${animIn === tk.id ? ' mg-new' : ''}" data-t="${i}" data-id="${tk.id}"><span class="mg-face"><img src="${faceURL(res)}" alt=""></span><span class="mg-needs">${needs}</span>${ok ? `<button class="mg-serve" data-t="${i}">✓ ${esc(s('serve'))}</button>` : `<small class="mg-rew"><img src="${url(Art.coin())}" alt="">${tk.reward}</small>`}</div>`;
      }).join('');
      ordersEl.innerHTML = html;
    }
    function renderInv() {
      invEl.innerHTML = inv.map((x, i) => `<button class="mg-slot${x ? ' mg-has' : ''}${selectedInv === i ? ' mg-sel' : ''}" data-s="${i}">${x ? `<img src="${itemURL(x.c, x.l)}" alt="">` : ''}</button>`).join('')
        + (inv.length < Lg.INV_MAX ? `<button class="mg-slot mg-buy" data-buy="1" title="${esc(s('newSlot', { n: Lg.INV_SLOT_COST }))}"><span>+</span><small><img src="${url(Art.coin())}" alt="">${Lg.INV_SLOT_COST}</small></button>` : '');
    }
    function renderGens() {
      if (!ready) return;
      const t = now();
      Lg.GEN_ORDER.forEach(g => {
        const i = board.findIndex(x => x && x.g === g); if (i < 0) return; const v = views[i]; if (!v || !v.ring) return;
        const st = Lg.genAt(gens[g], Lg.GENS[g], t);
        if (st.ch !== gens[g].ch || st.t !== gens[g].t) gens[g] = { ch: st.ch, t: st.t };
        const cap = Lg.GENS[g].cap, frac = st.ch / cap, part = st.nextIn ? 1 - st.nextIn / Lg.GENS[g].regen : 0, cs = L_.cs;
        const r = cs * .45, cy = 0;
        v.ring.clear();
        v.ring.circle(0, cy, r).stroke({ width: cs * .07, color: 0x3a2008, alpha: .45 });
        if (frac > 0) v.ring.arc(0, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac).stroke({ width: cs * .07, color: frac >= 1 ? 0x7ee06a : 0xffd34a, cap: 'round' });
        if (st.ch < cap && part > 0) v.ring.arc(0, cy, r * .82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part).stroke({ width: cs * .035, color: 0xffffff, alpha: .8, cap: 'round' });
        v.badge.tx.text = String(st.ch); v.empty = st.ch === 0; v.full = st.ch >= cap;
        v.spr.tint = st.ch === 0 ? 0x9a9a9a : 0xffffff;
      });
    }
    function renderAll() { renderStats(); renderStage(); renderTasks(); renderInv(); hideInfo(); renderGens(); }

    /* ---------- particles ---------- */
    const parts = []; const pool = [];
    function emit(texName, x, y, o) {
      if (parts.length > 380 || !fxC) return null;
      const sp = pool.pop() || new P.Sprite(); sp.texture = tex[texName]; sp.anchor.set(.5); sp.visible = true; sp.alpha = 1; sp.rotation = o.rot || 0;
      sp.tint = o.tint != null ? o.tint : 0xffffff; sp.blendMode = o.add ? 'add' : 'normal'; sp.position.set(x, y);
      const p = { sp, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, life: 0, max: o.life || 800, spin: o.spin || 0, s0: o.s0 != null ? o.s0 : .5, s1: o.s1 != null ? o.s1 : 0, drag: o.drag || 0, fade: o.fade !== false, flip: o.flip };
      sp.scale.set(p.s0); fxC.addChild(sp); parts.push(p); return p;
    }
    function updParts(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt; const k = p.life / p.max;
        if (k >= 1) { p.sp.visible = false; fxC.removeChild(p.sp); pool.push(p.sp); parts.splice(i, 1); continue; }
        const f = dt / 1000; p.vy += p.g * f; if (p.drag) { p.vx *= 1 - p.drag * f; p.vy *= 1 - p.drag * f; }
        p.sp.x += p.vx * f; p.sp.y += p.vy * f; p.sp.rotation += p.spin * f;
        const sc = p.s0 + (p.s1 - p.s0) * k; p.sp.scale.set(p.flip ? sc * Math.abs(Math.cos(p.life / 90)) + .02 : sc, sc);
        if (p.fade) p.sp.alpha = k < .6 ? 1 : 1 - (k - .6) / .4;
      }
    }
    const HUES = [0x7ee06a, 0xc3cad6, 0xf0b070, 0x6cc4f5, 0xff8a6a, 0xffd34a];
    function burst(x, y, o = {}) {
      const n = o.n || 14, hue = o.hue != null ? o.hue : 0xffffff, sp = o.speed || 260;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * .4, v = sp * (.5 + rnd() * .7); emit(i % 3 ? 'star' : 'spark', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift || 60), g: o.g != null ? o.g : 380, life: 520 + rnd() * 420, s0: (o.size || .45) * (.6 + rnd() * .7), s1: 0, spin: (rnd() - .5) * 8, tint: i % 4 === 0 ? 0xffffff : hue, add: true, drag: 1.4 }); }
    }
    function ringBurst(x, y, tint, size = 1, dur = 520) {
      const p = emit('ring', x, y, { life: dur, s0: .15 * size, s1: 1.1 * size, tint, add: true }); if (p) p.fade = true;
    }
    function flash(x, y, size = 1, tint = 0xffffff) { emit('dot', x, y, { life: 300, s0: 1.6 * size, s1: 3 * size, tint, add: true }); }
    function puffs(x, y, n = 8, spread = 60, tint = 0xf2e6d0) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2; emit('puff', x + Math.cos(a) * spread * .3, y, { vx: Math.cos(a) * spread * (1 + rnd()), vy: -20 - rnd() * 50, life: 700 + rnd() * 500, s0: .35 + rnd() * .3, s1: .9 + rnd() * .5, tint, drag: 2.2 }); } }
    function confetti(x, y, n = 40, w = 300) {
      const cols = [0xff6b8a, 0xffd166, 0x5ec8ff, 0x7ee06a, 0xb28dff, 0xff8c42];
      for (let i = 0; i < n; i++) emit('conf', x + (rnd() - .5) * w * .3, y, { vx: (rnd() - .5) * w * 2.4, vy: -260 - rnd() * 420, g: 620, life: 1500 + rnd() * 900, s0: .7 + rnd() * .6, s1: .7, spin: (rnd() - .5) * 14, tint: cols[i % cols.length], drag: 1.1, flip: true });
    }
    function shake(amp = 6, dur = .35) {
      const tgt = el; const t0 = performance.now();
      const step = () => { if (destroyed) return; const k = (performance.now() - t0) / (dur * 1000); if (k >= 1) { app.stage.position.set(0, 0); return; } const a = amp * (1 - k); app.stage.position.set((rnd() - .5) * 2 * a, (rnd() - .5) * 2 * a); requestAnimationFrame(step); };
      void tgt; step();
    }
    // Big gradient announcer text, baked to a texture
    function announce(text, x, y, o = {}) {
      const fs = Math.round(o.size || Math.max(34, Math.min(64, L_.cs * .9)));
      const t = canvasTex(Math.ceil(fs * text.length * .72 + 60), Math.ceil(fs * 1.8), (g, w, h) => {
        g.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.shadowColor = 'rgba(60,20,0,.55)'; g.shadowOffsetY = fs * .08; g.shadowBlur = fs * .12;
        g.strokeStyle = o.stroke || '#7a2e00'; g.lineWidth = fs * .22; g.strokeText(text, w / 2, h / 2);
        g.shadowColor = 'transparent'; const gr = g.createLinearGradient(0, h * .2, 0, h * .8); gr.addColorStop(0, o.c1 || '#fffbd0'); gr.addColorStop(.5, o.c2 || '#ffd23a'); gr.addColorStop(1, o.c3 || '#ff8a1a'); g.fillStyle = gr; g.fillText(text, w / 2, h / 2);
        g.globalAlpha = .5; g.fillStyle = '#fff'; g.save(); g.beginPath(); g.rect(0, 0, w, h * .45); g.clip(); g.fillText(text, w / 2, h / 2); g.restore();
      });
      const sp = new P.Sprite(t); sp.anchor.set(.5); sp.position.set(x, y); sp.scale.set(.2); sp.alpha = 0; fxC.addChild(sp);
      const res = app.renderer.resolution > 1 ? .5 : .5;
      to(sp, { alpha: 1, duration: .15 }); to(sp.scale, { x: res, y: res, duration: .7, ease: 'elastic.out(1, 0.5)' });
      to(sp, { y: y - 50, alpha: 0, duration: .5, delay: .95, ease: 'power2.in', onComplete: () => { sp.destroy(); t.destroy(true); } });
      return sp;
    }
    function rays(x, y, size, dur = 1.6, tint = 0xffe7a0) {
      const r = new P.Sprite(tex.rays); r.anchor.set(.5); r.position.set(x, y); r.blendMode = 'add'; r.tint = tint; r.alpha = 0; r.scale.set(size * .3); fxC.addChildAt(r, 0);
      to(r, { alpha: .85, duration: .25 }); to(r.scale, { x: size, y: size, duration: .5, ease: 'back.out(2)' }); to(r, { rotation: 1.4, duration: dur, ease: 'none' });
      to(r, { alpha: 0, duration: .5, delay: dur - .5, onComplete: () => r.destroy() });
    }

    /* ---------- ticker ---------- */
    let tAcc = 0, frames = 0, fpsT = 0, fps = 60;
    function onTick(tk) {
      const dt = Math.min(50, tk.deltaMS); tAcc += dt / 1000; frames++; fpsT += dt; if (fpsT > 1000) { fps = frames * 1000 / fpsT; frames = 0; fpsT = 0; }
      updParts(dt);
      const t = tAcc, cs = L_.cs;
      for (let i = 0; i < N; i++) {
        const v = views[i]; if (!v || v.dragging) continue;
        if (v.kind === 'item') {
          const b = Math.sin(t * 2.2 + v.ph); v.br.scale.set(1 - b * .012, 1 + b * .022);
          if (v.glow) v.glow.alpha = (v.max ? .45 : .22) + Math.sin(t * 3 + v.ph) * .12;
          if (v.bub) { v.bub.scale.set(v.bub.scale.x, v.bub.scale.x * (1 + Math.sin(t * 5 + v.ph) * .05)); v.br.y = Math.sin(t * 2 + v.ph) * cs * .04; }
          if (v.max) { v.twT -= dt / 1000; if (v.twT <= 0) { v.twT = .5 + rnd() * 1.1; const g = cellG(i); emit('star', g.x + (rnd() - .5) * cs * .7, g.y + (rnd() - .5) * cs * .7, { life: 700, s0: .05, s1: .32, tint: 0xfff2a0, add: true, spin: 3 }).fade = true; } }
        } else if (v.kind === 'gen') {
          const b = Math.sin(t * 3 + v.ph); v.br.scale.set(1 + b * .02, 1 - b * .02 + (v.full ? Math.abs(Math.sin(t * 4)) * .03 : 0));
          v.br.rotation = v.full ? Math.sin(t * 6) * .03 : 0;
        } else if (v.kind === 'lock' && v.shine) {
          v.shT += dt / 1000; const k = (v.shT % 2.6) / .9; v.shine.visible = k < 1; v.shine.x = (-0.8 + k * 1.6) * cs; v.vines.alpha = .78 + Math.sin(t * 3 + v.ph) * .1;
        }
      }
      if (boardC.selSpr.visible) boardC.selSpr.alpha = .65 + Math.sin(t * 6) * .3;
      if (drag && drag.moved) updDrag(dt);
      glowC.children.forEach(g => { if (g.hot != null) g.alpha = (g.hot ? .95 : .55) + Math.sin(t * 7) * .2; });
      // scene life
      clouds.forEach(c => { c.x += c.vx * dt / 1000; if (c.x > 1800) c.x = -200; });
      motes.forEach(m => { m.ph += dt / 1000; m.y -= dt * .008; m.x += Math.sin(m.ph * .8) * .25; m.alpha = .25 + Math.sin(m.ph * 2) * .25; if (m.y < 260) { m.y = 980; m.x = rnd() * 1600; } });
      if (markerC.visible) { markerC.sign.y = -4 - Math.abs(Math.sin(t * 3)) * 16; markerC.sign.scale.set(.9 + Math.sin(t * 6) * .015, .9 - Math.sin(t * 6) * .015); markerC.ring.alpha = .55 + Math.sin(t * 4) * .35; }
      if (residentSpr && !residentSpr.busy) { const b = Math.sin(t * 2.4); residentSpr.scale.set(residentSpr.baseSX * (1 + b * .01), residentSpr.baseSY * (1 - b * .015)); }
      if (!camBusy) { const hc = homeCam(); cam.x = hc.x + Math.sin(t * .15) * 24; cam.y = hc.y + Math.sin(t * .11) * 8; applyCam(); }
      if (!speechEl.hidden) positionSpeech();
    }

    /* ---------- resident speech ---------- */
    let speechT = 0;
    function positionSpeech() {
      if (!ready || !residentSpr) return;
      const p = w2s(residentSpr.x, residentSpr.y - 245);
      const S = L_.S; let x = Math.max(S.x + 8, Math.min(S.x + S.w - 230, p.x - 30)), y = Math.max(S.y + (L_.wide ? 140 : 56), p.y - 6);
      if (!L_.wide) { x = Math.max(S.x + 8, Math.min(S.x + S.w - 226, p.x + 30)); y = Math.max(stageCard.offsetTop + stageCard.offsetHeight + 64, p.y + 70); }
      speechEl.style.left = x + 'px'; speechEl.style.top = y + 'px'; speechEl.style.setProperty('--tail', Math.max(14, Math.min(200, p.x - x)) + 'px');
    }
    function residentSay(text) {
      const tk = tasks[0]; if (!tk || !ready) return;
      const res = Lg.RESIDENTS[tk.who];
      const msg = text || `${s('phrases')[tk.phrase]} ${tk.needs.map(nd => `${nd.n}× ${L(Lg.CHAINS[nd.c].names[nd.l])}`).join(', ')}`;
      speechEl.querySelector('span').innerHTML = `<b>${esc(L(res.name))}</b>${esc(msg)}`;
      speechEl.hidden = false; positionSpeech(); speechEl.classList.remove('mg-in'); void speechEl.offsetWidth; speechEl.classList.add('mg-in');
      if (residentSpr) { residentSpr.busy = true; to(residentSpr.scale, { y: residentSpr.baseSY * 1.06, x: residentSpr.baseSX * .96, duration: .18, yoyo: true, repeat: 3, ease: 'sine.inOut', onComplete: () => { residentSpr.busy = false; } }); }
      clearTimeout(speechT); speechT = setTimeout(() => { speechEl.classList.remove('mg-in'); setTimeout(() => { if (!speechEl.classList.contains('mg-in')) speechEl.hidden = true; }, 300); }, 4200);
    }

    /* ---------- info strip (selected item) ---------- */
    let selected = -1, selectedInv = -1;
    function hideInfo() { infoEl.hidden = true; infoEl.innerHTML = ''; selected = -1; if (selectedInv >= 0) { selectedInv = -1; renderInv(); } if (ready) boardC.selSpr.visible = false; }
    function showInfo(it, fromInv) {
      const wanted = tasks.some(tk => tk.needs.some(nd => nd.c === it.c && nd.l === it.l));
      infoEl.hidden = false;
      infoEl.innerHTML = `<span class="mg-info-ico"><img src="${itemURL(it.c, it.l)}" alt=""></span><span class="mg-info-txt"><b>${esc(nameOf(it))}${wanted ? ' <em>★</em>' : ''}</b><small>${[0, 1, 2, 3, 4].map(k => `<i class="${k <= it.l ? 'on' : ''}"></i>`).join('')}${it.l === Lg.LEVELS - 1 ? ' ' + esc(s('maxLevel')) : ''}</small></span>
        ${fromInv ? `<button class="mg-ib" data-a="back">↩</button>` : `<button class="mg-ib" data-a="store" title="${esc(s('store'))}">📦</button>`}
        <button class="mg-ib mg-sell" data-a="sell"><img src="${url(Art.coin())}" alt="">${Lg.sellValue(it)}</button>`;
      infoEl.classList.remove('mg-in'); void infoEl.offsetWidth; infoEl.classList.add('mg-in');
    }
    infoEl.addEventListener('click', e => {
      const b = e.target.closest('.mg-ib'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'sell') {
        const it = selectedInv >= 0 ? inv[selectedInv] : board[selected]; if (!it) return;
        const from = selectedInv >= 0 ? null : cellG(selected);
        if (selectedInv >= 0) inv[selectedInv] = null; else { board[selected] = null; syncCell(selected); }
        coins += Lg.sellValue(it); snd('coin');
        if (from) flyCoins(from.x, from.y, 4);
        hideInfo(); save(); renderInv(); renderStats(); renderTasks();
      } else if (a === 'store') {
        const free = inv.indexOf(null); if (free < 0) { hint(s('invFull'), 'bad'); snd('ui_error'); return; }
        const it = board[selected]; if (!it) return;
        const g = cellG(selected); inv[free] = { c: it.c, l: it.l }; board[selected] = null; syncCell(selected); snd('whoosh');
        const slot = invEl.children[free]; if (slot) flySprite('i' + it.c + it.l, g.x, g.y, domCenter(slot), L_.cs * .8, () => bump(slot));
        hideInfo(); save(); renderInv(); renderTasks();
      } else if (a === 'back') {
        const it = inv[selectedInv]; if (!it) return;
        const to_ = Lg.nearestEmpty(board, Lg.idx(5, 3)); if (to_ < 0) { hint(s('boardFull'), 'bad'); snd('ui_error'); return; }
        const slot = invEl.children[selectedInv], from = domCenter(slot);
        board[to_] = { c: it.c, l: it.l }; inv[selectedInv] = null; snd('whoosh');
        hideInfo(); save(); renderInv(); renderTasks();
        const v = syncCell(to_); if (v) v.visible = false;
        const tg = cellG(to_); flySprite('i' + it.c + it.l, from.x, from.y, tg, L_.cs * .8, () => { if (views[to_]) { views[to_].visible = true; landBounce(views[to_]); } });
      }
    });
    invEl.addEventListener('click', e => {
      const b = e.target.closest('.mg-slot'); if (!b) return;
      if (b.dataset.buy) {
        if (coins < Lg.INV_SLOT_COST) { hint(s('notEnoughCoins'), 'bad'); snd('ui_error'); bump(b); return; }
        coins -= Lg.INV_SLOT_COST; inv.push(null); snd('unlock'); save(); renderInv(); renderStats(); return;
      }
      const i = +b.dataset.s; const it = inv[i];
      if (!it) { hideInfo(); return; }
      const was = selectedInv === i; hideInfo(); if (was) return;
      selectedInv = i; renderInv(); showInfo(it, true); snd('select');
    });
    const domCenter = n => { const r = n.getBoundingClientRect(), rr_ = el.getBoundingClientRect(); return { x: r.left - rr_.left + r.width / 2, y: r.top - rr_.top + r.height / 2 }; };

    /* ---------- flying sprites ---------- */
    function flySprite(texName, x0, y0, tgt, size, done, o = {}) {
      const sp = new P.Sprite(tex[texName]); sp.anchor.set(.5); sp.width = sp.height = size; sp.position.set(x0, y0); fxC.addChild(sp);
      const k0 = sp.scale.x, mid = { x: (x0 + tgt.x) / 2 + (o.side || 0), y: Math.min(y0, tgt.y) - (o.arc != null ? o.arc : 60) };
      const st = { t: 0 };
      to(st, { t: 1, duration: o.dur || .45, ease: o.ease || 'power1.inOut', onUpdate: () => { const t = st.t, u = 1 - t; sp.x = u * u * x0 + 2 * u * t * mid.x + t * t * tgt.x; sp.y = u * u * y0 + 2 * u * t * mid.y + t * t * tgt.y; const sc = k0 * (1 + Math.sin(t * Math.PI) * .25) * (o.shrink ? 1 - t * .45 : 1); sp.scale.set(sc); sp.rotation = Math.sin(t * Math.PI) * (o.spin || .2); },
        onComplete: () => { sp.destroy(); done && done(); } });
      return sp;
    }
    function flyCoins(x, y, n) {
      const tg = domCenter($('.mg-coins .mg-pi'));
      for (let k = 0; k < n; k++) later(() => flySprite('coin', x + (rnd() - .5) * 20, y + (rnd() - .5) * 20, tg, 26, () => { snd('coin', { pan: 0 }); bump(coinsEl); }, { arc: 80 + rnd() * 60, side: (rnd() - .5) * 120, dur: .6 + rnd() * .2, shrink: true }), k * 70);
    }
    function landBounce(v, big) {
      if (!v) return; gsap.killTweensOf(v.body.scale);
      fromTo(v.body.scale, { x: big ? 1.35 : 1.25, y: big ? .65 : .75 }, { x: 1, y: 1, duration: big ? .7 : .55, ease: 'elastic.out(1.1, 0.4)' });
    }

    /* ---------- energy ---------- */
    function spendEnergy() {
      const en = Lg.energyAt(energy, now());
      if (en.e <= 0) { energy = en; offerEnergy(); return false; }
      energy = { e: en.e - 1, t: en.e >= Lg.ENERGY_MAX ? now() : en.t };
      return true;
    }
    function offerEnergy() {
      const en = Lg.energyAt(energy, now());
      if (en.e > 0 && en.e >= Lg.ENERGY_MAX) { hint(`⚡ ${en.e}/${Lg.ENERGY_MAX}`); return; }
      snd(en.e <= 0 ? 'ui_error' : 'ui_open');
      const m = UI.modal({
        title: en.e <= 0 ? s('noEnergy') : s('tapEnergy'),
        html: `<div class="mg-mdl"><img src="${url(Art.bolt())}" alt=""><p>${esc(s('noEnergyText'))}</p><p class="small muted mg-next">${esc(s('nextIn', { t: fmtT(Lg.energyNextIn(energy, now())) }))}</p></div>`,
        actions: [
          { label: s('wait'), cls: 'btn-ghost' },
          { label: `▶ ${s('adEnergy', { n: Lg.ENERGY_AD })}`, cls: 'btn-ad', async onClick() { const ok = await ctx.ad(); if (ok && !destroyed) { energy = { e: Math.min(Lg.ENERGY_MAX, Lg.energyAt(energy, now()).e + Lg.ENERGY_AD), t: now() }; save(); renderStats(); snd('boost'); if (ready) { const p = domCenter(energyBtn); burst(p.x, p.y, { n: 18, hue: 0xffe04a, lift: 0, g: 0 }); ringBurst(p.x, p.y, 0xffe04a, .8); } } } }
        ]
      });
      m.actions.classList.add('stack');
    }

    /* ---------- generators ---------- */
    function spawn(i) {
      const g = board[i].g, cfg = Lg.GENS[g];
      const st = Lg.genAt(gens[g], cfg, now());
      if (st.ch <= 0) { snd('ui_error'); wobble(views[i]); offerSpeedup(g, i); return false; }
      const to_ = Lg.nearestEmpty(board, i);
      if (to_ < 0) { hint(s('boardFull'), 'bad'); wobble(views[i]); snd('ui_error'); return false; }
      if (!spendEnergy()) return false;
      gens[g] = { ch: st.ch - 1, t: st.ch >= cfg.cap ? now() : st.t };
      const it = Lg.pickSpawn(cfg, rnd);
      if (rnd() < 0.08) it.b = now() + 30000; // a bubble: tap to pop within 30 s
      board[to_] = it;
      snd('pop');
      const gv = views[i]; if (gv) { gsap.killTweensOf(gv.body.scale); fromTo(gv.body.scale, { x: 1.18, y: .78 }, { x: 1, y: 1, duration: .5, ease: 'elastic.out(1.2, 0.35)' }); }
      const a = cellG(i), b = cellG(to_);
      const v = syncCell(to_); if (v) v.visible = false;
      emit('dot', a.x, a.y - L_.cs * .1, { life: 260, s0: .6, s1: 1.4, tint: 0xfff2c0, add: true });
      flySprite('i' + it.c + it.l, a.x, a.y - L_.cs * .2, { x: b.x, y: b.y - L_.cs * .02 }, L_.cs * .8, () => {
        const vv = views[to_]; if (vv) { vv.visible = true; landBounce(vv); }
        puffs(b.x, b.y + L_.cs * .3, 4, 26); snd('land'); renderTasks();
      }, { arc: L_.cs * 1.1, dur: .42, spin: .5 });
      renderGens(); renderStats(); save();
      if (!tutorialSeen) later(() => hint(s('hintDrag'), 'accent'), 500);
      return true;
    }
    function wobble(v) { if (!v) return; gsap.killTweensOf(v.br); fromTo(v.br, { rotation: -.12 }, { rotation: 0, duration: .5, ease: 'elastic.out(1.4, 0.3)' }); }
    function offerSpeedup(g, i) {
      const st = Lg.genAt(gens[g], Lg.GENS[g], now());
      UI.modal({
        html: `<div class="mg-mdl"><img src="${url(Art.gen(g))}" alt=""><p>${esc(s('nextIn', { t: fmtT(st.nextIn) }))}</p></div>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `⚡ ${s('speedup', { n: Lg.SPEEDUP_COST })}`, cls: coins >= Lg.SPEEDUP_COST ? 'btn-primary' : 'btn-outline', onClick() {
          if (coins < Lg.SPEEDUP_COST) { hint(s('notEnoughCoins'), 'bad'); snd('ui_error'); return; }
          coins -= Lg.SPEEDUP_COST; gens[g] = { ch: Lg.GENS[g].cap, t: now() }; snd('boost'); hint(s('charged'), 'good');
          const p = cellG(i); burst(p.x, p.y, { n: 16, hue: 0x7ee06a }); ringBurst(p.x, p.y, 0x7ee06a, .8); save(); renderGens(); renderStats();
        } }]
      });
    }

    /* ---------- merging ---------- */
    function doMerge(from, to_, viaDrag) {
      const a = board[from];
      const fromPos = cellG(from);
      const r = Lg.merge(board, from, to_); if (!r) return false;
      const made = board[to_];
      tutorialSeen = true; d.tut = 1;
      const lvl = made.l, cs = L_.cs, hue = HUES[made.c];
      // removed cells: pull their items into the target before they vanish
      const tg = cellG(to_);
      r.removed.forEach(i => { if (i === from && viaDrag) return; const v = views[i]; if (v && i !== to_) { const g = cellG(i); flySprite('i' + a.c + a.l, g.x, g.y - cs * .02, { x: tg.x, y: tg.y }, cs * .8, null, { arc: 10, dur: .16, ease: 'power2.in' }); } });
      r.removed.forEach(i => syncCell(i));
      const finish = () => {
        r.made.forEach(i => {
          const v = syncCell(i, true); const g = cellG(i);
          if (v) { v.body.scale.set(.2); to(v.body.scale, { x: 1, y: 1, duration: lvl >= 3 ? .8 : .6, ease: 'elastic.out(1.1, 0.42)' }); }
          flash(g.x, g.y, lvl >= 3 ? 1.1 : .75, lvl === 4 ? 0xffe27a : 0xffffff);
          ringBurst(g.x, g.y, lvl === 4 ? 0xffd34a : hue, (.9 + lvl * .18) * cs / 60);
          burst(g.x, g.y, { n: 10 + lvl * 5 + (r.big ? 8 : 0), hue, speed: 180 + lvl * 50, size: .32 + lvl * .05 });
        });
        if (r.big) { snd('special_create'); later(() => announce('×2!', tg.x, tg.y - cs * .8, { size: cs * .9 }), 80); }
        snd('match', { combo: Math.min(10, lvl * 2 + 1) });
        if (lvl >= 2) { later(() => announce(s('combo')[Math.min(2, lvl - 2)], tg.x, tg.y - cs * 1.1), 120); }
        if (lvl >= 3) { snd('combo_voice', { level: lvl - 1 }); shake(lvl === 4 ? 9 : 4, lvl === 4 ? .45 : .25); }
        if (lvl === Lg.LEVELS - 1) { snd('levelup'); rays(tg.x, tg.y, cs / 80, 1.8); later(() => { for (let k = 0; k < 3; k++) later(() => burst(tg.x + (rnd() - .5) * cs, tg.y + (rnd() - .5) * cs, { n: 8, hue: 0xffe27a, speed: 140, size: .3 }), k * 160); }, 200); }
        if (r.unlocked.length) {
          later(() => { snd('unlock'); }, 160);
          r.unlocked.forEach((i, k) => later(() => {
            const g = cellG(i); for (let q = 0; q < 10; q++) emit('leaf', g.x + (rnd() - .5) * cs * .6, g.y + (rnd() - .5) * cs * .6, { vx: (rnd() - .5) * 260, vy: -120 - rnd() * 200, g: 500, life: 900, s0: .7 + rnd() * .4, s1: .4, spin: (rnd() - .5) * 10, tint: 0xffffff });
            puffs(g.x, g.y + cs * .2, 5, 30, 0xe8f5d0);
            const v = syncCell(i, true); if (v) { v.body.scale.set(.4); to(v.body.scale, { x: 1, y: 1, duration: .6, ease: 'back.out(2.4)' }); }
            Lg.neighbours(i).forEach(n => { if (Lg.isLocked(board[n])) syncCell(n); });
          }, 120 + k * 90));
        }
        save(); renderTasks(); hideInfo();
      };
      if (viaDrag) finish(); else later(finish, 170);
      void fromPos;
      return true;
    }

    /* ---------- pointer: tap, drag (lift, tilt, magnet) ---------- */
    let drag = null;
    const ptr = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const cellAt = (x, y) => { const lx = x - L_.B.x, ly = y - L_.B.y, cs = L_.cs; if (lx < 0 || ly < 0 || lx >= cs * COLS || ly >= cs * ROWS) return -1; return Lg.idx(Math.floor(ly / cs), Math.floor(lx / cs)); };
    function onDown(e) {
      if (!ready || (e.button != null && e.button !== 0)) return;
      const p = ptr(e); const i = cellAt(p.x, p.y);
      if (i < 0) { const S = L_.S; if (p.x >= S.x && p.y >= S.y && p.x < S.x + S.w && p.y < S.y + S.h) sceneTap(p); return; }
      const x = board[i];
      if (!x) { hideInfo(); return; }
      if (x.g || x.k || x.b) { drag = { from: i, tapOnly: true, sx: p.x, sy: p.y }; pressIn(i); return; }
      drag = { from: i, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, over: -1, pid: e.pointerId, vx: 0 };
      pressIn(i);
      try { host.setPointerCapture(e.pointerId); } catch (err) { }
    }
    function pressIn(i) { const v = views[i]; if (v) { gsap.killTweensOf(v.body.scale); to(v.body.scale, { x: .92, y: .92, duration: .08 }); } }
    function pressOut(i) { const v = views[i]; if (v) to(v.body.scale, { x: 1, y: 1, duration: .35, ease: 'elastic.out(1.2, 0.4)' }); }
    function startDrag() {
      const i = drag.from, v = views[i]; if (!v) return;
      v.dragging = true; drag.v = v; const g = cellG(i);
      const shadow = new P.Sprite(tex.dot); shadow.anchor.set(.5); shadow.tint = 0x2a1500; shadow.alpha = .45; shadow.width = L_.cs * .9; shadow.height = L_.cs * .34; dragC.addChild(shadow); drag.shadow = shadow;
      itemsC.removeChild(v); dragC.addChild(v); v.position.set(g.x, g.y); drag.cx = g.x; drag.cy = g.y;
      gsap.killTweensOf(v.body.scale); to(v.body.scale, { x: 1.22, y: 1.22, duration: .18, ease: 'back.out(3)' });
      hideInfo(); snd('pickup');
      // glow every valid merge partner
      const x = board[i];
      for (let j = 0; j < N; j++) if (j !== i && Lg.canMerge(board, i, j)) { const gl = new P.Sprite(tex.sel); gl.anchor.set(.5); gl.blendMode = 'add'; gl.tint = 0xffe066; const p = cellXY(j); gl.position.set(p.x, p.y); gl.width = gl.height = L_.cs * 1.02; gl.hot = false; gl.j = j; glowC.addChild(gl); }
      void x;
    }
    function clearGlows() { for (let k = glowC.children.length - 1; k >= 0; k--) { const g = glowC.children[k]; if (g !== boardC.selSpr) { glowC.removeChild(g); g.destroy(); } } }
    function updDrag(dt) {
      const v = drag.v; if (!v) return;
      const over = cellAt(drag.x, drag.y - L_.cs * .25);
      const hot = over >= 0 && over !== drag.from && Lg.canMerge(board, drag.from, over);
      let tx = drag.x, ty = drag.y - L_.cs * .3;
      if (hot) { const g = cellG(over); tx += (g.x - tx) * .45; ty += (g.y - L_.cs * .1 - ty) * .45; }
      const k = Math.min(1, dt / 40); const nx = v.x + (tx - v.x) * k, ny = v.y + (ty - v.y) * k;
      const vx = (nx - v.x) / Math.max(1, dt) * 16; drag.vx += (vx - drag.vx) * .3;
      v.position.set(nx, ny); v.rotation = Math.max(-.35, Math.min(.35, drag.vx * .03)) + Math.sin(tAcc * 9) * .02;
      drag.shadow.position.set(nx + L_.cs * .1, ny + L_.cs * .5);
      if (over !== drag.over) {
        drag.over = over;
        glowC.children.forEach(g => { if (g.j != null) g.hot = g.j === over; });
        if (hot) { snd('select'); const tv = views[over]; if (tv) { gsap.killTweensOf(tv.body.scale); to(tv.body.scale, { x: 1.1, y: 1.1, duration: .15, yoyo: true, repeat: 1 }); } }
      }
    }
    function onMove(e) {
      if (!drag || drag.tapOnly) return;
      const p = ptr(e); drag.x = p.x; drag.y = p.y;
      if (!drag.moved) { if (Math.hypot(p.x - drag.sx, p.y - drag.sy) < 7) return; drag.moved = true; startDrag(); }
    }
    function endDrag(cancel) {
      const dg = drag; drag = null; if (!dg) return;
      clearGlows();
      const v = dg.v; if (!v) return;
      const finish = (targetIdx, cb) => {
        const g = cellG(targetIdx);
        to(v, { x: g.x, y: g.y, rotation: 0, duration: .14, ease: 'power2.out', onComplete: () => { if (dg.shadow) dg.shadow.destroy(); v.dragging = false; dragC.removeChild(v); itemsC.addChild(v); cb && cb(); } });
        to(dg.shadow, { alpha: 0, duration: .12 });
      };
      const to_ = cancel ? -1 : cellAt(dg.x, dg.y - L_.cs * .25);
      if (to_ >= 0 && to_ !== dg.from && Lg.canMerge(board, dg.from, to_)) {
        to(v.body.scale, { x: .6, y: .6, duration: .14 });
        finish(to_, () => { v.visible = false; doMerge(dg.from, to_, true); });
        return;
      }
      if (to_ >= 0 && to_ !== dg.from && !board[to_]) {
        board[to_] = board[dg.from]; board[dg.from] = null; snd('drop');
        finish(to_, () => { viewKey[dg.from] = undefined; views[dg.from] = null; itemsC.removeChild(v); v.destroy({ children: true }); syncCell(dg.from, true); const nv = syncCell(to_, true); landBounce(nv); const g = cellG(to_); puffs(g.x, g.y + L_.cs * .32, 3, 20); save(); });
        return;
      }
      snd('drop');
      finish(dg.from, () => { landBounce(v); });
      to(v.body.scale, { x: 1, y: 1, duration: .2 });
    }
    function onUp(e) {
      if (!drag) return;
      const p = ptr(e);
      if (drag.tapOnly) { const dg = drag; drag = null; pressOut(dg.from); if (Math.hypot(p.x - dg.sx, p.y - dg.sy) < 14) tapCell(dg.from); return; }
      try { host.releasePointerCapture(drag.pid); } catch (err) { }
      if (!drag.moved) { const i = drag.from; drag = null; pressOut(i); tapCell(i); return; }
      drag.x = p.x; drag.y = p.y; endDrag(false);
    }
    function tapCell(i) {
      const x = board[i]; if (!x) { hideInfo(); return; }
      if (x.g) { hideInfo(); spawn(i); return; }
      if (x.k) { hint(s('locked'), 'accent'); wobble(views[i]); snd('ui_tap'); return; }
      if (x.b) { delete x.b; const g = cellG(i); snd('bubble_pop'); ringBurst(g.x, g.y, 0xbfe8ff, L_.cs / 70); burst(g.x, g.y, { n: 10, hue: 0xbfe8ff, speed: 160 }); syncCell(i, true); landBounce(views[i]); hint(s('bubble'), 'good'); save(); renderTasks(); return; }
      if (selected === i) { hideInfo(); return; }
      hideInfo(); selected = i; const p = cellXY(i); boardC.selSpr.position.set(p.x, p.y); boardC.selSpr.visible = true; showInfo(x, false); snd('select');
      landBounce(views[i]);
    }
    function sceneTap(p) {
      const rp = w2s(residentSpr.x, residentSpr.y);
      if (Math.abs(p.x - rp.x) < 60 && p.y < rp.y && p.y > rp.y - 200 * world.scale.x) { snd('ui_tap'); residentSay(); return; }
      if (markerC.visible) { const mp = w2s(markerC.x, markerC.y); if (Math.abs(p.x - mp.x) < 70 && Math.abs(p.y - mp.y) < 120) { snd('ui_tap'); const names = s('stageNames'); residentSay(`${s('nextStage')}: ${names[stage]} · ${s('progress', { a: stageDone, b: Lg.STAGE_NEED[stage] })}`); } }
    }
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', () => { if (drag && !drag.tapOnly && drag.moved) endDrag(true); else if (drag) { pressOut(drag.from); drag = null; } });
    host.addEventListener('contextmenu', e => e.preventDefault());

    /* ---------- orders ---------- */
    ordersEl.addEventListener('click', e => {
      const sv = e.target.closest('.mg-serve'); if (sv) { e.stopPropagation(); deliverTask(+sv.dataset.t); return; }
      const card = e.target.closest('.mg-order'); if (!card) return;
      const ti = +card.dataset.t, tk = tasks[ti]; if (!tk) return;
      snd('ui_tap'); bump(card);
      if (Lg.canDeliver(tk, board, inv)) { deliverTask(ti); return; }
      const res = Lg.RESIDENTS[tk.who];
      if (ti === 0) residentSay(); else {
        speechEl.querySelector('span').innerHTML = `<b>${esc(L(res.name))}</b>${esc(s('phrases')[tk.phrase])} ${esc(tk.needs.map(nd => `${nd.n}× ${L(Lg.CHAINS[nd.c].names[nd.l])}`).join(', '))}`;
        speechEl.hidden = false; positionSpeech(); speechEl.classList.remove('mg-in'); void speechEl.offsetWidth; speechEl.classList.add('mg-in');
        clearTimeout(speechT); speechT = setTimeout(() => { speechEl.classList.remove('mg-in'); setTimeout(() => { speechEl.hidden = true; }, 300); }, 3800);
      }
    });
    let delivering = false;
    function deliverTask(ti) {
      const tk = tasks[ti]; if (!tk || delivering) return false;
      // remember where the needed items are before they leave the board
      const card = ordersEl.children[ti];
      const before = board.map(x => x ? Object.assign({}, x) : null), invBefore = inv.map(x => x ? Object.assign({}, x) : null);
      const r = Lg.deliver(tk, board, inv); if (!r) return false;
      coins += tk.reward; stageDone++;
      const cardC = card ? domCenter(card) : { x: L_.W / 2, y: 60 };
      snd('coins');
      r.board.forEach((i, k) => { const g = cellG(i), it = before[i]; syncCell(i); flash(g.x, g.y, .5); later(() => flySprite('i' + it.c + it.l, g.x, g.y, cardC, L_.cs * .8, () => { snd('pop'); }, { arc: 90, dur: .5, shrink: true }), k * 60); });
      r.inv.forEach((i, k) => { const sl = invEl.children[i], it = invBefore[i]; if (sl) { const p = domCenter(sl); later(() => flySprite('i' + it.c + it.l, p.x, p.y, cardC, L_.cs * .7, null, { arc: 90, dur: .5, shrink: true }), k * 60); } });
      if (card) { card.classList.add('mg-done'); }
      delivering = true;
      later(() => {
        flyCoins(cardC.x, cardC.y, Math.min(10, 3 + Math.round(tk.reward / 25)));
        burst(cardC.x, cardC.y, { n: 16, hue: 0x7ee06a, g: 0, lift: 0, speed: 200 });
        residentSay(s('thanks')[tk.phrase % s('thanks').length]);
      }, 520);
      tasks.splice(ti, 1);
      let completed = false;
      if (stage < Lg.STAGES && stageDone >= Lg.STAGE_NEED[stage]) { stage++; stageDone = 0; completed = true; }
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, Math.min(stage, Lg.STAGES - 1), seq++));
      save(); renderInv(); renderStats();
      later(() => { delivering = false; renderTasks(tasks[tasks.length - 1].id); renderStage(); placeResident(); if (completed) stageComplete(stage - 1); }, 820);
      return true;
    }
    function stageComplete(i) {
      const names = s('stageNames');
      const finished = i + 1 >= Lg.STAGES;
      const art = Art.STAGE_ART[i];
      snd('win_big');
      camBusy = true; markerC.visible = false;
      const S = L_.S;
      announce(s('stageDone', { n: i + 1 }), S.x + S.w / 2, S.y + S.h * .35, { size: Math.min(58, S.w / 10) });
      to(cam, { x: art.focus[0], y: art.focus[1], z: L_.wide ? 1.25 : 1.15, duration: .9, ease: 'power2.inOut', onUpdate: applyCam });
      later(() => {
        snd('whoosh');
        if (i === 0) { to(weedsSpr, { alpha: 0, duration: .6, onComplete: () => { weedsSpr.visible = false; } }); }
        art.parts.forEach((pt, j) => {
          const sp = stageSprites[i][j]; sp.visible = true; sp.alpha = sp.baseA;
          const big = pt.w > 1000;
          if (big) { sp.alpha = 0; to(sp, { alpha: sp.baseA, duration: .7 }); }
          else { sp.scale.set(sp.baseSX * .3, 0); to(sp.scale, { x: sp.baseSX, y: sp.baseSY, duration: .9, delay: j * .15, ease: 'elastic.out(1, 0.45)' }); }
          later(() => { const b = w2s(pt.x + pt.w / 2, pt.y + pt.h), sc = world.scale.x; puffs(b.x, b.y, big ? 16 : 10, Math.max(40, pt.w * sc * .5), 0xf4ead8); snd('land'); }, 120 + j * 150);
        });
        later(() => { confetti(S.x + S.w / 2, S.y + S.h * .25, 70, S.w * .6); snd('star', { i: 3 }); }, 350);
        { const f = w2s(art.focus[0], art.focus[1]); rays(f.x, f.y, Math.max(1.2, S.w / 420), 2.0); flash(f.x, f.y, 1.4, 0xfff4c8); shake(5, .3);
          art.parts.forEach((pt, j) => { for (let k = 0; k < 6; k++) later(() => { const p = w2s(pt.x + rnd() * pt.w, pt.y + rnd() * pt.h); emit('star', p.x, p.y, { life: 800, s0: .05, s1: .45, tint: 0xfff2a0, add: true, spin: 3 }); }, 300 + j * 150 + k * 90); });
          if (i === 0) for (let k = 0; k < 14; k++) later(() => { const p = w2s(200 + rnd() * 1200, 640 + rnd() * 320); puffs(p.x, p.y, 2, 30, 0x9fdc7a); emit('star', p.x, p.y - 10, { life: 700, s0: .1, s1: .4, tint: 0xd8ffb0, add: true }); }, k * 60); }
      }, 900);
      later(() => { camBusy = false; to(cam, Object.assign(homeCam(), { duration: 1.1, ease: 'power2.inOut', onUpdate: applyCam })); placeMarker(); renderStage(); }, 2700);
      const stars = Lg.stageStars(i);
      if (i + 1 >= 6) ctx.badge('merge_stage6');
      if (i + 1 >= Lg.STAGES) ctx.badge('merge_stage12');
      later(() => {
        if (destroyed) return;
        Kit.result(ctx, {
          result: 'win', title: finished ? names[Lg.STAGES - 1] : s('stageDone', { n: i + 1 }),
          lines: [names[i], finished ? s('allDone') : s('progress', { a: 0, b: Lg.STAGE_NEED[Math.min(stage, Lg.STAGES - 1)] })],
          stars, againLabel: finished ? s('reset') : Kit.t('next'),
          onAgain() { if (finished) { fresh(); save(); rebuildBoard(); renderAll(); applyStages(false); } }
        });
      }, 3300);
    }

    /* ---------- ticking (timers, bubbles) ---------- */
    let iv = null;
    function tick() {
      if (destroyed) return;
      renderStats(); renderGens();
      const t = now(); let changed = false;
      board.forEach((x, i) => { if (x && x.b && x.b < t) { board[i] = null; changed = true; if (ready) { const g = cellG(i); ringBurst(g.x, g.y, 0xbfe8ff, .6); syncCell(i); } } });
      if (changed) { save(); renderTasks(); }
      const nx = document.querySelector('.mg-next'); if (nx) nx.textContent = s('nextIn', { t: fmtT(Lg.energyNextIn(energy, t)) });
    }
    function startTick() { if (!iv) iv = setInterval(tick, 1000); }
    function stopTick() { if (iv) { clearInterval(iv); iv = null; } }
    const onVis = () => { if (document.hidden) { stopTick(); if (app && app.ticker) app.ticker.stop(); } else { tick(); startTick(); if (app && app.ticker) app.ticker.start(); } };
    document.addEventListener('visibilitychange', onVis);

    /* ---------- start ---------- */
    renderStats(); renderStage(); renderTasks(); renderInv(); layout();
    startTick(); init();

    root.__game = {
      logic: Lg,
      state: () => ({ board: Lg.serialize(board), inv: Lg.serialize(inv), tasks: Lg.serialize(tasks), stage, stageDone, coins, energy: Lg.energyAt(energy, now()).e, gens: Lg.serialize(gens), ready }),
      merge: (from, to_) => doMerge(from, to_),
      spawn: g => { const i = board.findIndex(x => x && x.g === g); return i >= 0 ? spawn(i) : false; },
      deliver: ti => deliverTask(ti),
      set: (i, it) => { board[i] = it; if (ready) syncCell(i, true); save(); renderTasks(); },
      win() { if (stage >= Lg.STAGES) return; stage++; stageDone = 0; save(); renderStats(); renderStage(); stageComplete(stage - 1); },
      complete() { while (stage < Lg.STAGES) { stage++; } stageDone = 0; save(); renderStats(); applyStages(false); stageComplete(Lg.STAGES - 1); },
      give(kind, n = 100) { if (kind === 'coins') coins += n; else if (kind === 'energy') energy = { e: Math.min(Lg.ENERGY_MAX, Lg.energyAt(energy, now()).e + n), t: now() }; save(); renderStats(); renderInv(); },
      reset() { fresh(); save(); if (ready) { rebuildBoard(); applyStages(false); } renderAll(); },
      levelSelect(i) { stage = Math.max(0, Math.min(Lg.STAGES, i | 0)); stageDone = 0; save(); if (ready) applyStages(false); renderStage(); },
      fps: () => Math.round(fps),
      layout: () => Object.assign({}, L_)
    };

    return {
      destroy() {
        destroyed = true; stopTick(); ro.disconnect(); clearTimeout(hintT); clearTimeout(speechT);
        document.removeEventListener('visibilitychange', onVis);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        if (window.gsap) gsap.globalTimeline.getChildren(true, true, false).forEach(t => { if (t.data === TAG) t.kill(); });
        if (app) { try { app.ticker.remove(onTick); app.destroy(true, { children: true, texture: true, textureSource: true }); } catch (e) { } app = null; }
        delete root.__game;
      }
    };
  }

  /* =====================================================================
     Card art
     ===================================================================== */
  function thumb() {
    const im = (c, l, x, y, s) => `<image href="${itemURL(c, l)}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
    return `<defs><linearGradient id="mgT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a7e3a1"/><stop offset="1" stop-color="#3f8f57"/></linearGradient></defs>
      <rect width="160" height="80" fill="url(#mgT)"/><ellipse cx="80" cy="80" rx="96" ry="18" fill="#2f7a46"/>
      ${im(0, 2, 8, 26, 40)}${im(0, 4, 54, 6, 56)}${im(2, 4, 110, 24, 44)}<circle cx="142" cy="14" r="8" fill="#fff4b8"/>`;
  }
  function art() {
    const im = (c, l, x, y, s) => `<image href="${itemURL(c, l)}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
    const tile = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * .18}" fill="#f2d3a2" stroke="#7a4a20" stroke-width="2.4"/>`;
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="mgA1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ff"/><stop offset="1" stop-color="#e4f5ff"/></linearGradient>
      <linearGradient id="mgA2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86d265"/><stop offset="1" stop-color="#3f9a44"/></linearGradient>
      <linearGradient id="mgA3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9874a"/><stop offset="1" stop-color="#8a5326"/></linearGradient>
      <radialGradient id="mgA4" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c0" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c0" stop-opacity="0"/></radialGradient></defs>
      <rect width="320" height="170" fill="url(#mgA1)"/><circle cx="276" cy="30" r="40" fill="url(#mgA4)"/><circle cx="276" cy="30" r="14" fill="#fff6c8"/>
      <rect x="40" y="26" width="240" height="90" fill="#f1dcc0" stroke="#8a6a4a" stroke-width="2"/><path d="M30 28 L48 12 H272 L290 28Z" fill="#c4573d"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${54 + i * 38}" y="40" width="18" height="22" rx="2" fill="#9ec5e8" stroke="#fff8ee" stroke-width="2"/>`).join('')}
      <rect x="0" y="104" width="320" height="66" fill="url(#mgA2)"/>
      <rect x="150" y="70" width="160" height="96" rx="12" fill="url(#mgA3)" stroke="#4a2a10" stroke-width="2.4"/>
      ${tile(160, 80, 34)}${tile(196, 80, 34)}${tile(232, 80, 34)}${tile(268, 80, 34)}${tile(160, 118, 34)}${tile(196, 118, 34)}${tile(232, 118, 34)}${tile(268, 118, 34)}
      ${im(0, 1, 162, 82, 30)}${im(0, 1, 198, 82, 30)}${im(3, 3, 234, 82, 30)}${im(5, 2, 270, 82, 30)}${im(4, 2, 162, 120, 30)}${im(2, 1, 198, 120, 30)}${im(1, 3, 234, 120, 30)}
      <circle cx="285" cy="135" r="18" fill="url(#mgA4)"/>${im(0, 4, 266, 114, 38)}
      ${im(2, 4, 20, 86, 66)}${im(3, 4, 84, 108, 54)}
      <text x="16" y="22" font-family="Segoe UI, system-ui, sans-serif" font-size="15" font-weight="900" fill="#fff" stroke="#1b3a2a" stroke-width="3.4" paint-order="stroke">Hofgarten</text>
    </svg>`;
  }

  Games.register({
    id: 'merge', icon: '🌼', partner: 'p5', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
    name: { de: 'Hofgarten', en: 'Courtyard Garden', ru: 'Дворовый сад', uk: 'Подвірʼя-сад' },
    tagline: { de: 'Verschmelze Dinge und baue den Hinterhof zum Spielplatz aus.', en: 'Merge items and turn the backyard into a playground.', ru: 'Сливай предметы и превращай двор в площадку.', uk: 'Зливай предмети й перетворюй двір на майданчик.' },
    kicker: { de: 'Merge & Bauen', en: 'Merge & build', ru: 'Слияние и стройка', uk: 'Злиття та будова' },
    badges: [
      { id: 'merge_stage6', icon: '🪑', name: { de: 'Halber Hof', en: 'Half the courtyard', ru: 'Половина двора', uk: 'Половина двору' } },
      { id: 'merge_stage12', icon: '🎉', name: { de: 'Hoffest gefeiert', en: 'Courtyard party', ru: 'Праздник двора', uk: 'Свято двору' } }
    ],
    thumb, art, mount,
    logic: Logic
  });
})();
